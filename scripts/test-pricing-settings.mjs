import assert from 'node:assert/strict'
import { DEFAULT_PRICING_SETTINGS, sanitizePricingSettings } from '../functions/_shared/pricing-settings.js'

assert.equal(DEFAULT_PRICING_SETTINGS.mode, 'manual')
assert.equal(DEFAULT_PRICING_SETTINGS.markupRate, 0.3)
assert.equal(DEFAULT_PRICING_SETTINGS.wasteRate, 0.015)
assert.equal(DEFAULT_PRICING_SETTINGS.costOverheadPercent, 10)

const saved = sanitizePricingSettings({
  mode: 'manual',
  manualBasePricePerKg: 142000,
  markupRate: 0.35,
  wasteRate: 0.02,
  antiRustPerKg: 18000,
  costOverheadPercent: 8,
  productOverrides: {
    'u-post-15': { fixedPriceToman: 210000, markupPercent: 12 },
    'bad/id': { fixedPriceToman: 1, markupPercent: 1 },
    'h-post-10': { fixedPriceToman: -1, markupPercent: 999 },
  },
})
assert.equal(saved.mode, 'manual')
assert.equal(saved.manualBasePricePerKg, 142000)
assert.equal(saved.markupRate, 0.35)
assert.equal(saved.wasteRate, 0.02)
assert.equal(saved.antiRustPerKg, 18000)
assert.equal(saved.costOverheadPercent, 8)
assert.deepEqual(saved.productOverrides['u-post-15'], { fixedPriceToman: 210000, markupPercent: 12 })
assert.equal(saved.productOverrides['bad/id'], undefined)
assert.deepEqual(saved.productOverrides['h-post-10'], { fixedPriceToman: null, markupPercent: 500 })

const clamped = sanitizePricingSettings({ mode: 'invalid', markupRate: 99, wasteRate: -5, antiRustPerKg: -2 })
assert.equal(clamped.mode, 'market')
assert.equal(clamped.markupRate, 5)
assert.equal(clamped.wasteRate, 0)
assert.equal(clamped.antiRustPerKg, 0)
assert.equal(sanitizePricingSettings({ costOverheadPercent: 250 }).costOverheadPercent, 100)
assert.equal(sanitizePricingSettings({ costOverheadPercent: -5 }).costOverheadPercent, 0)
console.log('Pricing settings tests passed.')
