function safeAmount(value) {
  const amount = Number(value)
  return Number.isFinite(amount) ? Math.max(0, amount) : 0
}

function signedAmount(value) {
  const amount = Number(value)
  return Number.isFinite(amount) ? amount : 0
}

function monthKey(value, fallback = 'نامشخص') {
  const text = String(value || '')
  const direct = text.match(/^(\\d{4}-\\d{2})/)
  if (direct) return direct[1]
  const timestamp = Date.parse(text)
  return Number.isFinite(timestamp) ? new Date(timestamp).toISOString().slice(0, 7) : fallback
}

function emptyMonth(month) {
  return {
    month, count: 0, requests: 0, requestValue: 0, sales: 0, received: 0, outstanding: 0,
    profitSales: 0, steelCost: 0, profit: 0, steelWeightKg: 0, uncostedSales: 0,
    profitInvoiceCount: 0, profitMissingCount: 0,
  }
}

function calculateInvoiceProfit(invoice = {}) {
  const snapshot = invoice.profitSnapshot
  if (!snapshot || Number(snapshot.version) !== 1 || !Array.isArray(invoice.items)) return null
  const steelRatePerKg = Number(snapshot.steelRatePerKg)
  const overheadPercent = Number(snapshot.overheadPercent)
  if (!Number.isFinite(steelRatePerKg) || steelRatePerKg <= 0 ||
      !Number.isFinite(overheadPercent) || overheadPercent < 0 || overheadPercent > 100) return null

  let steelWeightKg = 0
  let profitSales = 0
  let uncostedSales = 0
  for (const item of invoice.items) {
    const quantity = Math.max(0, Number(item?.quantity) || 0)
    const weightKg = Math.max(0, Number(item?.weightKg) || 0)
    const lineTotal = safeAmount(item?.lineTotal)
    if (weightKg > 0) {
      steelWeightKg += weightKg * quantity
      profitSales += lineTotal
    } else {
      // Hardware without a recorded purchase cost is intentionally excluded from profit.
      uncostedSales += lineTotal
    }
  }

  const steelMaterialCost = steelWeightKg * steelRatePerKg
  const steelCost = steelMaterialCost * (1 + overheadPercent / 100)
  return {
    steelWeightKg,
    profitSales,
    uncostedSales,
    steelCost,
    profit: profitSales - steelCost,
  }
}

export function buildFinancialReport(rows = []) {
  let totalSales = 0
  let totalReceived = 0
  let submittedTotal = 0
  let submittedCount = 0
  let issuedCount = 0
  let totalProfitSales = 0
  let totalSteelCost = 0
  let totalProfit = 0
  let totalSteelWeightKg = 0
  let totalUncostedSales = 0
  let profitInvoiceCount = 0
  let profitMissingCount = 0
  const byMonth = new Map()
  const bySource = new Map()

  function getMonth(month) {
    if (!byMonth.has(month)) byMonth.set(month, emptyMonth(month))
    return byMonth.get(month)
  }

  for (const row of rows) {
    let invoice = {}
    try {
      invoice = JSON.parse(row.invoice_json || '{}')
    } catch {
      invoice = {}
    }

    const total = safeAmount(row.total_toman)
    const isSubmitted = row.status === 'submitted'
    const issueMonth = monthKey(invoice.date, row.created_at)
    const issueEntry = getMonth(issueMonth)
    const payments = Array.isArray(invoice.payments) ? invoice.payments : []
    const paid = payments.reduce((sum, payment) => sum + safeAmount(payment?.amount), 0)

    issueEntry.count += 1
    if (isSubmitted) {
      submittedCount += 1
      submittedTotal += total
      issueEntry.requests += 1
      issueEntry.requestValue += total
    } else {
      issuedCount += 1
      totalSales += total
      totalReceived += paid
      issueEntry.sales += total
      // This is the current unpaid balance of invoices issued in this month,
      // independent of when their payments arrived.
      issueEntry.outstanding += Math.max(0, total - paid)

      const profit = calculateInvoiceProfit(invoice)
      if (profit) {
        totalProfitSales += profit.profitSales
        totalSteelCost += profit.steelCost
        totalProfit += profit.profit
        totalSteelWeightKg += profit.steelWeightKg
        totalUncostedSales += profit.uncostedSales
        profitInvoiceCount += 1
        issueEntry.profitSales += profit.profitSales
        issueEntry.steelCost += profit.steelCost
        issueEntry.profit += profit.profit
        issueEntry.steelWeightKg += profit.steelWeightKg
        issueEntry.uncostedSales += profit.uncostedSales
        issueEntry.profitInvoiceCount += 1
      } else {
        profitMissingCount += 1
        issueEntry.profitMissingCount += 1
      }

      for (const payment of payments) {
        const paymentAmount = safeAmount(payment?.amount)
        if (!paymentAmount) continue
        const paymentMonth = monthKey(payment?.date, issueMonth)
        getMonth(paymentMonth).received += paymentAmount
      }
    }

    const source = String(row.source || 'unknown')
    const sourceEntry = bySource.get(source) || { source, count: 0, sales: 0, received: 0 }
    sourceEntry.count += 1
    if (!isSubmitted) {
      sourceEntry.sales += total
      sourceEntry.received += paid
    }
    bySource.set(source, sourceEntry)
  }

  const roundedMonths = [...byMonth.values()].map((month) => ({
    ...month,
    steelWeightKg: Number(month.steelWeightKg.toFixed(3)),
    steelCost: Math.round(month.steelCost),
    profit: Math.round(month.profit),
    profitSales: Math.round(month.profitSales),
    uncostedSales: Math.round(month.uncostedSales),
  }))

  return {
    totals: {
      invoiceCount: rows.length,
      totalSales,
      submittedTotal,
      totalReceived,
      outstanding: Math.max(0, totalSales - totalReceived),
      submittedCount,
      issuedCount,
      profitSales: Math.round(totalProfitSales),
      steelCost: Math.round(totalSteelCost),
      profit: Math.round(totalProfit),
      steelWeightKg: Number(totalSteelWeightKg.toFixed(3)),
      uncostedSales: Math.round(totalUncostedSales),
      profitInvoiceCount,
      profitMissingCount,
    },
    byMonth: roundedMonths.sort((a, b) => b.month.localeCompare(a.month)).slice(0, 12),
    bySource: [...bySource.values()],
  }
}
