import assert from 'node:assert/strict'
import { createInvoicePriceSnapshot, resolveInvoicePrices } from '../src/utils/invoicePriceSnapshot.js'

const catalogItem = {
  id: 'u-post-15',
  name: 'وادار انتهایی U',
  dimensions: '300 × 15.5 × 5 سانتی‌متر',
  unit: 'عدد',
  priceToman: 185000,
  priceTomanWithAntiRust: 202000,
}
const snapshot = createInvoicePriceSnapshot(catalogItem, '2026-11-18T10:00:00.000Z')
assert.equal(snapshot.priceToman, 185000)
assert.equal(snapshot.priceTomanWithAntiRust, 202000)

const updatedCatalog = { ...catalogItem, priceToman: 245000, priceTomanWithAntiRust: 263000 }
const resolved = resolveInvoicePrices(updatedCatalog, snapshot)
assert.equal(resolved.basePriceToman, 185000, 'Existing invoice must retain its captured base unit price')
assert.equal(resolved.priceTomanWithAntiRust, 202000, 'Existing invoice must retain its captured anti-rust unit price')
assert.equal(resolved.name, snapshot.name, 'Existing invoice must retain its captured product description')

assert.equal(resolveInvoicePrices(updatedCatalog, null).basePriceToman, 245000, 'A new invoice without a snapshot uses the current catalogue price')
assert.equal(createInvoicePriceSnapshot({ ...catalogItem, priceToman: null }), null, 'Unpriced products cannot be snapshotted')
const withoutCoating = createInvoicePriceSnapshot({ ...catalogItem, priceTomanWithAntiRust: null })
assert.equal(withoutCoating.priceTomanWithAntiRust, null, 'Missing anti-rust prices must not be coerced to zero')
assert.equal(resolveInvoicePrices(updatedCatalog, withoutCoating).priceTomanWithAntiRust, null, 'A missing anti-rust snapshot must remain unavailable')
console.log('Invoice price snapshot tests passed.')
