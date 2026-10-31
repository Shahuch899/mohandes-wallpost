import {
  isLoginRateLimited,
  recordFailedLogin,
  clearLoginRateLimit,
  createSession,
  hasDatabase,
  isSameOrigin,
  jsonResponse,
  normalizeEmail,
  readJsonBody,
  sessionCookie,
  validEmail,
  verifyPassword,
} from '../../_shared/auth.js'

const DUMMY_SALT = 'AAAAAAAAAAAAAAAAAAAAAA=='
const DUMMY_HASH = 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA='

export async function onRequestPost({ request, env }) {
  if (!isSameOrigin(request)) {
    return jsonResponse({ ok: false, message: 'درخواست از مبدأ نامعتبر رد شد.' }, 403)
  }
  if (!hasDatabase(env)) {
    return jsonResponse({ ok: false, message: 'پایگاه داده در محیط اجرا در دسترس نیست.' }, 500)
  }

  const parsed = await readJsonBody(request)
  if (!parsed.ok) return jsonResponse({ ok: false, message: parsed.message }, 400)
  const email = normalizeEmail(parsed.data.email)
  const password = typeof parsed.data.password === 'string' ? parsed.data.password : ''
  if (!validEmail(email) || password.length < 1 || password.length > 128) {
    return jsonResponse({ ok: false, message: 'ایمیل یا رمز عبور نادرست است.' }, 401)
  }

  try {
    if (await isLoginRateLimited(env.DB, request, email)) {
      return jsonResponse({ ok: false, code: 'LOGIN_RATE_LIMIT', message: 'تعداد تلاش‌های ناموفق بیش از حد مجاز است. لطفاً ۱۵ دقیقه دیگر دوباره تلاش کنید.' }, 429)
    }

    const user = await env.DB.prepare(
      'SELECT id, email, password_hash, password_salt, role, is_active FROM users WHERE email = ?1 LIMIT 1',
    ).bind(email).first()

    const matches = user
      ? await verifyPassword(password, user.password_salt, user.password_hash)
      : await verifyPassword(password, DUMMY_SALT, DUMMY_HASH)

    if (!user || !matches || Number(user.is_active) !== 1) {
      await recordFailedLogin(env.DB, request, email)
      return jsonResponse({ ok: false, message: 'ایمیل یا رمز عبور نادرست است.' }, 401)
    }

    await clearLoginRateLimit(env.DB, request, email)
    const session = await createSession(env.DB, user.id)
    return jsonResponse(
      { ok: true, user: { id: user.id, email: user.email, role: user.role } },
      200,
      { 'Set-Cookie': sessionCookie(session.token) },
    )
  } catch (error) {
    console.error('Login request failed:', error)
    return jsonResponse({ ok: false, message: 'ورود انجام نشد. دوباره تلاش کن.' }, 500)
  }
}
