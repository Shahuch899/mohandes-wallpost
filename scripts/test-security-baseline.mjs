import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { isSameOrigin, isValidIranianMobile, normalizeIranianMobile, checkAnalysisRateLimit, checkAssistantRateLimit, isLoginRateLimited, recordFailedLogin, clearLoginRateLimit } from '../functions/_shared/auth.js'

assert.equal(normalizeIranianMobile('۰۹۱۲۳۴۵۶۷۸۹'), '09123456789')
assert.equal(normalizeIranianMobile('+989123456789'), '09123456789')
assert.equal(isValidIranianMobile('۰۹۱۲۳۴۵۶۷۸۹'), true)
assert.equal(isValidIranianMobile('0912345678'), false)
assert.equal(isValidIranianMobile('11123456789'), false)

const sameOrigin = new Request('https://example.test/api/projects', {
  method: 'POST',
  headers: { Origin: 'https://example.test' },
})
const foreignOrigin = new Request('https://example.test/api/projects', {
  method: 'POST',
  headers: { Origin: 'https://attacker.test' },
})
assert.equal(isSameOrigin(sameOrigin), true)
assert.equal(isSameOrigin(foreignOrigin), false)

const buckets = new Map()
const db = {
  prepare(sql) {
    return {
      bind(...values) {
        return {
          async first() {
            if (sql.startsWith('SELECT')) return buckets.get(values[0]) || null
            return null
          },
          async run() {
            if (sql.startsWith('INSERT')) {
              buckets.set(values[0], {
                window_started_at: values[1],
                attempts: 1,
                blocked_until: 0,
              })
            } else if (sql.includes('SET blocked_until')) {
              const row = buckets.get(values[1])
              if (row) row.blocked_until = values[0]
            } else if (sql.startsWith('DELETE')) {
              buckets.delete(values[0])
            } else if (sql.includes('SET attempts = attempts + 1')) {
              const row = buckets.get(values[0])
              if (row) row.attempts += 1
            }
            return { success: true }
          },
        }
      },
    }
  },
}
const loginRequest = new Request('https://example.test/api/auth/login', {
  method: 'POST',
  headers: { Origin: 'https://example.test', 'CF-Connecting-IP': '203.0.113.10' },
})
assert.equal(await isLoginRateLimited(db, loginRequest, 'owner@example.test'), false)
for (let attempt = 0; attempt < 5; attempt += 1) {
  assert.equal(await recordFailedLogin(db, loginRequest, 'owner@example.test'), true)
}
assert.equal(await isLoginRateLimited(db, loginRequest, 'owner@example.test'), true)
await clearLoginRateLimit(db, loginRequest, 'owner@example.test')
assert.equal(buckets.size, 1, 'Successful login clears only the email bucket, not the shared IP budget')
assert.equal(await isLoginRateLimited(db, loginRequest, 'owner@example.test'), true, 'The IP remains blocked for the rest of its 15-minute window')
const secondAccountRequest = new Request('https://example.test/api/auth/login', {
  method: 'POST',
  headers: { Origin: 'https://example.test', 'CF-Connecting-IP': '203.0.113.10' },
})
assert.equal(await isLoginRateLimited(db, secondAccountRequest, 'another@example.test'), true, 'A successful login on another account must not reset the IP limit')

const authSource = await readFile(new URL('../functions/api/admin/overview.js', import.meta.url), 'utf8')
const projectSource = await readFile(new URL('../functions/api/projects.js', import.meta.url), 'utf8')
const productSource = await readFile(new URL('../functions/api/products.js', import.meta.url), 'utf8')
const pricingSource = await readFile(new URL('../functions/_shared/pricing.js', import.meta.url), 'utf8')
const adminPricingSource = await readFile(new URL('../functions/api/admin/pricing.js', import.meta.url), 'utf8')
assert.match(authSource, /user\.role !== 'admin'/)
assert.match(projectSource, /WHERE owner_id = \?1/)
assert.match(projectSource, /WHERE id = \?1 AND owner_id = \?2/)
const pricingSettingsSource = await readFile(new URL('../functions/_shared/pricing-settings.js', import.meta.url), 'utf8')
assert.match(pricingSettingsSource, /antiRustPerKg: 15000/)
assert.match(productSource, /priceTomanWithAntiRust/)
assert.match(adminPricingSource, /user\.role !== 'admin'/)
assert.match(adminPricingSource, /isSameOrigin\(request\)/)
const invoiceArchiveSource = await readFile(new URL('../functions/api/admin/invoices.js', import.meta.url), 'utf8')
assert.match(invoiceArchiveSource, /export async function onRequestDelete/, 'Invoice archive API must expose a delete handler')
const publicInvoiceRequestSource = await readFile(new URL('../functions/api/invoice-request.js', import.meta.url), 'utf8')
const middlewareSource = await readFile(new URL('../functions/_middleware.js', import.meta.url), 'utf8')
assert.match(invoiceArchiveSource, /user\.role !== 'admin'/)
assert.match(invoiceArchiveSource, /isSameOrigin\(request\)/)
assert.match(invoiceArchiveSource, /'website', 'laptop', 'personal-app'/)
assert.match(publicInvoiceRequestSource, /checkSiteEventRateLimit/)
assert.match(publicInvoiceRequestSource, /isSameOrigin\(request\)/)
assert.match(publicInvoiceRequestSource, /status: 'submitted'/)
assert.match(middlewareSource, /'\/api\/admin\/invoices': \['GET', 'POST', 'PUT', 'DELETE'\]/)
assert.match(middlewareSource, /'\/api\/invoice-request': \['POST'\]/)

assert.match(adminPricingSource, /CREATE TABLE IF NOT EXISTS pricing_settings/)

console.log('PASS: Iranian mobile normalization, same-origin validation, five-attempt login rate limit, admin role gate, project ownership, and anti-rust pricing invariants.')

const guestRequest = new Request('https://example.test/api/analyze-plan', {
  method: 'POST',
  headers: { Origin: 'https://example.test', 'CF-Connecting-IP': '203.0.113.20' },
})
for (let attempt = 0; attempt < 5; attempt += 1) {
  assert.equal(await checkAnalysisRateLimit(db, guestRequest, null), true)
}
assert.equal(await checkAnalysisRateLimit(db, guestRequest, null), false)

for (let attempt = 0; attempt < 20; attempt += 1) {
  const memberRequest = new Request('https://example.test/api/analyze-plan', {
    method: 'POST',
    headers: { Origin: 'https://example.test', 'CF-Connecting-IP': `203.0.113.${attempt + 30}` },
  })
  assert.equal(await checkAnalysisRateLimit(db, memberRequest, { id: 'user-123' }), true)
}
const memberRequest = new Request('https://example.test/api/analyze-plan', {
  method: 'POST',
  headers: { Origin: 'https://example.test', 'CF-Connecting-IP': '203.0.113.99' },
})
assert.equal(await checkAnalysisRateLimit(db, memberRequest, { id: 'user-123' }), false)

const guestAssistantRequest = new Request('https://example.test/api/assistant', {
  method: 'POST',
  headers: { Origin: 'https://example.test', 'CF-Connecting-IP': '203.0.113.201' },
})
for (let attempt = 0; attempt < 4; attempt += 1) {
  assert.equal(await checkAssistantRateLimit(db, guestAssistantRequest, null), true)
}
assert.equal(await checkAssistantRateLimit(db, guestAssistantRequest, null), false)

for (let attempt = 0; attempt < 12; attempt += 1) {
  const memberAssistantRequest = new Request('https://example.test/api/assistant', {
    method: 'POST',
    headers: { Origin: 'https://example.test', 'CF-Connecting-IP': `203.0.114.${attempt + 1}` },
  })
  assert.equal(await checkAssistantRateLimit(db, memberAssistantRequest, { id: 'assistant-user-1' }), true)
}
const memberAssistantLimitRequest = new Request('https://example.test/api/assistant', {
  method: 'POST',
  headers: { Origin: 'https://example.test', 'CF-Connecting-IP': '203.0.114.99' },
})
assert.equal(await checkAssistantRateLimit(db, memberAssistantLimitRequest, { id: 'assistant-user-1' }), false)
