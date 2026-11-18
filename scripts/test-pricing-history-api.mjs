import assert from 'node:assert/strict'
import { onRequestGet, onRequestPut, onRequestPost } from '../functions/api/admin/pricing.js'
import { sha256Hex } from '../functions/_shared/auth.js'

class MemoryD1 {
  constructor() {
    this.settings = null
    this.history = []
    this.admin = null
  }

  prepare(sql) {
    const db = this
    let values = []
    return {
      bind(...args) { values = args; return this },
      async run() {
        const query = sql.replace(/\s+/g, ' ').trim().toLowerCase()
        if (query.startsWith('insert into pricing_history')) {
          db.history.push({
            id: values[0], settings_json: values[1], action: values[2],
            changed_by: values[3], base_price_per_kg: values[4], created_at: values[5],
          })
        } else if (query.startsWith('delete from pricing_history')) {
          db.history.sort((a, b) => a.created_at.localeCompare(b.created_at))
          db.history = db.history.slice(-20)
        } else if (query.startsWith('insert into pricing_settings')) {
          db.settings = { settings_json: values[0], updated_at: values[1] }
        }
        return { success: true }
      },
      async first() {
        const query = sql.replace(/\s+/g, ' ').trim().toLowerCase()
        if (query.includes('from sessions s join users u')) return db.admin
        if (query.includes('from pricing_settings')) return db.settings
        if (query.includes('from pricing_history')) return db.history.find((item) => item.id === values[0]) || null
        return null
      },
      async all() {
        const query = sql.replace(/\s+/g, ' ').trim().toLowerCase()
        if (query.includes('pragma table_info')) {
          return { results: [{ name: 'base_price_per_kg' }] }
        }
        if (query.includes('from pricing_history')) {
          return { results: [...db.history].sort((a, b) => b.created_at.localeCompare(a.created_at)).reverse().reverse() }
        }
        return { results: [] }
      },
    }
  }
}

const db = new MemoryD1()
const token = 'test-admin-session-token'
db.admin = {
  session_id: 'session-1',
  id: 'admin-1',
  email: 'admin@example.test',
  role: 'admin',
}
const tokenHash = await sha256Hex(token)
const originalCurrentUser = db.prepare.bind(db)
db.prepare = (sql) => {
  if (String(sql).includes('FROM sessions s JOIN users u')) {
    const statement = originalCurrentUser(sql)
    const originalFirst = statement.first
    statement.first = async (...args) => {
      const user = await originalFirst(...args)
      return user
    }
    const wrappedBind = statement.bind
    statement.bind = (...args) => wrappedBind(...args)
    return statement
  }
  return originalCurrentUser(sql)
}
// The fake session lookup is keyed by the expected token hash supplied by currentUser.
const basePrepare = db.prepare.bind(db)
db.prepare = (sql) => {
  const statement = basePrepare(sql)
  if (String(sql).includes('FROM sessions s JOIN users u')) {
    const originalBind = statement.bind
    let params = []
    statement.bind = (...args) => { params = args; originalBind(...args); return statement }
    const originalFirst = statement.first
    statement.first = async () => params[0] === tokenHash ? db.admin : null
  }
  return statement
}
const env = { DB: db }
function request(method = 'GET', body, withSession = true) {
  const headers = { Origin: 'https://site.test' }
  if (withSession) headers.Cookie = `__Host-mw_session=${token}`
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  return new Request('https://site.test/api/admin/pricing', {
    method, headers, ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  })
}

const unauthorized = await onRequestGet({ request: request('GET', undefined, false), env })
assert.equal(unauthorized.status, 401, 'Pricing history must remain admin-session protected')

const firstSettings = {
  mode: 'manual', manualBasePricePerKg: 145000, markupRate: 0.35,
  wasteRate: 0.02, antiRustPerKg: 17000, productOverrides: {},
}
const firstSave = await onRequestPut({ request: request('PUT', { settings: firstSettings }), env })
assert.equal(firstSave.status, 200)
const firstPayload = await firstSave.json()
assert.equal(firstPayload.history.length, 1, 'The previous settings must be saved before the first update')
assert.equal(firstPayload.history[0].settings.mode, 'market')

const secondSettings = { ...firstSettings, manualBasePricePerKg: 158000, markupRate: 0.42 }
const secondSave = await onRequestPut({ request: request('PUT', { settings: secondSettings }), env })
const secondPayload = await secondSave.json()
assert.equal(secondSave.status, 200)
assert.equal(secondPayload.history[0].settings.manualBasePricePerKg, 145000, 'History must include the previously applied manual price')
assert.equal(secondPayload.history[0].basePricePerKg, 145000, 'History must retain the effective base price')

const restoreResponse = await onRequestPost({
  request: request('POST', { historyId: secondPayload.history[0].id }), env,
})
assert.equal(restoreResponse.status, 200)
const restored = await restoreResponse.json()
assert.equal(restored.settings.manualBasePricePerKg, 145000)
assert.equal(restored.settings.markupRate, 0.35)
assert.equal(restored.history[0].action, 'rollback', 'The pre-rollback state must itself be retained')
assert.equal(restored.history[0].settings.manualBasePricePerKg, 158000)

const undoResponse = await onRequestPost({
  request: request('POST', { historyId: restored.history[0].id }), env,
})
assert.equal(undoResponse.status, 200)
const undone = await undoResponse.json()
assert.equal(undone.settings.manualBasePricePerKg, 158000, 'The rollback itself must be reversible')

console.log('Pricing history and rollback API tests passed.')
