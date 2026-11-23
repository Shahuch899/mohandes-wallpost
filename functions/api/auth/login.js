import {
  isLoginRateLimited, recordFailedLogin, clearLoginRateLimit, createSession,
  hasDatabase, isSameOrigin, jsonResponse, normalizeEmail, readJsonBody,
  sessionCookie, validEmail, verifyPassword,
} from '../../_shared/auth.js'
import {
  createAdminChallenge, createTotpSecret, encryptTotpSecret, ensureAdminTotpTables,
  pendingCookie, totpProvisioningUri,
} from '../../_shared/admin-totp.js'

const DUMMY_SALT = 'AAAAAAAAAAAAAAAAAAAAAA=='
const DUMMY_HASH = 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA='
const INVALID_LOGIN = 'ایمیل یا رمز عبور نادرست است'

export async function onRequestPost({ request, env }) {
  if (!isSameOrigin(request)) return jsonResponse({ ok: false, message: 'درخواست از مبدأ نامعتبر رد شد.' }, 403)
  if (!hasDatabase(env)) return jsonResponse({ ok: false, message: 'پایگاه داده در محیط اجرا در دسترس نیست.' }, 500)

  const parsed = await readJsonBody(request)
  if (!parsed.ok) return jsonResponse({ ok: false, message: parsed.message }, 400)
  const email = normalizeEmail(parsed.data.email)
  const password = typeof parsed.data.password === 'string' ? parsed.data.password : ''
  const adminOnly = parsed.data.adminOnly === true
  if (!validEmail(email) || password.length < 1 || password.length > 128) {
    return jsonResponse({ ok: false, message: INVALID_LOGIN }, 401)
  }

  try {
    if (await isLoginRateLimited(env.DB, request, email)) {
      return jsonResponse({ ok: false, code: 'LOGIN_RATE_LIMIT', message: INVALID_LOGIN }, 429)
    }
    const user = await env.DB.prepare(
      'SELECT id, email, password_hash, password_salt, role, is_active FROM users WHERE email = ?1 LIMIT 1',
    ).bind(email).first()
    const matches = user
      ? await verifyPassword(password, user.password_salt, user.password_hash)
      : await verifyPassword(password, DUMMY_SALT, DUMMY_HASH)

    if (!user || !matches || Number(user.is_active) !== 1 || (adminOnly && user.role !== 'admin')) {
      await recordFailedLogin(env.DB, request, email)
      return jsonResponse({ ok: false, message: INVALID_LOGIN }, 401)
    }
    await clearLoginRateLimit(env.DB, request, email)

    if (user.role === 'admin') {
      await ensureAdminTotpTables(env.DB)
      let totp = await env.DB.prepare('SELECT user_id, encrypted_secret, iv, enabled FROM admin_totp WHERE user_id = ?1 LIMIT 1')
        .bind(user.id).first()
      let setup = Number(totp?.enabled || 0) !== 1
      if (setup) {
        const secret = createTotpSecret()
        const encrypted = await encryptTotpSecret(secret, env)
        await env.DB.prepare(`INSERT INTO admin_totp (user_id, encrypted_secret, iv, enabled, updated_at)
          VALUES (?1, ?2, ?3, 0, CURRENT_TIMESTAMP)
          ON CONFLICT(user_id) DO UPDATE SET encrypted_secret = excluded.encrypted_secret,
          iv = excluded.iv, enabled = 0, updated_at = CURRENT_TIMESTAMP`)
          .bind(user.id, encrypted.encryptedSecret, encrypted.iv).run()
        totp = { enabled: 0 }
        const challenge = await createAdminChallenge(env.DB, user.id)
        return jsonResponse({
          ok: true, requiresTotpSetup: true,
          totpSecret: secret,
          otpauthUrl: totpProvisioningUri(secret, user.email),
          message: 'ورود مدیر نیازمند فعال‌سازی Authenticator است. کلید را در برنامه وارد و کد شش‌رقمی را ثبت کنید.',
        }, 200, { 'Set-Cookie': pendingCookie(challenge.token) })
      }
      const challenge = await createAdminChallenge(env.DB, user.id)
      return jsonResponse({
        ok: true, requiresTotp: true,
        message: 'کد شش‌رقمی برنامه Authenticator را وارد کنید.',
      }, 200, { 'Set-Cookie': pendingCookie(challenge.token) })
    }

    const session = await createSession(env.DB, user.id)
    return jsonResponse(
      { ok: true, user: { id: user.id, email: user.email, role: user.role } },
      200,
      { 'Set-Cookie': sessionCookie(session.token) },
    )
  } catch (error) {
    console.error('Login request failed:', error)
    return jsonResponse({ ok: false, message: 'ورود انجام نشد. دوباره تلاش کنید.' }, 500)
  }
}
