import assert from 'node:assert/strict'
import { ANTI_RUST_PRICE_PER_KG, GENERAL_VAT_RATE, calculateQuoteTotals } from '../src/utils/quoteMath.js'

const standard = calculateQuoteTotals({ subtotal: 1_000_000, discount: 100_000, addOns: 15_000, vatRate: GENERAL_VAT_RATE })
assert.deepEqual(standard, {
  subtotal: 1_000_000,
  discount: 100_000,
  addOns: 15_000,
  taxableBase: 915_000,
  vatRate: 0.1,
  vatAmount: 91_500,
  total: 1_006_500,
})
assert.equal(ANTI_RUST_PRICE_PER_KG, 15_000)
assert.equal(calculateQuoteTotals({ subtotal: 500, discount: 900, addOns: 0, vatRate: 0 }).total, 0)
assert.equal(calculateQuoteTotals({ subtotal: 100, addOns: 10, vatRate: 2 }).vatAmount, 110)
assert.equal(calculateQuoteTotals({ subtotal: -100, discount: -10, addOns: -5 }).total, 0)
console.log('Quote math tests passed.')
