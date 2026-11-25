const COOKIE_NAME = '__Host-mw_session'
const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60
const ADMIN_SESSION_TTL_SECONDS = 30 * 24 * 60 * 60
const ADMIN_IDLE_SECONDS = ADMIN_SESSION_TTL_SECONDS
const encoder = new TextEncoder()

export function jsonResponse(data, status = 200, extraHeaders = {}) {
  const headers = new Headers()
  for (const [name, value] of Object.entries(extraHeaders || {})) {
    if (name.toLowerCase() === 'set-cookie' && Array.isArray(value)) value.forEach((cookie) => headers.append(name, cookie))
    else headers.set(name, value)
  }
  headers.set('Content-Type', 'application/json; charset=utf-8')
  headers.set('Cache-Control', 'no-store')
  headers.set('X-Content-Type-Options', 'nosniff')
  let payload = data
  if (data && typeof data === 'object' && !Array.isArray(data)) {
    if (data.ok === false && !data.code) payload = { ...data, code: `HTTP_${status}` }
    if (data.ok === true && !Object.hasOwn(data, 'data')) {
      const result = Object.fromEntries(Object.entries(data).filter(([key]) => key !== 'ok'))
      payload = { ...data, data: result }
    }
  }
  return new Response(JSON.stringify(payload), { status, headers })
}

export function normalizeDigits(value) {
  const digits = { '۰':'0','۱':'1','۲':'2','۳':'3','۴':'4','۵':'5','۶':'6','۷':'7','۸':'8','۹':'9','٠':'0','١':'1','٢':'2','٣':'3','٤':'4','٥':'5','٦':'6','٧':'7','٨':'8','٩':'9' }
  return String(value ?? '').replace(/[۰-۹٠-٩]/g, (digit) => digits[digit])
}

export function normalizeIranianMobile(value) {
  let phone = normalizeDigits(value).replace(/[\s()-]/g, '')
  if (phone.startsWith('+98')) phone = `0${phone.slice(3)}`
  else if (phone.startsWith('0098')) phone = `0${phone.slice(4)}`
  else if (phone.startsWith('98')) phone = `0${phone.slice(2)}`
  return phone
}

export function isValidIranianMobile(value) {
  return /^09\d{9}$/.test(normalizeIranianMobile(value))
}

export function hasDatabase(env) {
  return Boolean(env && env.DB)
}

export function isSameOrigin(request) {
  const origin = request.headers.get('Origin')
  if (!origin) return false
  try {
    return new URL(origin).origin === new URL(request.url).origin
  } catch {
    return false
  }
}

export async function readJsonBody(request, maxBytes = 8192) {
  const contentType = request.headers.get('Content-Type') || ''
  if (!contentType.toLowerCase().includes('application/json')) {
    return { ok: false, message: 'درخواست باید از نوع JSON باشد.' }
  }
  const raw = await request.text()
  if (encoder.encode(raw).byteLength > maxBytes) {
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

function bytesToBase64(bytes) {
  let binary = ''
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i])
  return btoa(binary)
}

function base64ToBytes(value) {
  const binary = atob(value)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i)
  return bytes
}

function bytesToBase64Url(bytes) {
  return bytesToBase64(bytes).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_')
}

export async function sha256Hex(value) {
  const bytes = await crypto.subtle.digest('SHA-256', encoder.encode(value))
  return Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

async function derivePasswordHash(password, salt) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' },
    key,
    256,
  )
  return new Uint8Array(bits)
}

export async function makePasswordHash(password, saltBytes) {
  const hash = await derivePasswordHash(password, saltBytes)
  return bytesToBase64(hash)
}

export async function verifyPassword(password, saltBase64, expectedBase64) {
  let salt
  let expected
  try {
    salt = base64ToBytes(saltBase64)
    expected = base64ToBytes(expectedBase64)
  } catch {
    return false
  }
  const actual = await derivePasswordHash(password, salt)
  if (actual.length !== expected.length) return false
  let difference = 0
  for (let i = 0; i < actual.length; i += 1) difference |= actual[i] ^ expected[i]
  return difference === 0
}

async function checkOneRateLimit(db, key, windowSeconds, maxAttempts) {
  const bucket = await sha256Hex(key)
  const now = Math.floor(Date.now() / 1000)
  const existing = await db.prepare(
    'SELECT window_started_at, attempts, blocked_until FROM auth_rate_limits WHERE bucket = ?1 LIMIT 1',
  ).bind(bucket).first()

  if (existing && Number(existing.blocked_until || 0) > now) return false

  if (!existing || now - Number(existing.window_started_at) >= windowSeconds) {
    await db.prepare(
      `INSERT INTO auth_rate_limits (bucket, window_started_at, attempts, blocked_until)
       VALUES (?1, ?2, 1, 0)
       ON CONFLICT(bucket) DO UPDATE SET window_started_at = excluded.window_started_at,
         attempts = 1, blocked_until = 0`,
    ).bind(bucket, now).run()
    return true
  }

  const attempts = Number(existing.attempts || 0)
  if (attempts >= maxAttempts) {
    await db.prepare('UPDATE auth_rate_limits SET blocked_until = ?1 WHERE bucket = ?2')
      .bind(now + windowSeconds, bucket).run()
    return false
  }

  await db.prepare('UPDATE auth_rate_limits SET attempts = attempts + 1 WHERE bucket = ?1')
    .bind(bucket).run()
  return true
}

export async function isLoginRateLimited(db, request, identity) {
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown-ip'
  const now = Math.floor(Date.now() / 1000)
  const keys = ['login:ip:' + ip, 'login:email:' + identity]
  for (const key of keys) {
    const bucket = await sha256Hex(key)
    const row = await db.prepare(
      'SELECT window_started_at, attempts, blocked_until FROM auth_rate_limits WHERE bucket = ?1 LIMIT 1',
    ).bind(bucket).first()
    if (!row) continue
    if (Number(row.blocked_until || 0) > now) return true
    if (now - Number(row.window_started_at || 0) < 900 && Number(row.attempts || 0) >= 5) return true
  }
  return false
}

export async function recordFailedLogin(db, request, identity) {
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown-ip'
  const ipAllowed = await checkOneRateLimit(db, 'login:ip:' + ip, 900, 5)
  const identityAllowed = await checkOneRateLimit(db, 'login:email:' + identity, 900, 5)
  return ipAllowed && identityAllowed
}

export async function clearLoginRateLimit(db, request, identity) {
  // Clear the account-specific failures after a successful login, but keep the
  // shared IP counter until its 15-minute window expires. Otherwise an attacker
  // could reset the IP budget by signing in successfully to a different account.
  const bucket = await sha256Hex('login:email:' + identity)
  await db.prepare('DELETE FROM auth_rate_limits WHERE bucket = ?1').bind(bucket).run()
}

export async function checkAuthRateLimit(db, request, action, identity = '') {
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown-ip'
  if (action === 'register') {
    const ipAllowed = await checkOneRateLimit(db, `register:ip:${ip}`, 3600, 10)
    if (!ipAllowed) return false
    if (identity) return checkOneRateLimit(db, `register:email:${identity}`, 3600, 4)
    return true
  }
  if (action === 'password-reset' || action === 'password-reset-confirm') {
    const ipAllowed = await checkOneRateLimit(db, `password-reset:ip:${ip}`, 900, 5)
    if (!ipAllowed) return false
    if (identity) return checkOneRateLimit(db, `password-reset:email:${identity}`, 900, 5)
    return true
  }
  const ipAllowed = await checkOneRateLimit(db, `login:ip:${ip}`, 900, 5)
  if (!ipAllowed) return false
  if (identity) return checkOneRateLimit(db, `login:ip-email:${ip}:${identity}`, 900, 5)
  return true
}

export async function isAdminTotpRateLimited(db, request, identity) {
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown-ip'
  const keys = ['admin-totp:ip:' + ip, 'admin-totp:email:' + identity]
  const now = Math.floor(Date.now() / 1000)
  for (const key of keys) {
    const bucket = await sha256Hex(key)
    const row = await db.prepare('SELECT window_started_at, attempts, blocked_until FROM auth_rate_limits WHERE bucket = ?1 LIMIT 1').bind(bucket).first()
    if (!row) continue
    if (Number(row.blocked_until || 0) > now) return true
    if (now - Number(row.window_started_at || 0) < 900 && Number(row.attempts || 0) >= 5) return true
  }
  return false
}
export async function recordFailedAdminTotp(db, request, identity) {
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown-ip'
  const ipAllowed = await checkOneRateLimit(db, 'admin-totp:ip:' + ip, 900, 5)
  const emailAllowed = await checkOneRateLimit(db, 'admin-totp:email:' + identity, 900, 5)
  return ipAllowed && emailAllowed
}
export async function clearAdminTotpRateLimit(db, request, identity) {
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown-ip'
  for (const key of ['admin-totp:ip:' + ip, 'admin-totp:email:' + identity]) {
    const bucket = await sha256Hex(key)
    await db.prepare('DELETE FROM auth_rate_limits WHERE bucket = ?1').bind(bucket).run()
  }
}

export async function checkAdminSetupCodeRateLimit(db, request, identity) {
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown-ip'
  const ipAllowed = await checkOneRateLimit(db, 'admin-setup-code:ip:' + ip, 3600, 3)
  if (!ipAllowed) return false
  return checkOneRateLimit(db, 'admin-setup-code:email:' + identity, 3600, 3)
}

export async function checkSiteEventRateLimit(db, request) {
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown-ip'
  return checkOneRateLimit(db, 'site-events:ip:' + ip, 3600, 60)
}

export async function checkAnalysisRateLimit(db, request, user) {
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown-ip'
  const hourlyAllowed = await checkOneRateLimit(db, `analysis:ip-hour:${ip}`, 3600, 5)
  if (!hourlyAllowed) return false
  const ipDailyAllowed = await checkOneRateLimit(db, `analysis:ip-day:${ip}`, 86400, 20)
  if (!ipDailyAllowed) return false
  if (user?.id) return checkOneRateLimit(db, `analysis:user-day:${user.id}`, 86400, 20)
  return true
}

// Separate conservative budgets keep assistant chat from consuming the plan-analysis quota.
export async function checkAssistantRateLimit(db, request, user) {
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown-ip'
  const hourlyLimit = user?.id ? 12 : 4
  const dailyLimit = user?.id ? 30 : 8
  const ipHourlyAllowed = await checkOneRateLimit(db, `assistant:ip-hour:${ip}`, 3600, hourlyLimit)
  if (!ipHourlyAllowed) return false
  const ipDailyAllowed = await checkOneRateLimit(db, `assistant:ip-day:${ip}`, 86400, dailyLimit)
  if (!ipDailyAllowed) return false
  if (user?.id) {
    const userHourlyAllowed = await checkOneRateLimit(db, `assistant:user-hour:${user.id}`, 3600, hourlyLimit)
    if (!userHourlyAllowed) return false
    return checkOneRateLimit(db, `assistant:user-day:${user.id}`, 86400, dailyLimit)
  }
  return true
}

function readCookie(request, name) {
  const cookie = request.headers.get('Cookie') || ''
  for (const part of cookie.split(';')) {
    const separator = part.indexOf('=')
    if (separator < 0) continue
    if (part.slice(0, separator).trim() === name) return part.slice(separator + 1).trim()
  }
  return null
}

export function sessionCookie(token, maxAge = SESSION_TTL_SECONDS) {
  return `${COOKIE_NAME}=${token}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${maxAge}`
}

async function ensureSessionActivityColumn(db) {
  // Existing production D1 databases predate the inactivity timestamp.
  // Ignore only the duplicate-column error; keep other migration failures visible.
  try {
    await db.prepare('ALTER TABLE sessions ADD COLUMN last_seen_at TEXT').run()
  } catch (error) {
    if (!String(error?.message || error).toLowerCase().includes('duplicate column')) throw error
  }
}

export async function createSession(db, userId, ttlSeconds = SESSION_TTL_SECONDS) {
  await ensureSessionActivityColumn(db)
  const randomBytes = crypto.getRandomValues(new Uint8Array(32))
  const token = bytesToBase64Url(randomBytes)
  const tokenHash = await sha256Hex(token)
  const expiresAt = new Date(Date.now() + ttlSeconds * 1000).toISOString()
  const id = crypto.randomUUID()
  await db.prepare(
    'INSERT INTO sessions (id, user_id, token_hash, expires_at, last_seen_at) VALUES (?1, ?2, ?3, ?4, CURRENT_TIMESTAMP)',
  ).bind(id, userId, tokenHash, expiresAt).run()
  return { token, expiresAt }
}

export async function currentUser(request, env) {
  if (!hasDatabase(env)) return null
  await ensureSessionActivityColumn(env.DB)
  const token = readCookie(request, COOKIE_NAME)
  if (!token) return null
  const tokenHash = await sha256Hex(token)
  const row = await env.DB.prepare(
    `SELECT s.id AS session_id, s.user_id AS id, s.last_seen_at AS last_seen_at,
       u.email AS email, u.role AS role
     FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ?1 AND s.expires_at > ?2 AND u.is_active = 1 LIMIT 1`,
  ).bind(tokenHash, new Date().toISOString()).first()
  if (!row) return null
  if (row.role === 'admin') {
    const lastSeen = Date.parse(row.last_seen_at || '')
    if (!Number.isFinite(lastSeen) || Date.now() - lastSeen > ADMIN_IDLE_SECONDS * 1000) {
      await env.DB.prepare('DELETE FROM sessions WHERE id = ?1').bind(row.session_id).run()
      return null
    }
    const totp = await env.DB.prepare('SELECT enabled FROM admin_totp WHERE user_id = ?1 LIMIT 1').bind(row.id).first().catch(() => null)
    if (!totp || Number(totp.enabled) !== 1) {
      await env.DB.prepare('DELETE FROM sessions WHERE id = ?1').bind(row.session_id).run()
      return null
    }
    // Refresh the 30-minute idle window after each authenticated admin API request.
    // Otherwise the PWA and admin dashboard can invalidate a session during normal use.
    await touchCurrentAdminSession(request, env, row.id)
  }
  return { id: row.id, email: row.email, role: row.role }
}

export async function touchCurrentAdminSession(request, env, userId) {
  if (!hasDatabase(env) || !userId) return false
  const token = readCookie(request, COOKIE_NAME)
  if (!token) return false
  const tokenHash = await sha256Hex(token)
  const result = await env.DB.prepare(`UPDATE sessions SET last_seen_at = CURRENT_TIMESTAMP
    WHERE token_hash = ?1 AND user_id = ?2`).bind(tokenHash, userId).run()
  return Number(result?.meta?.changes || 0) === 1
}

export async function deleteCurrentSession(request, env) {
  if (!hasDatabase(env)) return
  const token = readCookie(request, COOKIE_NAME)
  if (!token) return
  const tokenHash = await sha256Hex(token)
  await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?1').bind(tokenHash).run()
}

export function clearSessionCookie() {
  return `${COOKIE_NAME}=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0`
}

export function normalizeEmail(value) {
  return String(value || '').trim().toLowerCase()
}

export function validEmail(email) {
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}


// Gemini requests: enforce a strict per-IP hourly ceiling using the existing D1 rate-limit table.
export async function checkGeminiRateLimit(db, request) {
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown-ip'
  return checkOneRateLimit(db, `gemini:ip-hour:${ip}`, 3600, 20)
}


export async function checkEngineerRequestRateLimit(db, request) {
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown-ip'
  return checkOneRateLimit(db, `engineer-request:ip-hour:${ip}`, 3600, 5)
}


export async function deleteAllUserSessions(userId, env) {
  if (!hasDatabase(env) || !userId) return
  await env.DB.prepare('DELETE FROM sessions WHERE user_id = ?1').bind(userId).run()
}
