import {
  clearSessionCookie,
  deleteCurrentSession,
  hasDatabase,
  isSameOrigin,
  jsonResponse,
} from '../../_shared/auth.js'

export async function onRequestPost({ request, env }) {
  if (!isSameOrigin(request)) {
    return jsonResponse({ ok: false, message: 'درخواست از مبدأ نامعتبر رد شد.' }, 403, { 'Set-Cookie': clearSessionCookie() })
  }
  if (!hasDatabase(env)) {
    return jsonResponse({ ok: false, message: 'پایگاه داده در محیط اجرا در دسترس نیست.' }, 500)
  }
  try {
    await deleteCurrentSession(request, env)
    return jsonResponse({ ok: true }, 200, { 'Set-Cookie': clearSessionCookie() })
  } catch (error) {
    console.error('Logout request failed:', error)
    return jsonResponse({ ok: false, message: 'خروج انجام نشد.' }, 500, { 'Set-Cookie': clearSessionCookie() })
  }
}
