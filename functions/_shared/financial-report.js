function safeAmount(value) {
  const amount = Number(value)
  return Number.isFinite(amount) ? Math.max(0, amount) : 0
}

function monthKey(value, fallback = 'نامشخص') {
  const text = String(value || '')
  const direct = text.match(/^(\\d{4}-\\d{2})/)
  if (direct) return direct[1]
  const timestamp = Date.parse(text)
  return Number.isFinite(timestamp) ? new Date(timestamp).toISOString().slice(0, 7) : fallback
}

function emptyMonth(month) {
  return { month, count: 0, requests: 0, requestValue: 0, sales: 0, received: 0, outstanding: 0 }
}

export function buildFinancialReport(rows = []) {
  let totalSales = 0
  let totalReceived = 0
  let submittedTotal = 0
  let submittedCount = 0
  let issuedCount = 0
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

  return {
    totals: {
      invoiceCount: rows.length,
      totalSales,
      submittedTotal,
      totalReceived,
      outstanding: Math.max(0, totalSales - totalReceived),
      submittedCount,
      issuedCount,
    },
    byMonth: [...byMonth.values()].sort((a, b) => b.month.localeCompare(a.month)).slice(0, 12),
    bySource: [...bySource.values()],
  }
}
