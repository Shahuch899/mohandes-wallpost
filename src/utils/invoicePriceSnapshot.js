export function createInvoicePriceSnapshot(product, capturedAt = new Date().toISOString()) {
  const priceToman = product?.priceToman == null ? NaN : Number(product.priceToman)
  const coatedPrice = product?.priceTomanWithAntiRust == null ? NaN : Number(product.priceTomanWithAntiRust)
  if (!Number.isFinite(priceToman) || priceToman < 0) return null
  return {
    name: String(product?.name || '').slice(0, 160),
    dimensions: String(product?.dimensions || '').slice(0, 160),
    unit: String(product?.unit || 'عدد').slice(0, 24),
    priceToman: Math.round(priceToman),
    priceTomanWithAntiRust: Number.isFinite(coatedPrice) && coatedPrice >= 0 ? Math.round(coatedPrice) : null,
    capturedAt: String(capturedAt).slice(0, 40),
  }
}

export function resolveInvoicePrices(product, snapshot) {
  const validSnapshot = snapshot && snapshot.priceToman != null && Number.isFinite(Number(snapshot.priceToman)) && Number(snapshot.priceToman) >= 0
  const base = validSnapshot ? Number(snapshot.priceToman) : Number(product?.priceToman)
  const coatedFromSnapshot = snapshot?.priceTomanWithAntiRust == null ? NaN : Number(snapshot.priceTomanWithAntiRust)
  const coated = validSnapshot && Number.isFinite(coatedFromSnapshot) && coatedFromSnapshot >= 0
    ? coatedFromSnapshot
    : (product?.priceTomanWithAntiRust == null ? NaN : Number(product.priceTomanWithAntiRust))
  return {
    name: validSnapshot && snapshot.name ? snapshot.name : product?.name,
    dimensions: validSnapshot && snapshot.dimensions ? snapshot.dimensions : product?.dimensions,
    unit: validSnapshot && snapshot.unit ? snapshot.unit : product?.unit,
    basePriceToman: Number.isFinite(base) && base >= 0 ? Math.round(base) : null,
    priceTomanWithAntiRust: Number.isFinite(coated) && coated >= 0 ? Math.round(coated) : null,
  }
}
