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
  // Diagnostic only: log whether bindings exist, never their values.
  console.log('[password-reset-request] runtime bindings:', JSON.stringify({
    DB: Boolean(env && env.DB),
    RESEND_API_KEY: Boolean(env && env.RESEND_API_KEY),
  }))
  if (!isSameOrigin(request)) return jsonResponse({ ok: false, message: 'درخواست از مبدأ نامعتبر رد شد.' }, 403)
  if (!hasDatabase(env)) return jsonResponse({ ok: false, message: 'پایگاه داده در دسترس نیست.' }, 500)
  const parsed = await readJsonBody(request)
  if (!parsed.ok) return jsonResponse({ ok: false, message: parsed.message }, 400)
  const email = normalizeEmail(parsed.data.email)
  if (!validEmail(email)) return jsonResponse({ ok: false, message: 'ایمیل معتبر وارد کن.' }, 400)

  try {
    const allowed = await checkAuthRateLimit(env.DB, request, 'password-reset', email)
    if (!allowed) return jsonResponse({ ok: false, message: 'تعداد درخواست‌ها زیاد است. کمی بعد دوباره امتحان کن.' }, 429)
    const user = await env.DB.prepare('SELECT id, email FROM users WHERE email = ?1 AND is_active = 1 LIMIT 1').bind(email).first()
    const publicMessage = 'اگر این ایمیل در سایت حساب داشته باشد، لینک بازیابی ارسال می‌شود. صندوق ورودی و پوشهٔ هرزنامه را بررسی کن.'
    if (!user) return jsonResponse({ ok: true, message: publicMessage })
    if (!env.RESEND_API_KEY) {
      console.error('Password recovery email is not configured.')
      return jsonResponse({ ok: false, message: 'ارسال ایمیل بازیابی هنوز تنظیم نشده است. باید کلید سرویس ایمیل اضافه شود.' }, 503)
    }
    // Resend's shared testing sender works without a custom domain, but only for the Resend account owner's email.
    // Production deployments serving other users must set MAIL_FROM to an address on a verified domain.
    const mailFrom = env.MAIL_FROM || 'Mohandes Wallpost <onboarding@resend.dev>'

    const random = crypto.getRandomValues(new Uint8Array(32))
    const token = tokenFromBytes(random)
    const tokenHash = await sha256Hex(token)
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString()
    await env.DB.prepare('UPDATE password_reset_tokens SET used_at = CURRENT_TIMESTAMP WHERE user_id = ?1 AND used_at IS NULL').bind(user.id).run()
    await env.DB.prepare('INSERT INTO password_reset_tokens (id, user_id, token_hash, expires_at) VALUES (?1, ?2, ?3, ?4)').bind(crypto.randomUUID(), user.id, tokenHash, expiresAt).run()

    const resetUrl = new URL('/', request.url)
    resetUrl.searchParams.set('resetToken', token)
    const emailResponse = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + env.RESEND_API_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: mailFrom,
        to: [user.email],
        subject: 'بازیابی رمز عبور مهندس وال‌پست',
        html: '<div dir="rtl" style="font-family:Tahoma,Arial,sans-serif;line-height:2;color:#20242b"><h2>بازیابی رمز عبور</h2><p>برای انتخاب رمز جدید روی دکمهٔ زیر بزن. این لینک فقط ۳۰ دقیقه اعتبار دارد و یک‌بار قابل استفاده است.</p><p><a href="' + resetUrl.href + '" style="display:inline-block;background:#f2bd27;color:#171717;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:bold">انتخاب رمز جدید</a></p><p>اگر این درخواست را نداده‌ای، این ایمیل را نادیده بگیر.</p></div>',
      }),
    })
    if (!emailResponse.ok) {
      const details = await emailResponse.text().catch(() => '')
      console.error('Password recovery email provider rejected request:', emailResponse.status, details.slice(0, 300))
      await env.DB.prepare('UPDATE password_reset_tokens SET used_at = CURRENT_TIMESTAMP WHERE token_hash = ?1 AND used_at IS NULL').bind(tokenHash).run()
      return jsonResponse({ ok: false, message: 'ایمیل ارسال نشد. تنظیمات سرویس ایمیل را بررسی می‌کنیم.' }, 502)
    }
    return jsonResponse({ ok: true, message: publicMessage })
  } catch (error) {
    console.error('Password recovery request failed:', error)
    return jsonResponse({ ok: false, message: 'درخواست بازیابی انجام نشد. کمی بعد دوباره تلاش کن.' }, 500)
  }
}
