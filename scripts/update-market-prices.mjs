import { readFile, writeFile } from 'node:fs/promises'

const HISTORY_PATH = new URL('../functions/_shared/market-price-history.json', import.meta.url)
const MODULE_HISTORY_PATH = new URL('../functions/_shared/market-price-history.js', import.meta.url)
const PRODUCT_URLS = {
  ahanonline: 'https://ahanonline.com/product/%D9%88%D8%B1%D9%82-%D8%B3%DB%8C%D8%A7%D9%87-2-%D9%81%D9%88%D9%84%D8%A7%D8%AF-%D9%85%D8%A8%D8%A7%D8%B1%DA%A9%D9%87-12502500-%D8%A8%D8%B1%D8%B4-%D8%AE%D9%88%D8%B1%D8%AF%D9%87-st37-%D8%A8/',
  ahanonlineCategory: 'https://ahanonline.com/product-category/%D8%A7%D9%86%D9%88%D8%A7%D8%B9-%D9%88%D8%B1%D9%82/%D9%88%D8%B1%D9%82-%D8%B3%DB%8C%D8%A7%D9%87/%D9%88%D8%B1%D9%82-%D8%A2%D9%87%D9%86-2-%D9%85%DB%8C%D9%84/',
  ahanprice: 'https://ahanprice.com/Price/%D9%88%D8%B1%D9%82-%D8%B3%DB%8C%D8%A7%D9%87',
}
const MARKAZE_AHAN_URLS = [
  // Official product category linked from the CentreAhan homepage. This page
  // currently responds with 404; do not substitute its stainless-sheet list.
  'https://www.markazeahan.com/product-category/%D9%88%D8%B1%D9%82/',
]
const REQUEST_HEADERS = {
  'user-agent': 'Mozilla/5.0 (compatible; MohandesWallpostPriceBot/1.0; +https://mohandes-wallpost.pages.dev)',
  accept: 'text/html,application/xhtml+xml',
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

function normalizeJalaliDate(value) {
  const normalized = normalizeDigits(value)
  const match = normalized.match(/(14\d{2})[\/.-](\d{1,2})[\/.-](\d{1,2})/)
  if (!match) return null
  return `${match[1]}/${match[2].padStart(2, '0')}/${match[3].padStart(2, '0')}`
}

function firstJalaliDate(value) {
  const normalized = normalizeDigits(value)
  const match = normalized.match(/14\d{2}[\/.-]\d{1,2}[\/.-]\d{1,2}/)
  return match ? normalizeJalaliDate(match[0]) : null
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
  const response = await fetch(url, {
    headers: REQUEST_HEADERS,
    redirect: 'follow',
    signal: AbortSignal.timeout(18000),
  })
  if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`)
  return response.text()
}

function findAhanOnlinePriceFromPage(html, fallbackJalaliDate) {
  const directText = stripHtml(html)
  const directMatch = directText.match(/قیمت\s*هر\s*کیلوگرم\s*:?\s*([0-9][0-9٬,]{5,})\s*تومان/i)
  if (directMatch) {
    const price = parsePrice(directMatch[1])
    if (price) {
      return {
        price,
        jalaliDate: firstJalaliDate(directText) || fallbackJalaliDate,
      }
    }
  }

  const rows = html.match(/<tr\b[^>]*>[\s\S]*?<\/tr>/gi) || []
  for (const row of rows) {
    const text = stripHtml(row)
    if (!/ورق سیاه/.test(text) || !/مبارکه/.test(text)) continue
    if (!/(?:1250\s*[×*]\s*2500|2500\s*[×*]\s*1250|۱۲۵۰\s*[×*]\s*۲۵۰۰|۲۵۰۰\s*[×*]\s*۱۲۵۰)/.test(text)) continue
    if (!/برش خورده|برش‌خورده|بنگاه تهران/.test(text)) continue

    const cells = [...row.matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi)].map(match => stripHtml(match[1]))
    const date = cells.map(firstJalaliDate).find(Boolean) || firstJalaliDate(text) || fallbackJalaliDate
    const candidates = cells.map(cell => {
      const match = cell.match(/[0-9][0-9٬,]{5,}/)
      return match ? parsePrice(match[0]) : null
    }).filter(Boolean)
    if (candidates.length) return { price: candidates[candidates.length - 1], jalaliDate: date }
  }
  return null
}

async function fetchAhanOnline(todayJalali) {
  const productHtml = await fetchText(PRODUCT_URLS.ahanonline)
  const directPrice = findAhanOnlinePriceFromPage(productHtml, todayJalali)
  if (directPrice) return directPrice

  try {
    const categoryHtml = await fetchText(PRODUCT_URLS.ahanonlineCategory)
    return findAhanOnlinePriceFromPage(categoryHtml, todayJalali)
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
    const price = parsePrice(cells[3] || '')
    const sourceDate = cells.map(firstJalaliDate).find(Boolean) || firstJalaliDate(text)
    if (price) return { price, jalaliDate: sourceDate }
  }

  const text = stripHtml(html)
  const marker = text.indexOf('قیمت ورق سیاه 2 میل 2500*1250 مبارکه')
  if (marker >= 0) {
    const nearby = text.slice(marker, marker + 400)
    const priceMatch = nearby.match(/([0-9][0-9٬,]{5,})/)
    const date = firstJalaliDate(nearby)
    if (priceMatch) {
      const price = parsePrice(priceMatch[1])
      if (price) return { price, jalaliDate: date }
    }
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
        const sourceDate = cells.map(firstJalaliDate).find(Boolean) || firstJalaliDate(text)
        const candidates = cells.map(cell => {
          const match = cell.match(/[0-9][0-9٬,]{5,}/)
          return match ? parsePrice(match[0]) : null
        }).filter(Boolean)
        if (candidates.length) return { price: candidates[candidates.length - 1], jalaliDate: sourceDate }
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
  return normalizeJalaliDate(new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
    timeZone: 'Asia/Tehran', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(new Date()))
}

function findRecordByJalaliDate(records, jalaliDate) {
  return records.find(record => normalizeJalaliDate(record.jalaliDate) === jalaliDate)
}

function recalculateRecord(record) {
  record.sourceDates ||= {}
  record.prices ||= { ahanonline: null, ahanprice: null, markazeahan: null }
  const available = Object.values(record.prices).filter(price => Number.isFinite(price) && price > 0)
  record.sourcesUsed = available.length
  record.average = available.length
    ? Math.round(available.reduce((sum, price) => sum + price, 0) / available.length)
    : null
}

async function main() {
  const history = JSON.parse(await readFile(HISTORY_PATH, 'utf8').catch(() => '[]'))
  const todayDate = tehranDate()
  const todayJalali = tehranJalaliDate()

  const [ahanonline, ahanprice, markazeahan] = await Promise.all([
    fetchAhanOnline(todayJalali).catch(error => { console.warn('AhanOnline source failed:', error.message); return null }),
    fetchAhanPrice().catch(error => { console.warn('AhanPrice source failed:', error.message); return null }),
    fetchMarkazeAhan().catch(error => { console.warn('CentreAhan source failed:', error.message); return null }),
  ])
  const observations = [
    { name: 'ahanonline', observation: ahanonline },
    { name: 'ahanprice', observation: ahanprice },
    { name: 'markazeahan', observation: markazeahan },
  ]

  // Snapshot every quote currently visible on each source page.
  // Prices may stay unchanged while the source publication date stays old;
  // record the observation today anyway. Missing source prices are simply skipped.
  let todayRecord = findRecordByJalaliDate(history, todayJalali)
  // Keep a calendar-day row even if every source is unavailable. The rolling
  // window remains five calendar days; missing prices stay excluded.
  if (!todayRecord) {
    todayRecord = {
      date: todayDate,
      jalaliDate: todayJalali,
      prices: { ahanonline: null, ahanprice: null, markazeahan: null },
      sourceDates: {},
      average: null,
      sourcesUsed: 0,
    }
    history.push(todayRecord)
  }

  for (const { name, observation } of observations) {
    if (!observation || !Number.isFinite(observation.price) || observation.price <= 0 || !todayRecord) continue
    todayRecord.prices ||= { ahanonline: null, ahanprice: null, markazeahan: null }
    todayRecord.sourceDates ||= {}
    todayRecord.prices[name] = observation.price
    todayRecord.sourceDates[name] = normalizeJalaliDate(observation.jalaliDate) || todayJalali
  }

  for (const record of history) recalculateRecord(record)
  history.sort((a, b) => a.date.localeCompare(b.date))
  const retained = history.slice(-90)
  const serializedHistory = JSON.stringify(retained, null, 2)
  await Promise.all([
    writeFile(HISTORY_PATH, serializedHistory + '\n'),
    writeFile(MODULE_HISTORY_PATH, `// Generated by scripts/update-market-prices.mjs. Keep in sync with market-price-history.json.\nexport default ${serializedHistory}\n`),
  ])

  const currentRecord = findRecordByJalaliDate(retained, todayJalali)
  const validDays = retained.filter(item => Number.isFinite(item.average) && item.average > 0)
  console.log(JSON.stringify({
    date: todayDate,
    jalaliDate: todayJalali,
    observations: {
      ahanonline: ahanonline ? { price: ahanonline.price, jalaliDate: ahanonline.jalaliDate } : null,
      ahanprice: ahanprice ? { price: ahanprice.price, jalaliDate: ahanprice.jalaliDate } : null,
      markazeahan: markazeahan ? { price: markazeahan.price, jalaliDate: markazeahan.jalaliDate } : null,
    },
    currentDayAverage: currentRecord?.average ?? null,
    currentDaySources: currentRecord?.sourcesUsed ?? 0,
    retainedDays: validDays.length,
  }, null, 2))

  if (!currentRecord || !Number.isFinite(currentRecord.average) || currentRecord.average <= 0) {
    console.warn('No valid quote was found today. Available historical snapshots are retained; missing prices are not fabricated.')
  }
}

main().catch(error => {
  console.error(error)
  process.exitCode = 1
})
