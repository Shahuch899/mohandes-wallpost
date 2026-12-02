export const DEFAULT_PRICING_SETTINGS = Object.freeze({
  mode: 'manual',
  manualBasePricePerKg: 185000,
  markupRate: 0.30,
  wasteRate: 0.015,
  antiRustPerKg: 15000,
  costOverheadPercent: 10,
  productOverrides: {},
})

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
  const overhead = Number(input.costOverheadPercent)
  return {
    mode: input.mode === 'manual' ? 'manual' : 'market',
    manualBasePricePerKg: Math.round(Math.max(1000, Math.min(1e9, Number(input.manualBasePricePerKg) || DEFAULT_PRICING_SETTINGS.manualBasePricePerKg))),
    markupRate: Math.max(-1, Math.min(5, Number(input.markupRate) || 0)),
    wasteRate: Math.max(0, Math.min(1, Number(input.wasteRate) || 0)),
    antiRustPerKg: Math.round(Math.max(0, Math.min(1e7, Number(input.antiRustPerKg) || 0))),
    costOverheadPercent: Number.isFinite(overhead) ? Math.round(Math.max(0, Math.min(100, overhead)) * 10) / 10 : DEFAULT_PRICING_SETTINGS.costOverheadPercent,
    productOverrides,
  }
}
