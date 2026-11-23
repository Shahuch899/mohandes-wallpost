import { checkAdminSetupCodeRateLimit, hasDatabase, isSameOrigin, jsonResponse, normalizeEmail, readJsonBody, sha256Hex, validEmail } from '../../_shared/auth.js'

const ADMIN_EMAIL = 'shahoob13@gmail.com'
const CODE_TTL_SECONDS = 10 * 60
const RESEND_COOLDOWN_SECONDS = 60

function readTextBinding(env, expectedName) {
  const direct = env?.[expectedName]
  if (typeof direct === 'string' && direct.trim()) return direct.trim()

  const aliases = Object.keys(env || {}).filter(
    (name) => name.trim().toUpperCase() === expectedName,
  )
  if (aliases.length !== 1) return ''
  const value = env[aliases[0]]
  return typeof value === 'string' ? value.trim() : ''
}

export async function onRequestPost({ request, env }) {
  if (!isSameOrigin(request)) return jsonResponse({ ok: false, message: 'مبدأ درخواست معتبر نیست.' }, 403)
  if (!hasDatabase(env)) return jsonResponse({ ok: false, message: 'پایگاه داده در دسترس نیست.' }, 503)

  const adminExists = await env.DB.prepare("SELECT id FROM users WHERE role = 'admin' AND is_active = 1 LIMIT 1").first()
  if (adminExists) return jsonResponse({ ok: false, message: 'یافت نشد.' }, 404)

  const parsed = await readJsonBody(request, 2048)
  if (!parsed.ok) return jsonResponse({ ok: false, message: parsed.message }, 400)
  const email = normalizeEmail(parsed.data.email)
  if (email !== ADMIN_EMAIL || !validEmail(email)) {
    return jsonResponse({ ok: false, message: 'این مسیر فقط برای ایمیل مالک سامانه فعال است.' }, 403)
  }

  const rateAllowed = await checkAdminSetupCodeRateLimit(env.DB, request, email)
  if (!rateAllowed) return jsonResponse({ ok: false, message: 'تعداد ارسال کد از حد مجاز گذشته است. یک ساعت دیگر تلاش کنید.' }, 429)

  // Normalize text bindings before use. Cloudflare Secrets are exposed on the
  // Pages Function context env at runtime; never include their values in logs.
  const resendApiKey = readTextBinding(env, 'RESEND_API_KEY')
  // Resend's built-in sender works for the owner's address in test mode.
  // A verified custom sender may override it through RESEND_FROM_EMAIL.
  const resendFromEmail = readTextBinding(env, 'RESEND_FROM_EMAIL') || 'onboarding@resend.dev'
  const missing = [
    ...(!resendApiKey ? ['RESEND_API_KEY'] : []),
  ]
  if (missing.length) {
    console.error('Admin setup email bindings unavailable:', {
      envAvailable: Boolean(env),
      d1Available: Boolean(env?.DB),
      resendApiKeyType: typeof env?.RESEND_API_KEY,
      resendApiKeyPresent: Boolean(resendApiKey),
      availableResendBindingNames: Object.keys(env || {}).filter((name) => /^RESEND_/i.test(name)),
    })
    const resendBindingNames = Object.keys(env || {}).filter((name) => /RESEND/i.test(name))
    return jsonResponse({
      ok: false,
      code: 'EMAIL_NOT_CONFIGURED',
      message: 'کلید ارسال ایمیل در سرور تنظیم نشده است.',
      missing,
      diagnostics: {
        apiKeyValueType: typeof env?.RESEND_API_KEY,
        matchingApiKeyNameCount: resendBindingNames.filter((name) => name.trim().toUpperCase() === 'RESEND_API_KEY').length,
        resendBindingNames,
      },
    }, 503)
  }

  try {
    await env.DB.prepare(`CREATE TABLE IF NOT EXISTS admin_setup_codes (
      email TEXT PRIMARY KEY,
      code_hash TEXT NOT NULL,
      expires_at INTEGER NOT NULL,
      sent_at INTEGER NOT NULL,
      attempts INTEGER NOT NULL DEFAULT 0
    )`).run()

    const now = Math.floor(Date.now() / 1000)
    const previous = await env.DB.prepare('SELECT sent_at FROM admin_setup_codes WHERE email = ?1 LIMIT 1').bind(ADMIN_EMAIL).first()
    if (previous && now - Number(previous.sent_at) < RESEND_COOLDOWN_SECONDS) {
      return jsonResponse({ ok: false, code: 'RESEND_COOLDOWN', message: 'برای ارسال کد جدید، یک دقیقه صبر کنید.' }, 429)
    }

    const code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1000000).padStart(6, '0')
    const codeHash = await sha256Hex(`${ADMIN_EMAIL}:${code}`)
    await env.DB.prepare(`INSERT INTO admin_setup_codes (email, code_hash, expires_at, sent_at, attempts)
      VALUES (?1, ?2, ?3, ?4, 0)
      ON CONFLICT(email) DO UPDATE SET code_hash = excluded.code_hash,
        expires_at = excluded.expires_at, sent_at = excluded.sent_at, attempts = 0`)
      .bind(ADMIN_EMAIL, codeHash, now + CODE_TTL_SECONDS, now).run()

    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${resendApiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: resendFromEmail,
        to: [ADMIN_EMAIL],
        subject: 'کد تأیید ساخت حساب مدیر — مهندس وال‌پست',
        text: `کد تأیید شما: ${code}\n\nاین کد تا ۱۰ دقیقه معتبر است. اگر شما درخواست نداده‌اید، این پیام را نادیده بگیرید.`,
      }),
      signal: AbortSignal.timeout(15000),
    })
    if (!response.ok) {
      console.error('Admin setup email failed:', response.status)
      return jsonResponse({ ok: false, code: 'EMAIL_DELIVERY_FAILED', message: 'ارسال کد تأیید انجام نشد. تنظیمات ایمیل را بررسی کنید.' }, 502)
    }

    return jsonResponse({ ok: true, message: 'کد تأیید به ایمیل مالک سامانه ارسال شد.' })
  } catch (error) {
    console.error('Admin setup code request failed:', error)
    return jsonResponse({ ok: false, message: 'ارسال کد تأیید انجام نشد.' }, 500)
  }
}
