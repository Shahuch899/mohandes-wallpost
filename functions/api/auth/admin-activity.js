import {
  currentUser, hasDatabase, isSameOrigin, jsonResponse, touchCurrentAdminSession,
} from '../../_shared/auth.js'

export async function onRequestPost({ request, env }) {
  if (!isSameOrigin(request)) return jsonResponse({ ok: false, message: 'مبدأ درخواست معتبر نیست.' }, 403)
  if (!hasDatabase(env)) return jsonResponse({ ok: false, message: 'پایگاه داده در دسترس نیست.' }, 503)
  const user = await currentUser(request, env)
  if (!user) return jsonResponse({ ok: false, message: 'نشست مدیر پایان یافته است.' }, 401)
  if (user.role !== 'admin') return jsonResponse({ ok: false, message: 'دسترسی مدیر لازم است.' }, 403)
  try {
    const touched = await touchCurrentAdminSession(request, env, user.id)
    if (!touched) return jsonResponse({ ok: false, message: 'نشست مدیر معتبر نیست.' }, 401)
    return jsonResponse({ ok: true })
  } catch (error) {
    console.error('Admin activity update failed:', error)
    return jsonResponse({ ok: false, message: 'تمدید نشست انجام نشد.' }, 500)
  }
}
