import {
  checkAuthRateLimit,
  createSession,
  hasDatabase,
  isSameOrigin,
  jsonResponse,
  makePasswordHash,
  normalizeEmail,
  readJsonBody,
  sessionCookie,
  validEmail,
} from '../../_shared/auth.js'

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
  if (!validEmail(email)) return jsonResponse({ ok: false, message: 'ایمیل معتبر وارد کن.' }, 400)
  if (password.length < 12 || password.length > 128) {
    return jsonResponse({ ok: false, message: 'رمز عبور باید دست‌کم ۱۲ و حداکثر ۱۲۸ نویسه باشد.' }, 400)
  }

  try {
    const allowed = await checkAuthRateLimit(env.DB, request, 'register', email)
    if (!allowed) {
      return jsonResponse({ ok: false, message: 'تعداد تلاش‌ها زیاد است. کمی بعد دوباره امتحان کن.' }, 429)
    }

    const existing = await env.DB.prepare('SELECT id FROM users WHERE email = ?1 LIMIT 1').bind(email).first()
    if (existing) return jsonResponse({ ok: false, message: 'برای این ایمیل قبلاً حساب ساخته شده است؛ وارد شو.' }, 409)

    const salt = crypto.getRandomValues(new Uint8Array(16))
    let saltBinary = ''
    for (const byte of salt) saltBinary += String.fromCharCode(byte)
    const passwordSalt = btoa(saltBinary)
    const passwordHash = await makePasswordHash(password, salt)
    const userId = crypto.randomUUID()

    await env.DB.prepare(
      `INSERT INTO users (id, email, password_hash, password_salt, role, is_active)
       VALUES (?1, ?2, ?3, ?4, 'user', 1)`,
    ).bind(userId, email, passwordHash, passwordSalt).run()

    const session = await createSession(env.DB, userId)
    return jsonResponse(
      { ok: true, user: { id: userId, email, role: 'user' } },
      201,
      { 'Set-Cookie': sessionCookie(session.token) },
    )
  } catch (error) {
    console.error('Registration request failed:', error)
    return jsonResponse({ ok: false, message: 'ساخت حساب انجام نشد. دوباره تلاش کن.' }, 500)
  }
}
