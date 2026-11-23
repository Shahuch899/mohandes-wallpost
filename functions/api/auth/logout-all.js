import {
  clearSessionCookie, currentUser, deleteAllUserSessions, hasDatabase,
  isSameOrigin, jsonResponse,
} from '../../_shared/auth.js'

export async function onRequestPost({ request, env }) {
  if (!isSameOrigin(request)) return jsonResponse({ ok: false, message: 'مبدأ درخواست معتبر نیست.' }, 403)
  if (!hasDatabase(env)) return jsonResponse({ ok: false, message: 'پایگاه داده در دسترس نیست.' }, 503)
  const user = await currentUser(request, env)
  if (!user) return jsonResponse({ ok: false, message: 'نشست معتبر نیست یا به دلیل بی‌کاری پایان یافته است.' }, 401, { 'Set-Cookie': clearSessionCookie() })
  if (user.role !== 'admin') return jsonResponse({ ok: false, message: 'فقط مدیر سامانه می‌تواند همه نشست‌ها را ببندد.' }, 403)
  try {
    await deleteAllUserSessions(user.id, env)
    return jsonResponse({ ok: true, message: 'تمام نشست‌های مدیر از همه دستگاه‌ها خارج شدند.' }, 200, { 'Set-Cookie': clearSessionCookie() })
  } catch (error) {
    console.error('Admin global logout failed:', error)
    return jsonResponse({ ok: false, message: 'خروج از همه دستگاه‌ها انجام نشد.' }, 500)
  }
}
