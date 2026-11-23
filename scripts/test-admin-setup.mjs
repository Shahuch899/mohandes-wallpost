import assert from 'node:assert/strict'
import { onRequestPost as requestSetupCode } from '../functions/api/admin/setup-code.js'
import { onRequestPost as verifySetupCode } from '../functions/api/admin/setup-verify.js'
import { verifyPassword } from '../functions/_shared/auth.js'

class MemoryD1 {
  constructor() {
    this.setupCode = null
    this.user = null
    this.sessions = []
  }

  prepare(sql) {
    const db = this
    let values = []
    const query = sql.replace(/\s+/g, ' ').trim().toLowerCase()
    return {
      bind(...args) { values = args; return this },
      async run() {
        if (query.startsWith('insert into admin_setup_codes')) {
          db.setupCode = { email: values[0], code_hash: values[1], expires_at: values[2], sent_at: values[3], attempts: 0 }
        } else if (query.startsWith('update admin_setup_codes set attempts = attempts + 1')) {
          if (db.setupCode) db.setupCode.attempts += 1
        } else if (query.startsWith('delete from admin_setup_codes')) {
          db.setupCode = null
        } else if (query.startsWith('insert into users')) {
          db.user = { id: values[0], email: values[1], password_hash: values[2], password_salt: values[3], role: 'admin', is_active: 1 }
        } else if (query.startsWith('update users set password_hash')) {
          assert.equal(db.user?.id, values[2])
          Object.assign(db.user, { password_hash: values[0], password_salt: values[1], role: 'admin', is_active: 1 })
        } else if (query.startsWith('delete from sessions')) {
          db.sessions = db.sessions.filter((session) => session.user_id !== values[0])
        } else if (query.startsWith('insert into sessions')) {
          db.sessions.push({ id: values[0], user_id: values[1], token_hash: values[2], expires_at: values[3] })
        }
        return { success: true }
      },
      async first() {
        if (query.includes('from admin_setup_codes') && query.includes('select sent_at')) {
          return db.setupCode ? { sent_at: db.setupCode.sent_at } : null
        }
        if (query.includes('from admin_setup_codes') && query.includes('select code_hash')) {
          return db.setupCode ? { code_hash: db.setupCode.code_hash, expires_at: db.setupCode.expires_at, attempts: db.setupCode.attempts } : null
        }
        if (query.includes("where role = 'admin'")) {
          return db.user?.role === 'admin' ? { id: db.user.id } : null
        }
        if (query.includes('from users') && query.includes('select id')) {
          return values[0] && db.user?.email === values[0] ? { id: db.user.id, role: db.user.role } : null
        }
        return null
      },
    }
  }
}

function postRequest(path, body, origin = 'https://site.test') {
  return new Request(`https://site.test${path}`, {
    method: 'POST',
    headers: { Origin: origin, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

const db = new MemoryD1()
const env = { DB: db, RESEND_API_KEY: 'test-key', RESEND_FROM_EMAIL: 'Mohandes Wallpost <noreply@example.test>' }

const wrongEmail = await requestSetupCode({
  request: postRequest('/api/admin/setup-code', { email: 'someone@example.test' }), env,
})
assert.equal(wrongEmail.status, 403, 'Only the configured owner email can request a setup code')

const foreignOrigin = await requestSetupCode({
  request: postRequest('/api/admin/setup-code', { email: 'shahoob13@gmail.com' }, 'https://attacker.test'), env,
})
assert.equal(foreignOrigin.status, 403, 'Admin setup must reject cross-origin requests')

const originalFetch = globalThis.fetch
let deliveredCode = null
try {
  globalThis.fetch = async (url, options) => {
    assert.equal(String(url), 'https://api.resend.com/emails')
    const payload = JSON.parse(options.body)
    assert.deepEqual(payload.to, ['shahoob13@gmail.com'])
    deliveredCode = payload.text.match(/(\d{6})/)?.[1] || null
    return new Response('{}', { status: 200, headers: { 'Content-Type': 'application/json' } })
  }

  const sent = await requestSetupCode({
    request: postRequest('/api/admin/setup-code', { email: 'shahoob13@gmail.com' }), env,
  })
  assert.equal(sent.status, 200)
  const sentPayload = await sent.json()
  assert.equal(sentPayload.ok, true)
  assert.equal(JSON.stringify(sentPayload).includes(deliveredCode), false, 'Verification code must never be returned by the API')
  assert.match(deliveredCode || '', /^\d{6}$/)

  const cooldown = await requestSetupCode({
    request: postRequest('/api/admin/setup-code', { email: 'shahoob13@gmail.com' }), env,
  })
  assert.equal(cooldown.status, 429, 'A new code must be rate-limited during the resend cooldown')

  const wrongCode = await verifySetupCode({
    request: postRequest('/api/admin/setup-verify', {
      email: 'shahoob13@gmail.com', code: '000000' === deliveredCode ? '000001' : '000000', password: 'StrongOwnerPassword2026!',
    }), env,
  })
  assert.equal(wrongCode.status, 401, 'A wrong code must not create an admin account')
  assert.equal(db.setupCode.attempts, 1)

  const activated = await verifySetupCode({
    request: postRequest('/api/admin/setup-verify', {
      email: 'shahoob13@gmail.com', code: deliveredCode, password: 'StrongOwnerPassword2026!',
    }), env,
  })
  assert.equal(activated.status, 200)
  const activationPayload = await activated.json()
  assert.match(activationPayload.message, /Authenticator/)
  assert.equal(activated.headers.get('Set-Cookie'), null, 'Initial account setup must not create an authenticated admin session before TOTP enrollment')
  assert.equal(db.user.role, 'admin')
  assert.equal(db.sessions.length, 0)
  assert.notEqual(db.user.password_hash, 'StrongOwnerPassword2026!')
  assert.equal(await verifyPassword('StrongOwnerPassword2026!', db.user.password_salt, db.user.password_hash), true)
  assert.equal(db.setupCode, null, 'The verification code must be deleted after successful setup')

  const lockedSetupPageApi = await requestSetupCode({
    request: postRequest('/api/admin/setup-code', { email: 'shahoob13@gmail.com' }), env,
  })
  assert.equal(lockedSetupPageApi.status, 404, 'Setup code endpoint must disappear after an admin exists')

  const replay = await verifySetupCode({
    request: postRequest('/api/admin/setup-verify', {
      email: 'shahoob13@gmail.com', code: deliveredCode, password: 'AnotherStrongPassword2026!',
    }), env,
  })
  assert.equal(replay.status, 404, 'Setup verification must return 404 after an admin account exists')
} finally {
  globalThis.fetch = originalFetch
}

console.log('Admin setup tests passed: owner-only email, same-origin, resend cooldown, wrong-code rejection, one-time verification, password hashing, and mandatory TOTP enrollment before first admin session.')
