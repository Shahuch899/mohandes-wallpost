import { checkEngineerRequestRateLimit, hasDatabase, isSameOrigin, jsonResponse, normalizeIranianMobile } from '../_shared/auth.js'

const MAX_FILE_BYTES = 10 * 1024 * 1024
const ALLOWED_TYPES = new Set(['application/pdf', 'image/jpeg', 'image/png'])

function validPhone(value) {
  return /^09\d{9}$/.test(normalizeIranianMobile(value))
}

function fileSignatureValid(bytes, type) {
  if (type === 'application/pdf') return new TextDecoder().decode(bytes.subarray(0, 5)) === '%PDF-'
  if (type === 'image/jpeg') return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
  return bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 &&
    bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a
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

  const required = ['RESEND_API_KEY', 'RESEND_FROM_EMAIL', 'ENGINEER_REQUEST_EMAIL']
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
  if (!ALLOWED_TYPES.has(file.type)) return jsonResponse({ ok: false, message: 'فقط فایل PDF، JPG یا PNG پذیرفته می‌شود.' }, 400)
  if (file.size <= 0 || file.size > MAX_FILE_BYTES) return jsonResponse({ ok: false, message: 'حجم فایل باید حداکثر ۱۰ مگابایت باشد.' }, 413)

  const bytes = new Uint8Array(await file.arrayBuffer())
  if (!fileSignatureValid(bytes, file.type)) return jsonResponse({ ok: false, message: 'محتوای فایل با نوع اعلام‌شده مطابقت ندارد.' }, 400)
  const safeName = String(file.name || 'plan').replace(/[\r\n"]/g, '_').slice(0, 120)
  const requestId = crypto.randomUUID().slice(0, 12)
  const message = [
    'درخواست جدید بررسی وال‌پست',
    `شناسه: ${requestId}`,
    `نام: ${name}`,
    `موبایل: ${phone}`,
    `شهر: ${city}`,
    `فایل: ${safeName}`,
    `توضیحات: ${notes || 'ندارد'}`,
  ].join('\n')

  const emailPayload = {
    from: env.RESEND_FROM_EMAIL,
    to: [env.ENGINEER_REQUEST_EMAIL],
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
    return jsonResponse({ ok: false, code: 'EMAIL_DELIVERY_FAILED', message: 'ارسال ایمیل درخواست انجام نشد. لطفاً کمی بعد دوباره تلاش کنید.' }, 502)
  }

  return jsonResponse({
    ok: true,
    requestId,
    delivery: { email: true },
    message: 'درخواست شما با موفقیت به ایمیل دفتر ارسال شد. برای گفت‌وگوی مستقیم می‌توانید از واتساپ استفاده کنید.',
  })
}
