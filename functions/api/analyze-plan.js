import {
  checkGeminiRateLimit,
  hasDatabase,
  isSameOrigin,
  jsonResponse,
} from '../_shared/auth.js'

const MAX_FILE_BYTES = 10 * 1024 * 1024
const MAX_JSON_BYTES = 15 * 1024 * 1024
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
  return (data?.candidates?.[0]?.content?.parts || [])
    .map((part) => typeof part.text === 'string' ? part.text : '')
    .join('\n')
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
  const analysisAllowed = await checkGeminiRateLimit(env.DB, request)
  if (!analysisAllowed) {
    return jsonResponse({ ok: false, code: 'ANALYSIS_RATE_LIMIT', message: 'سقف ۲۰ درخواست تحلیل در ساعت برای این اتصال تکمیل شده است. لطفاً بعداً تلاش کنید یا درخواست بررسی توسط مهندس را ثبت کنید.' }, 429)
  }
  // Accept the original Cloudflare Secret spelling during migration.
  const geminiApiKey = env?.GEMINI_API_KEY || env?.Gemini_API_Key || env?.Gemini_API_KEY || env?.gemini_api_key || ''
  if (!geminiApiKey) {
    return jsonResponse({ ok: false, code: 'GEMINI_NOT_CONFIGURED', message: 'کلید Gemini در تنظیمات امن Cloudflare ثبت نشده است.' }, 503)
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
  let antiRust = false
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
      return jsonResponse({ ok: false, message: 'حجم فایل باید حداکثر ۱۰ مگابایت باشد.' }, 413)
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
    antiRust = String(form.get('antiRust') || 'false') === 'true'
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
    ;({ fileName = '', fileType = '', base64 = '', drawingType = 'تشخیص خودکار', notes = '', project = {}, wallHeight = 3, exteriorWallThicknessCm = 15, interiorWallThicknessCm = 10, antiRust = false, turnstileToken = '' } = body || {})
  }



  if (
    typeof fileName !== 'string' || fileName.length > 255 ||
    !ALLOWED_TYPES.has(fileType) ||
    typeof base64 !== 'string' || !base64.length ||
    !/^[A-Za-z0-9+/]+={0,2}$/.test(base64) ||
    base64.length > Math.ceil(MAX_FILE_BYTES / 3) * 4 + 8
  ) {
    return jsonResponse({ ok: false, message: 'فایل ارسالی معتبر نیست؛ PDF، JPG، PNG یا WebP تا ۱۰ مگابایت پشتیبانی می‌شود.' }, 400)
  }

  let decodedBytes
  try {
    const binary = atob(base64)
    if (binary.length > MAX_FILE_BYTES) {
      return jsonResponse({ ok: false, message: 'حجم فایل باید حداکثر ۱۰ مگابایت باشد.' }, 413)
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
{"drawingType":"نوع نقشه","summary":"خلاصه کوتاه فارسی","scaleOrUnits":"مقیاس و واحد فقط در صورت خوانایی؛ وگرنه نامشخص","wallSummary":{"wallSegments":[{"label":"شناسه قطعه دیوار","lengthMeters":null,"heightMeters":null,"confidence":"بالا|متوسط|پایین|نامشخص","basis":"اندازه مستقیم یا محاسبه‌شده؛ اگر خوانا نیست خالی"}],"uCount":null,"hCount":null,"channelCount":null,"countBasis":"مبنای شمارش و محدودیت‌ها"},"wallThicknessAssessment":{"exteriorSelectedCm":${Number(exteriorWallThicknessCm)},"interiorSelectedCm":${Number(interiorWallThicknessCm)},"exteriorDetectedCm":"فقط اگر نقشه آن را مستقیم و قابل‌اتکا نشان می‌دهد، وگرنه خالی","interiorDetectedCm":"فقط اگر نقشه آن را مستقیم و قابل‌اتکا نشان می‌دهد، وگرنه خالی","notes":"توضیح درباره کیفیت تصویر و اینکه ضخامت‌ها خوانده شده‌اند یا فرض برآورد هستند"},"entities":[{"type":"دیوار|ستون|بازشو (در یا پنجره)|اندازه یا خط اندازه|محور|فضای داخلی|سایر","label":"شناسه یکتا یا توضیح کوتاه","dimensions":"اندازه مستقیماً خوانده‌شده یا خالی","notes":"موقعیت، مبنای اندازه، ارتباط با خط اندازه و سطح اطمینان"}],"wallpostRecommendations":[{"wallLabel":"شناسه یکتا و موقعیت دیوار","lengthMeters":"فقط طول آزاد مستقیم و قابل‌تأیید؛ وگرنه خالی","action":"پیشنهاد اولیه یا نیازمند اندازه‌گذاری","reason":"دلیل و محدودیت اطمینان","placementPoints":[{"label":"شناسه محل پیشنهادی","kind":"انتهای دیوار|کنار بازشو|وادار میانی|سایر","x":0,"y":0,"confidence":"بالا|متوسط|پایین","basis":"نشانه گرافیکی قابل مشاهده برای تعیین نقطه"}]}],"uncertainties":["موارد مبهم یا نیازمند بازبینی"]}
مختصات جانمایی: فقط برای پیشنهادهایی placementPoints بده که محل فیزیکی‌شان در تصویر قابل مکان‌یابی است. x و y مختصات نرمال‌شده از 0 تا 1000 هستند؛ (0,0) گوشه بالا-چپ صفحه/تصویر کامل و (1000,1000) گوشه پایین-راست است. نقطه باید دقیقاً روی محل پیشنهادی روی نقشه قرار بگیرد، نه مختصات پیکسلی و نه مختصات برآوردشده از متن نامرتبط. هر نقطه label یکتا، kind، confidence و basis داشته باشد. اگر فایل چندصفحه‌ای است یا محل را نمی‌توان روی صفحه/تصویر ارائه‌شده به‌طور قابل اتکا مکان‌یابی کرد، placementPoints را خالی بگذار و دلیل را در uncertainties بنویس. مختصات تقریبی را با confidence پایین علامت بزن و هرگز آن را مختصات اجرایی قطعی جلوه نده. حداکثر 80 عنصر و 30 پیشنهاد برگردان. اولویت با قطعه‌های واقعی دیوار و محل دو انتهای آن‌هاست، نه فهرست‌کردن چند دیوار کلی و مبهم. اگر یک دیوار چند بخش دارد، برای هر بخش شناسه یکتا بساز و در label شناسه و موقعیت را درج کن. اگر از روی تصویر نمی‌توان قطعه‌ها را مطمئن جدا کرد، این محدودیت را در uncertainties بگو و طول نساز. هرگز برای پر کردن فهرست، تعداد دیوار یا طولی را حدس نزن. `

  const parts = [{ text: prompt }]
  parts.push({ inlineData: { mimeType, data: base64 } })
  let upstream
  try {
    upstream = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': geminiApiKey,
      },
      signal: AbortSignal.timeout(60000),
      body: JSON.stringify({
        contents: [{ role: 'user', parts }],
        generationConfig: {
          temperature: 0.1,
          maxOutputTokens: 5000,
          responseMimeType: 'application/json',
        },
      }),
    })
  } catch (error) {
    console.error('Gemini plan-analysis request failed:', { requestId, name: error?.name || 'Error' })
    return jsonResponse({ ok: false, code: 'GEMINI_NETWORK_ERROR', message: 'ارتباط با سرویس Gemini برقرار نشد. کمی بعد دوباره تلاش کنید.' }, 502)
  }

  if (!upstream.ok) {
    const status = upstream.status
    console.error('Gemini plan analysis returned status:', { requestId, status })
    if (status === 401 || status === 403) return jsonResponse({ ok: false, code: 'GEMINI_AUTH_ERROR', message: 'کلید Gemini معتبر نیست یا دسترسی پروژه به API فعال نشده است.' }, 502)
    if (status === 429) return jsonResponse({ ok: false, code: 'GEMINI_CAPACITY', message: 'سهمیه Gemini موقتاً تکمیل شده است. کمی بعد دوباره تلاش کنید.' }, 503)
    return jsonResponse({ ok: false, code: 'GEMINI_ANALYSIS_ERROR', message: 'Gemini نتوانست نقشه را تحلیل کند. فایل واضح‌تری ارسال کنید یا درخواست بررسی مهندس را ثبت کنید.' }, 502)
  }
  try {
    const data = await upstream.json()
    const usage = data?.usageMetadata || {}
    console.info('GEMINI_USAGE', {
      requestId,
      model: 'gemini-2.5-flash',
      inputTokens: Number(usage.promptTokenCount || 0),
      outputTokens: Number(usage.candidatesTokenCount || 0),
      totalTokens: Number(usage.totalTokenCount || 0),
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
    analysis.wallSummary = analysis.wallSummary && typeof analysis.wallSummary === 'object' ? analysis.wallSummary : {}
    const wallSummary = analysis.wallSummary
    const safeCount = (value) => value !== null && value !== undefined && value !== '' && Number.isFinite(Number(value)) && Number(value) >= 0 ? Math.min(10000, Math.round(Number(value))) : null
    wallSummary.wallSegments = (Array.isArray(wallSummary.wallSegments) ? wallSummary.wallSegments : []).slice(0, 80).map((wall, index) => ({
      label: typeof wall?.label === 'string' ? wall.label.slice(0, 120) : `دیوار ${index + 1}`,
      lengthMeters: Number.isFinite(Number(wall?.lengthMeters)) && Number(wall.lengthMeters) > 0 ? Number(wall.lengthMeters) : null,
      heightMeters: Number.isFinite(Number(wall?.heightMeters)) && Number(wall.heightMeters) > 0 ? Number(wall.heightMeters) : null,
      confidence: typeof wall?.confidence === 'string' ? wall.confidence.slice(0, 30) : 'نامشخص',
      basis: typeof wall?.basis === 'string' ? wall.basis.slice(0, 300) : '',
    }))
    wallSummary.uCount = safeCount(wallSummary.uCount)
    wallSummary.hCount = safeCount(wallSummary.hCount)
    wallSummary.channelCount = safeCount(wallSummary.channelCount)
    wallSummary.countBasis = typeof wallSummary.countBasis === 'string' ? wallSummary.countBasis.slice(0, 1000) : ''
    let priceEstimate = null
    if ([wallSummary.uCount, wallSummary.hCount, wallSummary.channelCount].every((value) => value !== null)) {
      try {
        const catalogResponse = await fetch(new URL('/api/products', request.url), { headers: { Accept: 'application/json' } })
        const catalogData = catalogResponse.ok ? await catalogResponse.json() : null
        const products = Array.isArray(catalogData?.products) ? catalogData.products : []
        const wallCm = Number(exteriorWallThicknessCm)
        const selectedProducts = [
          { group: 'وادار انتهایی', quantity: wallSummary.uCount },
          { group: 'وادار میانی', quantity: wallSummary.hCount },
          { group: 'ناودانی منقطع', quantity: wallSummary.channelCount },
        ].map((entry) => {
          const product = products.find((item) => item.group === entry.group && Number(item.wallCm) === wallCm && Number.isFinite(Number(antiRust ? item.priceTomanWithAntiRust : item.priceToman)))
          return product ? { productId: String(product.id), name: product.name, group: product.group, unit: product.unit, quantity: entry.quantity, unitPriceToman: Number(antiRust ? product.priceTomanWithAntiRust : product.priceToman), amountToman: Math.round(entry.quantity * Number(antiRust ? product.priceTomanWithAntiRust : product.priceToman)) } : null
        })
        if (selectedProducts.every(Boolean)) {
          priceEstimate = {
            items: selectedProducts,
            totalToman: selectedProducts.reduce((sum, item) => sum + item.amountToman, 0),
            updatedAt: catalogData.updatedAt || 'نامشخص',
            wallThicknessCm: wallCm,
            antiRust,
            note: `برآورد بر اساس تعدادهای تخمینی مدل و قیمت کاتالوگ برای ضخامت انتخابی دیوار خارجی است؛ ${antiRust ? 'قیمت با ضدزنگ' : 'قیمت ساده'} انتخاب شده و پیش از سفارش باید تأیید شود.`,
          }
        }
      } catch {
        priceEstimate = null
      }
    }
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
    return jsonResponse({ ok: true, model: 'gemini-2.5-flash', analysis, priceEstimate })
  } catch (error) {
    console.error('Could not parse Gemini analysis response:', { requestId, name: error?.name || 'Error' })
    return jsonResponse({ ok: false, message: 'پاسخ هوش مصنوعی قابل خواندن نبود. دوباره تلاش کن.' }, 502)
  }
}
