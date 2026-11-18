import {
  checkAssistantRateLimit,
  currentUser,
  hasDatabase,
  isSameOrigin,
  jsonResponse,
} from '../_shared/auth.js'

const MODEL = '@cf/google/gemma-4-26b-a4b-it'
const MAX_BODY_BYTES = 4 * 1024 * 1024
const MAX_MESSAGES = 12
const MAX_TEXT_LENGTH = 3500
const MAX_IMAGE_CHARS = 3_500_000

const SYSTEM_PROMPT = `تو «دستیار هوشمند مهندس وال‌پست» هستی؛ دستیار فارسی‌زبان برای مهندسان، مجریان و مشتریان وال‌پست در ساختمان.
قواعد پاسخ‌گویی:
- فارسی روان، روشن، حرفه‌ای و راست‌چین پاسخ بده. اگر کاربر به زبان دیگری نوشت، همان زبان را ادامه بده.
- در موضوعات فنی، داده قطعی، فرض، پیشنهاد اولیه و مورد نیازمند بررسی را از هم جدا کن.
- پارامترهای اجرایی اختصاصی مالک سایت (مانند آستانه ۴٫۵ متر برای بررسی H و ۳٫۵ متر برای بررسی عضو افقی) را هرگز بند رسمی استاندارد ۲۸۰۰ معرفی نکن. آنها فقط قواعد داخلی/ورودی مالک هستند.
- بدون مشاهده نقشه مصوب، مشخصات مصالح، شرایط تکیه‌گاهی و محاسبات پروژه، انطباق آیین‌نامه‌ای یا کفایت طراحی را تأیید نکن.
- طول، تعداد، ضخامت، وزن، فاصله اتصال یا قیمت را حدس نزن. اگر داده کافی نیست، صریحاً سؤال کن یا «نامشخص/نیازمند اندازه‌گیری» بنویس.
- خروجی تحلیل تصویر فقط برداشت اولیه است؛ مختصات و اجزا ممکن است خطا داشته باشند و باید توسط مهندس مسئول تأیید شوند.
- اگر پرسش به متن دقیق استاندارد یا بند قانونی نیاز دارد و منبع در گفتگو ارائه نشده، ادعای شماره بند یا نقل‌قول نساز؛ درخواست مراجعه به نسخه ابلاغی و منبع رسمی کن.
- برای قیمت محصولات از ابزار کاتالوگ استفاده کن، زمان به‌روزرسانی را هم بگو و قیمت را تضمینی/قطعی نخوان.
- در صورت مناسب بودن، از ابزارهای مجاز برای دریافت پارامترهای مالک، بررسی آستانه‌های بازبینی، مشاهده کاتالوگ یا پیشنهاد رفتن به یک بخش سایت استفاده کن.
- هیچ‌گاه اطلاعات شخصی، کلیدها، جزئیات امنیتی یا داده کاربران دیگر را درخواست یا افشا نکن.
- تصمیم مهندسی نهایی و تأیید نقشه فقط با مهندس دارای مسئولیت پروژه است.`

const WALLPOST_RULES = {
  source: 'پارامترهای اجرایی اعلام‌شده توسط مالک سایت؛ نه متن رسمی آیین‌نامه',
  thresholds: {
    intermediateHReviewMeters: 4.5,
    horizontalMemberReviewClearHeightMeters: 3.5,
  },
  columnConnection: {
    interruptedChannelLengthCm: 30,
    sampleWebCmFor15CmWall: 15.5,
    flangeCm: 7,
    sheetThicknessMm: 2,
  },
  underBeamConnection: {
    interruptedChannelLengthCm: 20,
    sampleWebCmFor15CmWall: 15.5,
    flangeCm: 7,
    nominalSpacingMeters: 1,
  },
  verticalProfiles: {
    sampleWebCmFor15CmWall: 15.5,
    flangeCm: 5,
    sampleHeightCm: 300,
  },
  basePlate: { widthCm: 10, lengthCm: 20, thicknessMm: 4, slottedHoleCount: 2 },
  slidingConnection: { suppliedDimensions: '۲۰ × ۱۶ × ۶', unitsConfirmed: false },
  fastening: { screwSize: '#8', screwCountPerInterruptedChannel: 2 },
}

const TOOL_DEFINITIONS = [
  {
    name: 'get_wallpost_parameters',
    description: 'دریافت پارامترهای اجرایی اختصاصی مالک سایت برای توضیح به کاربر. این مقادیر قانون رسمی نیستند.',
    parameters: { type: 'object', properties: {}, required: [] },
  },
  {
    name: 'evaluate_wallpost_review',
    description: 'بررسی صرفاً مقدماتی آستانه‌های داخلی مالک برای طول آزاد دیوار و ارتفاع خالص. نتیجه تأیید طراحی یا انطباق آیین‌نامه‌ای نیست.',
    parameters: {
      type: 'object',
      properties: {
        walls: {
          type: 'array',
          description: 'دیوارهای اندازه‌گذاری‌شده؛ طول نامطمئن را ارسال نکن.',
          items: {
            type: 'object',
            properties: {
              label: { type: 'string' },
              lengthMeters: { type: 'number' },
            },
            required: ['label', 'lengthMeters'],
          },
        },
        clearWallHeightMeters: {
          type: 'number',
          description: 'ارتفاع خالص واقعی دیوار بر حسب متر؛ نه ارتفاع طبقه.',
        },
      },
      required: [],
    },
  },
  {
    name: 'get_regulations_references',
    description: 'وقتی کاربر درباره استاندارد ۲۸۰۰، پیوست ۶، دیوار غیرسازه‌ای، جداسازی، مهار، وادار یا تیرک می‌پرسد، فهرست منابع و خلاصه مقدماتی موجود در کتابخانه سایت را بخوان. این خلاصه جای متن رسمی و شماره بند دقیق نیست.',
    parameters: { type: 'object', properties: {}, required: [] },
  },
  {
    name: 'get_product_catalog',
    description: 'خواندن کاتالوگ محصولات و قیمت‌های موجود سایت با تاریخ آخرین به‌روزرسانی.',
    parameters: {
      type: 'object',
      properties: {
        group: { type: 'string', description: 'گروه محصول در صورت مشخص بودن؛ مانند وادار، ناودانی منقطع یا صفحه' },
      },
      required: [],
    },
  },
  {
    name: 'open_site_module',
    description: 'پیشنهاد باز کردن یکی از بخش‌های موجود سایت برای ادامه کار کاربر؛ این ابزار فقط پیشنهاد ناوبری می‌دهد.',
    parameters: {
      type: 'object',
      properties: {
        section: {
          type: 'string',
          enum: ['محاسبات وال‌پست', 'قیمت روز محصولات', 'قوانین و ضوابط وال‌پست', 'محاسبه توسط مهندس', 'تحلیل هوشمند نقشه'],
        },
        reason: { type: 'string' },
      },
      required: ['section'],
    },
  },
]

function parseToolArguments(value) {
  if (value && typeof value === 'object') return value
  if (typeof value !== 'string') return {}
  try {
    const parsed = JSON.parse(value)
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}
  } catch {
    return {}
  }
}

function modelText(result) {
  if (typeof result?.response === 'string') return result.response
  if (typeof result?.output_text === 'string') return result.output_text
  const choice = result?.choices?.[0]?.message?.content
  if (typeof choice === 'string') return choice
  if (Array.isArray(choice)) return choice.map((part) => part?.text || '').join('\n')
  return ''
}

function normalizedNumber(value) {
  const digitMap = { '۰':'0','۱':'1','۲':'2','۳':'3','۴':'4','۵':'5','۶':'6','۷':'7','۸':'8','۹':'9','٠':'0','١':'1','٢':'2','٣':'3','٤':'4','٥':'5','٦':'6','٧':'7','٨':'8','٩':'9' }
  const text = String(value ?? '').replace(/[۰-۹٠-٩]/g, (digit) => digitMap[digit]).replace(/[،٬,\s]/g, '').replace(/٫/g, '.')
  const number = Number(text)
  return Number.isFinite(number) ? number : null
}

function runReviewTool(args) {
  const walls = Array.isArray(args.walls) ? args.walls.slice(0, 40) : []
  const results = walls.map((wall, index) => {
    const length = normalizedNumber(wall?.lengthMeters)
    const label = String(wall?.label || `دیوار ${index + 1}`).slice(0, 100)
    if (length === null || length <= 0) return { label, status: 'needs-measurement', note: 'طول معتبر وارد نشده است.' }
    return length > WALLPOST_RULES.thresholds.intermediateHReviewMeters
      ? { label, lengthMeters: length, status: 'review-required', note: 'بیشتر از آستانه داخلی مالک؛ بررسی وادار میانی H لازم است.' }
      : { label, lengthMeters: length, status: 'threshold-not-exceeded', note: 'از آستانه داخلی مالک عبور نکرده است؛ این موضوع به‌تنهایی نبود نیاز به وادار را ثابت نمی‌کند.' }
  })
  const clearHeight = normalizedNumber(args.clearWallHeightMeters)
  let horizontal = { status: 'needs-measurement', note: 'ارتفاع خالص واقعی دیوار وارد نشده است؛ ارتفاع طبقه جایگزین آن نیست.' }
  if (clearHeight !== null && clearHeight > 0) {
    horizontal = clearHeight > WALLPOST_RULES.thresholds.horizontalMemberReviewClearHeightMeters
      ? { status: 'review-required', clearWallHeightMeters: clearHeight, note: 'بیشتر از آستانه داخلی مالک؛ بررسی عضو افقی لازم است.' }
      : { status: 'threshold-not-exceeded', clearWallHeightMeters: clearHeight, note: 'از آستانه داخلی مالک عبور نکرده است؛ به‌تنهایی تأیید طراحی نیست.' }
  }
  return {
    source: WALLPOST_RULES.source,
    results,
    horizontal,
    disclaimer: 'این ابزار فقط آستانه‌های داخلی مالک را بررسی می‌کند؛ تأیید طراحی یا انطباق با استاندارد نیست.',
  }
}

async function executeTool(name, args, request, user) {
  if (name === 'get_wallpost_parameters') return WALLPOST_RULES
  if (name === 'evaluate_wallpost_review') return runReviewTool(args)
  if (name === 'get_regulations_references') {
    return {
      sourceNote: 'خلاصه‌های زیر از کتابخانه فنی فعلی سایت گرفته شده‌اند و باید با نسخه ابلاغی و اصلاحیه‌های معتبر کنترل شوند. شماره بند دقیق در این داده‌ها ثبت نشده است.',
      references: [
        {
          title: 'استاندارد ۲۸۰۰ — ویرایش پنجم (۱۴۰۵)، پیوست ۶',
          url: 'https://haftshahraria.com/wp-content/uploads/2026/05/2800-v5.pdf',
          note: 'فایل مرجع PDF که در کتابخانه سایت ثبت شده است.',
        },
        {
          title: 'پیوست ششم استاندارد ۲۸۰۰ — ویرایش چهارم',
          url: 'https://wallpost.ir/wp-content/uploads/2025/01/peyvast6-2800.pdf',
          note: 'منبع مقایسه‌ای؛ آن را با ویرایش پنجم یکسان تلقی نکن.',
        },
        {
          title: 'استاندارد ۲۸۰۰ — ویرایش چهارم',
          url: 'https://civil808.com/sites/default/files/publication/2800%20Standard%204th%20edition.pdf',
          note: 'فایل مرجع PDF ثبت‌شده در کتابخانه سایت.',
        },
      ],
      studySummary: [
        'نوع دیوار و روش طراحی باید پیش از انتخاب جزئیات مشخص شود؛ دیوار غیرسازه‌ای جداشده از قاب با دیوار میانقابی یکسان نیست.',
        'در خلاصه فعلی کتابخانه، حد ۴ متر برای برخی حالت‌های دیوار در ویرایش چهارم و دیوار بلوکی غیرمسلح در ویرایش پنجم ذکر شده؛ این خلاصه به معنی تأیید یکسان بودن شرایط یا جایگزین متن اصلی نیست.',
        'درز جداسازی باید امکان جابه‌جایی نسبی را فراهم کند؛ اندازه و جزئیات آن باید از متن معتبر و نقشه مصوب تعیین شود.',
        'اتصال لغزشی باید هم جابه‌جایی لازم و هم مهار خارج از صفحه را تأمین کند؛ ظرفیت بستر، انکر، پیچ و جوش باید بررسی شود.',
        'وادار، تیرک، بازشوها، نعل‌درگاه و تقاطع دیوارها نیازمند بررسی جداگانه بر اساس نوع دیوار، شرایط تکیه‌گاهی و محاسبات پروژه هستند.',
      ],
      caution: 'برای پاسخ به پرسش درباره شماره بند، عدد قطعی یا الزام آیین‌نامه‌ای، بدون مطالعه صفحه مربوط در PDF شماره بند یا نقل‌قول نساز. تفاوت ویرایش چهارم و پنجم را روشن نگه دار.',
    }
  }
  if (name === 'get_product_catalog') {
    try {
      const url = new URL('/api/products', request.url)
      const response = await fetch(url, { headers: { Accept: 'application/json' } })
      if (!response.ok) return { available: false, message: 'کاتالوگ موقتاً در دسترس نیست.' }
      const data = await response.json()
      const products = Array.isArray(data?.products) ? data.products : []
      const group = String(args.group || '').trim()
      const filtered = group ? products.filter((item) => String(item.group || item.name || '').includes(group)) : products
      return {
        updatedAt: data.updatedAt || 'نامشخص',
        products: filtered.slice(0, 20).map((item) => ({
          name: item.name,
          dimensions: item.dimensions,
          unit: item.unit,
          priceToman: item.priceToman,
          priceTomanWithAntiRust: item.priceTomanWithAntiRust,
          group: item.group,
        })),
        note: 'قیمت‌های کاتالوگ بدون مالیات بر ارزش افزوده هستند؛ مالیات فقط در پیش‌فاکتور با انتخاب گزینهٔ مستقل اضافه می‌شود. قیمت‌ها باید پیش از سفارش تأیید شوند.',
      }
    } catch {
      return { available: false, message: 'خواندن کاتالوگ سایت انجام نشد.' }
    }
  }
  if (name === 'open_site_module') {
    const allowed = new Set(['محاسبات وال‌پست', 'قیمت روز محصولات', 'قوانین و ضوابط وال‌پست', 'محاسبه توسط مهندس', 'تحلیل هوشمند نقشه'])
    if (!allowed.has(args.section)) return { available: false, message: 'این بخش شناخته نشد.' }
    if (args.section === 'تحلیل هوشمند نقشه' && !user?.id) {
      return {
        available: false,
        requiresLogin: true,
        message: 'برای بارگذاری و تحلیل نقشه باید وارد حساب کاربری شوی. برای شروع بدون ورود می‌توانی درخواست بررسی مهندس را ثبت کنی.',
        suggestedAction: {
          section: 'محاسبه توسط مهندس',
          reason: 'ثبت درخواست بررسی نقشه بدون نیاز به ورود به حساب کاربری',
        },
      }
    }
    return { suggestedAction: { section: args.section, reason: String(args.reason || '').slice(0, 240) } }
  }
  return { available: false, message: 'ابزار در دسترس نیست.' }
}

export async function onRequestPost({ request, env }) {
  const requestId = crypto.randomUUID().slice(0, 8)
  if (!isSameOrigin(request)) return jsonResponse({ ok: false, code: 'ORIGIN_REJECTED', message: 'مبدأ درخواست معتبر نیست.' }, 403)
  if (!hasDatabase(env)) return jsonResponse({ ok: false, code: 'SERVICE_UNAVAILABLE', message: 'پایگاه داده برای کنترل ایمنی درخواست در دسترس نیست.' }, 503)
  if (!env?.AI || typeof env.AI.run !== 'function') {
    return jsonResponse({ ok: false, code: 'AI_BINDING_MISSING', message: 'اتصال Workers AI با نام AI در تنظیمات Cloudflare Pages پیدا نشد.' }, 503)
  }

  let raw
  try {
    raw = await request.text()
  } catch {
    return jsonResponse({ ok: false, code: 'INVALID_BODY', message: 'خواندن درخواست ناموفق بود.' }, 400)
  }
  if (new TextEncoder().encode(raw).byteLength > MAX_BODY_BYTES) {
    return jsonResponse({ ok: false, code: 'BODY_TOO_LARGE', message: 'حجم پیام و تصویر بیش از حد مجاز است.' }, 413)
  }

  let body
  try {
    body = JSON.parse(raw)
  } catch {
    return jsonResponse({ ok: false, code: 'INVALID_JSON', message: 'ساختار درخواست معتبر نیست.' }, 400)
  }
  if (!body || typeof body !== 'object' || Array.isArray(body) || !Array.isArray(body.messages)) {
    return jsonResponse({ ok: false, code: 'INVALID_MESSAGES', message: 'متن گفتگو معتبر نیست.' }, 400)
  }

  const messages = body.messages.slice(-MAX_MESSAGES).map((message) => {
    const role = message?.role === 'assistant' ? 'assistant' : message?.role === 'user' ? 'user' : ''
    if (!role || typeof message?.content !== 'string') return null
    const content = message.content.trim().slice(0, MAX_TEXT_LENGTH)
    return content ? { role, content } : null
  }).filter(Boolean)
  if (!messages.length || messages[messages.length - 1].role !== 'user') {
    return jsonResponse({ ok: false, code: 'INVALID_MESSAGES', message: 'آخرین پیام باید پرسش کاربر باشد.' }, 400)
  }

  let imageDataUrl = ''
  if (body.image !== undefined && body.image !== null) {
    const mimeType = String(body.image.mimeType || '')
    const dataUrl = String(body.image.dataUrl || '')
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(mimeType) || !dataUrl.startsWith(`data:${mimeType};base64,`) || dataUrl.length > MAX_IMAGE_CHARS) {
      return jsonResponse({ ok: false, code: 'INVALID_IMAGE', message: 'تصویر باید JPG، PNG یا WebP و کمتر از ۲٫۵ مگابایت باشد.' }, 400)
    }
    imageDataUrl = dataUrl
  }

  const user = await currentUser(request, env)
  const allowed = await checkAssistantRateLimit(env.DB, request, user)
  if (!allowed) return jsonResponse({ ok: false, code: 'ASSISTANT_RATE_LIMIT', message: 'سهمیه موقت استفاده از دستیار تکمیل شده است. کمی بعد دوباره تلاش کن.' }, 429)

  const modelMessages = [{ role: 'system', content: SYSTEM_PROMPT }, ...messages]
  if (imageDataUrl) {
    const last = modelMessages[modelMessages.length - 1]
    last.content = [
      { type: 'text', text: last.content || 'این تصویر را از دید مهندسی ساختمان و وال‌پست بررسی مقدماتی کن.' },
      { type: 'image_url', image_url: { url: imageDataUrl } },
    ]
  }

  let result
  try {
    result = await env.AI.run(MODEL, {
      messages: modelMessages,
      tools: TOOL_DEFINITIONS.map((tool) => ({
        type: 'function',
        function: tool,
      })),
      max_tokens: imageDataUrl ? 950 : 750,
      temperature: 0.25,
      chat_template_kwargs: { enable_thinking: false },
    }, { rejectIfBusy: true })
  } catch (error) {
    console.error('Workers AI assistant request failed:', { requestId, name: error?.name || 'Error' })
    return jsonResponse({ ok: false, code: 'AI_TEMPORARILY_UNAVAILABLE', message: 'سرویس هوش مصنوعی موقتاً مشغول است یا سهمیه در دسترس نیست. کمی بعد دوباره تلاش کن.' }, 503)
  }

  let suggestedAction = null
  const toolCalls = Array.isArray(result?.tool_calls)
    ? result.tool_calls.slice(0, 3)
    : Array.isArray(result?.choices?.[0]?.message?.tool_calls)
      ? result.choices[0].message.tool_calls.slice(0, 3)
      : []
  if (toolCalls.length) {
    const assistantToolCalls = []
    const toolMessages = []
    for (let index = 0; index < toolCalls.length; index += 1) {
      const call = toolCalls[index]
      const toolName = String(call?.name || call?.function?.name || '')
      const rawArguments = call?.arguments ?? call?.function?.arguments
      const args = parseToolArguments(rawArguments)
      const callId = String(call?.id || `mw-${requestId}-${index + 1}`)
      const argumentsText = typeof rawArguments === 'string' ? rawArguments : JSON.stringify(args)
      assistantToolCalls.push({
        id: callId,
        type: 'function',
        function: { name: toolName, arguments: argumentsText },
      })
      const toolResult = await executeTool(toolName, args, request, user)
      if (toolResult?.suggestedAction) suggestedAction = toolResult.suggestedAction
      toolMessages.push({
        role: 'tool',
        tool_call_id: callId,
        name: toolName,
        content: JSON.stringify(toolResult),
      })
    }
    try {
      result = await env.AI.run(MODEL, {
        messages: [
          ...modelMessages,
          { role: 'assistant', content: null, tool_calls: assistantToolCalls },
          ...toolMessages,
        ],
        max_tokens: 750,
        temperature: 0.2,
        chat_template_kwargs: { enable_thinking: false },
      }, { rejectIfBusy: true })
    } catch (error) {
      console.error('Workers AI follow-up request failed:', { requestId, name: error?.name || 'Error' })
      return jsonResponse({ ok: false, code: 'AI_FOLLOWUP_FAILED', message: 'اطلاعات ابزار دریافت شد، اما ساخت پاسخ نهایی ناموفق بود. دوباره تلاش کن.' }, 503)
    }
  }

  const answer = modelText(result).trim().slice(0, 12000)
  if (!answer) {
    console.error('Workers AI returned an empty assistant response.', { requestId, model: MODEL })
    return jsonResponse({ ok: false, code: 'EMPTY_AI_RESPONSE', message: 'پاسخ دستیار خالی بود؛ پرسش را کوتاه‌تر و دوباره ارسال کن.' }, 502)
  }

  return jsonResponse({
    ok: true,
    answer,
    model: MODEL,
    suggestedAction,
    usage: result?.usage ? {
      promptTokens: Number(result.usage.prompt_tokens || result.usage.input_tokens || 0),
      completionTokens: Number(result.usage.completion_tokens || result.usage.output_tokens || 0),
    } : undefined,
  })
}
