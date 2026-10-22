import { currentUser, hasDatabase, isSameOrigin, jsonResponse } from '../_shared/auth.js'

const MAX_BYTES = 15 * 1024 * 1024
const ALLOWED = new Set(['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])
const INSTRUCTIONS = `You are a careful architectural-drawing reader for Mohandes Wallpost, not a design or calculation engineer. Inspect the entire supplied document, page by page, before summarizing it. For a PDF, report every page in the file in original order; do not silently skip repeated, blank-looking, rotated, dense, or hard-to-read pages. Read Persian and Latin text, dimension strings, decimal values, units, level/floor labels, title blocks, notes, legends, door/window tags, grid labels, and drawing titles where visible. Keep the original dimension text exactly as seen and put numeric interpretation separately only when unambiguous. Record uncertainty, clipping, blur, rotation, conflicts, and missing information explicitly. Distinguish direct observations from inferences. Do not mistake furniture, hatches, dimension lines, symbols, or annotations for physical walls or columns. Never infer real-world lengths from pixels alone; scale may be known only from a clearly readable scale or a clearly identified reference dimension. Do not choose wallpost positions, calculate materials, or create an invoice. Do not claim the drawing is fully read if any page or important region is unreadable. Return only valid JSON; unknown values must be null and unsupported arrays should be empty.`

function sniff(bytes) {
  if (bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) return 'application/pdf'
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg'
  if ([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a].every((v,i)=>bytes[i]===v)) return 'image/png'
  if (bytes[0]===0x52 && bytes[1]===0x49 && bytes[2]===0x46 && bytes[3]===0x46 && bytes[8]===0x57 && bytes[9]===0x45 && bytes[10]===0x42 && bytes[11]===0x50) return 'image/webp'
  return null
}

function toBase64(bytes) {
  let binary = ''
  for (let i=0; i<bytes.length; i+=0x8000) binary += String.fromCharCode(...bytes.subarray(i,i+0x8000))
  return btoa(binary)
}

function extractOutput(payload) {
  const parts = (payload.output || []).flatMap(item => item.content || [])
  const text = parts.find(item => item.type === 'output_text')?.text
  if (!text) throw new Error('empty-output')
  return JSON.parse(text)
}

export async function onRequestPost({ request, env }) {
  if (!isSameOrigin(request)) return jsonResponse({ok:false,message:'درخواست از مبدأ نامعتبر رد شد.'},403)
  if (!hasDatabase(env)) return jsonResponse({ok:false,message:'پایگاه داده در دسترس نیست؛ نشست امن بررسی نشد.'},503)

  let user
  try { user = await currentUser(request, env) }
  catch (error) {
    console.error('Plan analysis session check failed:', error)
    return jsonResponse({ok:false,message:'بررسی نشست کاربر انجام نشد.'},500)
  }
  if (!user) return jsonResponse({ok:false,message:'برای تحلیل نقشه ابتدا وارد حساب کاربری شو.'},401)

  if (!env.PLAN_VISION_API_KEY || !env.PLAN_VISION_MODEL) {
    return jsonResponse({ok:false,code:'VISION_PROVIDER_NOT_CONFIGURED',message:'موتور واقعی تحلیل نقشه هنوز در تنظیمات سرور فعال نشده است؛ هیچ تحلیلی انجام نشد.'},503)
  }

  let form
  try { form = await request.formData() }
  catch { return jsonResponse({ok:false,message:'فایل ارسالی خوانده نشد.'},400) }
  const file = form.get('file')
  if (!file || typeof file.arrayBuffer !== 'function') return jsonResponse({ok:false,message:'یک فایل PDF یا تصویر انتخاب کن.'},400)
  if (file.size < 1 || file.size > MAX_BYTES) return jsonResponse({ok:false,message:'حجم فایل باید حداکثر ۱۵ مگابایت باشد.'},413)
  if (!ALLOWED.has(file.type)) return jsonResponse({ok:false,message:'فقط PDF، JPG، PNG یا WebP پذیرفته می‌شود.'},415)

  let bytes
  try { bytes = new Uint8Array(await file.arrayBuffer()) }
  catch { return jsonResponse({ok:false,message:'خواندن فایل ناموفق بود.'},400) }
  const mediaType = sniff(bytes)
  if (!mediaType || mediaType !== file.type) return jsonResponse({ok:false,message:'نوع واقعی فایل با نوع اعلام‌شده سازگار نیست.'},415)

  // Keep accidental loops and unexpected usage from generating unlimited provider charges.
  try {
    await env.DB.prepare(
      'CREATE TABLE IF NOT EXISTS plan_analysis_rate_limits (user_id TEXT PRIMARY KEY, window_started_at INTEGER NOT NULL, attempts INTEGER NOT NULL)',
    ).run()
    const now = Math.floor(Date.now() / 1000)
    await env.DB.prepare(
      `INSERT INTO plan_analysis_rate_limits (user_id, window_started_at, attempts)
       VALUES (?1, ?2, 1)
       ON CONFLICT(user_id) DO UPDATE SET
         window_started_at = CASE WHEN (?2 - window_started_at) >= 3600 THEN ?2 ELSE window_started_at END,
         attempts = CASE WHEN (?2 - window_started_at) >= 3600 THEN 1 ELSE attempts + 1 END`,
    ).bind(user.id, now).run()
    const quota = await env.DB.prepare(
      'SELECT attempts FROM plan_analysis_rate_limits WHERE user_id = ?1 LIMIT 1',
    ).bind(user.id).first()
    if (Number(quota?.attempts || 0) > 5) {
      return jsonResponse({ok:false,message:'برای کنترل هزینه، سقف آزمایشی تحلیل ۵ درخواست در ساعت است.'},429)
    }
  } catch (error) {
    console.error('Plan analysis quota check failed:', error)
    return jsonResponse({ok:false,message:'کنترل سهمیه تحلیل انجام نشد؛ درخواست برای امنیت متوقف شد.'},503)
  }

  let endpoint
  try {
    endpoint = new URL(env.PLAN_VISION_API_URL || 'https://api.openai.com/v1/responses')
    if (endpoint.protocol !== 'https:') throw new Error('https-required')
  } catch {
    return jsonResponse({ok:false,message:'نشانی سرویس تحلیل باید HTTPS معتبر باشد.'},500)
  }

  const data = 'data:' + mediaType + ';base64,' + toBase64(bytes)
  const drawing = mediaType === 'application/pdf'
    ? {type:'input_file',filename:String(file.name || 'plan.pdf').slice(0,100),file_data:data,detail:'high'}
    : {type:'input_image',image_url:data,detail:'high'}
  const prompt = `Read the entire document in a deliberate page-by-page pass. First inventory every page, then transcribe visible dimensions and notes, then list physical drawing elements and only relationships that are visually supported. Return a JSON object with these keys:
{
 "status":"reliable | needs_review | insufficient_information",
 "pages":[{"pageIndex":0,"pageType":"architectural | structural | mechanical | electrical | mixed | unknown","rotationDegrees":0,"readability":"clear | partial | poor","title":null,"floor":null,"units":null,"notes":[],"unreadableAreas":[]}],
 "observations":[{"pageIndex":0,"type":"column | beam | wall | door | window | opening | dimension | stair | furniture | hatch | annotation | other | unknown","bbox":[0,0,1000,1000],"label":null,"confidence":0.0,"evidence":"direct_observation | inference","properties":{}}],
 "dimensions":[{"pageIndex":0,"text":"","value":null,"unit":null,"bbox":[0,0,1000,1000],"confidence":0.0,"status":"read | uncertain | conflicting"}],
 "relationships":[{"fromObservationIndex":0,"relation":"touches | aligned_with | contains | adjacent_to | crosses | near | unknown","toObservationIndex":1,"confidence":0.0}],
 "scale":{"status":"known | inferred | unknown","referenceDimension":null,"notes":""},
 "conflicts":[],"missingInformation":[],"summary":""
}
Use zero-based pageIndex and normalized bbox [x,y,width,height] in range 0..1000. The pages array must contain one entry for every page, in document order. Preserve dimension text exactly (including Persian/Arabic digits, separators, units, and signs); set value only if its numeric meaning is unambiguous. Include readable titles, scale notation, floor/level names, grid labels, section/detail references, legends, and notes in page notes or observations. Record unreadable regions rather than guessing. A dimension value is not automatically a wall length; explain ambiguous context in notes/conflicts. Never treat furniture, hatches, dimension lines, or annotations as walls. Do not fabricate relationships to make the drawing look complete. If uncertain, lower confidence and report it. If a page cannot be read, keep the page entry and mark readability poor/partial. This is not a placement, engineering calculation, bill of materials, or invoice.`

  let response
  try {
    response = await fetch(endpoint.toString(), {
      method:'POST',
      headers:{Authorization:'Bearer ' + env.PLAN_VISION_API_KEY,'Content-Type':'application/json'},
      body:JSON.stringify({
        model:env.PLAN_VISION_MODEL,
        instructions:INSTRUCTIONS,
        input:[{role:'user',content:[drawing,{type:'input_text',text:prompt}]}],
        max_output_tokens:9000,
        text:{format:{type:'json_object'}}
      })
    })
  } catch (error) {
    console.error('Vision provider connection failed:', error)
    return jsonResponse({ok:false,message:'اتصال به سرویس تحلیل برقرار نشد؛ هیچ نتیجه‌ای صادر نشد.'},502)
  }

  if (!response.ok) {
    console.error('Vision provider status:',response.status)
    const status = response.status === 429 ? 429 : 502
    return jsonResponse({ok:false,message:response.status === 401 || response.status === 403 ? 'کلید یا دسترسی سرویس تحلیل معتبر نیست.' : response.status === 429 ? 'محدودیت درخواست سرویس تحلیل فعال شده؛ بعداً تلاش کن.' : 'سرویس تحلیل پاسخ موفق نداد؛ نتیجه‌ای صادر نشد.'},status)
  }

  let analysis
  try { analysis = extractOutput(await response.json()) }
  catch (error) {
    console.error('Vision response JSON invalid:', error)
    return jsonResponse({ok:false,message:'پاسخ موتور تحلیل قابل‌خواندن نبود؛ نتیجه رد شد.'},502)
  }

  const statuses = new Set(['reliable','needs_review','insufficient_information'])
  if (!analysis || !statuses.has(analysis.status) || !Array.isArray(analysis.pages) ||
      !Array.isArray(analysis.observations) || !Array.isArray(analysis.dimensions) ||
      !Array.isArray(analysis.relationships) || !Array.isArray(analysis.conflicts) ||
      !Array.isArray(analysis.missingInformation)) {
    return jsonResponse({ok:false,message:'ساختار تحلیل ناقص بود؛ نتیجه برای جلوگیری از خطای مهندسی رد شد.'},502)
  }

  const isBox = (box) => Array.isArray(box) && box.length === 4 &&
    box.every((value) => Number.isFinite(value) && value >= 0 && value <= 1000) &&
    box[0] + box[2] <= 1000 && box[1] + box[3] <= 1000
  const isConfidence = (value) => Number.isFinite(value) && value >= 0 && value <= 1
  const isPageIndex = (value) => Number.isInteger(value) && value >= 0 && value < analysis.pages.length
  const validTextArray = (value) => Array.isArray(value) && value.every((item) => typeof item === 'string')
  const pageTypes = new Set(['architectural','structural','mechanical','electrical','mixed','unknown'])
  const readabilityValues = new Set(['clear','partial','poor'])
  const observationTypes = new Set(['column','beam','wall','door','window','opening','dimension','stair','furniture','hatch','annotation','other','unknown'])
  const relationTypes = new Set(['touches','aligned_with','contains','adjacent_to','crosses','near','unknown'])
  const dimensionStatuses = new Set(['read','uncertain','conflicting'])
  if (analysis.pages.length > 100 || analysis.observations.length > 1000 || analysis.dimensions.length > 1000 || analysis.relationships.length > 3000 || analysis.conflicts.length > 100 || analysis.missingInformation.length > 100) {
    return jsonResponse({ok:false,message:'پاسخ موتور تحلیل بیش از حد بزرگ بود؛ برای جلوگیری از نمایش داده نامعتبر رد شد.'},502)
  }
  const pageIndexes = analysis.pages.map((page) => page?.pageIndex)
  const uniquePageIndexes = new Set(pageIndexes)
  const pageInventoryComplete = analysis.pages.length > 0 && uniquePageIndexes.size === analysis.pages.length &&
    pageIndexes.every((pageIndex) => Number.isInteger(pageIndex) && pageIndex >= 0) &&
    [...uniquePageIndexes].every((pageIndex) => pageIndex < analysis.pages.length) &&
    Array.from({length: analysis.pages.length}, (_, index) => index).every((index) => uniquePageIndexes.has(index))
  const validPages = pageInventoryComplete && analysis.pages.every((page) => page && isPageIndex(page.pageIndex) &&
    pageTypes.has(page.pageType) && readabilityValues.has(page.readability) &&
    (page.rotationDegrees == null || (Number.isInteger(page.rotationDegrees) && page.rotationDegrees >= 0 && page.rotationDegrees < 360)) &&
    validTextArray(page.notes || []) && validTextArray(page.unreadableAreas || []))
  const validObservations = analysis.observations.every((item) => item && isPageIndex(item.pageIndex) &&
    observationTypes.has(item.type) && isBox(item.bbox) && isConfidence(item.confidence) &&
    ['direct_observation','inference'].includes(item.evidence) &&
    (item.label == null || typeof item.label === 'string') &&
    (item.properties == null || (typeof item.properties === 'object' && !Array.isArray(item.properties))))
  const validDimensions = analysis.dimensions.every((item) => item && isPageIndex(item.pageIndex) &&
    typeof item.text === 'string' && isBox(item.bbox) && isConfidence(item.confidence) &&
    (item.value == null || Number.isFinite(item.value)) && (item.unit == null || typeof item.unit === 'string') &&
    dimensionStatuses.has(item.status))
  const validRelationships = analysis.relationships.every((item) => item &&
    Number.isInteger(item.fromObservationIndex) && item.fromObservationIndex >= 0 && item.fromObservationIndex < analysis.observations.length &&
    Number.isInteger(item.toObservationIndex) && item.toObservationIndex >= 0 && item.toObservationIndex < analysis.observations.length &&
    relationTypes.has(item.relation) && isConfidence(item.confidence))
  const validScale = analysis.scale == null || (['known','inferred','unknown'].includes(analysis.scale.status) &&
    (analysis.scale.referenceDimension == null || typeof analysis.scale.referenceDimension === 'string') &&
    (analysis.scale.notes == null || typeof analysis.scale.notes === 'string'))
  if (!validPages || !validObservations || !validDimensions || !validRelationships || !validScale ||
      !validTextArray(analysis.conflicts) || !validTextArray(analysis.missingInformation) || typeof analysis.summary !== 'string') {
    return jsonResponse({ok:false,message:'بخشی از داده‌های تحلیل ساختار معتبر نداشت؛ نتیجه برای بازبینی دوباره رد شد.'},502)
  }

  return jsonResponse({
    ok:true,
    stage:'plan_reading_and_understanding',
    analysis,
    disclaimer:'این فقط مرحله خواندن و درک اولیه نقشه است؛ جانمایی وال‌پست، محاسبه مصالح و فاکتور هنوز انجام نشده‌اند.'
  })
}
