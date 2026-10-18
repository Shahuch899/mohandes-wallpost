import { currentUser, hasDatabase, jsonResponse } from '../../_shared/auth.js'

export async function onRequestGet({ request, env }) {
  if (!hasDatabase(env)) {
    return jsonResponse({ ok: false, user: null, message: 'پایگاه داده در محیط اجرا در دسترس نیست.' }, 500)
  }
  try {
    const user = await currentUser(request, env)
    return jsonResponse({ ok: true, user })
  } catch (error) {
    console.error('Session check failed:', error)
    return jsonResponse({ ok: false, user: null, message: 'بررسی نشست انجام نشد.' }, 500)
  }
}
