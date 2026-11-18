import marketHistory from './market-price-history.json' with { type: 'json' }

const validMarketPrices = marketHistory
  .filter(record => Number.isFinite(record.average) && record.average > 0)
  .sort((a, b) => a.date.localeCompare(b.date))
const latestMarketDate = validMarketPrices.at(-1)?.date
const windowStart = latestMarketDate
  ? new Date(new Date(latestMarketDate + 'T00:00:00Z').getTime() - 4 * 86400000).toISOString().slice(0, 10)
  : null
const recentPrices = marketHistory.filter(record =>
  latestMarketDate && record.date >= windowStart && record.date <= latestMarketDate
).flatMap(record => Object.values(record.prices || {}).filter(price => Number.isFinite(price) && price > 0))
export const MARKET_PRICE_PER_KG = recentPrices.length
  ? recentPrices.reduce((sum, price) => sum + price, 0) / recentPrices.length
  : validMarketPrices.at(-1)?.average || 162728.5

export const DEFAULT_PRICING_SETTINGS = Object.freeze({
  mode: 'market',
  manualBasePricePerKg: Math.round(MARKET_PRICE_PER_KG),
  markupRate: 0.20,
  wasteRate: 0.015,
  antiRustPerKg: 15000,
  productOverrides: {},
})

export async function getPricingSettings(env) {
  try {
    await env.DB.prepare(
      'CREATE TABLE IF NOT EXISTS pricing_settings (id INTEGER PRIMARY KEY CHECK (id = 1), settings_json TEXT NOT NULL, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)'
    ).run()
    const row = await env.DB.prepare('SELECT settings_json, updated_at FROM pricing_settings WHERE id = 1').first()
    if (!row?.settings_json) return { settings: DEFAULT_PRICING_SETTINGS, updatedAt: null }
    const saved = JSON.parse(row.settings_json)
    return {
      settings: sanitizePricingSettings(saved),
      updatedAt: row.updated_at || null,
    }
  } catch {
    return { settings: DEFAULT_PRICING_SETTINGS, updatedAt: null }
  }
}

export function sanitizePricingSettings(value = {}) {
  const input = value && typeof value === 'object' && !Array.isArray(value) ? value : {}
  const overrides = input.productOverrides && typeof input.productOverrides === 'object' && !Array.isArray(input.productOverrides)
    ? input.productOverrides : {}
  const productOverrides = {}
  for (const [id, override] of Object.entries(overrides).slice(0, 100)) {
    if (!/^[a-z0-9-]{1,80}$/.test(id) || !override || typeof override !== 'object') continue
    const fixed = Number(override.fixedPriceToman)
    const markup = Number(override.markupPercent)
    productOverrides[id] = {
      fixedPriceToman: Number.isFinite(fixed) && fixed > 0 ? Math.round(Math.min(fixed, 1e12)) : null,
      markupPercent: Number.isFinite(markup) ? Math.max(-100, Math.min(500, markup)) : 0,
    }
  }
  return {
    mode: input.mode === 'manual' ? 'manual' : 'market',
    manualBasePricePerKg: Math.round(Math.max(1000, Math.min(1e9, Number(input.manualBasePricePerKg) || DEFAULT_PRICING_SETTINGS.manualBasePricePerKg))),
    markupRate: Math.max(-1, Math.min(5, Number(input.markupRate) || 0)),
    wasteRate: Math.max(0, Math.min(1, Number(input.wasteRate) || 0)),
    antiRustPerKg: Math.round(Math.max(0, Math.min(1e7, Number(input.antiRustPerKg) || 0))),
    productOverrides,
  }
}
