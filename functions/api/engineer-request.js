import {
  checkEngineerRequestRateLimit,
  hasDatabase,
  isSameOrigin,
  isValidIranianMobile,
  jsonResponse,
  normalizeIranianMobile,
} from '../_shared/auth.js'

const MAX_FILE_BYTES = 10 * 1024 * 1024
const ALLOWED_TYPES = new Set(['application/pdf', 'image/jpeg', 'image/png'])

function validFile(bytes, mimeType) {
  if (!(bytes instanceof Uint8Array) || !bytes.length || bytes.length > MAX_FILE_BYTES) return false
  if (mimeType === 'application/pdf') return new TextDecoder().decode(bytes.subarray(0, 5)) === '%PDF-'
  if (mimeType === 'image/jpeg') return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
  if (mimeType === 'image/png') return [0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a].every((value, index) => bytes[index] === value)
  return false
}

function toBase64(bytes) {
  let binary = ''
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000))
  }
  return btoa(binary)
}

async function sendTelegram(env, text, file) {
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) {
    return { ok: false, reason: 'تنظیمات ربات تلگرام کامل نیست.' }
  }
  const form = new FormData()
  form.set('chat_id', env.TELEGRAM_CHAT_ID)
  form.set('caption', text.slice(0, 1000))
  form.set('document', new Blob([file.bytes], { type: file.mimeType }), file.name)
  const response = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendDocument`, {
    method: 'POST',
    body: form,
  })
  const data = await response.json().catch(() => ({}))
  return { ok: response.ok && data.ok === true, reason: response.ok ? '' : 'ارسال به تلگرام انجام نشد.' }
}

async function sendEmail(env, text, file) {
  if (!env.RESEND_API_KEY || !env.ENGINEER_REQUEST_TO || !env.ENGINEER_REQUEST_FROM) {
    return { ok: false, reason: 'تنظیمات ایمیل درخواست مهندس کامل نیست.' }
  }
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: env.ENGINEER_REQUEST_FROM,
      to: [env.ENGINEER_REQUEST_TO],
      subject: 'درخواست بررسی مهندس وال‌پست',
      text,
      attachments: [{ filename: file.name, content: toBase64(file.bytes) }],
    }),
  })
  const data = await response.json().catch(() => ({}))
  return { ok: response.ok, reason: response.ok ? '' : 'ارسال ایمیل انجام نشد.' }
}

export async function onRequestPost({ request, env }) {
  if (!isSameOrigin(request)) return jsonResponse({ ok: false, code: 'ORIGIN_REJECTED', message: 'مبدأ درخواست معتبر نیست.' }, 403)
  if (!hasDatabase(env)) return jsonResponse({ ok: false, code: 'DATABASE_UNAVAILABLE', message: 'ثبت امن درخواست موقتاً در دسترس نیست.' }, 503)

  const allowed = await checkEngineerRequestRateLimit(env.DB, request)
  if (!allowed) return jsonResponse({ ok: false, code: 'RATE_LIMIT', message: 'تعداد درخواست‌های ثبت‌شده از این اتصال زیاد است. یک ساعت دیگر دوباره تلاش کنید.' }, 429)

  let form
  try { form = await request.formData() } catch {
    return jsonResponse({ ok: false, code: 'INVALID_FORM', message: 'خواندن فرم و فایل ناموفق بود. دوباره تلاش کنید.' }, 400)
  }

  const name = String(form.get('name') || '').trim().slice(0, 100)
  const phone = normalizeIranianMobile(form.get('phone'))
  const city = String(form.get('city') || '').trim().slice(0, 100)
  const notes = String(form.get('notes') || '').trim().slice(0, 1500)
  const upload = form.get('file')

  if (!name || !city || !isValidIranianMobile(phone)) {
    return jsonResponse({ ok: false, code: 'INVALID_CONTACT', message: 'نام، شهر و شماره همراه معتبر با قالب ۰۹xxxxxxxxx را وارد کنید.' }, 400)
  }
  if (!(upload instanceof File) || !upload.size || upload.size > MAX_FILE_BYTES) {
    return jsonResponse({ ok: false, code: 'INVALID_FILE', message: 'یک فایل PDF، JPG یا PNG با حجم حداکثر ۱۰ مگابایت انتخاب کنید.' }, 400)
  }
  if (!ALLOWED_TYPES.has(upload.type)) {
    return jsonResponse({ ok: false, code: 'INVALID_FILE_TYPE', message: 'فقط فایل PDF، JPG یا PNG پذیرفته می‌شود.' }, 400)
  }

  const bytes = new Uint8Array(await upload.arrayBuffer())
  if (!validFile(bytes, upload.type)) {
    return jsonResponse({ ok: false, code: 'INVALID_FILE_SIGNATURE', message: 'محتوای فایل با فرمت اعلام‌شده مطابقت ندارد.' }, 400)
  }

  const summary = [
    'درخواست بررسی مهندس وال‌پست',
    `نام: ${name}`,
    `موبایل: ${phone}`,
    `شهر: ${city}`,
    `فایل: ${upload.name}`,
    `توضیحات: ${notes || 'ندارد'}`,
  ].join('\n')

  const [telegram, email] = await Promise.all([
    sendTelegram(env, summary, { bytes, mimeType: upload.type, name: upload.name })
      .catch(() => ({ ok: false, reason: 'ارتباط با تلگرام برقرار نشد.' })),
    sendEmail(env, summary, { bytes, mimeType: upload.type, name: upload.name })
      .catch(() => ({ ok: false, reason: 'ارتباط با سرویس ایمیل برقرار نشد.' })),
  ])

  if (!telegram.ok && !email.ok) {
    return jsonResponse({
      ok: false,
      code: 'DELIVERY_FAILED',
      message: 'درخواست ارسال نشد؛ تنظیمات تلگرام و ایمیل هنوز کامل نیست یا سرویس‌ها پاسخ ندادند.',
      delivery: { telegram: false, email: false },
    }, 503)
  }

  return jsonResponse({
    ok: true,
    message: telegram.ok && email.ok
      ? 'درخواست و فایل نقشه با موفقیت به تلگرام و ایمیل ارسال شد.'
      : 'درخواست ارسال شد، اما فقط یکی از دو مسیر تلگرام یا ایمیل موفق بود.',
    delivery: { telegram: telegram.ok, email: email.ok },
  })
}
