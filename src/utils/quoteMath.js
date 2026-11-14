export const GENERAL_VAT_RATE = 0.10
export const ANTI_RUST_PRICE_PER_KG = 15000

function safeMoney(value) {
  const number = Number(value)
  return Number.isFinite(number) ? Math.max(0, Math.round(number)) : 0
}

/**
 * Calculates a pre-invoice consistently across the catalog and plan workflow.
 * Add-ons (such as anti-rust treatment) are shown as separate taxable lines.
 */
export function calculateQuoteTotals({ subtotal = 0, discount = 0, addOns = 0, vatRate = GENERAL_VAT_RATE } = {}) {
  const safeSubtotal = safeMoney(subtotal)
  const safeDiscount = Math.min(safeSubtotal, safeMoney(discount))
  const safeAddOns = safeMoney(addOns)
  const rate = Number(vatRate)
  const normalizedRate = Number.isFinite(rate) ? Math.min(1, Math.max(0, rate)) : GENERAL_VAT_RATE
  const taxableBase = Math.max(0, safeSubtotal - safeDiscount) + safeAddOns
  const vatAmount = Math.round(taxableBase * normalizedRate)

  return {
    subtotal: safeSubtotal,
    discount: safeDiscount,
    addOns: safeAddOns,
    taxableBase,
    vatRate: normalizedRate,
    vatAmount,
    total: taxableBase + vatAmount,
  }
}
