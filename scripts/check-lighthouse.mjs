import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'
import { readFile } from 'node:fs/promises'

const baseUrl = process.env.BASE_URL || 'https://mohandes-wallpost.pages.dev'
let deployed = false
let lastError = 'expected homepage bundle has not been published'

for (let attempt = 1; attempt <= 24; attempt += 1) {
  try {
    const response = await fetch(baseUrl, { cache: 'no-store', signal: AbortSignal.timeout(30000) })
    assert.equal(response.status, 200, 'Homepage must return HTTP 200')
    const html = await response.text()
    const entry = html.match(/<script[^>]+src=["']([^"']+\.js)["']/i)?.[1]
    assert.ok(entry, 'Vite JavaScript entry was not found')
    const assetUrl = new URL(entry, baseUrl)
    const assetResponse = await fetch(assetUrl, { cache: 'no-store', signal: AbortSignal.timeout(30000) })
    assert.equal(assetResponse.status, 200, 'Homepage JavaScript entry must be reachable')
    const asset = await assetResponse.text()
    if (asset.includes('mw-home-hero') || asset.includes('mw-home-redesign')) {
      deployed = true
      break
    }
    lastError = 'homepage bundle is reachable but the redesigned homepage has not propagated yet'
  } catch (error) {
    lastError = error?.message || String(error)
  }
  console.log(`Waiting for the redesigned homepage deployment (${attempt}/24): ${lastError}`)
  if (attempt < 24) await delay(10000)
}

if (!deployed) throw new Error(`Could not confirm the redesigned homepage before Lighthouse: ${lastError}`)

const reportPath = process.argv[2] || '/tmp/lighthouse-mobile.json'
const report = JSON.parse(await readFile(reportPath, 'utf8'))
const rawScores = {
  performance: report.categories.performance?.score,
  accessibility: report.categories.accessibility?.score,
  seo: report.categories.seo?.score,
}
for (const [category, score] of Object.entries(rawScores)) {
  if (!Number.isFinite(score)) {
    const speedIndex = report.audits?.['speed-index']
    const reason = category === 'performance' && speedIndex?.score == null
      ? 'Speed Index could not be calculated; this Lighthouse run is invalid and must be retried.'
      : `Lighthouse did not return a valid ${category} score.`
    throw new Error(reason)
  }
}
const scores = Object.fromEntries(Object.entries(rawScores).map(([key, score]) => [key, Math.round(score * 100)]))
const isNoindexPreview = process.env.ALLOW_PREVIEW_NOINDEX === 'true'
const minimumPerformance = isNoindexPreview ? 80 : 85
console.log('Lighthouse mobile scores:', JSON.stringify(scores))
assert.ok(
  scores.performance >= minimumPerformance,
  `Mobile Performance score ${scores.performance} is below ${minimumPerformance} for this environment.`
)
assert.ok(scores.accessibility >= 95, `Mobile Accessibility score ${scores.accessibility} is below 95`)
if (isNoindexPreview) {
  const crawlAudit = report.audits?.['is-crawlable']
  const blockingSource = crawlAudit?.details?.items?.[0]?.source || ''
  assert.ok(
    crawlAudit?.score === 0 && blockingSource.includes('x-robots-tag: noindex'),
    'Preview noindex exception only applies when the preview response explicitly sends X-Robots-Tag: noindex.'
  )
  console.log('NOTE: SEO threshold skipped only for the intentionally noindex Cloudflare branch preview.')
} else {
  assert.ok(scores.seo >= 95, `Mobile SEO score ${scores.seo} is below 95`)
}
console.log('PASS: Lighthouse mobile targets met.')
