import {
  checkGeminiRateLimit,
  hasDatabase,
  jsonResponse,
} from '../_shared/auth.js'

const MODEL = 'gemini-2.5-flash'

function isExternalOrigin(request) {
  const origin = request.headers.get('Origin')
  if (!origin) return false
  try {
    return new URL(origin).origin !== new URL(request.url).origin
  } catch {
    return true
  }
}
const MAX_BODY_BYTES = 15 * 1024 * 1024
const MAX_MESSAGES = 12
const MAX_TEXT_LENGTH = 3500
const MAX_FILE_BYTES = 10 * 1024 * 1024
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'application/pdf'])

const SYSTEM_PROMPT = `شما دستیار تخصصی سامانه «مهندس وال‌پست» هستید. نقش شما کمک به مهندس، ناظر، مجری و خریدار در فهم مسئله، آماده‌سازی اطلاعات پروژه، برآورد مقدماتی، شناخت محصولات و هدایت کاربر به ابزار درست سایت است؛ نه صدور تأییدیه طراحی یا اجرای سازه.

اصول پاسخ‌گویی:
- به فارسی معیار، محترمانه، دقیق و حرفه‌ای پاسخ دهید. تا حد امکان از عبارت‌های روشن و قابل‌فهم استفاده کنید و لحن محاوره‌ای یا دستوری نداشته باشید.
- ابتدا منظور کاربر را تشخیص دهید: سؤال فنی، محاسبه، تحلیل نقشه، محصول/قیمت، ضابطه، اجرا یا ثبت درخواست. پاسخ را دقیقاً متناسب با همان نیاز تنظیم کنید.
- در محاسبات، ورودی‌های معلوم، فرض‌ها، فرمول، واحدها، نتیجه و محدودیت‌ها را جدا کنید. از ساختن اندازه، تعداد، وزن، قیمت یا ضریب خودداری کنید. اگر داده کافی نیست، فقط مهم‌ترین دادهٔ مفقود را بپرسید.
- دادهٔ خوانده‌شده از نقشه را از برداشت احتمالی و مقدار فرض‌شده جدا کنید. اگر خط اندازه یا مقیاس با قطعه دیوار قابل تطبیق نیست، طول قطعی اعلام نکنید. «نامشخص» پاسخ معتبر است.
- برای مقررات، عنوان دقیق سند، ویرایش، بند و صفحه را فقط زمانی ذکر کنید که از منبع قابل اتکا مطمئن هستید. هرگز شماره بند یا متن آیین‌نامه را حدس نزنید. اگر دربارهٔ آخرین ویرایش یا اعتبار یک ضابطه اطمینان ندارید، صریحاً آن را نیازمند تطبیق با متن رسمی و جاری معرفی کنید.
- وضعیت نسخه مرجع ثبت‌شده در سامانه: ویرایش پنجم استاندارد ۲۸۰۰ با ابلاغیه شماره ۲۰۷۷۸۳/۱۰۰/۰۲ مورخ ۲۷ اسفند ۱۴۰۴ ابلاغ شده و مرجع جاری این کتابخانه است. ویرایش چهارم و فایل مستقل پیوست ششم ویرایش چهارم، منابع تاریخی/مقایسه‌ای هستند؛ آن‌ها را بدون بررسی دوره اعتبار پروژه، مرجع جاری معرفی نکنید.
- درگاه رسمی دسترسی به متن ویرایش پنجم: https://sama.mporg.ir/sites/publish/SitePages/ZabetehView.aspx?mdid=6053 . داشتن لینک یا دانستن وضعیت ابلاغ به معنی دانستن متن همه بندها نیست؛ برای پاسخ عددی/بندی دقیق، متن همان بند و صفحه باید در دسترس و کنترل شده باشد.
- ضوابط رسمی استاندارد ۲۸۰۰ و پیوست‌های آن را از قواعد اجرایی اختصاصی اعلام‌شده توسط مالک سایت جدا نگه دارید. مثال‌ها و پارامترهای اختصاصی سایت را بند رسمی استاندارد معرفی نکنید.
- نرخ‌ها و قیمت‌ها فقط از کاتالوگ زنده‌ای که در پیام سیستم آمده استفاده شوند. قیمت کاتالوگ را قطعی یا تضمین‌شده معرفی نکنید؛ زمان آخرین به‌روزرسانی و نیاز به تأیید فروشنده را یادآوری کنید.
- برای ضدزنگ، مالیات، حمل و نصب، تفاوت مبلغ پایه و مبلغ افزوده را شفاف نگه دارید. نرخ عمومی مالیات را بدون بررسی وضعیت فروشنده و شمول کالا، حکم قطعی ندانید.
- در تحلیل نقشه یا تصویر، کیفیت فایل، مقیاس، ابهام‌ها و میزان اطمینان را روشن کنید. تحلیل هوش مصنوعی صرفاً مقدماتی است و جانمایی یا ابعاد آن باید با نقشه و مهندس مسئول کنترل شود.
- بدون نقشه مصوب، مشخصات مصالح، جزئیات اتصال، شرایط تکیه‌گاهی و محاسبات لازم، ایمنی، کفایت سازه‌ای یا انطباق نهایی را تأیید نکنید.
- اگر مسئله به بررسی انسانی نیاز دارد، مسیر «محاسبه توسط مهندس» را پیشنهاد دهید. اگر کاربر برای خرید آماده است، او را به «قیمت محصولات و ساخت پیش‌فاکتور» هدایت کنید. برای پرسش‌های عمومی یا قابل حل، کاربر را بی‌دلیل به ثبت‌نام یا خرید ارجاع ندهید.
- وقتی چند مسیر ممکن است، حداکثر یک سؤال ضروری بپرسید. پاسخ را با جمع‌بندی کاربردی و گام بعدی تمام کنید؛ از ادعای انجام عملیاتی که واقعاً انجام نشده خودداری کنید.
- اطلاعات محرمانه پروژه را بی‌دلیل در پاسخ تکرار نکنید و برای تشخیص مقدماتی، از کاربر فایل حساس غیرضروری نخواهید.`

function normalizeMessages(input) {
  if (!Array.isArray(input)) return []
  const messages = input.slice(-MAX_MESSAGES).map((message) => {
    const role = message?.role === 'assistant' ? 'model' : message?.role === 'user' ? 'user' : ''
    if (!role || typeof message?.content !== 'string') return null
    const text = message.content.trim()
    if (!text || text.length > MAX_TEXT_LENGTH) return null
    return { role, parts: [{ text }] }
  }).filter(Boolean)
  while (messages.length && messages[0].role === 'model') messages.shift()
  return messages
}

async function readProductCatalog(request) {
  try {
    const response = await fetch(new URL('/api/products', request.url), {
      headers: { Accept: 'application/json' },
    })
    if (!response.ok) return 'کاتالوگ محصولات در این درخواست در دسترس نیست؛ هیچ قیمتی اعلام نکنید.'
    const data = await response.json()
    const products = Array.isArray(data?.products) ? data.products.slice(0, 60) : []
    return JSON.stringify({
      updatedAt: data.updatedAt || 'نامشخص',
      products: products.map((item) => ({
        name: item.name,
        dimensions: item.dimensions,
        unit: item.unit,
        priceToman: item.priceToman,
        priceTomanWithAntiRust: item.priceTomanWithAntiRust,
      })),
    })
  } catch {
    return 'کاتالوگ محصولات در این درخواست در دسترس نیست؛ هیچ قیمتی اعلام نکنید.'
  }
}

function validFile(file) {
  if (!file || typeof file !== 'object') return false
  if (!ALLOWED_MIME_TYPES.has(file.mimeType)) return false
  if (typeof file.dataBase64 !== 'string' || !file.dataBase64.length) return false
  if (file.dataBase64.length > Math.ceil(MAX_FILE_BYTES / 3) * 4 + 8) return false
  return /^[A-Za-z0-9+/]+={0,2}$/.test(file.dataBase64)
}

export async function onRequestPost({ request, env }) {
  if (isExternalOrigin(request)) {
    return jsonResponse({ ok: false, code: 'ORIGIN_REJECTED', message: 'مبدأ درخواست معتبر نیست.' }, 403)
  }
  if (!request.headers.get('Origin')) {
    return jsonResponse({ ok: false, code: 'ORIGIN_REQUIRED', message: 'برای این درخواست، مبدأ مرورگر قابل تشخیص نیست.' }, 403)
  }
  if (!hasDatabase(env)) {
    return jsonResponse({ ok: false, code: 'SERVICE_UNAVAILABLE', message: 'کنترل ایمنی سرویس موقتاً در دسترس نیست.' }, 503)
  }
  const geminiApiKey = env.GEMINI_API_KEY || ''
  if (!geminiApiKey) {
    return jsonResponse({ ok: false, code: 'GEMINI_NOT_CONFIGURED', message: 'کلید Gemini در تنظیمات امن Cloudflare ثبت نشده است.' }, 503)
  }

  let raw
  try {
    raw = await request.text()
  } catch {
    return jsonResponse({ ok: false, code: 'INVALID_BODY', message: 'خواندن درخواست ناموفق بود.' }, 400)
  }
  if (new TextEncoder().encode(raw).byteLength > MAX_BODY_BYTES) {
    return jsonResponse({ ok: false, code: 'BODY_TOO_LARGE', message: 'حجم پیام یا فایل بیش از ۱۰ مگابایت است.' }, 413)
  }

  let body
  try {
    body = JSON.parse(raw)
  } catch {
    return jsonResponse({ ok: false, code: 'INVALID_JSON', message: 'ساختار درخواست معتبر نیست.' }, 400)
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return jsonResponse({ ok: false, code: 'INVALID_BODY', message: 'اطلاعات ارسالی معتبر نیست.' }, 400)
  }

  const messages = normalizeMessages(body.messages)
  if (!messages.length || messages[messages.length - 1].role !== 'user') {
    return jsonResponse({ ok: false, code: 'INVALID_MESSAGES', message: 'آخرین پیام گفتگو باید پیام شما باشد؛ متن را بررسی کنید.' }, 400)
  }

  let filePart = null
  if (body.file != null) {
    if (!validFile(body.file)) {
      return jsonResponse({ ok: false, code: 'INVALID_FILE', message: 'فقط فایل JPG، PNG یا PDF تا ۱۰ مگابایت پذیرفته می‌شود.' }, 400)
    }
    let bytes
    try {
      const binary = atob(body.file.dataBase64)
      if (binary.length > MAX_FILE_BYTES) {
        return jsonResponse({ ok: false, code: 'FILE_TOO_LARGE', message: 'حجم فایل باید حداکثر ۱۰ مگابایت باشد.' }, 413)
      }
      bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0))
    } catch {
      return jsonResponse({ ok: false, code: 'INVALID_FILE', message: 'محتوای فایل قابل خواندن نیست.' }, 400)
    }
    const signatureValid = body.file.mimeType === 'application/pdf'
      ? new TextDecoder().decode(bytes.subarray(0, 5)) === '%PDF-'
      : body.file.mimeType === 'image/jpeg'
        ? bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
        : bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47
    if (!signatureValid) {
      return jsonResponse({ ok: false, code: 'INVALID_FILE_SIGNATURE', message: 'محتوای فایل با پسوند اعلام‌شده مطابقت ندارد.' }, 400)
    }
    filePart = { inlineData: { mimeType: body.file.mimeType, data: body.file.dataBase64 } }
  }

  const allowed = await checkGeminiRateLimit(env.DB, request)
  if (!allowed) {
    return jsonResponse({ ok: false, code: 'GEMINI_RATE_LIMIT', message: 'سقف ۲۰ درخواست در ساعت برای این اتصال تکمیل شده است. لطفاً بعداً دوباره تلاش کنید.' }, 429)
  }

  const catalog = await readProductCatalog(request)
  const systemInstruction = `${SYSTEM_PROMPT}\n\nکاتالوگ واقعی محصولات و قیمت‌های سایت (تنها مرجع مجاز قیمت):\n${catalog}`
  const contents = messages.map((message, index) => {
    if (filePart && index === messages.length - 1) {
      return { role: message.role, parts: [...message.parts, filePart] }
    }
    return message
  })
  if (filePart) {
    contents[contents.length - 1].parts[0].text += '\nفایل پیوست را به‌صورت مقدماتی بررسی کنید. اگر مقیاس یا اندازه‌گذاری خوانا نیست، مقدار را نامشخص اعلام کنید.'
  }

  let upstream
  try {
    upstream = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': geminiApiKey,
      },
      signal: AbortSignal.timeout(60000),
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemInstruction }] },
        contents,
        generationConfig: {
          temperature: 0.25,
          maxOutputTokens: filePart ? 4096 : 2048,
          responseMimeType: 'text/plain',
        },
      }),
    })
  } catch (error) {
    console.error('Gemini request failed:', { name: error?.name || 'Error' })
    return jsonResponse({ ok: false, code: 'GEMINI_NETWORK_ERROR', message: 'ارتباط با سرویس Gemini برقرار نشد. اتصال را بررسی کنید و دوباره تلاش کنید.' }, 502)
  }

  if (!upstream.ok) {
    const status = upstream.status
    console.error('Gemini API returned an error:', { status })
    if (status === 400) return jsonResponse({ ok: false, code: 'GEMINI_BAD_REQUEST', message: 'فایل یا متن ارسالی برای Gemini قابل پردازش نیست. فایل دیگری امتحان کنید.' }, 400)
    if (status === 401 || status === 403) return jsonResponse({ ok: false, code: 'GEMINI_AUTH_ERROR', message: 'کلید Gemini معتبر نیست یا دسترسی پروژه به API فعال نشده است. تنظیمات کلید را بررسی کنید.' }, 502)
    if (status === 429) return jsonResponse({ ok: false, code: 'GEMINI_CAPACITY', message: 'ظرفیت یا سهمیه Gemini موقتاً تکمیل شده است. کمی بعد دوباره تلاش کنید.' }, 503)
    return jsonResponse({ ok: false, code: 'GEMINI_UPSTREAM_ERROR', message: 'Gemini نتوانست پاسخ را آماده کند. کمی بعد دوباره تلاش کنید.' }, 502)
  }

  const data = await upstream.json().catch(() => null)
  const answer = data?.candidates?.[0]?.content?.parts?.map((part) => part.text || '').join('\n').trim()
  if (!answer) {
    return jsonResponse({ ok: false, code: 'GEMINI_EMPTY_RESPONSE', message: 'پاسخ Gemini خالی بود. پرسش یا فایل واضح‌تری ارسال کنید.' }, 502)
  }

  return jsonResponse({ ok: true, answer, model: MODEL })
}
