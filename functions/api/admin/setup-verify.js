import {
  hasDatabase, isSameOrigin, jsonResponse, makePasswordHash,
  normalizeEmail, readJsonBody, sha256Hex, validEmail,
} from '../../_shared/auth.js'

const ADMIN_EMAIL = 'shahoob13@gmail.com'

export async function onRequestPost({ request, env }) {
  if (!isSameOrigin(request)) return jsonResponse({ ok: false, message: 'مبدأ درخواست معتبر نیست.' }, 403)
  if (!hasDatabase(env)) return jsonResponse({ ok: false, message: 'پایگاه داده در دسترس نیست.' }, 503)

  const adminExists = await env.DB.prepare("SELECT id FROM users WHERE role = 'admin' AND is_active = 1 LIMIT 1").first()
  if (adminExists) return jsonResponse({ ok: false, message: 'یافت نشد.' }, 404)

  const parsed = await readJsonBody(request, 4096)
  if (!parsed.ok) return jsonResponse({ ok: false, message: parsed.message }, 400)
  const email = normalizeEmail(parsed.data.email)
  const code = String(parsed.data.code || '').replace(/\s/g, '')
  const password = typeof parsed.data.password === 'string' ? parsed.data.password : ''
  if (!validEmail(email) || email !== ADMIN_EMAIL) return jsonResponse({ ok: false, message: 'ایمیل مدیر معتبر نیست.' }, 403)
  if (!/^\d{6}$/.test(code)) return jsonResponse({ ok: false, message: 'کد تأیید باید ۶ رقم باشد.' }, 400)
  if (password.length < 12 || password.length > 128) {
    return jsonResponse({ ok: false, message: 'رمز عبور باید دست‌کم ۱۲ و حداکثر ۱۲۸ نویسه باشد.' }, 400)
  }

  try {
    await env.DB.prepare(`CREATE TABLE IF NOT EXISTS admin_setup_codes (
      email TEXT PRIMARY KEY,
      code_hash TEXT NOT NULL,
      expires_at INTEGER NOT NULL,
      sent_at INTEGER NOT NULL,
      attempts INTEGER NOT NULL DEFAULT 0
    )`).run()

    const row = await env.DB.prepare('SELECT code_hash, expires_at, attempts FROM admin_setup_codes WHERE email = ?1 LIMIT 1').bind(ADMIN_EMAIL).first()
    const now = Math.floor(Date.now() / 1000)
    if (!row || Number(row.expires_at) < now) {
      return jsonResponse({ ok: false, message: 'کد تأیید منقضی شده است؛ کد تازه بگیرید.' }, 400)
    }
    if (Number(row.attempts) >= 5) {
      await env.DB.prepare('DELETE FROM admin_setup_codes WHERE email = ?1').bind(ADMIN_EMAIL).run()
      return jsonResponse({ ok: false, message: 'تعداد تلاش‌ها بیش از حد مجاز است؛ کد تازه بگیرید.' }, 429)
    }

    const suppliedHash = await sha256Hex(`${ADMIN_EMAIL}:${code}`)
    if (suppliedHash !== row.code_hash) {
      await env.DB.prepare('UPDATE admin_setup_codes SET attempts = attempts + 1 WHERE email = ?1').bind(ADMIN_EMAIL).run()
      return jsonResponse({ ok: false, message: 'کد تأیید نادرست است.' }, 401)
    }

    const salt = crypto.getRandomValues(new Uint8Array(16))
    let saltBinary = ''
    for (const byte of salt) saltBinary += String.fromCharCode(byte)
    const passwordSalt = btoa(saltBinary)
    const passwordHash = await makePasswordHash(password, salt)
    const existing = await env.DB.prepare('SELECT id, role FROM users WHERE email = ?1 LIMIT 1').bind(ADMIN_EMAIL).first()
    if (existing?.role === 'admin') return jsonResponse({ ok: false, message: 'یافت نشد.' }, 404)
    const userId = existing?.id || crypto.randomUUID()

    if (existing) {
      await env.DB.prepare(`UPDATE users SET password_hash = ?1, password_salt = ?2,
        role = 'admin', is_active = 1 WHERE id = ?3`)
        .bind(passwordHash, passwordSalt, userId).run()
      await env.DB.prepare('DELETE FROM sessions WHERE user_id = ?1').bind(userId).run()
    } else {
      await env.DB.prepare(`INSERT INTO users (id, email, password_hash, password_salt, role, is_active)
        VALUES (?1, ?2, ?3, ?4, 'admin', 1)`)
        .bind(userId, ADMIN_EMAIL, passwordHash, passwordSalt).run()
    }

    await env.DB.prepare('DELETE FROM admin_setup_codes WHERE email = ?1').bind(ADMIN_EMAIL).run()
    return jsonResponse({ ok: true, message: 'حساب مدیر ایجاد شد. برای ورود به /admin بروید؛ فعال‌سازی Authenticator در اولین ورود الزامی است.' })
  } catch (error) {
    console.error('Admin setup verification failed:', error)
    return jsonResponse({ ok: false, message: 'ثبت حساب مدیر انجام نشد.' }, 500)
  }
}
