import { readFile, writeFile } from 'node:fs/promises'

const HISTORY_PATH = new URL('../functions/_shared/market-price-history.json', import.meta.url)
const PRODUCT_URLS = {
  ahanonline: 'https://ahanonline.com/product/%D9%88%D8%B1%D9%82-%D8%B3%DB%8C%D8%A7%D9%87-2-%D9%81%D9%88%D9%84%D8%A7%D8%AF-%D9%85%D8%A8%D8%A7%D8%B1%DA%A9%D9%87-12502500-%D8%A8%D8%B1%D8%B4-%D8%AE%D9%88%D8%B1%D8%AF%D9%87-st37-%D8%A8/',
  ahanonlineCategory: 'https://ahanonline.com/product-category/%D8%A7%D9%86%D9%88%D8%A7%D8%B9-%D9%88%D8%B1%D9%82/%D9%88%D8%B1%D9%82-%D8%B3%DB%8C%D8%A7%D9%87/%D9%88%D8%B1%D9%82-%D8%A2%D9%87%D9%86-2-%D9%85%DB%8C%D9%84/',
  ahanprice: 'https://ahanprice.com/Price/%D9%88%D8%B1%D9%82-%D8%B3%DB%8C%D8%A7%D9%87',
}
const MARKAZE_AHAN_URLS = [
  // Official product category linked from the CentreAhan homepage. This page
  // currently responds with 404; do not substitute the stainless-sheet page
  // or guess a price for black 2 mm sheet.
  'https://www.markazeahan.com/product-category/%D9%88%D8%B1%D9%82/',
]
const REQUEST_HEADERS = {
  'user-agent': 'Mozilla/5.0 (compatible; MohandesWallpostPriceBot/1.0; +https://mohandes-wallpost.pages.dev)',
  'accept': 'text/html,application/xhtml+xml',
  'accept-language': 'fa-IR,fa;q=0.9,en;q=0.7',
}

function normalizeDigits(value) {
  const map = {
    '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4',
    '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9',
    '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4',
    '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9',
  }
  return String(value ?? '').replace(/[۰-۹٠-٩]/g, digit => map[digit])
}

function parsePrice(value) {
  const normalized = normalizeDigits(value).replace(/[٬،,\s]/g, '')
  const number = Number(normalized)
  return Number.isFinite(number) && number >= 100000 && number <= 300000 ? number : null
}

function stripHtml(value) {
  return normalizeDigits(String(value ?? '')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;|&#160;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/\s+/g, ' '))
}

async function fetchText(url) {
  const response = await fetch(url, { headers: REQUEST_HEADERS, redirect: 'follow', signal: AbortSignal.timeout(18000) })
  if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`)
  return response.text()
}

function findAhanOnlinePriceFromPage(html) {
  const directText = stripHtml(html)
  const directMatch = directText.match(/قیمت\s*هر\s*کیلوگرم[^0-9]{0,70}([0-9][0-9٬,]{5,})\s*تومان/i)
  if (directMatch) {
    const parsed = parsePrice(directMatch[1])
    if (parsed) return parsed
  }

  const rows = html.match(/<tr\b[^>]*>[\s\S]*?<\/tr>/gi) || []
  for (const row of rows) {
    const text = stripHtml(row)
    if (!/ورق سیاه/.test(text) || !/مبارکه/.test(text)) continue
    if (!/(?:1250\s*[×*]\s*2500|2500\s*[×*]\s*1250|۱۲۵۰\s*[×*]\s*۲۵۰۰|۲۵۰۰\s*[×*]\s*۱۲۵۰)/.test(text)) continue
    if (!/برش خورده|برش‌خورده|بنگاه تهران/.test(text)) continue
    const cells = [...row.matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi)].map(match => stripHtml(match[1]))
    const candidates = cells.map(cell => {
      const match = cell.match(/[0-9][0-9٬,]{5,}/)
      return match ? parsePrice(match[0]) : null
    }).filter(Boolean)
    if (candidates.length) return candidates[candidates.length - 1]
  }

  const marker = directText.indexOf('ورق سیاه 2 فولاد مبارکه 1250*2500')
  if (marker >= 0) {
    const fragment = directText.slice(marker, marker + 380)
    const priceMatch = fragment.match(/([0-9][0-9٬,]{5,})\s*تومان/)
    if (priceMatch) return parsePrice(priceMatch[1])
  }
  return null
}

async function fetchAhanOnline() {
  const productHtml = await fetchText(PRODUCT_URLS.ahanonline)
  const directPrice = findAhanOnlinePriceFromPage(productHtml)
  if (directPrice) return directPrice

  // Category table fallback: accept only matching Mobarakeh 2 mm cut sheet 1250x2500.
  try {
    const categoryHtml = await fetchText(PRODUCT_URLS.ahanonlineCategory)
    return findAhanOnlinePriceFromPage(categoryHtml)
  } catch (error) {
    console.warn('AhanOnline category fallback failed:', error.message)
    return null
  }
}

async function fetchAhanPrice() {
  const html = await fetchText(PRODUCT_URLS.ahanprice)
  const rows = html.match(/<tr\b[^>]*>[\s\S]*?<\/tr>/gi) || []
  for (const row of rows) {
    const text = stripHtml(row)
    if (!/ورق سیاه/.test(text) || !/2\s*میل/.test(text) || !/مبارکه/.test(text)) continue
    if (!/(?:2500\s*\*\s*1250|1250\s*\*\s*2500)/.test(text)) continue
    const cells = [...row.matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi)].map(match => stripHtml(match[1]))
    const likelyPrice = cells[3] || ''
    const cellMatch = likelyPrice.match(/[0-9][0-9٬,]{5,}/)
    if (cellMatch) {
      const parsed = parsePrice(cellMatch[0])
      if (parsed) return parsed
    }
    const candidates = [...text.matchAll(/[0-9][0-9٬,]{5,}/g)].map(match => parsePrice(match[0])).filter(Boolean)
    if (candidates.length) return candidates[0]
  }

  const text = stripHtml(html)
  const marker = text.indexOf('قیمت ورق سیاه 2 میل 2500*1250 مبارکه')
  if (marker >= 0) {
    const nearby = text.slice(marker, marker + 320)
    const candidates = [...nearby.matchAll(/[0-9][0-9٬,]{5,}/g)].map(match => parsePrice(match[0])).filter(Boolean)
    if (candidates.length) return candidates[0]
  }
  return null
}

async function fetchMarkazeAhan() {
  for (const url of MARKAZE_AHAN_URLS) {
    try {
      const html = await fetchText(url)
      const rows = html.match(/<tr\b[^>]*>[\s\S]*?<\/tr>/gi) || []
      for (const row of rows) {
        const text = stripHtml(row)
        if (!/ورق سیاه/.test(text) || !/مبارکه/.test(text)) continue
        if (!/(?:\b2\b|۲)\s*(?:میل|میلی.?متر)/.test(text)) continue
        if (!/(?:1250\s*\*\s*2500|2500\s*\*\s*1250|۱۲۵۰\s*[×*]\s*۲۵۰۰|۲۵۰۰\s*[×*]\s*۱۲۵۰)/.test(text)) continue
        const cells = [...row.matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi)].map(match => stripHtml(match[1]))
        const candidates = cells.map(cell => {
          const match = cell.match(/[0-9][0-9٬,]{5,}/)
          return match ? parsePrice(match[0]) : null
        }).filter(Boolean)
        if (candidates.length) return candidates[0]
      }
    } catch (error) {
      console.warn('Centre Ahan source not available at', url, error.message)
    }
  }
  return null
}

function tehranDate() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Tehran', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date())
  const field = Object.fromEntries(parts.map(part => [part.type, part.value]))
  return `${field.year}-${field.month}-${field.day}`
}

function tehranJalaliDate() {
  return new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
    timeZone: 'Asia/Tehran', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(new Date())
}

async function main() {
  const previous = JSON.parse(await readFile(HISTORY_PATH, 'utf8').catch(() => '[]'))
  const [ahanonline, ahanprice, markazeahan] = await Promise.all([
    fetchAhanOnline().catch(error => { console.warn('AhanOnline source failed:', error.message); return null }),
    fetchAhanPrice().catch(error => { console.warn('AhanPrice source failed:', error.message); return null }),
    fetchMarkazeAhan().catch(error => { console.warn('MarkazeAhan source failed:', error.message); return null }),
  ])
  const sourcePrices = [ahanonline, ahanprice, markazeahan].filter(value => Number.isFinite(value) && value > 0)
  const average = sourcePrices.length ? Math.round(sourcePrices.reduce((sum, value) => sum + value, 0) / sourcePrices.length) : null
  const date = tehranDate()
  const record = {
    date,
    jalaliDate: tehranJalaliDate(),
    prices: { ahanonline, ahanprice, markazeahan },
    average,
    sourcesUsed: sourcePrices.length,
  }

  const index = previous.findIndex(item => item.date === date)
  if (index >= 0) previous[index] = record
  else previous.push(record)
  previous.sort((a, b) => a.date.localeCompare(b.date))
  const retained = previous.slice(-90)
  await writeFile(HISTORY_PATH, JSON.stringify(retained, null, 2) + '\n')

  console.log(JSON.stringify({
    date: record.date,
    jalaliDate: record.jalaliDate,
    sourcePrices: record.prices,
    average: record.average,
    sourcesUsed: record.sourcesUsed,
    retainedDays: retained.filter(item => Number.isFinite(item.average)).length,
  }, null, 2))
  if (!sourcePrices.length) {
    throw new Error('No valid price was collected from any source; historical data was preserved as a no-price daily record.')
  }
}

main().catch(error => {
  console.error(error)
  process.exitCode = 1
})
