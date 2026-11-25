import {
  clearAdminTotpRateLimit, createSession, deleteAllUserSessions, hasDatabase,
  isAdminTotpRateLimited, isSameOrigin, jsonResponse, readJsonBody,
  recordFailedAdminTotp, sessionCookie,
} from '../../../_shared/auth.js'
import {
  clearPendingCookie, consumeAdminChallenge, decryptTotpSecret, ensureAdminTotpTables,
  failAdminChallenge, getAdminChallenge, verifyTotp,
} from '../../../_shared/admin-totp.js'

export async function onRequestPost({ request, env }) {
  if (!isSameOrigin(request)) return jsonResponse({ ok: false, message: 'مبدأ درخواست معتبر نیست.' }, 403)
  if (!hasDatabase(env)) return jsonResponse({ ok: false, message: 'پایگاه داده در دسترس نیست.' }, 503)
  const parsed = await readJsonBody(request, 2048)
  if (!parsed.ok) return jsonResponse({ ok: false, message: parsed.message }, 400)
  const code = String(parsed.data.code || '').replace(/[۰-۹٠-٩]/g, (digit) => {
    const persian = '۰۱۲۳۴۵۶۷۸۹'
    const arabic = '٠١٢٣٤٥٦٧٨٩'
    return persian.includes(digit) ? String(persian.indexOf(digit)) : String(arabic.indexOf(digit))
  })
  if (!/^\d{6}$/.test(code)) return jsonResponse({ ok: false, message: 'کد باید شش رقم باشد.' }, 400)

  try {
    await ensureAdminTotpTables(env.DB)
    const challenge = await getAdminChallenge(request, env.DB)
    if (!challenge || Number(challenge.attempts || 0) >= 5) {
      if (challenge) await consumeAdminChallenge(env.DB, challenge)
      return jsonResponse({ ok: false, message: 'مهلت تأیید ورود پایان یافته است. دوباره وارد شوید.' }, 401, { 'Set-Cookie': clearPendingCookie() })
    }
    if (await isAdminTotpRateLimited(env.DB, request, challenge.email)) {
      return jsonResponse({ ok: false, message: 'کد Authenticator نادرست است.' }, 429)
    }
    const record = await env.DB.prepare('SELECT encrypted_secret, iv, enabled FROM admin_totp WHERE user_id = ?1 LIMIT 1')
      .bind(challenge.user_id).first()
    if (!record) return jsonResponse({ ok: false, message: 'راه‌اندازی Authenticator کامل نیست. دوباره وارد شوید.' }, 401, { 'Set-Cookie': clearPendingCookie() })
    const secret = await decryptTotpSecret(record, env)
    const valid = await verifyTotp(secret, code)
    if (!valid) {
      await failAdminChallenge(env.DB, challenge)
      await recordFailedAdminTotp(env.DB, request, challenge.email)
      return jsonResponse({ ok: false, message: 'کد Authenticator نادرست است.' }, 401)
    }

    await clearAdminTotpRateLimit(env.DB, request, challenge.email)
    if (Number(record.enabled) !== 1) {
      await env.DB.prepare('UPDATE admin_totp SET enabled = 1, updated_at = CURRENT_TIMESTAMP WHERE user_id = ?1')
        .bind(challenge.user_id).run()
      // Revoke sessions that may have existed before two-factor enforcement.
      await deleteAllUserSessions(challenge.user_id, env)
    }
    await consumeAdminChallenge(env.DB, challenge)
    const session = await createSession(env.DB, challenge.user_id, 30 * 24 * 60 * 60)
    return jsonResponse({
      ok: true,
      user: { id: challenge.user_id, email: challenge.email, role: 'admin' },
      message: 'تأیید دومرحله‌ای انجام شد.',
    }, 200, { 'Set-Cookie': [sessionCookie(session.token, 30 * 24 * 60 * 60), clearPendingCookie()] })
  } catch (error) {
    console.error('Admin TOTP verification failed:', error)
    return jsonResponse({ ok: false, message: 'تأیید کد انجام نشد. دوباره تلاش کنید.' }, 500)
  }
}
