import { checkEngineerRequestRateLimit, hasDatabase, isSameOrigin, jsonResponse, normalizeEmail, normalizeIranianMobile, validEmail } from '../_shared/auth.js'

const MAX_FILE_BYTES = 15 * 1024 * 1024
const ALLOWED_TYPES = new Set(['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])

function validPhone(value) {
  return /^09\d{9}$/.test(normalizeIranianMobile(value))
}

function fileSignatureValid(bytes, type) {
  if (type === 'application/pdf') return new TextDecoder().decode(bytes.subarray(0, 5)) === '%PDF-'
  if (type === 'image/jpeg') return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
  if (type === 'image/png') return bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 &&
    bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a
  return type === 'image/webp' && new TextDecoder().decode(bytes.subarray(0, 4)) === 'RIFF' &&
    new TextDecoder().decode(bytes.subarray(8, 12)) === 'WEBP'
}

async function ensureEngineerRequestTable(db) {
  await db.prepare(`CREATE TABLE IF NOT EXISTS engineer_requests (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    phone TEXT NOT NULL,
    city TEXT NOT NULL,
    notes TEXT NOT NULL DEFAULT '',
    file_name TEXT NOT NULL,
    file_type TEXT NOT NULL,
    file_size INTEGER NOT NULL DEFAULT 0,
    file_key TEXT,
    delivery_status TEXT NOT NULL DEFAULT 'pending',
    status TEXT NOT NULL DEFAULT 'new',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`).run()
  await db.prepare('ALTER TABLE engineer_requests ADD COLUMN file_key TEXT').run().catch(() => {})
  await db.prepare('CREATE INDEX IF NOT EXISTS idx_engineer_requests_created_at ON engineer_requests(created_at DESC)').run()
}

function bytesToBase64(bytes) {
  let binary = ''
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000))
  }
  return btoa(binary)
}

export async function onRequestPost({ request, env }) {
  if (!isSameOrigin(request)) return jsonResponse({ ok: false, message: 'مبدأ درخواست معتبر نیست.' }, 403)
  if (!hasDatabase(env)) return jsonResponse({ ok: false, message: 'سرویس ثبت درخواست موقتاً در دسترس نیست.' }, 503)

  const allowed = await checkEngineerRequestRateLimit(env.DB, request)
  if (!allowed) return jsonResponse({ ok: false, code: 'REQUEST_RATE_LIMIT', message: 'سقف ثبت درخواست در این ساعت تکمیل شده است. لطفاً کمی بعد دوباره تلاش کنید.' }, 429)

  const required = ['RESEND_API_KEY', 'RESEND_FROM_EMAIL']
  const missing = required.filter((key) => !env[key])
  if (missing.length) {
    return jsonResponse({
      ok: false,
      code: 'REQUEST_CHANNELS_NOT_CONFIGURED',
      message: 'ارسال ایمیل هنوز کامل پیکربندی نشده است. تنظیمات ایمیل در Cloudflare تکمیل نشده‌اند.',
      missing,
    }, 503)
  }

  let form
  try {
    form = await request.formData()
  } catch {
    return jsonResponse({ ok: false, message: 'اطلاعات فرم یا فایل نقشه قابل خواندن نیست.' }, 400)
  }

  const name = String(form.get('name') || '').trim().slice(0, 100)
  const phone = normalizeIranianMobile(form.get('phone'))
  const city = String(form.get('city') || '').trim().slice(0, 100)
  const notes = String(form.get('notes') || '').trim().slice(0, 3000)
  const file = form.get('file')

  if (name.length < 2) return jsonResponse({ ok: false, message: 'نام درخواست‌کننده را وارد کنید.' }, 400)
  if (!validPhone(phone)) return jsonResponse({ ok: false, message: 'شماره موبایل باید با قالب ۰۹xxxxxxxxx وارد شود.' }, 400)
  if (city.length < 2) return jsonResponse({ ok: false, message: 'شهر پروژه را وارد کنید.' }, 400)
  if (!file || typeof file.arrayBuffer !== 'function') return jsonResponse({ ok: false, message: 'فایل نقشه را انتخاب کنید.' }, 400)
  if (!ALLOWED_TYPES.has(file.type)) return jsonResponse({ ok: false, message: 'فقط فایل PDF، JPG، PNG یا WebP پذیرفته می‌شود.' }, 400)
  if (file.size <= 0 || file.size > MAX_FILE_BYTES) return jsonResponse({ ok: false, message: 'حجم فایل باید حداکثر ۱۵ مگابایت باشد.' }, 413)

  const bytes = new Uint8Array(await file.arrayBuffer())
  if (!fileSignatureValid(bytes, file.type)) return jsonResponse({ ok: false, message: 'محتوای فایل با نوع اعلام‌شده مطابقت ندارد.' }, 400)
  const safeName = String(file.name || 'plan').replace(/[\r\n"]/g, '_').slice(0, 120)
  const requestId = crypto.randomUUID()
  const createdAt = new Date().toISOString()
  const fileKey = env.ENGINEER_FILES ? `engineer-requests/${requestId}/${safeName.replace(/[^a-zA-Z0-9._-]/g, '_')}` : null
  try {
    await ensureEngineerRequestTable(env.DB)
    if (fileKey) await env.ENGINEER_FILES.put(fileKey, bytes, { httpMetadata: { contentType: file.type }, customMetadata: { requestId, originalName: safeName } })
    await env.DB.prepare(`INSERT INTO engineer_requests
      (id, name, phone, city, notes, file_name, file_type, file_size, file_key, delivery_status, status, created_at, updated_at)
      VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, 'pending', 'new', ?10, ?10)`)
      .bind(requestId, name, phone, city, notes, safeName, file.type, file.size, fileKey, createdAt).run()
  } catch (error) {
    if (fileKey) await env.ENGINEER_FILES.delete(fileKey).catch(() => {})
    console.error('Engineer request could not be stored:', { requestId, error })
    return jsonResponse({ ok: false, message: 'ذخیره درخواست در سامانه انجام نشد. لطفاً دوباره تلاش کنید.' }, 503)
  }

  const message = [
    'درخواست جدید بررسی وال‌پست',
    `شناسه: ${requestId}`,
    `نام: ${name}`,
    `موبایل: ${phone}`,
    `شهر: ${city}`,
    `فایل: ${safeName}`,
    `توضیحات: ${notes || 'ندارد'}`,
  ].join('\n')

  // An explicit office destination takes priority; otherwise deliver to the active admin account.
  let requestRecipient = normalizeEmail(env.ENGINEER_REQUEST_EMAIL || '')
  if (!validEmail(requestRecipient)) {
    const adminRecipient = await env.DB.prepare(
      "SELECT email FROM users WHERE role = 'admin' AND is_active = 1 LIMIT 1",
    ).first()
    requestRecipient = normalizeEmail(adminRecipient?.email || '')
  }
  if (!validEmail(requestRecipient)) {
    await env.DB.prepare('UPDATE engineer_requests SET delivery_status = ?1, updated_at = ?2 WHERE id = ?3')
      .bind('missing_recipient', new Date().toISOString(), requestId).run().catch(() => {})
    return jsonResponse({
      ok: false,
      code: 'REQUEST_RECIPIENT_NOT_CONFIGURED',
      message: 'درخواست در سامانه ثبت شد، اما ایمیل مدیر برای دریافت فایل پیدا نشد.',
      requestId,
    }, 503)
  }

  const emailPayload = {
    from: env.RESEND_FROM_EMAIL,
    to: [requestRecipient],
    subject: `درخواست بررسی وال‌پست — ${name} — ${city}`,
    text: message,
    attachments: [{ filename: safeName, content: bytesToBase64(bytes) }],
  }

  const emailResult = await Promise.allSettled([
    fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(emailPayload),
      signal: AbortSignal.timeout(20000),
    }).then((response) => ({ ok: response.ok })),
  ])

  const emailOk = emailResult[0].status === 'fulfilled' && emailResult[0].value.ok
  if (!emailOk) {
    console.error('Engineer request email delivery failed:', { requestId, email: emailResult[0].status })
    await env.DB.prepare('UPDATE engineer_requests SET delivery_status = ?1, updated_at = ?2 WHERE id = ?3')
      .bind('failed', new Date().toISOString(), requestId).run().catch(() => {})
    return jsonResponse({ ok: false, code: 'EMAIL_DELIVERY_FAILED', message: 'درخواست در سامانه ذخیره شد، اما ارسال ایمیل انجام نشد. دفتر می‌تواند آن را از پنل مدیریت پیگیری کند.' }, 502)
  }

  await env.DB.prepare('UPDATE engineer_requests SET delivery_status = ?1, updated_at = ?2 WHERE id = ?3')
    .bind('sent', new Date().toISOString(), requestId).run()

  return jsonResponse({
    ok: true,
    requestId,
    delivery: { email: true, stored: Boolean(fileKey) },
    message: 'درخواست شما با موفقیت به ایمیل دفتر ارسال شد. برای گفت‌وگوی مستقیم می‌توانید از واتساپ استفاده کنید.',
  })
}
