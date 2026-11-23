import {
  checkAuthRateLimit,
  hasDatabase,
  isSameOrigin,
  jsonResponse,
  normalizeEmail,
  readJsonBody,
  sha256Hex,
  validEmail,
} from '../../../_shared/auth.js'

function tokenFromBytes(bytes) {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_')
}

export async function onRequestPost({ request, env }) {
  if (!isSameOrigin(request)) return jsonResponse({ ok: false, message: 'درخواست از مبدأ نامعتبر رد شد.' }, 403)
  if (!hasDatabase(env)) return jsonResponse({ ok: false, message: 'پایگاه داده در دسترس نیست.' }, 500)

  const parsed = await readJsonBody(request)
  if (!parsed.ok) return jsonResponse({ ok: false, message: parsed.message }, 400)
  const email = normalizeEmail(parsed.data.email)
  if (!validEmail(email)) return jsonResponse({ ok: false, message: 'ایمیل معتبر وارد کنید.' }, 400)

  try {
    const allowed = await checkAuthRateLimit(env.DB, request, 'password-reset', email)
    if (!allowed) return jsonResponse({ ok: false, message: 'تعداد درخواست‌ها زیاد است. ۱۵ دقیقه دیگر دوباره امتحان کنید.' }, 429)

    const publicMessage = 'اگر این ایمیل در سایت حساب داشته باشد، لینک بازیابی ارسال می‌شود. صندوق ورودی و پوشه هرزنامه را بررسی کنید.'
    const user = await env.DB.prepare(
      'SELECT id, email FROM users WHERE email = ?1 AND is_active = 1 LIMIT 1',
    ).bind(email).first()
    if (!user) return jsonResponse({ ok: true, message: publicMessage })

    if (!env.RESEND_API_KEY) {
      console.error('Password recovery email API key is unavailable.')
      return jsonResponse({ ok: false, code: 'EMAIL_NOT_CONFIGURED', message: 'کلید ارسال ایمیل در سرور تنظیم نشده است.' }, 503)
    }
    // Use Resend's built-in sender unless a verified custom sender is configured.
    const resendFromEmail = String(env.RESEND_FROM_EMAIL || '').trim() || 'onboarding@resend.dev'

    const token = tokenFromBytes(crypto.getRandomValues(new Uint8Array(32)))
    const tokenHash = await sha256Hex(token)
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString()

    await env.DB.prepare(
      'UPDATE password_reset_tokens SET used_at = CURRENT_TIMESTAMP WHERE user_id = ?1 AND used_at IS NULL',
    ).bind(user.id).run()
    await env.DB.prepare(
      'INSERT INTO password_reset_tokens (id, user_id, token_hash, expires_at) VALUES (?1, ?2, ?3, ?4)',
    ).bind(crypto.randomUUID(), user.id, tokenHash, expiresAt).run()

    const resetUrl = new URL('/', request.url)
    resetUrl.searchParams.set('resetToken', token)
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: resendFromEmail,
        to: [user.email],
        subject: 'بازیابی رمز عبور مهندس وال‌پست',
        html: '<div dir="rtl" style="font-family:Tahoma,Arial,sans-serif;line-height:2;color:#20242b"><h2>بازیابی رمز عبور</h2><p>برای انتخاب رمز جدید روی دکمه زیر بزنید. این لینک فقط ۳۰ دقیقه اعتبار دارد و یک‌بار قابل استفاده است.</p><p><a href="' + resetUrl.href + '" style="display:inline-block;background:#f2bd27;color:#171717;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:bold">انتخاب رمز جدید</a></p><p>اگر این درخواست را نداده‌اید، این ایمیل را نادیده بگیرید.</p></div>',
      }),
      signal: AbortSignal.timeout(15000),
    })

    if (!response.ok) {
      const details = await response.text().catch(() => '')
      console.error('Password recovery email provider rejected request:', response.status, details.slice(0, 300))
      await env.DB.prepare(
        'UPDATE password_reset_tokens SET used_at = CURRENT_TIMESTAMP WHERE token_hash = ?1 AND used_at IS NULL',
      ).bind(tokenHash).run()
      return jsonResponse({ ok: false, code: 'EMAIL_DELIVERY_FAILED', message: 'ایمیل بازیابی ارسال نشد. تنظیمات سرویس ایمیل را بررسی کنید.' }, 502)
    }

    return jsonResponse({ ok: true, message: publicMessage })
  } catch (error) {
    console.error('Password recovery request failed:', error)
    return jsonResponse({ ok: false, message: 'درخواست بازیابی انجام نشد. کمی بعد دوباره تلاش کنید.' }, 500)
  }
}
