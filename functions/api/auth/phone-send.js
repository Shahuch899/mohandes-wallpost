import {
  checkAuthRateLimit,
  hasDatabase,
  isSameOrigin,
  jsonResponse,
} from '../../_shared/auth.js'
import {
  ensurePhoneVerificationTable,
  normalizeIranianMobile,
  PHONE_OTP_LIMITS,
  PHONE_ROLES,
  readPhoneJson,
  sha256Hex,
} from '../../_shared/phone-verification.js'

export async function onRequestPost({ request, env }) {
  if (!isSameOrigin(request)) return jsonResponse({ ok: false, message: 'مبدأ درخواست معتبر نیست.' }, 403)
  if (!hasDatabase(env)) return jsonResponse({ ok: false, message: 'پایگاه داده در دسترس نیست.' }, 500)

  const rateAllowed = await checkAuthRateLimit(env.DB, request, 'login')
  if (!rateAllowed) return jsonResponse({ ok: false, message: 'درخواست‌های زیادی ثبت شده است؛ ۱۵ دقیقه دیگر دوباره تلاش کن.' }, 429)

  const parsed = await readPhoneJson(request)
  if (!parsed.ok) return jsonResponse({ ok: false, message: parsed.message }, 400)
  const phone = normalizeIranianMobile(parsed.data.phone)
  const role = String(parsed.data.role || '')
  if (!phone) return jsonResponse({ ok: false, message: 'شماره موبایل معتبر ایران را وارد کن؛ مانند 09123456789.' }, 400)
  if (!PHONE_ROLES.includes(role)) return jsonResponse({ ok: false, message: 'یکی از عنوان‌های شغلی موجود را انتخاب کن.' }, 400)

  const apiKey = String(env.KAVENEGAR_API_KEY || '').trim()
  const template = String(env.KAVENEGAR_OTP_TEMPLATE || '').trim()
  if (!apiKey || !template) {
    return jsonResponse({
      ok: false,
      code: 'SMS_NOT_CONFIGURED',
      message: 'ارسال پیامک هنوز فعال نشده است. باید حساب کاوه‌نگار ساخته شود و KAVENEGAR_API_KEY و KAVENEGAR_OTP_TEMPLATE در Secrets محیط Cloudflare تنظیم شوند.',
    }, 503)
  }

  try {
    await ensurePhoneVerificationTable(env.DB)
    const phoneHash = await sha256Hex(phone)
    const now = Math.floor(Date.now() / 1000)
    const existing = await env.DB.prepare(
      'SELECT phone_number, role, send_count, window_started_at, last_sent_at, verified_until FROM phone_otp_challenges WHERE phone_hash = ?1 LIMIT 1',
    ).bind(phoneHash).first()

    if (existing && Number(existing.verified_until || 0) > now) {
      return jsonResponse({ ok: true, alreadyVerified: true, message: 'این شماره قبلاً تأیید شده است.' })
    }
    if (existing && now - Number(existing.last_sent_at || 0) < PHONE_OTP_LIMITS.resendSeconds) {
      const remaining = PHONE_OTP_LIMITS.resendSeconds - (now - Number(existing.last_sent_at || 0))
      return jsonResponse({ ok: false, message: `برای ارسال دوباره کد، ${remaining} ثانیه صبر کن.` }, 429)
    }

    const sameWindow = existing && now - Number(existing.window_started_at || 0) < PHONE_OTP_LIMITS.windowSeconds
    const previousSends = sameWindow ? Number(existing.send_count || 0) : 0
    if (previousSends >= PHONE_OTP_LIMITS.maxSends) {
      return jsonResponse({ ok: false, message: 'برای این شماره در یک ساعت بیش از ۳ کد ارسال نمی‌شود. بعداً دوباره تلاش کن.' }, 429)
    }

    const code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1000000).padStart(6, '0')
    const codeHash = await sha256Hex(`${apiKey}:${phone}:${code}:${now}`)
    const sendCount = previousSends + 1
    const windowStartedAt = sameWindow ? Number(existing.window_started_at) : now
    await env.DB.prepare(`
      INSERT INTO phone_otp_challenges
        (phone_hash, phone_number, role, code_hash, expires_at, attempts, send_count, window_started_at, last_sent_at, proof_token_hash, verified_until, updated_at)
      VALUES (?1, ?2, ?3, ?4, ?5, 0, ?6, ?7, ?8, NULL, 0, ?8)
      ON CONFLICT(phone_hash) DO UPDATE SET
        phone_number = excluded.phone_number,
        role = excluded.role,
        code_hash = excluded.code_hash,
        expires_at = excluded.expires_at,
        attempts = 0,
        send_count = excluded.send_count,
        window_started_at = excluded.window_started_at,
        last_sent_at = excluded.last_sent_at,
        proof_token_hash = NULL,
        verified_until = 0,
        updated_at = excluded.updated_at
    `).bind(phoneHash, phone, role, codeHash, now + PHONE_OTP_LIMITS.ttlSeconds, sendCount, windowStartedAt, now).run()

    const url = new URL(`https://api.kavenegar.com/v1/${encodeURIComponent(apiKey)}/verify/lookup.json`)
    url.searchParams.set('receptor', phone)
    url.searchParams.set('token', code)
    url.searchParams.set('template', template)
    const smsResponse = await fetch(url.toString(), { method: 'GET' })
    const smsData = await smsResponse.json().catch(() => null)
    const gatewayStatus = Number(smsData?.return?.status || 0)
    if (!smsResponse.ok || gatewayStatus !== 200) {
      console.error('Kavenegar OTP request failed with status:', gatewayStatus || smsResponse.status)
      return jsonResponse({ ok: false, message: 'کاوه‌نگار پیامک را نپذیرفت. نام الگوی تأیید و وضعیت حساب را در پنل پیامکی بررسی کن.' }, 502)
    }

    return jsonResponse({ ok: true, message: 'کد تأیید ارسال شد؛ تا ۱۰ دقیقه اعتبار دارد.' })
  } catch (error) {
    console.error('Phone OTP send failed:', error)
    return jsonResponse({ ok: false, message: 'ارسال کد تأیید انجام نشد؛ اتصال سرویس پیامک یا پایگاه داده را بررسی کن.' }, 500)
  }
}
