import { currentUser, hasDatabase, isSameOrigin, jsonResponse } from '../_shared/auth.js'

const MAX_BYTES = 15 * 1024 * 1024
const ALLOWED = new Set(['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])

function sniff(bytes) {
  if (bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) return 'application/pdf'
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg'
  if ([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a].every((v,i)=>bytes[i]===v)) return 'image/png'
  if (bytes[0]===0x52 && bytes[1]===0x49 && bytes[2]===0x46 && bytes[3]===0x46 && bytes[8]===0x57 && bytes[9]===0x45 && bytes[10]===0x42 && bytes[11]===0x50) return 'image/webp'
  return null
}

export async function onRequestPost({ request, env }) {
  if (!isSameOrigin(request)) return jsonResponse({ ok:false, message:'درخواست از مبدأ نامعتبر رد شد.' },403)
  if (!hasDatabase(env)) return jsonResponse({ ok:false, message:'پایگاه داده در دسترس نیست؛ نشست امن بررسی نشد.' },503)

  let user
  try { user = await currentUser(request, env) }
  catch (error) {
    console.error('Plan analysis session check failed:', error)
    return jsonResponse({ ok:false, message:'بررسی نشست کاربر انجام نشد.' },500)
  }
  if (!user) return jsonResponse({ ok:false, message:'برای تحلیل نقشه ابتدا وارد حساب کاربری شو.' },401)

  if (!env.PLAN_VISION_API_KEY || !env.PLAN_VISION_MODEL) {
    return jsonResponse({
      ok:false,
      code:'VISION_PROVIDER_NOT_CONFIGURED',
      message:'موتور واقعی تحلیل نقشه هنوز در تنظیمات سرور فعال نشده است؛ هیچ تحلیلی انجام نشد.'
    },503)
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
  const detectedType = sniff(bytes)
  if (!detectedType || detectedType !== file.type) return jsonResponse({ok:false,message:'نوع واقعی فایل با نوع اعلام‌شده سازگار نیست.'},415)

  return jsonResponse({
    ok:false,
    code:'VISION_ADAPTER_NOT_ENABLED',
    message:'فایل با موفقیت اعتبارسنجی شد، اما اتصال نهایی موتور بینایی هنوز کامل نشده است؛ هیچ نتیجه ساختگی صادر نمی‌شود.'
  },503)
}
