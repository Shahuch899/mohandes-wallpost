import {
  checkAnalysisRateLimit,
  currentUser,
  hasDatabase,
  isSameOrigin,
  jsonResponse,
} from '../_shared/auth.js'

const MAX_FILE_BYTES = 15 * 1024 * 1024
const MAX_JSON_BYTES = 22 * 1024 * 1024
const ALLOWED_TYPES = new Set(['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])

function validateFileBytes(bytes, mimeType) {
  if (!(bytes instanceof Uint8Array) || bytes.length === 0 || bytes.length > MAX_FILE_BYTES) return 'حجم یا محتوای فایل معتبر نیست.'
  const startsWith = (...signature) => signature.every((byte, index) => bytes[index] === byte)
  let valid = false
  if (mimeType === 'application/pdf') valid = new TextDecoder().decode(bytes.subarray(0, 5)) === '%PDF-'
  if (mimeType === 'image/jpeg') valid = startsWith(0xff, 0xd8, 0xff)
  if (mimeType === 'image/png') valid = startsWith(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)
  if (mimeType === 'image/webp') {
    valid = new TextDecoder().decode(bytes.subarray(0, 4)) === 'RIFF' &&
      new TextDecoder().decode(bytes.subarray(8, 12)) === 'WEBP'
  }
  if (!valid) return 'محتوای فایل با نوع اعلام‌شده مطابقت ندارد.'
  if (mimeType === 'application/pdf') {
    const pdfText = new TextDecoder('latin1').decode(bytes)
    const pageCount = (pdfText.match(/\/Type\s*\/Page\b/g) || []).length
    if (pageCount > 20) return 'فایل PDF نباید بیش از ۲۰ صفحه داشته باشد.'
  }
  return ''
}

function extractOutputText(data) {
  if (typeof data?.output_text === 'string') return data.output_text
  const pieces = []
  for (const item of data?.output || []) {
    for (const part of item.content || []) {
      if (part.type === 'output_text' && typeof part.text === 'string') pieces.push(part.text)
    }
  }
  return pieces.join('\n')
}

function parseAnalysis(text) {
  const cleaned = text.trim().replace(/^\u0060\u0060\u0060(?:json)?\s*/i, '').replace(/\s*\u0060\u0060\u0060$/, '')
  const result = JSON.parse(cleaned)
  if (!result || typeof result !== 'object' || Array.isArray(result)) throw new Error('Invalid analysis')
  if (!Array.isArray(result.entities)) result.entities = []
  if (!Array.isArray(result.uncertainties)) result.uncertainties = []
  return result
}

export async function onRequestPost({ request, env }) {
  const requestId = crypto.randomUUID().slice(0, 8)
  if (!isSameOrigin(request)) {
    return jsonResponse({ ok: false, message: 'مبدأ درخواست معتبر نیست.' }, 403)
  }
  if (!hasDatabase(env)) {
    console.error('Analysis unavailable: D1 binding is missing.', { requestId })
    return jsonResponse({ ok: false, code: 'ANALYSIS_UNAVAILABLE', message: 'در حال حاضر امکان تحلیل نقشه وجود ندارد. لطفاً کمی بعد تلاش کنید یا درخواست بررسی توسط مهندس را ثبت کنید.', reference: requestId }, 503)
  }
  const user = await currentUser(request, env)
  const analysisAllowed = await checkAnalysisRateLimit(env.DB, request, user)
  if (!analysisAllowed) {
    return jsonResponse({ ok: false, code: 'ANALYSIS_RATE_LIMIT', message: 'سقف درخواست تحلیل برای امروز یا این ساعت تکمیل شده است. لطفاً بعداً تلاش کنید یا درخواست بررسی توسط مهندس را ثبت کنید.' }, 429)
  }
  // BeatAPI is the configured OpenAI-compatible provider for this project.
  // Accept the preferred BEATAPI_API_KEY name and the older OPENAI_API_KEY
  // name so existing Cloudflare secrets do not have to be replaced immediately.
  const apiKey = env.BEATAPI_API_KEY || env.OPENAI_API_KEY
  if (!apiKey) {
    console.error('Analysis provider is not configured.', { requestId })
    return jsonResponse({ ok: false, code: 'ANALYSIS_UNAVAILABLE', message: 'در حال حاضر امکان تحلیل نقشه وجود ندارد. لطفاً کمی بعد تلاش کنید یا درخواست بررسی توسط مهندس را ثبت کنید.', reference: requestId }, 503)
  }

  let turnstileToken = ''
  let fileName = ''
  let fileType = ''
  let base64 = ''
  let drawingType = 'تشخیص خودکار'
  let notes = ''
  let project = {}
  let wallHeight = 3
  let exteriorWallThicknessCm = 15
  let interiorWallThicknessCm = 10
  const requestType = request.headers.get('content-type') || ''

  if (requestType.includes('multipart/form-data')) {
    let form
    try {
      form = await request.formData()
    } catch {
      return jsonResponse({ ok: false, message: 'بارگذاری فایل کامل نشد. اتصال اینترنت را بررسی کن و دوباره تلاش کن.' }, 400)
    }
    turnstileToken = String(form.get('turnstileToken') || '')
    const uploadedFile = form.get('file')
    if (!uploadedFile || typeof uploadedFile.arrayBuffer !== 'function') {
      return jsonResponse({ ok: false, message: 'فایل نقشه به درخواست نرسیده است؛ دوباره فایل را انتخاب کن.' }, 400)
    }
    fileName = String(uploadedFile.name || 'plan')
    fileType = String(uploadedFile.type || '')
    if (!ALLOWED_TYPES.has(fileType)) {
      return jsonResponse({ ok: false, message: 'فقط PDF، JPG، PNG یا WebP قابل قبول است.' }, 400)
    }
    if (uploadedFile.size > MAX_FILE_BYTES) {
      return jsonResponse({ ok: false, message: 'حجم فایل باید حداکثر ۱۵ مگابایت باشد.' }, 413)
    }
    try {
      const bytes = new Uint8Array(await uploadedFile.arrayBuffer())
      const fileError = validateFileBytes(bytes, fileType)
      if (fileError) return jsonResponse({ ok: false, message: fileError }, 400)
      let binary = ''
      const chunkSize = 0x8000
      for (let offset = 0; offset < bytes.length; offset += chunkSize) {
        binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize))
      }
      base64 = btoa(binary)
    } catch (error) {
      console.error('Could not encode uploaded plan:', error)
      return jsonResponse({ ok: false, message: 'خواندن فایل نقشه ناموفق بود. دوباره فایل را انتخاب کن.' }, 400)
    }
    drawingType = String(form.get('drawingType') || 'تشخیص خودکار').slice(0, 100)
    notes = String(form.get('notes') || '').slice(0, 3000)
    wallHeight = Number(form.get('wallHeight') || 3)
    exteriorWallThicknessCm = Number(form.get('exteriorWallThicknessCm') || 15)
    interiorWallThicknessCm = Number(form.get('interiorWallThicknessCm') || 10)
    project = {
      name: String(form.get('projectName') || 'محاسبه سریع مشتری').slice(0, 200),
      city: String(form.get('city') || '').slice(0, 100),
      buildingType: String(form.get('buildingType') || 'نامشخص').slice(0, 100),
      floors: String(form.get('floors') || '1').slice(0, 10),
    }
  } else {
    let raw
    try {
      raw = await request.text()
      if (new TextEncoder().encode(raw).byteLength > MAX_JSON_BYTES) {
        return jsonResponse({ ok: false, message: 'حجم فایل برای تحلیل بیش از حد مجاز است.' }, 413)
      }
    } catch {
      return jsonResponse({ ok: false, message: 'خواندن درخواست ناموفق بود.' }, 400)
    }

    let body
    try {
      body = JSON.parse(raw)
    } catch {
      return jsonResponse({ ok: false, message: 'اطلاعات ارسالی معتبر نیست.' }, 400)
    }
    ;({ fileName = '', fileType = '', base64 = '', drawingType = 'تشخیص خودکار', notes = '', project = {}, wallHeight = 3, exteriorWallThicknessCm = 15, interiorWallThicknessCm = 10, turnstileToken = '' } = body || {})
  }

  if (!env.TURNSTILE_SECRET_KEY || typeof turnstileToken !== 'string' || turnstileToken.length < 10 || turnstileToken.length > 4096) {
    return jsonResponse({ ok: false, code: 'SECURITY_CHECK_REQUIRED', message: 'برای تحلیل نقشه، تأیید امنیتی در دسترس نیست. لطفاً درخواست بررسی توسط مهندس را ثبت کنید.' }, 503)
  }
  try {
    const verificationBody = new URLSearchParams({
      secret: env.TURNSTILE_SECRET_KEY,
      response: turnstileToken,
    })
    const verificationResponse = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: verificationBody,
      signal: AbortSignal.timeout(10000),
    })
    const verification = await verificationResponse.json()
    const expectedHostname = new URL(request.url).hostname
    if (!verificationResponse.ok || !verification.success || verification.hostname !== expectedHostname) {
      console.error('Turnstile verification rejected analysis request.', { requestId, hostname: verification?.hostname || '' })
      return jsonResponse({ ok: false, code: 'SECURITY_CHECK_FAILED', message: 'تأیید امنیتی انجام نشد. صفحه را تازه‌سازی کنید و دوباره تلاش کنید.' }, 403)
    }
  } catch (error) {
    console.error('Turnstile verification failed:', error, { requestId })
    return jsonResponse({ ok: false, code: 'SECURITY_CHECK_UNAVAILABLE', message: 'تأیید امنیتی موقتاً در دسترس نیست. لطفاً کمی بعد دوباره تلاش کنید.' }, 503)
  }

  if (
    typeof fileName !== 'string' || fileName.length > 255 ||
    !ALLOWED_TYPES.has(fileType) ||
    typeof base64 !== 'string' || !base64.length ||
    !/^[A-Za-z0-9+/]+={0,2}$/.test(base64) ||
    base64.length > Math.ceil(MAX_FILE_BYTES / 3) * 4 + 8
  ) {
    return jsonResponse({ ok: false, message: 'فایل ارسالی معتبر نیست؛ PDF، JPG، PNG یا WebP تا ۱۵ مگابایت پشتیبانی می‌شود.' }, 400)
  }

  let decodedBytes
  try {
    const binary = atob(base64)
    if (binary.length > MAX_FILE_BYTES) {
      return jsonResponse({ ok: false, message: 'حجم فایل باید حداکثر ۱۵ مگابایت باشد.' }, 413)
    }
    decodedBytes = Uint8Array.from(binary, (character) => character.charCodeAt(0))
  } catch {
    return jsonResponse({ ok: false, message: 'محتوای فایل ارسالی معتبر نیست.' }, 400)
  }
  const fileValidationError = validateFileBytes(decodedBytes, fileType)
  if (fileValidationError) return jsonResponse({ ok: false, message: fileValidationError }, 400)
  const fileExtension = ({ 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' })[fileType]
  fileName = `plan-${crypto.randomUUID()}.${fileExtension}`

  if (!Number.isFinite(Number(exteriorWallThicknessCm)) || Number(exteriorWallThicknessCm) < 5 || Number(exteriorWallThicknessCm) > 50 || !Number.isFinite(Number(interiorWallThicknessCm)) || Number(interiorWallThicknessCm) < 5 || Number(interiorWallThicknessCm) > 50) {
    return jsonResponse({ ok: false, message: 'ضخامت دیوارهای داخلی و خارجی باید بین ۵ تا ۵۰ سانتی‌متر باشد.' }, 400)
  }

  const mimeType = fileType
  const prompt = `تو دستیار بررسی اولیه نقشه ساختمانی برای مهندس وال‌پست هستی. فایل پیوست را صفحه‌به‌صفحه و با دقت بررسی کن. فقط اطلاعات قابل مشاهده یا قابل استنتاج با مبنای روشن را گزارش بده و هر استنتاج را از اندازه‌خوانی مستقیم جدا کن.
نوع انتخاب‌شده توسط کاربر: ${String(drawingType || 'نامشخص').slice(0, 100)}
یادداشت مهندس: ${String(notes || '').slice(0, 3000)}
پروژه: ${String(project?.name || '').slice(0, 200)}؛ شهر: ${String(project?.city || '').slice(0, 100)}؛ نوع ساختمان: ${String(project?.buildingType || '').slice(0, 100)}؛ تعداد طبقات: ${String(project?.floors || '1').slice(0, 10)}
ارتفاع طبقه اعلام‌شده: ${String(wallHeight || 3).slice(0, 10)} متر. این عدد ارتفاع خالص دیوار محسوب نمی‌شود مگر نقشه صریحاً آن را تأیید کند.\nضخامت مبنای اعلام‌شده توسط کاربر: دیوار خارجی ${String(exteriorWallThicknessCm)} سانتی‌متر؛ دیوار داخلی ${String(interiorWallThicknessCm)} سانتی‌متر. این‌ها مقادیر انتخابی برای برآوردند، نه اندازه قطعی نقشه.
روش بررسی اجباری:
1) نوع نقشه و صفحه را تعیین کن. ابتدا کادر نقشه، علائم راهنما، مقیاس عددی/گرافیکی، واحدها، شبکه‌های محوری و شناسه‌های محور (مثلاً حروف و اعداد کنار پلان) را پیدا کن. مقیاس را فقط اگر صریحاً خواناست گزارش کن؛ از متن OCR مبهم نتیجه قطعی نگیر.
2) عناصر را تفکیک کن: خطوط دیوار، ستون‌ها، درها، پنجره‌ها، بازشوها، پله، خطوط اندازه و برچسب فضاها. خط اندازه را با خود دیوار اشتباه نگیر. کیفیت فایل را هم ارزیابی کن: وضوح، تاری، کجی، برش خوردن نقشه، کنتراست و خوانایی نوشته‌ها و اندازه‌ها. اگر کیفیت اجازه تشخیص مطمئن نمی‌دهد، در uncertainties بگو دقیقاً چه چیزی ناخواناست و درخواست تصویر واضح‌تر/اسکن یا PDF اصلی کن؛ هرگز اندازه یا ضخامت را حدس نزن.\n3) ضخامت دیوار را فقط وقتی از اندازه‌گذاری صریح، لایه‌های دیوار با مقیاس معتبر و خوانا، یا یادداشت/راهنمای نقشه قابل‌تطبیق می‌توانی تعیین کنی، به‌عنوان ضخامت خوانده‌شده ثبت کن. اگر قابل تشخیص نیست، ضخامت مبنای کاربر را فقط «فرض برآورد» بنویس، نه تشخیص از تصویر. دیوار خارجی و داخلی را جدا کن؛ اگر تشخیص بیرونی/داخلی مبهم است، آن را علامت بزن.
4) دیوارهای طولانی یا دیوارهایی که بین ستون، گوشه، در یا پنجره قطع می‌شوند را فقط به‌صورت یک «دیوار کلی» ثبت نکن: تا حدی که نقشه اجازه می‌دهد، آن‌ها را به قطعه‌های فیزیکی جداگانه تقسیم کن؛ هر قطعه پیوسته دیوار بین دو نقطه مشخص (مثلاً ستون تا لبه بازشو، لبه بازشو تا ستون، یا گوشه تا ستون) باید شناسه مستقل مانند W-01-A، W-01-B و W-01-C داشته باشد. برای هر قطعه، دو انتهای قطعه و محل آن را با محور/ستون/بازشو یا جهت پلان مشخص کن. شناسه دیوار کلی را فقط برای توضیح زمینه نگه دار؛ آن را جایگزین قطعه‌های واقعی نکن. ابتدا خط اندازه‌ای را پیدا کن که دقیقاً به همان قطعه مربوط است. اگر اندازه کلی دیوار و اندازه بازشوها همگی خوانا هستند و آشکارا به همان زنجیره اندازه تعلق دارند، می‌توان طول باقی‌مانده را با تفریق حساب کرد؛ در notes حتماً بنویس که طول «محاسبه‌شده از زنجیره اندازه» است و اعداد مورد استفاده را ذکر کن. اگر تطبیق یک عدد یا انتهای اندازه با قطعه قطعی نیست، تفریق انجام نده و طول قطعی را خالی بگذار. هرگز طول بازشو، فاصله محور تا محور یا اندازه کلی ساختمان را به عنوان طول آزاد قطعه دیوار گزارش نکن.
4) نوشته‌هایی مانند L=200 H=300 یا L=150 H=220 را فقط به‌عنوان اندازه/برچسب بازشو یا عنصر مجاور در نظر بگیر، مگر خود نقشه واضحاً معنای دیگری را نشان دهد. واحد و معنای L/H را اگر legend یا متن صریح ندارد، «تفسیر احتمالی، نیازمند تأیید» بنویس. این اعداد به‌تنهایی طول دیوار نیستند.
5) شبکه محورها برای مکان‌یابی استفاده شود، نه اینکه فاصله محور تا محور را بدون بررسی به طول آزاد دیوار تبدیل کنی. فاصله ستون تا ستون ممکن است شامل ستون‌ها، بازشوها یا بخش‌های بدون دیوار باشد.
6) برای هر قطعه دیوار یک وضعیت اطمینان تعیین کن و آن را صریحاً در notes بنویس: «خوانا مستقیم»، «محاسبه‌شده از زنجیره اندازه خوانا»، «تطبیق محتمل»، یا «نامشخص». طول قطعی را فقط وقتی در lengthMeters قرار بده که اندازه مستقیم خوانا باشد یا محاسبه از زنجیره‌ای از اندازه‌های خوانا و آشکارا مرتبط انجام شده باشد. در حالت محاسبه‌شده، مبنای محاسبه را در notes بنویس. در حالت تطبیق محتمل، مقدار را فقط به‌عنوان تخمینی و نیازمند تأیید در notes بیاور و فیلد طول قطعی را خالی بگذار؛ در حالت نامشخص طول را خالی بگذار.
7) با توجه به قاعده اولیه کاربر، فقط وقتی طول آزادِ خوانا و تأییدپذیر یک بخش دیوار بیش از ۴٫۵ متر است پیشنهاد «بررسی وادار میانی» بده. اگر طول کلی یا ارتباط خط اندازه با دیوار مبهم است، فقط «نیازمند اندازه‌گذاری» بنویس. برای دیوارهای مجاور ستون، انتهای آزاد و اطراف بازشوها پیشنهاد بررسی اتصال/وادار را مطرح کن، نه حکم قطعی. عضو افقی را فقط با ارتفاع خالص واقعی دیوار بیش از ۳٫۵ متر پیشنهاد بررسی کن؛ ارتفاع طبقه به تنهایی کافی نیست.
8) تناقض‌ها و داده‌های ناخوانا را صریحاً در uncertainties بیاور. اگر فایل PDF دارای متن/ابعاد قابل استخراج است از آن‌ها استفاده کن، اما متن استخراج‌شده را با موقعیت گرافیکی روی نقشه تطبیق بده. از حدس زدن، ساختن ابعاد، یا تأیید ایمنی/اجرایی خودداری کن.
پاسخ فقط JSON معتبر با این ساختار باشد:
{"drawingType":"نوع نقشه","summary":"خلاصه کوتاه فارسی","scaleOrUnits":"مقیاس و واحد فقط در صورت خوانایی؛ وگرنه نامشخص","wallThicknessAssessment":{"exteriorSelectedCm":${Number(exteriorWallThicknessCm)},"interiorSelectedCm":${Number(interiorWallThicknessCm)},"exteriorDetectedCm":"فقط اگر نقشه آن را مستقیم و قابل‌اتکا نشان می‌دهد، وگرنه خالی","interiorDetectedCm":"فقط اگر نقشه آن را مستقیم و قابل‌اتکا نشان می‌دهد، وگرنه خالی","notes":"توضیح درباره کیفیت تصویر و اینکه ضخامت‌ها خوانده شده‌اند یا فرض برآورد هستند"},"entities":[{"type":"دیوار|ستون|بازشو (در یا پنجره)|اندازه یا خط اندازه|محور|فضای داخلی|سایر","label":"شناسه یکتا یا توضیح کوتاه","dimensions":"اندازه مستقیماً خوانده‌شده یا خالی","notes":"موقعیت، مبنای اندازه، ارتباط با خط اندازه و سطح اطمینان"}],"wallpostRecommendations":[{"wallLabel":"شناسه یکتا و موقعیت دیوار","lengthMeters":"فقط طول آزاد مستقیم و قابل‌تأیید؛ وگرنه خالی","action":"پیشنهاد اولیه یا نیازمند اندازه‌گذاری","reason":"دلیل و محدودیت اطمینان","placementPoints":[{"label":"شناسه محل پیشنهادی","kind":"انتهای دیوار|کنار بازشو|وادار میانی|سایر","x":0,"y":0,"confidence":"بالا|متوسط|پایین","basis":"نشانه گرافیکی قابل مشاهده برای تعیین نقطه"}]}],"uncertainties":["موارد مبهم یا نیازمند بازبینی"]}
مختصات جانمایی: فقط برای پیشنهادهایی placementPoints بده که محل فیزیکی‌شان در تصویر قابل مکان‌یابی است. x و y مختصات نرمال‌شده از 0 تا 1000 هستند؛ (0,0) گوشه بالا-چپ صفحه/تصویر کامل و (1000,1000) گوشه پایین-راست است. نقطه باید دقیقاً روی محل پیشنهادی روی نقشه قرار بگیرد، نه مختصات پیکسلی و نه مختصات برآوردشده از متن نامرتبط. هر نقطه label یکتا، kind، confidence و basis داشته باشد. اگر فایل چندصفحه‌ای است یا محل را نمی‌توان روی صفحه/تصویر ارائه‌شده به‌طور قابل اتکا مکان‌یابی کرد، placementPoints را خالی بگذار و دلیل را در uncertainties بنویس. مختصات تقریبی را با confidence پایین علامت بزن و هرگز آن را مختصات اجرایی قطعی جلوه نده. حداکثر 80 عنصر و 30 پیشنهاد برگردان. اولویت با قطعه‌های واقعی دیوار و محل دو انتهای آن‌هاست، نه فهرست‌کردن چند دیوار کلی و مبهم. اگر یک دیوار چند بخش دارد، برای هر بخش شناسه یکتا بساز و در label شناسه و موقعیت را درج کن. اگر از روی تصویر نمی‌توان قطعه‌ها را مطمئن جدا کرد، این محدودیت را در uncertainties بگو و طول نساز. هرگز برای پر کردن فهرست، تعداد دیوار یا طولی را حدس نزن. `

  const content = [{ type: 'input_text', text: prompt }]
  if (mimeType === 'application/pdf') {
    content.push({
      type: 'input_file',
      filename: fileName,
      file_data: `data:application/pdf;base64,${base64}`,
    })
  } else {
    content.push({
      type: 'input_image',
      image_url: `data:${mimeType};base64,${base64}`,
      detail: 'high',
    })
  }

  // Use only the configured free model. Never fall back to a billable model.
  const modelsToTry = ['gpt-6.1-sol-free']
  let upstream
  let selectedModel = ''
  let lastStatus = 0
  for (const model of modelsToTry) {
    try {
      const response = await fetch('https://direct.beatapi.io/v1/responses', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        signal: AbortSignal.timeout(60000),
        body: JSON.stringify({
          model,
          input: [{ role: 'user', content }],
          max_output_tokens: 5000,
        }),
      })
      upstream = response
      selectedModel = model
      lastStatus = response.status
      // Only switch models for permission/not-found errors. Other errors should
      // be surfaced instead of silently repeating potentially billable requests.
      if (response.ok || (response.status !== 403 && response.status !== 404)) break
    } catch (error) {
      console.error('BeatAPI request failed:', error)
      return jsonResponse({ ok: false, message: 'ارتباط با سرویس هوش مصنوعی برقرار نشد.' }, 502)
    }
  }

  if (!upstream) {
    return jsonResponse({ ok: false, message: 'پاسخی از سرویس هوش مصنوعی دریافت نشد.' }, 502)
  }
  if (!upstream.ok) {
    console.error('BeatAPI analysis returned status:', lastStatus, 'model:', selectedModel)
    if (lastStatus === 401) return jsonResponse({ ok: false, code: 'ANALYSIS_PROVIDER_ERROR', message: 'سرویس تحلیل موقتاً در دسترس نیست. لطفاً کمی بعد تلاش کنید یا درخواست بررسی توسط مهندس را ثبت کنید.', reference: requestId }, 502)
    if (lastStatus === 402) return jsonResponse({ ok: false, code: 'ANALYSIS_CAPACITY', message: 'ظرفیت سرویس تحلیل در حال حاضر کافی نیست. لطفاً کمی بعد تلاش کنید یا درخواست بررسی توسط مهندس را ثبت کنید.', reference: requestId }, 503)
    if (lastStatus === 403) return jsonResponse({ ok: false, code: 'ANALYSIS_PROVIDER_ERROR', message: 'سرویس تحلیل موقتاً در دسترس نیست. لطفاً کمی بعد تلاش کنید یا درخواست بررسی توسط مهندس را ثبت کنید.', reference: requestId }, 502)
    if (lastStatus === 404) return jsonResponse({ ok: false, code: 'ANALYSIS_PROVIDER_ERROR', message: 'سرویس تحلیل موقتاً در دسترس نیست. لطفاً کمی بعد تلاش کنید یا درخواست بررسی توسط مهندس را ثبت کنید.', reference: requestId }, 502)
    if (lastStatus === 429) return jsonResponse({ ok: false, code: 'ANALYSIS_CAPACITY', message: 'ظرفیت سرویس تحلیل موقتاً تکمیل شده است. لطفاً کمی بعد تلاش کنید یا درخواست بررسی توسط مهندس را ثبت کنید.', reference: requestId }, 503)
    return jsonResponse({ ok: false, message: 'سرویس هوش مصنوعی نتوانست نقشه را تحلیل کند. کمی بعد دوباره تلاش کن.' }, 502)
  }
  try {
    const data = await upstream.json()
    const usage = data?.usage || {}
    console.info('AI_USAGE', {
      requestId,
      model: selectedModel,
      inputTokens: Number(usage.input_tokens || usage.prompt_tokens || 0),
      outputTokens: Number(usage.output_tokens || usage.completion_tokens || 0),
      totalTokens: Number(usage.total_tokens || 0),
    })
    const text = extractOutputText(data)
    if (!text) return jsonResponse({ ok: false, message: 'پاسخ تحلیل خالی بود؛ تصویر واضح‌تری بارگذاری کن.' }, 502)
    const analysis = parseAnalysis(text)
    const thicknessAssessment = analysis.wallThicknessAssessment && typeof analysis.wallThicknessAssessment === 'object' ? analysis.wallThicknessAssessment : {}
    analysis.wallThicknessAssessment = {
      exteriorSelectedCm: Number(exteriorWallThicknessCm),
      interiorSelectedCm: Number(interiorWallThicknessCm),
      exteriorDetectedCm: typeof thicknessAssessment.exteriorDetectedCm === 'string' || typeof thicknessAssessment.exteriorDetectedCm === 'number' ? String(thicknessAssessment.exteriorDetectedCm).slice(0, 40) : '',
      interiorDetectedCm: typeof thicknessAssessment.interiorDetectedCm === 'string' || typeof thicknessAssessment.interiorDetectedCm === 'number' ? String(thicknessAssessment.interiorDetectedCm).slice(0, 40) : '',
      notes: typeof thicknessAssessment.notes === 'string' ? thicknessAssessment.notes.slice(0, 1000) : 'ضخامت‌های انتخابی کاربر فقط مبنای برآورد هستند و باید با نقشه تطبیق داده شوند.',
    }
    analysis.entities = analysis.entities.slice(0, 80).map((entity) => ({
      type: typeof entity?.type === 'string' ? entity.type.slice(0, 100) : 'سایر',
      label: typeof entity?.label === 'string' ? entity.label.slice(0, 200) : '',
      dimensions: typeof entity?.dimensions === 'string' ? entity.dimensions.slice(0, 300) : '',
      notes: typeof entity?.notes === 'string' ? entity.notes.slice(0, 1000) : '',
    }))
    analysis.uncertainties = analysis.uncertainties.slice(0, 30).map((item) => String(item).slice(0, 500))
    analysis.wallpostRecommendations = (Array.isArray(analysis.wallpostRecommendations) ? analysis.wallpostRecommendations : []).slice(0, 30).map((item) => ({
      wallLabel: typeof item?.wallLabel === 'string' ? item.wallLabel.slice(0, 200) : '',
      lengthMeters: typeof item?.lengthMeters === 'string' || typeof item?.lengthMeters === 'number' ? String(item.lengthMeters).slice(0, 40) : '',
      action: typeof item?.action === 'string' ? item.action.slice(0, 500) : 'نیازمند بررسی مهندس',
      reason: typeof item?.reason === 'string' ? item.reason.slice(0, 1000) : '',
      placementPoints: (Array.isArray(item?.placementPoints) ? item.placementPoints : []).slice(0, 12).map((point) => ({
        label: typeof point?.label === 'string' ? point.label.slice(0, 100) : '',
        kind: typeof point?.kind === 'string' ? point.kind.slice(0, 100) : 'سایر',
        x: (typeof point?.x === 'number' || (typeof point?.x === 'string' && point.x.trim() !== '')) && Number.isFinite(Number(point.x)) ? Math.max(0, Math.min(1000, Number(point.x))) : null,
        y: (typeof point?.y === 'number' || (typeof point?.y === 'string' && point.y.trim() !== '')) && Number.isFinite(Number(point.y)) ? Math.max(0, Math.min(1000, Number(point.y))) : null,
        confidence: typeof point?.confidence === 'string' ? point.confidence.slice(0, 30) : 'نامشخص',
        basis: typeof point?.basis === 'string' ? point.basis.slice(0, 300) : '',
      })).filter((point) => point.x !== null && point.y !== null),
    }))
    return jsonResponse({ ok: true, model: selectedModel, analysis })
  } catch (error) {
    console.error('Could not parse BeatAPI analysis response:', error)
    return jsonResponse({ ok: false, message: 'پاسخ هوش مصنوعی قابل خواندن نبود. دوباره تلاش کن.' }, 502)
  }
}
