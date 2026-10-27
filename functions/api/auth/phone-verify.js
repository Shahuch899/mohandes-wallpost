import {
  checkAuthRateLimit,
  hasDatabase,
  isSameOrigin,
  jsonResponse,
} from '../../_shared/auth.js'
import {
  ensurePhoneVerificationTable,
  newPhoneProofToken,
  normalizeIranianMobile,
  phoneProofCookie,
  PHONE_OTP_LIMITS,
  readPhoneJson,
  sha256Hex,
} from '../../_shared/phone-verification.js'

function normalizeDigits(value) {
  const fa = '۰۱۲۳۴۵۶۷۸۹'
  const ar = '٠١٢٣٤٥٦٧٨٩'
  return String(value || '').replace(/[۰-۹٠-٩]/g, (digit) => {
    const index = fa.indexOf(digit)
    return String(index >= 0 ? index : ar.indexOf(digit))
  }).replace(/\s/g, '')
}

export async function onRequestPost({ request, env }) {
  if (!isSameOrigin(request)) return jsonResponse({ ok: false, message: 'مبدأ درخواست معتبر نیست.' }, 403)
  if (!hasDatabase(env)) return jsonResponse({ ok: false, message: 'پایگاه داده در دسترس نیست.' }, 500)

  const rateAllowed = await checkAuthRateLimit(env.DB, request, 'login')
  if (!rateAllowed) return jsonResponse({ ok: false, message: 'تعداد تلاش‌ها زیاد شده است؛ کمی بعد دوباره تلاش کن.' }, 429)

  const parsed = await readPhoneJson(request)
  if (!parsed.ok) return jsonResponse({ ok: false, message: parsed.message }, 400)
  const phone = normalizeIranianMobile(parsed.data.phone)
  const code = normalizeDigits(parsed.data.code)
  if (!phone || !/^\d{6}$/.test(code)) {
    return jsonResponse({ ok: false, message: 'شماره موبایل و کد ۶ رقمی را درست وارد کن.' }, 400)
  }

  const apiKey = String(env.KAVENEGAR_API_KEY || '').trim()
  if (!apiKey) return jsonResponse({ ok: false, message: 'ارسال پیامک هنوز پیکربندی نشده است.' }, 503)

  try {
    await ensurePhoneVerificationTable(env.DB)
    const phoneHash = await sha256Hex(phone)
    const row = await env.DB.prepare(
      'SELECT phone_number, role, code_hash, expires_at, attempts FROM phone_otp_challenges WHERE phone_hash = ?1 LIMIT 1',
    ).bind(phoneHash).first()
    const now = Math.floor(Date.now() / 1000)

    if (!row || !row.code_hash || Number(row.expires_at || 0) <= now) {
      return jsonResponse({ ok: false, message: 'کد تأیید پیدا نشد یا منقضی شده است. دوباره کد بگیر.' }, 400)
    }
    if (Number(row.attempts || 0) >= PHONE_OTP_LIMITS.maxAttempts) {
      return jsonResponse({ ok: false, message: 'تعداد تلاش‌های این کد تمام شده است. کد تازه بگیر.' }, 429)
    }

    const issuedAt = Number(row.expires_at) - PHONE_OTP_LIMITS.ttlSeconds
    const expectedHash = await sha256Hex(`${apiKey}:${phone}:${code}:${issuedAt}`)
    if (expectedHash !== row.code_hash) {
      const nextAttempts = Number(row.attempts || 0) + 1
      await env.DB.prepare(
        'UPDATE phone_otp_challenges SET attempts = ?1, code_hash = CASE WHEN ?1 >= ?2 THEN NULL ELSE code_hash END, updated_at = ?3 WHERE phone_hash = ?4',
      ).bind(nextAttempts, PHONE_OTP_LIMITS.maxAttempts, now, phoneHash).run()
      return jsonResponse({
        ok: false,
        message: nextAttempts >= PHONE_OTP_LIMITS.maxAttempts
          ? 'کد اشتباه است و تلاش‌های این کد تمام شد؛ کد تازه بگیر.'
          : `کد واردشده درست نیست. ${PHONE_OTP_LIMITS.maxAttempts - nextAttempts} تلاش باقی مانده است.`,
      }, 400)
    }

    const token = newPhoneProofToken()
    const tokenHash = await sha256Hex(token)
    const verifiedUntil = now + PHONE_OTP_LIMITS.proofTtlSeconds
    await env.DB.prepare(
      'UPDATE phone_otp_challenges SET code_hash = NULL, expires_at = 0, attempts = 0, proof_token_hash = ?1, verified_until = ?2, updated_at = ?3 WHERE phone_hash = ?4',
    ).bind(tokenHash, verifiedUntil, now, phoneHash).run()

    return jsonResponse(
      { ok: true, verified: true, phone: row.phone_number, role: row.role, message: 'شماره موبایل با موفقیت تأیید شد.' },
      200,
      { 'Set-Cookie': phoneProofCookie(token) },
    )
  } catch (error) {
    console.error('Phone OTP verification failed:', error)
    return jsonResponse({ ok: false, message: 'بررسی کد تأیید انجام نشد؛ کمی بعد دوباره تلاش کن.' }, 500)
  }
}
