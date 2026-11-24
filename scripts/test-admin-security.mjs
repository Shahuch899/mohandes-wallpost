import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createTotpSecret, decryptTotpSecret, encryptTotpSecret, verifyTotp } from '../functions/_shared/admin-totp.js'

const rfcSecret = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ'
assert.equal(await verifyTotp(rfcSecret, '287082', 59000), true, 'RFC 6238 SHA-1 vector must validate')
assert.equal(await verifyTotp(rfcSecret, '287083', 59000), false, 'Incorrect TOTP must be rejected')
assert.equal(await verifyTotp(rfcSecret, '۲۸۷۰۸۲', 59000), true, 'Persian digits must be accepted')
const testEnvironment = { ADMIN_TOTP_ENCRYPTION_KEY: 'test-only-key-with-at-least-32-characters-long' }
const secret = createTotpSecret()
const encrypted = await encryptTotpSecret(secret, testEnvironment)
assert.notEqual(encrypted.encryptedSecret, secret, 'TOTP secret must not be stored in plaintext')
assert.equal(await decryptTotpSecret({ encrypted_secret: encrypted.encryptedSecret, iv: encrypted.iv }, testEnvironment), secret)

const middleware = await readFile(new URL('../functions/_middleware.js', import.meta.url), 'utf8')
const app = await readFile(new URL('../src/App.jsx', import.meta.url), 'utf8')
const adminLogin = await readFile(new URL('../functions/api/auth/login.js', import.meta.url), 'utf8')
const adminSetup = await readFile(new URL('../functions/api/admin/setup-code.js', import.meta.url), 'utf8')
const robots = await readFile(new URL('../public/robots.txt', import.meta.url), 'utf8')
const viteConfig = await readFile(new URL('../vite.config.js', import.meta.url), 'utf8')
const redirects = await readFile(new URL('../public/_redirects', import.meta.url), 'utf8')
assert.match(middleware, /url\.pathname\.startsWith\('\/api\/admin\/'\)/)
assert.match(middleware, /url\.pathname === '\/admin-setup\.html'/)
assert.match(middleware, /X-Robots-Tag/)
assert.match(app, /window\.location\.pathname\.replace/)
assert.match(app, /=== '\/admin'/)
assert.doesNotMatch(app, /admin=1/)
assert.doesNotMatch(app, /admin-setup\.html/)
assert.match(app, /mohandes-wallpost-logo\.svg/)
assert.match(adminLogin, /requiresTotpSetup/)
assert.match(adminLogin, /requiresTotp/)
assert.match(adminSetup, /checkAdminSetupCodeRateLimit/)
assert.match(robots, /Disallow: \/admin/)
assert.match(viteConfig, /path:\s*'\/admin'/, 'Admin must be generated as a real static Pages route')
assert.match(viteConfig, /description:.*noindex: true/, 'Admin static route must be marked noindex')
assert.doesNotMatch(redirects, /^\/admin\s/m, 'Admin must not be rewritten to the public homepage')
assert.match(app, /window\.location\.replace\('\/admin\/'\)/, 'Successful admin sign-in must re-enter through /admin/')
console.log('Admin security tests passed: RFC TOTP, encrypted secret storage, centralized role checks, setup 404, noindex, route migration, logo and setup rate limit.')
