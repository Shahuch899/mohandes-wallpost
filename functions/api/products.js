import marketHistory from '../_shared/market-price-history.json' with { type: 'json' }
import { jsonResponse } from '../_shared/auth.js'
import { DEFAULT_PRICING_SETTINGS, MARKET_PRICE_PER_KG, getPricingSettings } from '../_shared/pricing.js'

const STEEL_DENSITY_KG_M3 = 7850
const PRICE_UPDATED_LABEL = marketHistory
  .filter(record => Number.isFinite(record.average) && record.average > 0)
  .sort((a, b) => a.date.localeCompare(b.date)).at(-1)?.jalaliDate || '۱۴۰۵/۰۸/۰۶'

function weightKg(lengthCm, developedWidthCm, thicknessMm) {
  return lengthCm * developedWidthCm * thicknessMm * STEEL_DENSITY_KG_M3 / 10000000
}

function roundPrice(value) {
  return Math.round(Math.max(0, value) / 1000) * 1000
}

function calculateUnitPrice(weight, settings, basePrice, override, antiRust = false) {
  const fixed = Number(override?.fixedPriceToman)
  const extraMarkup = Number(override?.markupPercent || 0) / 100
  const hasFixed = Number.isFinite(fixed) && fixed > 0
  const materialRate = basePrice + (antiRust ? settings.antiRustPerKg : 0)
  const withWaste = weight * materialRate * (1 + settings.wasteRate)
  const calculated = withWaste * (1 + settings.markupRate) * (1 + extraMarkup)
  const fixedWithCoating = hasFixed
    ? fixed * (1 + extraMarkup) + (antiRust ? weight * settings.antiRustPerKg * (1 + settings.wasteRate) * (1 + settings.markupRate) * (1 + extraMarkup) : 0)
    : calculated
  return roundPrice(fixedWithCoating)
}

function sheetProduct({ id, name, dimensions, wallCm, lengthCm, developedWidthCm, thicknessMm = 2, unit = 'عدد', group }, settings, basePrice) {
  const theoreticalWeightKg = weightKg(lengthCm, developedWidthCm, thicknessMm)
  const override = settings.productOverrides[id] || {}
  const priceToman = calculateUnitPrice(theoreticalWeightKg, settings, basePrice, override, false)
  const priceTomanWithAntiRust = calculateUnitPrice(theoreticalWeightKg, settings, basePrice, override, true)
  return {
    id, name, dimensions, wallCm, unit, group,
    theoreticalWeightKg: Number(theoreticalWeightKg.toFixed(4)),
    priceToman,
    priceTomanWithAntiRust,
  }
}

function makeCatalog(settings, basePrice) {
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
      }, settings, basePrice))
    }
    items.push(sheetProduct({
      id: `u-post-${wallCm}`,
      name: 'وادار انتهایی U',
      dimensions: `300 × ${webCm} × 5 سانتی‌متر`,
      wallCm, lengthCm: 300, developedWidthCm: webCm + 10,
      group: 'وادار انتهایی',
    }, settings, basePrice))
    items.push(sheetProduct({
      id: `h-post-${wallCm}`,
      name: 'وادار میانی H',
      dimensions: `300 × ${webCm} × 5 سانتی‌متر`,
      wallCm, lengthCm: 300, developedWidthCm: 2 * (webCm + 10),
      group: 'وادار میانی',
    }, settings, basePrice))
    const slidingWebCm = wallCm + 1
    items.push(sheetProduct({
      id: `sliding-${wallCm}`,
      name: 'ناودانی کشویی سقفی',
      dimensions: `20 × ${slidingWebCm} × 5 سانتی‌متر`,
      wallCm, lengthCm: 20, developedWidthCm: slidingWebCm + 10,
      group: 'ناودانی کشویی',
    }, settings, basePrice))
  }

  const plateWeight = weightKg(20, 10, 4)
  const plateOverride = settings.productOverrides['base-plate-10x20x4'] || {}
  items.push({
    id: 'base-plate-10x20x4',
    name: 'صفحه زیر وادار',
    dimensions: '10 × 20 سانتی‌متر، ضخامت 4 میلی‌متر',
    wallCm: null,
    unit: 'عدد',
    group: 'صفحه زیر وادار',
    theoreticalWeightKg: Number(plateWeight.toFixed(4)),
    priceToman: calculateUnitPrice(plateWeight, settings, basePrice, plateOverride, false),
    priceTomanWithAntiRust: calculateUnitPrice(plateWeight, settings, basePrice, plateOverride, true),
  })

  // Hardware prices remain disabled until actual purchase prices are entered.
  items.push({
    id: 'anchor-hsa-m10x90',
    name: 'رول‌بولت HSA سایز 10×90',
    dimensions: 'سایز 10×90',
    wallCm: null, unit: 'عدد', group: 'رول‌بولت',
    priceToman: null, priceTomanWithAntiRust: null,
  })
  items.push({
    id: 'screw-rawlplug-8',
    name: 'پیچ و رول‌پلاک سایز 8',
    dimensions: 'سایز 8',
    wallCm: null, unit: 'ست', group: 'پیچ و رول‌پلاک',
    priceToman: null, priceTomanWithAntiRust: null,
  })
  return items
}

export async function onRequestGet({ env }) {
  const saved = await getPricingSettings(env)
  const settings = saved.settings || DEFAULT_PRICING_SETTINGS
  const basePrice = settings.mode === 'manual' ? settings.manualBasePricePerKg : MARKET_PRICE_PER_KG
  const catalog = makeCatalog(settings, basePrice)
  return jsonResponse({
    ok: true,
    updatedAt: PRICE_UPDATED_LABEL,
    pricingMode: settings.mode,
    basePricePerKg: Math.round(basePrice),
    products: catalog,
  }, 200, {
    'Cache-Control': 'public, max-age=30, stale-while-revalidate=120',
  })
}
