import { currentUser, hasDatabase, isSameOrigin, jsonResponse, readJsonBody } from '../../_shared/auth.js'

const MAX_BODY_BYTES = 8 * 1024 * 1024
const MAX_IMAGE_CHARS = 7 * 1024 * 1024
const MODEL = '@cf/meta/llama-3.2-11b-vision-instruct'

const ANALYSIS_PROMPT = `تو دستیار بینایی ماشین برای بررسی اولیه نقشه‌های ساختمان هستی. تصویر را با دقت بررسی کن و فقط JSON معتبر برگردان؛ هیچ متن یا markdown بیرون JSON ننویس.
هدف: تشخیص نوع نقشه، دیوارهای پیرامونی، تیغه‌های داخلی، ستون‌ها، درها و پنجره‌ها، و خواندن اندازه‌های چاپ‌شده.
قواعد بسیار مهم:
- اگر تصویر نقشه معماری نیست یا تشخیص ممکن نیست، isArchitecturalPlan را false بگذار و دلیل را در notes بنویس.
- طول دیوار را فقط وقتی عدد بده که از اندازه‌گذاری قابل‌خواندن یا جمع/تفریق روشن اندازه‌های درج‌شده قابل استنتاج باشد. اگر صرفاً از ظاهر تصویر حدس می‌زنی، lengthM را null بگذار و source را "unknown" قرار بده.
- source فقط یکی از "dimension_label", "derived_from_dimensions", "unknown" باشد.
- اندازه‌های چاپ‌شده را همان‌طور که قابل تشخیص‌اند در dimensions ثبت کن. واحد را مشخص کن؛ اگر مبهم است value را null بگذار.
- دیوارها را با شناسه‌های W1 و W2 و ...، ستون‌ها را با C1 و C2 و ...، بازشوها را با O1 و O2 و ... مشخص کن.
- wallType یکی از "exterior", "interior", "uncertain" باشد. ستون فقط وقتی ستون به نظر می‌رسد ثبت شود؛ چهارگوش بودن به‌تنهایی کافی نیست.
- confidence عددی بین 0 و 1 باشد. مختصات normalized x/y (بین 0 و 1) را فقط برای محل تقریبی مرکز/نقطه روی خود تصویر بده؛ اگر مطمئن نیستی null.
- هیچ طول، ضخامت، ارتفاع یا مقیاسی را از عرف ساختمان فرض نکن. نقشه ممکن است چرخیده، ناقص یا کم‌کیفیت باشد.
- warnings را برای متن ناخوانا، ابعاد متناقض، نقشه ناقص، یا نیاز به صفحه/برش واضح‌تر پر کن.
- در notes روشن کن که این تشخیص اولیه است و جای بررسی مهندس را نمی‌گیرد.
ساختار JSON دقیق:
{
 "isArchitecturalPlan": boolean,
 "drawingType": string,
 "overallConfidence": number,
 "summary": string,
 "walls": [{"id":string,"wallType":"exterior|interior|uncertain","lengthM":number|null,"source":"dimension_label|derived_from_dimensions|unknown","thicknessCm":number|null,"confidence":number,"label":string,"x":number|null,"y":number|null}],
 "columns": [{"id":string,"label":string,"confidence":number,"x":number|null,"y":number|null,"sizeText":string|null}],
 "openings": [{"id":string,"openingType":"door|window|unknown","label":string,"confidence":number,"x":number|null,"y":number|null}],
 "dimensions": [{"label":string,"value":number|null,"unit":"m|cm|mm|unknown","confidence":number}],
 "warnings": [string],
 "notes": [string]
}`

function parseModelJson(value) {
  if (typeof value !== 'string') return null
  const cleaned = value.trim().replace(/^\uFEFF/, '')
  const start = cleaned.indexOf('{')
  const end = cleaned.lastIndexOf('}')
  if (start < 0 || end <= start) return null
  try {
    return JSON.parse(cleaned.slice(start, end + 1))
  } catch {
    return null
  }
}

function validPoint(point) {
  return point === null || (typeof point === 'number' && Number.isFinite(point) && point >= 0 && point <= 1)
}

function sanitizeDetection(data) {
  if (!data || typeof data !== 'object' || typeof data.isArchitecturalPlan !== 'boolean') return null
  const clampConfidence = (value) => Number.isFinite(Number(value)) ? Math.max(0, Math.min(1, Number(value))) : 0
  const safeText = (value, max = 300) => typeof value === 'string' ? value.slice(0, max) : ''
  const safeArray = (value) => Array.isArray(value) ? value.slice(0, 120) : []
  const walls = safeArray(data.walls).map((wall, index) => ({
    id: safeText(wall?.id, 20) || `W${index + 1}`,
    wallType: ['exterior', 'interior', 'uncertain'].includes(wall?.wallType) ? wall.wallType : 'uncertain',
    lengthM: Number.isFinite(wall?.lengthM) && wall.lengthM > 0 && wall.lengthM <= 1000 ? wall.lengthM : null,
    source: ['dimension_label', 'derived_from_dimensions', 'unknown'].includes(wall?.source) ? wall.source : 'unknown',
    thicknessCm: Number.isFinite(wall?.thicknessCm) && wall.thicknessCm > 0 && wall.thicknessCm <= 200 ? wall.thicknessCm : null,
    confidence: clampConfidence(wall?.confidence),
    label: safeText(wall?.label, 160),
    x: validPoint(wall?.x) ? wall.x : null,
    y: validPoint(wall?.y) ? wall.y : null,
    startX: validPoint(wall?.startX) ? wall.startX : null,
    startY: validPoint(wall?.startY) ? wall.startY : null,
    endX: validPoint(wall?.endX) ? wall.endX : null,
    endY: validPoint(wall?.endY) ? wall.endY : null,
  }))
  const columns = safeArray(data.columns).map((column, index) => ({
    id: safeText(column?.id, 20) || `C${index + 1}`,
    label: safeText(column?.label, 120),
    confidence: clampConfidence(column?.confidence),
    x: validPoint(column?.x) ? column.x : null,
    y: validPoint(column?.y) ? column.y : null,
    sizeText: column?.sizeText == null ? null : safeText(column.sizeText, 80),
  }))
  const openings = safeArray(data.openings).map((opening, index) => ({
    id: safeText(opening?.id, 20) || `O${index + 1}`,
    openingType: ['door', 'window', 'unknown'].includes(opening?.openingType) ? opening.openingType : 'unknown',
    label: safeText(opening?.label, 120),
    confidence: clampConfidence(opening?.confidence),
    x: validPoint(opening?.x) ? opening.x : null,
    y: validPoint(opening?.y) ? opening.y : null,
  }))
  const dimensions = safeArray(data.dimensions).map((dimension) => ({
    label: safeText(dimension?.label, 80),
    value: Number.isFinite(dimension?.value) && dimension.value > 0 && dimension.value <= 100000 ? dimension.value : null,
    unit: ['m', 'cm', 'mm', 'unknown'].includes(dimension?.unit) ? dimension.unit : 'unknown',
    confidence: clampConfidence(dimension?.confidence),
  }))
  return {
    isArchitecturalPlan: data.isArchitecturalPlan,
    drawingType: safeText(data.drawingType, 100),
    overallConfidence: clampConfidence(data.overallConfidence),
    summary: safeText(data.summary, 1000),
    walls,
    columns,
    openings,
    dimensions,
    warnings: safeArray(data.warnings).map((item) => safeText(item, 300)).filter(Boolean),
    notes: safeArray(data.notes).map((item) => safeText(item, 300)).filter(Boolean),
  }
}

export async function onRequestPost({ request, env }) {
  if (!isSameOrigin(request)) return jsonResponse({ ok: false, message: 'مبدأ درخواست معتبر نیست.' }, 403)
  if (!hasDatabase(env)) return jsonResponse({ ok: false, message: 'اتصال پایگاه داده در محیط اجرا پیدا نشد.' }, 503)

  let user
  try {
    user = await currentUser(request, env)
  } catch (error) {
    console.error('Plan analysis session check failed:', error)
    return jsonResponse({ ok: false, message: 'بررسی ورود به حساب انجام نشد.' }, 500)
  }
  if (!user) return jsonResponse({ ok: false, message: 'برای تحلیل نقشه ابتدا وارد حساب کاربری شو.' }, 401)
  if (!env.AI || typeof env.AI.run !== 'function') {
    return jsonResponse({ ok: false, code: 'AI_BINDING_MISSING', message: 'موتور هوش مصنوعی هنوز به محیط Cloudflare متصل نشده است. باید AI binding با نام AI در تنظیمات پروژه فعال شود و سپس Preview دوباره منتشر شود.' }, 503)
  }

  const body = await readJsonBody(request, MAX_BODY_BYTES)
  if (!body.ok) return jsonResponse({ ok: false, message: body.message }, 400)
  const { imageBase64, mimeType } = body.data || {}
  if (typeof imageBase64 !== 'string' || imageBase64.length < 100 || imageBase64.length > MAX_IMAGE_CHARS ||
      !/^[A-Za-z0-9+/]+={0,2}$/.test(imageBase64) ||
      !['image/jpeg', 'image/png', 'image/webp'].includes(mimeType)) {
    return jsonResponse({ ok: false, message: 'تصویر معتبر نیست یا حجم آن زیاد است. تصویر واضح JPG، PNG یا WebP انتخاب کن.' }, 400)
  }

  try {
    const result = await env.AI.run(MODEL, {
      messages: [{
        role: 'user',
        content: [
          { type: 'text', text: ANALYSIS_PROMPT },
          { type: 'image', image: imageBase64 },
        ],
      }],
      max_tokens: 3500,
    })
    const raw = typeof result?.response === 'string' ? result.response : typeof result?.choices?.[0]?.message?.content === 'string' ? result.choices[0].message.content : ''
    const parsed = parseModelJson(raw)
    const analysis = sanitizeDetection(parsed)
    if (!analysis) {
      return jsonResponse({ ok: false, message: 'هوش مصنوعی پاسخ قابل‌خواندن تولید نکرد. لطفاً عکس واضح‌تر یا برش نزدیک‌تری از نقشه بفرست.' }, 502)
    }
    return jsonResponse({ ok: true, analysis, model: MODEL, reviewedByUser: false })
  } catch (error) {
    console.error('AI plan analysis failed:', error)
    return jsonResponse({ ok: false, message: 'تحلیل نقشه انجام نشد. تنظیمات مدل هوش مصنوعی را بررسی کن یا بعداً دوباره تلاش کن.' }, 502)
  }
}
