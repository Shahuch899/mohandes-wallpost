const COOKIE_NAME = '__Host-mw_phoneproof'
const PROOF_TTL_SECONDS = 30 * 24 * 60 * 60
const OTP_TTL_SECONDS = 10 * 60
const OTP_RESEND_SECONDS = 60
const OTP_WINDOW_SECONDS = 60 * 60
const OTP_MAX_SENDS = 3
const OTP_MAX_ATTEMPTS = 5
const encoder = new TextEncoder()

export const PHONE_ROLES = ['مهندس', 'استادکار جوشکار', 'کارفرما', 'سایر']

export async function ensurePhoneVerificationTable(db) {
  await db.prepare(`
    CREATE TABLE IF NOT EXISTS phone_otp_challenges (
      phone_hash TEXT PRIMARY KEY,
      phone_number TEXT NOT NULL,
      role TEXT NOT NULL,
      code_hash TEXT,
      expires_at INTEGER NOT NULL DEFAULT 0,
      attempts INTEGER NOT NULL DEFAULT 0,
      send_count INTEGER NOT NULL DEFAULT 0,
      window_started_at INTEGER NOT NULL DEFAULT 0,
      last_sent_at INTEGER NOT NULL DEFAULT 0,
      proof_token_hash TEXT,
      verified_until INTEGER NOT NULL DEFAULT 0,
      updated_at INTEGER NOT NULL DEFAULT 0
    )
  `).run()
}

export function normalizeIranianMobile(value) {
  let digits = String(value || '').replace(/[۰-۹٠-٩]/g, (digit) => {
    const fa = '۰۱۲۳۴۵۶۷۸۹'
    const ar = '٠١٢٣٤٥٦٧٨٩'
    const faIndex = fa.indexOf(digit)
    return String(faIndex >= 0 ? faIndex : ar.indexOf(digit))
  }).replace(/[^0-9]/g, '')

  if (digits.startsWith('0098')) digits = digits.slice(4)
  else if (digits.startsWith('98')) digits = digits.slice(2)
  if (digits.length === 10 && digits.startsWith('9')) digits = '0' + digits
  return /^09\d{9}$/.test(digits) ? digits : ''
}

export async function sha256Hex(value) {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(value))
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

function bytesToBase64Url(bytes) {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_')
}

export function newPhoneProofToken() {
  return bytesToBase64Url(crypto.getRandomValues(new Uint8Array(32)))
}

function readCookie(request) {
  const cookie = request.headers.get('Cookie') || ''
  for (const part of cookie.split(';')) {
    const separator = part.indexOf('=')
    if (separator >= 0 && part.slice(0, separator).trim() === COOKIE_NAME) {
      return part.slice(separator + 1).trim()
    }
  }
  return ''
}

export function phoneProofCookie(token, maxAge = PROOF_TTL_SECONDS) {
  return `${COOKIE_NAME}=${token}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${maxAge}`
}

export async function currentVerifiedPhone(request, env) {
  if (!env?.DB) return null
  const token = readCookie(request)
  if (!token) return null
  try {
    await ensurePhoneVerificationTable(env.DB)
    const tokenHash = await sha256Hex(token)
    const now = Math.floor(Date.now() / 1000)
    const row = await env.DB.prepare(
      'SELECT phone_number, role, verified_until FROM phone_otp_challenges WHERE proof_token_hash = ?1 AND verified_until > ?2 LIMIT 1',
    ).bind(tokenHash, now).first()
    return row ? { phone: row.phone_number, role: row.role, verifiedUntil: Number(row.verified_until) } : null
  } catch (error) {
    console.error('Phone verification lookup failed:', error)
    return null
  }
}

export async function readPhoneJson(request) {
  const type = request.headers.get('Content-Type') || ''
  if (!type.toLowerCase().includes('application/json')) {
    return { ok: false, message: 'درخواست معتبر نیست.' }
  }
  let raw
  try {
    raw = await request.text()
  } catch {
    return { ok: false, message: 'خواندن درخواست ناموفق بود.' }
  }
  if (encoder.encode(raw).byteLength > 4096) {
    return { ok: false, message: 'حجم درخواست بیش از حد مجاز است.' }
  }
  try {
    const data = JSON.parse(raw)
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      return { ok: false, message: 'اطلاعات ارسالی معتبر نیست.' }
    }
    return { ok: true, data }
  } catch {
    return { ok: false, message: 'ساختار اطلاعات ارسالی معتبر نیست.' }
  }
}

export const PHONE_OTP_LIMITS = {
  ttlSeconds: OTP_TTL_SECONDS,
  resendSeconds: OTP_RESEND_SECONDS,
  windowSeconds: OTP_WINDOW_SECONDS,
  maxSends: OTP_MAX_SENDS,
  maxAttempts: OTP_MAX_ATTEMPTS,
  proofTtlSeconds: PROOF_TTL_SECONDS,
}
