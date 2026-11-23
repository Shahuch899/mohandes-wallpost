import { sha256Hex } from './auth.js'

const encoder = new TextEncoder()
const PENDING_COOKIE = '__Host-mw_admin_pending'

function b64(bytes) {
  let value = ''
  for (const byte of bytes) value += String.fromCharCode(byte)
  return btoa(value)
}
function unb64(value) {
  const raw = atob(value)
  return Uint8Array.from(raw, (char) => char.charCodeAt(0))
}
function base32Encode(bytes) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
  let bits = 0, value = 0, output = ''
  for (const byte of bytes) {
    value = (value << 8) | byte
    bits += 8
    while (bits >= 5) {
      output += alphabet[(value >>> (bits - 5)) & 31]
      bits -= 5
    }
  }
  if (bits) output += alphabet[(value << (5 - bits)) & 31]
  return output
}
function base32Decode(value) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
  let bits = 0, buffer = 0
  const output = []
  for (const char of String(value).toUpperCase().replace(/=+$/g, '').replace(/\s/g, '')) {
    const index = alphabet.indexOf(char)
    if (index < 0) throw new Error('Invalid base32 secret')
    buffer = (buffer << 5) | index
    bits += 5
    if (bits >= 8) {
      output.push((buffer >>> (bits - 8)) & 255)
      bits -= 8
    }
  }
  return new Uint8Array(output)
}
async function keyForEnvironment(env) {
  const masterSecret = typeof env?.ADMIN_TOTP_ENCRYPTION_KEY === 'string' && env.ADMIN_TOTP_ENCRYPTION_KEY.trim()
    ? env.ADMIN_TOTP_ENCRYPTION_KEY.trim()
    : env?.RESEND_API_KEY
  if (typeof masterSecret !== 'string' || masterSecret.trim().length < 32) {
    throw new Error('A dedicated ADMIN_TOTP_ENCRYPTION_KEY or existing RESEND_API_KEY secret is required.')
  }
  const material = await crypto.subtle.digest(
    'SHA-256',
    encoder.encode('mohandes-wallpost:admin-totp:v1:' + masterSecret),
  )
  return crypto.subtle.importKey('raw', material, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt'])
}
export async function encryptTotpSecret(secret, env) {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const key = await keyForEnvironment(env)
  const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoder.encode(secret))
  return { encryptedSecret: b64(new Uint8Array(encrypted)), iv: b64(iv) }
}
export async function decryptTotpSecret(record, env) {
  const key = await keyForEnvironment(env)
  const clear = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(record.iv) }, key, unb64(record.encrypted_secret))
  return new TextDecoder().decode(clear)
}
export function createTotpSecret() {
  return base32Encode(crypto.getRandomValues(new Uint8Array(20)))
}
export function totpProvisioningUri(secret, email) {
  const label = encodeURIComponent('Mohandes Wallpost:' + email)
  const issuer = encodeURIComponent('Mohandes Wallpost')
  return 'otpauth://totp/' + label + '?secret=' + secret + '&issuer=' + issuer + '&algorithm=SHA1&digits=6&period=30'
}
export async function verifyTotp(secret, suppliedCode, now = Date.now()) {
  const digitMap = { '۰':'0','۱':'1','۲':'2','۳':'3','۴':'4','۵':'5','۶':'6','۷':'7','۸':'8','۹':'9','٠':'0','١':'1','٢':'2','٣':'3','٤':'4','٥':'5','٦':'6','٧':'7','٨':'8','٩':'9' }
  const code = String(suppliedCode || '').replace(/[۰-۹٠-٩]/g, (digit) => digitMap[digit])
  if (!/^\d{6}$/.test(code)) return false
  const key = await crypto.subtle.importKey('raw', base32Decode(secret), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign'])
  const counter = Math.floor(now / 30000)
  for (let offset = -1; offset <= 1; offset += 1) {
    const value = counter + offset
    const message = new Uint8Array(8)
    let n = value
    for (let i = 7; i >= 0; i -= 1) { message[i] = n & 255; n = Math.floor(n / 256) }
    const digest = new Uint8Array(await crypto.subtle.sign('HMAC', key, message))
    const index = digest[digest.length - 1] & 15
    const binary = ((digest[index] & 127) << 24) | ((digest[index + 1] & 255) << 16) | ((digest[index + 2] & 255) << 8) | (digest[index + 3] & 255)
    if (String(binary % 1000000).padStart(6, '0') === code) return true
  }
  return false
}

function readCookie(request, name) {
  for (const part of (request.headers.get('Cookie') || '').split(';')) {
    const index = part.indexOf('=')
    if (index > -1 && part.slice(0, index).trim() === name) return part.slice(index + 1).trim()
  }
  return null
}
export function pendingCookie(token) {
  return PENDING_COOKIE + '=' + token + '; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=300'
}
export function clearPendingCookie() {
  return PENDING_COOKIE + '=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0'
}
export async function createAdminChallenge(db, userId) {
  await ensureAdminTotpTables(db)
  const token = base32Encode(crypto.getRandomValues(new Uint8Array(32)))
  const tokenHash = await sha256Hex(token)
  const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString()
  await db.prepare('DELETE FROM admin_login_challenges WHERE user_id = ?1').bind(userId).run()
  await db.prepare('INSERT INTO admin_login_challenges (id, user_id, token_hash, expires_at, attempts) VALUES (?1, ?2, ?3, ?4, 0)')
    .bind(crypto.randomUUID(), userId, tokenHash, expiresAt).run()
  return { token, expiresAt }
}
export async function getAdminChallenge(request, db) {
  const token = readCookie(request, PENDING_COOKIE)
  if (!token) return null
  const tokenHash = await sha256Hex(token)
  return db.prepare(`SELECT c.id AS challenge_id, c.user_id, c.expires_at, c.attempts,
    u.email, u.password_hash, u.password_salt, u.role, u.is_active
    FROM admin_login_challenges c JOIN users u ON u.id = c.user_id
    WHERE c.token_hash = ?1 AND c.expires_at > ?2 AND u.role = 'admin' AND u.is_active = 1 LIMIT 1`)
    .bind(tokenHash, new Date().toISOString()).first()
}
export async function ensureAdminTotpTables(db) {
  await db.prepare(`CREATE TABLE IF NOT EXISTS admin_totp (
    user_id TEXT PRIMARY KEY, encrypted_secret TEXT NOT NULL, iv TEXT NOT NULL,
    enabled INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`).run()
  await db.prepare(`CREATE TABLE IF NOT EXISTS admin_login_challenges (
    id TEXT PRIMARY KEY, user_id TEXT NOT NULL, token_hash TEXT NOT NULL UNIQUE,
    expires_at TEXT NOT NULL, attempts INTEGER NOT NULL DEFAULT 0
  )`).run()
  await db.prepare('CREATE INDEX IF NOT EXISTS idx_admin_login_challenges_expiry ON admin_login_challenges(expires_at)').run()
}
export async function consumeAdminChallenge(db, challenge) {
  await db.prepare('DELETE FROM admin_login_challenges WHERE id = ?1').bind(challenge.challenge_id).run()
}
export async function failAdminChallenge(db, challenge) {
  await db.prepare('UPDATE admin_login_challenges SET attempts = attempts + 1 WHERE id = ?1').bind(challenge.challenge_id).run()
}
