import { currentUser, hasDatabase, isSameOrigin, jsonResponse } from '../_shared/auth.js'

const MAX_BYTES = 15 * 1024 * 1024
const ALLOWED = new Set(['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])
const INSTRUCTIONS = `You are the first-stage plan-reading assistant for Mohandes Wallpost. Read every PDF page or the supplied image carefully. Do not invent dimensions, objects, or engineering decisions. This stage only reads and structures the drawing: do not choose wallpost positions, calculate materials, or create an invoice. Distinguish directly observed facts from inferences. Pixel distances alone are not real-world measurements. Return only valid JSON. Unknown values must be null.`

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
    ? {type:'input_file',filename:String(file.name || 'plan.pdf').slice(0,100),file_data:data}
    : {type:'input_image',image_url:data,detail:'high'}
  const prompt = `Read all pages and return a JSON object with these keys:
{
 "status":"reliable | needs_review | insufficient_information",
 "pages":[{"pageIndex":0,"pageType":"architectural | structural | mechanical | electrical | mixed | unknown","rotationDegrees":0,"readability":"clear | partial | poor","title":null,"floor":null,"units":null,"notes":[],"unreadableAreas":[]}],
 "observations":[{"pageIndex":0,"type":"column | beam | wall | door | window | opening | dimension | stair | furniture | hatch | annotation | other | unknown","bbox":[0,0,1000,1000],"label":null,"confidence":0.0,"evidence":"direct_observation | inference","properties":{}}],
 "dimensions":[{"pageIndex":0,"text":"","value":null,"unit":null,"bbox":[0,0,1000,1000],"confidence":0.0,"status":"read | uncertain | conflicting"}],
 "relationships":[{"fromObservationIndex":0,"relation":"touches | aligned_with | contains | adjacent_to | crosses | near | unknown","toObservationIndex":1,"confidence":0.0}],
 "scale":{"status":"known | inferred | unknown","referenceDimension":null,"notes":""},
 "conflicts":[],"missingInformation":[],"summary":""
}
Use zero-based pageIndex and normalized bbox [x,y,width,height] in range 0..1000. Include Persian and Latin dimension text exactly where possible. Never treat furniture, hatches, or dimension lines as walls. If uncertain, lower confidence and report it. This is not a placement, engineering calculation, bill of materials, or invoice.`

  let response
  try {
    response = await fetch(endpoint.toString(), {
      method:'POST',
      headers:{Authorization:'Bearer ' + env.PLAN_VISION_API_KEY,'Content-Type':'application/json'},
      body:JSON.stringify({
        model:env.PLAN_VISION_MODEL,
        instructions:INSTRUCTIONS,
        input:[{role:'user',content:[drawing,{type:'input_text',text:prompt}]}],
        max_output_tokens:5000,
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

  return jsonResponse({
    ok:true,
    stage:'plan_reading_and_understanding',
    analysis,
    disclaimer:'این فقط مرحله خواندن و درک اولیه نقشه است؛ جانمایی وال‌پست، محاسبه مصالح و فاکتور هنوز انجام نشده‌اند.'
  })
}
