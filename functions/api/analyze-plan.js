import {
  checkAuthRateLimit,
  currentUser,
  hasDatabase,
  isSameOrigin,
  jsonResponse,
} from '../_shared/auth.js'

const MAX_FILE_BYTES = 15 * 1024 * 1024
const MAX_JSON_BYTES = 22 * 1024 * 1024
const ALLOWED_TYPES = new Set(['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])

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
  if (!isSameOrigin(request)) {
    return jsonResponse({ ok: false, message: 'مبدأ درخواست معتبر نیست.' }, 403)
  }
  if (!hasDatabase(env)) {
    return jsonResponse({ ok: false, message: 'پایگاه داده در دسترس نیست؛ اتصال حساب کاربری را بررسی کن.' }, 500)
  }
  const user = await currentUser(request, env)
  if (!user) {
    const guestAllowed = await checkAuthRateLimit(env.DB, request, 'login')
    if (!guestAllowed) {
      return jsonResponse({ ok: false, message: 'تعداد درخواست‌های رایگان از این اتصال زیاد شده است؛ کمی بعد دوباره تلاش کن.' }, 429)
    }
  }
  // BeatAPI is the configured OpenAI-compatible provider for this project.
  // Accept the preferred BEATAPI_API_KEY name and the older OPENAI_API_KEY
  // name so existing Cloudflare secrets do not have to be replaced immediately.
  const apiKey = env.BEATAPI_API_KEY || env.OPENAI_API_KEY
  if (!apiKey) {
    return jsonResponse({ ok: false, message: 'کلید BEATAPI_API_KEY در محیط Cloudflare تنظیم نشده است. برای سازگاری، نام قدیمی OPENAI_API_KEY نیز پذیرفته می‌شود.' }, 503)
  }

  let fileName = ''
  let fileType = ''
  let base64 = ''
  let drawingType = 'تشخیص خودکار'
  let notes = ''
  let project = {}
  let wallHeight = 3
  const requestType = request.headers.get('content-type') || ''

  if (requestType.includes('multipart/form-data')) {
    let form
    try {
      form = await request.formData()
    } catch {
      return jsonResponse({ ok: false, message: 'بارگذاری فایل کامل نشد. اتصال اینترنت را بررسی کن و دوباره تلاش کن.' }, 400)
    }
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
    ;({ fileName = '', fileType = '', base64 = '', drawingType = 'تشخیص خودکار', notes = '', project = {}, wallHeight = 3 } = body || {})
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

  const mimeType = fileType
  const prompt = `تو دستیار بررسی اولیه نقشه ساختمانی برای مهندس وال‌پست هستی. فایل پیوست را با دقت ببین و فقط مواردی را گزارش کن که واقعاً از تصویر/صفحات قابل مشاهده‌اند.
نوع انتخاب‌شده توسط کاربر: ${String(drawingType || 'نامشخص').slice(0, 100)}
یادداشت مهندس: ${String(notes || '').slice(0, 3000)}
پروژه: ${String(project?.name || '').slice(0, 200)}؛ شهر: ${String(project?.city || '').slice(0, 100)}؛ نوع ساختمان: ${String(project?.buildingType || '').slice(0, 100)}؛ تعداد طبقات: ${String(project?.floors || '').slice(0, 10)}
ارتفاع طبقه اعلام‌شده برای برآورد اولیه: ${String(wallHeight || 3).slice(0, 10)} متر. اگر ارتفاع اعلام نشده باشد، ۳ متر را مبنا بگیر.
وظیفه: نوع نقشه را تشخیص بده (پلان معماری، سازه، تأسیسات، نما، برش، جزئیات یا نامشخص). عناصر قابل مشاهده را استخراج کن: دیوار، ستون، در/پنجره یا بازشو، خط اندازه/ابعاد و فضاهای داخلی. برای دیوار، طول فقط وقتی بنویس که اندازه یا مقیاس معتبر و خوانا باشد؛ از حدس زدن طول خودداری کن. با توجه به ضوابط اولیه پروژه، اگر طول آزاد دیوارِ خوانا بیشتر از ۴٫۵ متر باشد، پیشنهاد بررسی وادار میانی بده؛ اگر ارتفاع واقعی دیوار بیشتر از ۳٫۵ متر باشد، پیشنهاد بررسی عضو افقی بده. در کنار ستون‌ها، انتهای آزاد دیوار و اطراف بازشوها، نیاز به بررسی اتصال/وادار را فقط به‌عنوان پیشنهاد مطرح کن. چون ارتفاع طبقه لزوماً برابر ارتفاع خالص دیوار نیست، از ارتفاع طبقه به‌تنهایی نتیجه قطعی درباره عضو افقی نگیر. اگر اندازه، مقیاس، محل یا نوع دیوار نامطمئن است، توصیه قطعی نده و مورد را در uncertainties بیاور. نقشه را برای جانمایی نهایی وال‌پست یا تصمیم ایمنی تأیید نکن.
پاسخ فقط JSON معتبر با این ساختار باشد:
{"drawingType":"نوع نقشه","summary":"خلاصه کوتاه فارسی","scaleOrUnits":"مقیاس/واحد قابل خواندن یا نامشخص","entities":[{"type":"دیوار|ستون|بازشو (در یا پنجره)|اندازه یا خط اندازه|فضای داخلی|سایر","label":"شناسه یا توضیح کوتاه","dimensions":"ابعاد خوانده‌شده یا خالی","notes":"مبنای تشخیص و میزان اطمینان"}],"wallpostRecommendations":[{"wallLabel":"شناسه دیوار یا ناحیه","lengthMeters":"طول خوانده‌شده به متر یا خالی","action":"پیشنهاد اولیه یا نیازمند اندازه‌گذاری","reason":"دلیل پیشنهاد و محدودیت اطمینان"}],"uncertainties":["موارد مبهم یا نیازمند بازبینی"]}
حداکثر 80 عنصر و 30 پیشنهاد برگردان. اگر نقشه ناخوانا یا از نوع نامرتبط است، صریحاً بنویس. هیچ طولی را بر اساس حدس یا صرفاً ظاهر تصویر نساز.`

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

  // Try the free model first, then only the explicitly supported fallback IDs.
  // Paid fallback models can incur charges if the free model is unavailable.
  const modelsToTry = [
    'gpt-6.1-sol-free',
    'gpt-5.6-sol',
    'gpt-6.1-sol',
    'gpt-6-luna',
  ]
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
    if (lastStatus === 401) return jsonResponse({ ok: false, message: 'کلید BeatAPI معتبر نیست یا غیرفعال شده است؛ کلید را در پنل BeatAPI بررسی کن.' }, 502)
    if (lastStatus === 402) return jsonResponse({ ok: false, message: 'اعتبار حساب یا سقف مصرف کلید BeatAPI برای این درخواست کافی نیست.' }, 402)
    if (lastStatus === 403) return jsonResponse({ ok: false, message: 'کلید BeatAPI اجازه استفاده از هیچ‌یک از مدل‌های جایگزین تنظیم‌شده را ندارد؛ مجوز مدل‌ها را بررسی کن.' }, 502)
    if (lastStatus === 404) return jsonResponse({ ok: false, message: 'هیچ‌یک از شناسه‌های مدل تنظیم‌شده در BeatAPI پیدا نشد؛ فهرست مدل‌های فعال کلید را بررسی کن.' }, 502)
    if (lastStatus === 429) return jsonResponse({ ok: false, message: 'اعتبار BeatAPI تمام شده یا محدودیت درخواست فعال است؛ موجودی و سقف مصرف را در پنل BeatAPI بررسی کن.' }, 429)
    return jsonResponse({ ok: false, message: 'سرویس هوش مصنوعی نتوانست نقشه را تحلیل کند. کمی بعد دوباره تلاش کن.' }, 502)
  }
  try {
    const data = await upstream.json()
    const text = extractOutputText(data)
    if (!text) return jsonResponse({ ok: false, message: 'پاسخ تحلیل خالی بود؛ تصویر واضح‌تری بارگذاری کن.' }, 502)
    const analysis = parseAnalysis(text)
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
    }))
    return jsonResponse({ ok: true, model: selectedModel, analysis })
  } catch (error) {
    console.error('Could not parse BeatAPI analysis response:', error)
    return jsonResponse({ ok: false, message: 'پاسخ هوش مصنوعی قابل خواندن نبود. دوباره تلاش کن.' }, 502)
  }
}
