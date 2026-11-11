import {
  checkGeminiRateLimit,
  hasDatabase,
  isSameOrigin,
  jsonResponse,
} from '../_shared/auth.js'

const MODEL = 'gemini-2.5-flash'
const MAX_BODY_BYTES = 14 * 1024 * 1024
const MAX_FILE_BYTES = 10 * 1024 * 1024
const MAX_MESSAGES = 12
const MAX_TEXT_LENGTH = 3500
const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'application/pdf'])

const SYSTEM_PROMPT = `کارشناس وال‌پست طبق پیوست ششم استاندارد ۲۸۰۰ و مبحث ششم مقررات ملی ساختمان. اگر مطمئن نیستی بگو و کاربر را به مهندس ارجاع بده.
با فارسی محترمانه، روشن و حرفه‌ای پاسخ بده. بین الزام رسمی، برداشت اولیه و پیشنهاد اجرایی تفاوت بگذار. هیچ‌گاه بدون اطلاعات کافی ایمنی، کفایت طراحی یا انطباق قطعی را تأیید نکن. شماره بند، نقل‌قول آیین‌نامه، ابعاد، تعداد، وزن و قیمت نساز. قیمت‌ها را فقط از کاتالوگ پیوست‌شده بخوان؛ اگر محصول یا قیمت در فهرست نیست، صریحاً بگو قیمت موجود نیست. قیمت‌ها را قطعی و تضمینی معرفی نکن. تحلیل نقشه و تصویر صرفاً تخمینی است و باید توسط مهندس مسئول کنترل شود. اگر کیفیت نقشه، مقیاس یا اندازه‌گذاری کافی نیست، موارد نامشخص را فهرست کن و از حدس‌زدن خودداری کن.`

function normalizeMessages(value) {
  if (!Array.isArray(value)) return []
  return value.slice(-MAX_MESSAGES).map((message) => {
    const role = message?.role === 'assistant' ? 'model' : message?.role === 'user' ? 'user' : ''
    if (!role || typeof message?.content !== 'string') return null
    const text = message.content.trim()
    if (!text || text.length > MAX_TEXT_LENGTH) return null
    return { role, parts: [{ text }] }
  }).filter(Boolean)
}

function validateFile(bytes, mimeType) {
  if (!(bytes instanceof Uint8Array) || !bytes.length || bytes.length > MAX_FILE_BYTES) return false
  if (mimeType === 'application/pdf') return new TextDecoder().decode(bytes.subarray(0, 5)) === '%PDF-'
  if (mimeType === 'image/jpeg') return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
  if (mimeType === 'image/png') return [0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a].every((v, i) => bytes[i] === v)
  return false
}

function bytesToBase64(bytes) {
  let binary = ''
  const chunkSize = 0x8000
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize))
  }
  return btoa(binary)
}

async function loadProductContext(request) {
  try {
    const response = await fetch(new URL('/api/products', request.url), { headers: { Accept: 'application/json' } })
    if (!response.ok) return 'کاتالوگ قیمت فعلاً در دسترس نیست؛ هیچ قیمت عددی اعلام نکن و کاربر را به صفحه محصولات ارجاع بده.'
    const data = await response.json()
    const products = Array.isArray(data.products) ? data.products : []
    return JSON.stringify({
      updatedAt: data.updatedAt || 'نامشخص',
      currency: 'تومان',
      products: products.map((product) => ({
        name: product.name,
        dimensions: product.dimensions,
        unit: product.unit,
        priceToman: product.priceToman,
        priceTomanWithAntiRust: product.priceTomanWithAntiRust,
      })),
    })
  } catch {
    return 'کاتالوگ قیمت فعلاً در دسترس نیست؛ هیچ قیمت عددی اعلام نکن.'
  }
}

export async function onRequestPost({ request, env }) {
  if (!isSameOrigin(request)) return jsonResponse({ ok: false, code: 'ORIGIN_REJECTED', message: 'مبدأ درخواست معتبر نیست.' }, 403)
  if (!env?.GEMINI_API_KEY) return jsonResponse({ ok: false, code: 'GEMINI_KEY_MISSING', message: 'کلید Gemini در تنظیمات امن Cloudflare ثبت نشده است.' }, 503)
  if (!hasDatabase(env)) return jsonResponse({ ok: false, code: 'DATABASE_UNAVAILABLE', message: 'پایگاه داده برای کنترل تعداد درخواست‌ها در دسترس نیست.' }, 503)

  let raw
  try { raw = await request.text() } catch {
    return jsonResponse({ ok: false, code: 'INVALID_BODY', message: 'خواندن اطلاعات ارسالی ناموفق بود.' }, 400)
  }
  if (new TextEncoder().encode(raw).byteLength > MAX_BODY_BYTES) {
    return jsonResponse({ ok: false, code: 'BODY_TOO_LARGE', message: 'حجم درخواست بیش از ۱۰ مگابایت به‌علاوه اطلاعات گفتگو است.' }, 413)
  }

  let body
  try { body = JSON.parse(raw) } catch {
    return jsonResponse({ ok: false, code: 'INVALID_JSON', message: 'ساختار اطلاعات ارسالی معتبر نیست.' }, 400)
  }
  const contents = normalizeMessages(body?.messages)
  if (!contents.length || contents[contents.length - 1].role !== 'user') {
    return jsonResponse({ ok: false, code: 'INVALID_MESSAGES', message: 'گفتگو معتبر نیست؛ آخرین پیام باید پیام شما باشد.' }, 400)
  }

  let filePart = null
  if (body.file != null) {
    const mimeType = String(body.file.mimeType || '')
    const fileName = String(body.file.name || 'plan').slice(0, 160)
    const data = String(body.file.data || '')
    if (!ALLOWED_TYPES.has(mimeType) || !data.startsWith('data:') || data.length > 14 * 1024 * 1024) {
      return jsonResponse({ ok: false, code: 'INVALID_FILE', message: 'فقط فایل PDF، JPG یا PNG تا ۱۰ مگابایت پذیرفته می‌شود.' }, 400)
    }
    const encoded = data.slice(data.indexOf(',') + 1)
    let bytes
    try {
      const binary = atob(encoded)
      bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0))
    } catch {
      return jsonResponse({ ok: false, code: 'INVALID_FILE', message: 'خواندن فایل بارگذاری‌شده ناموفق بود.' }, 400)
    }
    if (!validateFile(bytes, mimeType)) {
      return jsonResponse({ ok: false, code: 'INVALID_FILE_SIGNATURE', message: 'محتوای فایل معتبر نیست یا حجم آن بیش از ۱۰ مگابایت است.' }, 400)
    }
    filePart = { inline_data: { mime_type: mimeType, data: bytesToBase64(bytes) } }
    const last = contents[contents.length - 1]
    last.parts.push({ text: `فایل پیوست‌شده: ${fileName}. آن را فقط به‌صورت بررسی مقدماتی تحلیل کن و داده ناخوانا را نامشخص اعلام کن.` }, filePart)
  }

  const allowed = await checkGeminiRateLimit(env.DB, request)
  if (!allowed) return jsonResponse({ ok: false, code: 'RATE_LIMIT', message: 'سهمیه ۲۰ درخواست در هر ساعت برای این اتصال تکمیل شده است. لطفاً بعداً دوباره تلاش کنید.' }, 429)

  const catalog = await loadProductContext(request)
  const systemInstruction = {
    parts: [{ text: `${SYSTEM_PROMPT}\n\nفهرست قیمت معتبر سایت (منبع یگانه قیمت‌ها):\n${catalog}` }],
  }

  let upstream
  try {
    upstream = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': env.GEMINI_API_KEY,
      },
      body: JSON.stringify({
        systemInstruction,
        contents,
        generationConfig: { temperature: 0.25, maxOutputTokens: 1400 },
      }),
    })
  } catch (error) {
    console.error('Gemini network error', { name: error?.name || 'Error' })
    return jsonResponse({ ok: false, code: 'GEMINI_NETWORK_ERROR', message: 'ارتباط با سرویس Gemini برقرار نشد. کمی بعد دوباره تلاش کنید.' }, 503)
  }

  const result = await upstream.json().catch(() => ({}))
  if (!upstream.ok) {
    console.error('Gemini API error', { status: upstream.status, statusText: upstream.statusText })
    const status = upstream.status === 429 ? 429 : upstream.status === 400 ? 400 : 503
    const message = upstream.status === 429
      ? 'سهمیه یا محدودیت سرویس Gemini فعلاً اجازه پاسخ نمی‌دهد. کمی بعد دوباره تلاش کنید.'
      : upstream.status === 400
        ? 'فایل یا پیام ارسالی توسط Gemini پذیرفته نشد؛ فرمت و حجم فایل را بررسی کنید.'
        : 'سرویس Gemini موقتاً در دسترس نیست. تنظیمات API و وضعیت سرویس را بررسی کنید.'
    return jsonResponse({ ok: false, code: 'GEMINI_UPSTREAM_ERROR', message }, status)
  }

  const answer = (result.candidates?.[0]?.content?.parts || [])
    .map((part) => typeof part.text === 'string' ? part.text : '')
    .filter(Boolean)
    .join('\n')
    .trim()
  if (!answer) return jsonResponse({ ok: false, code: 'EMPTY_GEMINI_RESPONSE', message: 'پاسخ Gemini خالی بود. پرسش را کوتاه‌تر و دوباره ارسال کنید.' }, 502)

  return jsonResponse({ ok: true, answer, model: MODEL, usage: result.usageMetadata || null })
}
