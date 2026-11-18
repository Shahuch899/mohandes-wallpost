import marketHistory from '../_shared/market-price-history.json'
import { jsonResponse } from '../_shared/auth.js'

const OPERATING_RATE = 0.20
const DEFAULT_WASTE_RATE = 0.015
const ANTI_RUST_RATE_PER_KG = 15000

// Each run records a daily snapshot of every quote the collector can read.
// Average all available source quotes in the latest five-calendar-day window;
// unchanged quotes repeated on different days count each day, missing quotes do not.
const validDailyPrices = marketHistory
  .filter(record => Number.isFinite(record.average) && record.average > 0)
  .sort((a, b) => a.date.localeCompare(b.date))
const latestKnownDate = marketHistory[marketHistory.length - 1]?.date
const latestPublishedAverage = validDailyPrices.at(-1)?.average ?? 162728.5
const fiveDayWindowStart = latestKnownDate
  ? new Date(new Date(latestKnownDate + 'T00:00:00Z').getTime() - 4 * 86400000)
      .toISOString().slice(0, 10)
  : null
const fiveDayWindowRecords = marketHistory.filter(record =>
  latestKnownDate && record.date >= fiveDayWindowStart && record.date <= latestKnownDate
)
const fiveDaySourcePrices = fiveDayWindowRecords.flatMap(record =>
  Object.values(record.prices || {}).filter(price =>
    Number.isFinite(price) && price > 0
  )
)
const STEEL_PRICE_PER_KG = fiveDaySourcePrices.length
  ? fiveDaySourcePrices.reduce((sum, price) => sum + price, 0) / fiveDaySourcePrices.length
  : latestPublishedAverage
const STEEL_DENSITY_KG_M3 = 7850
const PRICE_UPDATED_LABEL = validDailyPrices.at(-1)?.jalaliDate || '۱۴۰۵/۰۸/۰۶'

function weightKg(lengthCm, developedWidthCm, thicknessMm) {
  return lengthCm * developedWidthCm * thicknessMm * STEEL_DENSITY_KG_M3 / 10000000
}

function salePriceFromWeight(theoreticalWeightKg, pricePerKg = STEEL_PRICE_PER_KG) {
  const rawMaterial = pricePerKg * theoreticalWeightKg
  const withWaste = rawMaterial * (1 + DEFAULT_WASTE_RATE)
  const beforeTax = withWaste * (1 + OPERATING_RATE)
  // Catalogue unit prices are pre-VAT. The invoice adds VAT only when selected.
  return Math.round(beforeTax / 1000) * 1000
}

function sheetProduct({ id, name, dimensions, wallCm, lengthCm, developedWidthCm, thicknessMm = 2, unit = 'عدد', group }) {
  const theoreticalWeightKg = weightKg(lengthCm, developedWidthCm, thicknessMm)
  return {
    id, name, dimensions, wallCm, unit, group,
    priceToman: salePriceFromWeight(theoreticalWeightKg),
    priceTomanWithAntiRust: salePriceFromWeight(theoreticalWeightKg, STEEL_PRICE_PER_KG + ANTI_RUST_RATE_PER_KG),
  }
}

function makeCatalog() {
  const items = []
  for (const wallCm of [10, 15, 20]) {
    const webCm = wallCm + 0.5
    for (const lengthCm of [20, 30, 40]) {
      items.push(sheetProduct({
        id: `interrupted-${wallCm}-${lengthCm}`,
        name: `ناودانی منقطع ${lengthCm} سانتی‌متر`,
        dimensions: `${lengthCm} × ${webCm} × 7 سانتی‌متر`,
        wallCm, lengthCm, developedWidthCm: webCm + 14,
        group: 'ناودانی منقطع',
      }))
    }
    items.push(sheetProduct({
      id: `u-post-${wallCm}`,
      name: 'وادار انتهایی U',
      dimensions: `300 × ${webCm} × 5 سانتی‌متر`,
      wallCm, lengthCm: 300, developedWidthCm: webCm + 10,
      group: 'وادار انتهایی',
    }))
    items.push(sheetProduct({
      id: `h-post-${wallCm}`,
      name: 'وادار میانی H',
      dimensions: `300 × ${webCm} × 5 سانتی‌متر`,
      wallCm, lengthCm: 300, developedWidthCm: 2 * (webCm + 10),
      group: 'وادار میانی',
    }))
    const slidingWebCm = wallCm + 1
    items.push(sheetProduct({
      id: `sliding-${wallCm}`,
      name: 'ناودانی کشویی سقفی',
      dimensions: `20 × ${slidingWebCm} × 5 سانتی‌متر`,
      wallCm, lengthCm: 20, developedWidthCm: slidingWebCm + 10,
      group: 'ناودانی کشویی',
    }))
  }

  const plateWeight = weightKg(20, 10, 4)
  items.push({
    id: 'base-plate-10x20x4',
    name: 'صفحه زیر وادار',
    dimensions: '10 × 20 سانتی‌متر، ضخامت 4 میلی‌متر',
    wallCm: null,
    unit: 'عدد',
    group: 'صفحه زیر وادار',
    priceToman: salePriceFromWeight(plateWeight),
    priceTomanWithAntiRust: salePriceFromWeight(plateWeight, STEEL_PRICE_PER_KG + ANTI_RUST_RATE_PER_KG),
  })

  // Do not invent retail prices for hardware where a verified purchase price
  // has not been supplied or validated. These can be activated later.
  items.push({
    id: 'anchor-hsa-m10x90',
    name: 'رول‌بولت HSA سایز 10×90',
    dimensions: 'سایز 10×90',
    wallCm: null,
    unit: 'عدد',
    group: 'رول‌بولت',
    priceToman: null,
    priceTomanWithAntiRust: null,
  })
  items.push({
    id: 'screw-rawlplug-8',
    name: 'پیچ و رول‌پلاک سایز 8',
    dimensions: 'سایز 8',
    wallCm: null,
    unit: 'ست',
    group: 'پیچ و رول‌پلاک',
    priceToman: null,
    priceTomanWithAntiRust: null,
  })
  return items
}

const catalog = makeCatalog()

export async function onRequestGet() {
  return jsonResponse({
    ok: true,
    updatedAt: PRICE_UPDATED_LABEL,
    products: catalog,
  }, 200, {
    'Cache-Control': 'public, max-age=60, stale-while-revalidate=600',
  })
}
