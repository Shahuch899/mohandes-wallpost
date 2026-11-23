import {
  checkAuthRateLimit,
  hasDatabase,
  isSameOrigin,
  jsonResponse,
  makePasswordHash,
  readJsonBody,
  sha256Hex,
} from '../../../_shared/auth.js'

export async function onRequestPost({ request, env }) {
  if (!isSameOrigin(request)) return jsonResponse({ ok: false, message: 'درخواست از مبدأ نامعتبر رد شد.' }, 403)
  if (!hasDatabase(env)) return jsonResponse({ ok: false, message: 'پایگاه داده در دسترس نیست.' }, 500)

  const parsed = await readJsonBody(request)
  if (!parsed.ok) return jsonResponse({ ok: false, message: parsed.message }, 400)
  const token = typeof parsed.data.token === 'string' ? parsed.data.token : ''
  const password = typeof parsed.data.password === 'string' ? parsed.data.password : ''
  if (!/^[A-Za-z0-9_-]{40,100}$/.test(token)) {
    return jsonResponse({ ok: false, message: 'لینک بازیابی معتبر نیست؛ دوباره درخواست بدهید.' }, 400)
  }
  if (password.length < 12 || password.length > 128) {
    return jsonResponse({ ok: false, message: 'رمز جدید باید دست‌کم ۱۲ و حداکثر ۱۲۸ نویسه باشد.' }, 400)
  }

  try {
    const allowed = await checkAuthRateLimit(env.DB, request, 'password-reset-confirm')
    if (!allowed) return jsonResponse({ ok: false, message: 'تعداد تلاش‌ها زیاد است. ۱۵ دقیقه دیگر دوباره امتحان کنید.' }, 429)

    const tokenHash = await sha256Hex(token)
    const now = new Date().toISOString()
    const row = await env.DB.prepare(
      'SELECT id, user_id FROM password_reset_tokens WHERE token_hash = ?1 AND used_at IS NULL AND expires_at > ?2 LIMIT 1',
    ).bind(tokenHash, now).first()
    if (!row) return jsonResponse({ ok: false, message: 'این لینک منقضی یا قبلاً استفاده شده است. دوباره درخواست بازیابی بدهید.' }, 400)

    const claim = await env.DB.prepare(
      'UPDATE password_reset_tokens SET used_at = CURRENT_TIMESTAMP WHERE id = ?1 AND used_at IS NULL AND expires_at > ?2',
    ).bind(row.id, now).run()
    if (Number(claim.meta && claim.meta.changes || 0) !== 1) {
      return jsonResponse({ ok: false, message: 'این لینک قبلاً استفاده شده یا منقضی شده است. دوباره درخواست بازیابی بدهید.' }, 400)
    }

    const salt = crypto.getRandomValues(new Uint8Array(16))
    let saltBinary = ''
    for (const byte of salt) saltBinary += String.fromCharCode(byte)
    const passwordSalt = btoa(saltBinary)
    const passwordHash = await makePasswordHash(password, salt)
    const update = await env.DB.prepare(
      'UPDATE users SET password_hash = ?1, password_salt = ?2 WHERE id = ?3 AND is_active = 1',
    ).bind(passwordHash, passwordSalt, row.user_id).run()
    if (Number(update.meta && update.meta.changes || 0) !== 1) {
      return jsonResponse({ ok: false, message: 'تغییر رمز انجام نشد؛ دوباره درخواست بازیابی بدهید.' }, 400)
    }

    await env.DB.prepare('DELETE FROM sessions WHERE user_id = ?1').bind(row.user_id).run()
    await env.DB.prepare('DELETE FROM admin_totp WHERE user_id = ?1').bind(row.user_id).run().catch(() => {})
    await env.DB.prepare(
      'UPDATE password_reset_tokens SET used_at = CURRENT_TIMESTAMP WHERE user_id = ?1 AND used_at IS NULL',
    ).bind(row.user_id).run()
    return jsonResponse({ ok: true, message: 'رمز عبور تغییر کرد. حالا با رمز جدید وارد شوید.' })
  } catch (error) {
    console.error('Password reset confirmation failed:', error)
    return jsonResponse({ ok: false, message: 'تغییر رمز انجام نشد. دوباره تلاش کنید.' }, 500)
  }
}
