import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'

const baseUrl = new URL(process.env.BASE_URL || 'https://mohandes-wallpost.pages.dev')
const maxAttempts = 24
const waitMilliseconds = 15_000

async function readResponse(url, options) {
  const response = await fetch(url, { cache: 'no-store', signal: options?.signal || AbortSignal.timeout(60_000), ...options })
  return response
}

async function collectJavaScriptAssets(entryPath, attempt) {
  const visited = new Set()
  const sources = []
  const queue = [entryPath]
  while (queue.length && visited.size < 150) {
    const path = queue.shift()
    if (visited.has(path)) continue
    visited.add(path)
    const url = new URL(path, baseUrl)
    url.searchParams.set('healthcheck', `${attempt}-${visited.size}`)
    const response = await readResponse(url)
    if (!response.ok) throw new Error(`Asset ${path} returned HTTP ${response.status}`)
    const source = await response.text()
    sources.push({ path, source })
    const importPattern = /(?:import\s*\(\s*|from\s*)['"]([^'"]+\.js)['"]/g
    for (const match of source.matchAll(importPattern)) {
      const child = new URL(match[1], new URL(path, baseUrl))
      if (child.origin === baseUrl.origin && child.pathname.startsWith('/assets/') && !visited.has(child.pathname)) {
        queue.push(child.pathname)
      }
    }
  }
  return sources
}

let lastError = 'the live site has not published the expected build'
let deployedAssets = null
let products = null

for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
  try {
    console.log(`Live Cloudflare Pages check ${attempt}/${maxAttempts}`)
    const homeUrl = new URL('/', baseUrl)
    homeUrl.searchParams.set('healthcheck', `${Date.now()}-${attempt}`)
    const productsUrl = new URL('/api/products', baseUrl)
    productsUrl.searchParams.set('healthcheck', `${Date.now()}-${attempt}`)
    const [homeResponse, productsResponse] = await Promise.all([
      readResponse(homeUrl),
      readResponse(productsUrl),
    ])
    assert.equal(homeResponse.status, 200, `Homepage HTTP ${homeResponse.status}`)
    assert.equal(productsResponse.status, 200, `Products API HTTP ${productsResponse.status}`)

    const html = await homeResponse.text()
    const productData = await productsResponse.json()
    assert.equal(productData.ok, true, 'Products API did not return ok=true')
    assert.ok(Array.isArray(productData.products), 'Products API did not return a products array')
    const priced = productData.products.filter((item) => Number.isFinite(item.priceToman) && item.priceToman > 0)
    const antiRustPriced = productData.products.filter((item) => Number.isFinite(item.priceTomanWithAntiRust) && item.priceTomanWithAntiRust > item.priceToman)
    assert.ok(priced.length >= 15, `Expected at least 15 priced products; found ${priced.length}`)
    assert.ok(antiRustPriced.length >= 15, `Expected at least 15 anti-rust prices; found ${antiRustPriced.length}`)

    const assetPath = html.match(/<script[^>]+src=["']([^"']+\.js)["']/i)?.[1]
    assert.ok(assetPath, 'The homepage HTML does not reference the Vite JavaScript entry bundle')
    const assets = await collectJavaScriptAssets(assetPath, attempt)
    const rawBundle = assets.map((asset) => asset.source).join('\n')
    const bundle = rawBundle.replace(/\\u([0-9a-fA-F]{4})/g, (_, code) => String.fromCharCode(parseInt(code, 16)))

    const expectedStrings = [
      'نام خریدار',
      'پیش‌فاکتور شما',
      'ضدزنگ',
      '۱۵٬۰۰۰',
      'محاسبه توسط مهندس',
      'بارگذاری نقشه',
      'روبیکا',
      'wa.me',
      'فهرست اقلام و برآورد قیمت',
      'چاپ / ذخیره برآورد به PDF',
      'دانلود متن فهرست',
      't.me/share/url',
      'دستیار هوشمند مهندسی',
      'گفتار فارسی',
    ]
    const missing = expectedStrings.filter((value) => !bundle.includes(value))
    if (missing.length) throw new Error(`Live lazy-loaded JavaScript assets are missing expected app features: ${missing.join(', ')}`)

    deployedAssets = assets
    products = productData
    break
  } catch (error) {
    lastError = error?.message || String(error)
    console.log(`Live site is not ready yet: ${lastError}`)
    if (attempt < maxAttempts) await delay(waitMilliseconds)
  }
}

const frontendError = deployedAssets
  ? null
  : new Error(`Cloudflare Pages did not publish the expected frontend and products API within the check window. Last check: ${lastError}`)

if (!frontendError) {
  console.log(`PASS: homepage and product API are live; ${products.products.length} products and ${deployedAssets.length} JavaScript assets verified.`)
} else {
  console.error(`FAIL: frontend verification: ${frontendError.message}`)
}

// Always exercise the live assistant independently. A stale frontend must not
// prevent us from learning whether the Workers AI endpoint itself responds.
let assistantError = null
try {
  const assistantResponse = await readResponse(new URL('/api/assistant', baseUrl), {
    method: 'POST',
    headers: {
      Origin: baseUrl.origin,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      messages: [{ role: 'user', content: 'فقط با یک واژه سلام کن.' }],
    }),
  })
  let assistantData
  try {
    assistantData = await assistantResponse.json()
  } catch {
    throw new Error(`Assistant smoke test returned non-JSON HTTP ${assistantResponse.status}`)
  }
  if (!assistantResponse.ok || assistantData?.ok !== true || typeof assistantData.answer !== 'string' || !assistantData.answer.trim()) {
    throw new Error(`Workers AI assistant smoke test failed (HTTP ${assistantResponse.status}; ${assistantData?.code || 'NO_CODE'}): ${assistantData?.message || 'No answer received'}`)
  }
  console.log(`PASS: live Workers AI assistant responded using model ${assistantData.model || 'configured model'}.`)
} catch (error) {
  assistantError = error
  console.error(`FAIL: live Workers AI assistant: ${error?.message || error}`)
}

if (frontendError) throw frontendError
if (assistantError) throw assistantError
