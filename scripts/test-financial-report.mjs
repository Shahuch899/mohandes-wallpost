import assert from 'node:assert/strict'
import { buildFinancialReport } from '../functions/_shared/financial-report.js'

const rows = [
  {
    source: 'personal-app',
    status: 'issued',
    total_toman: 1000,
    created_at: '2026-12-01T10:00:00.000Z',
    invoice_json: JSON.stringify({
      date: '2026-11-30T14:00:00.000Z',
      profitSnapshot: { version: 1, steelRatePerKg: 100, overheadPercent: 10 },
      items: [{ id: 'steel-a', quantity: 1, weightKg: 2, lineTotal: 800 }],
      payments: [
        { id: 'p-1', amount: 200, date: '2026-12-02T09:00:00.000Z' },
        { id: 'p-2', amount: 100, date: '2026-12-05T09:00:00.000Z' },
      ],
    }),
  },
  {
    source: 'website',
    status: 'issued',
    total_toman: 2000,
    created_at: '2026-12-03T10:00:00.000Z',
    invoice_json: JSON.stringify({
      date: '2026-12-03T08:00:00.000Z',
      profitSnapshot: { version: 1, steelRatePerKg: 100, overheadPercent: 8 },
      items: [{ id: 'steel-b', quantity: 1, weightKg: 4, lineTotal: 1500 }],
      payments: [{ id: 'p-3', amount: 300, date: '2027-01-02T09:00:00.000Z' }],
    }),
  },
  {
    source: 'website',
    status: 'submitted',
    total_toman: 5000,
    created_at: '2026-12-04T10:00:00.000Z',
    invoice_json: JSON.stringify({ date: '2026-12-04T08:00:00.000Z', payments: [] }),
  },
]

const report = buildFinancialReport(rows)
assert.deepEqual(report.totals, {
  invoiceCount: 3,
  totalSales: 3000,
  submittedTotal: 5000,
  totalReceived: 600,
  outstanding: 2400,
  submittedCount: 1,
  issuedCount: 2,
  profitSales: 2300,
  steelCost: 652,
  profit: 1648,
  steelWeightKg: 6,
  uncostedSales: 0,
  profitInvoiceCount: 2,
  profitMissingCount: 0,
})

const months = Object.fromEntries(report.byMonth.map((month) => [month.month, month]))
assert.equal(months['2026-11'].count, 1, 'Invoice month must use the original invoice date, not the later D1 sync date')
assert.equal(months['2026-11'].sales, 1000)
assert.equal(months['2026-11'].received, 0)
assert.equal(months['2026-11'].outstanding, 700, 'Outstanding belongs to the month the invoice was issued')
assert.equal(months['2026-11'].steelCost, 220, 'A 10% overhead is added to snapshot steel cost')
assert.equal(months['2026-11'].profit, 580)

assert.equal(months['2026-12'].count, 2)
assert.equal(months['2026-12'].requests, 1)
assert.equal(months['2026-12'].requestValue, 5000)
assert.equal(months['2026-12'].sales, 2000)
assert.equal(months['2026-12'].received, 300, 'Payments must be grouped by their actual payment dates')
assert.equal(months['2026-12'].outstanding, 1700)
assert.equal(months['2026-12'].steelCost, 432, 'The invoice-specific 8% overhead is respected')
assert.equal(months['2026-12'].profit, 1068)

assert.equal(months['2027-01'].count, 0, 'A payment month may exist without invoices issued in that month')
assert.equal(months['2027-01'].received, 300)

const sourceSummary = Object.fromEntries(report.bySource.map((item) => [item.source, item]))
assert.equal(sourceSummary['personal-app'].received, 300)
assert.equal(sourceSummary.website.received, 300, 'Submitted requests must not be counted as received sales')

const legacyReport = buildFinancialReport([{
  source: 'personal-app',
  status: 'issued',
  total_toman: 900,
  created_at: '2026-10-01T10:00:00.000Z',
  invoice_json: JSON.stringify({ date: '2026-10-01T10:00:00.000Z', items: [{ quantity: 1, lineTotal: 900 }] }),
}])
assert.equal(legacyReport.totals.profitMissingCount, 1, 'Old invoices without a saved steel rate must not receive invented profit estimates')
assert.equal(legacyReport.totals.profit, 0)

const hardwareReport = buildFinancialReport([{
  source: 'personal-app',
  status: 'issued',
  total_toman: 500,
  created_at: '2026-10-02T10:00:00.000Z',
  invoice_json: JSON.stringify({
    date: '2026-10-02T10:00:00.000Z',
    profitSnapshot: { version: 1, steelRatePerKg: 100, overheadPercent: 10 },
    items: [{ quantity: 1, weightKg: 0, lineTotal: 500 }],
  }),
}])
assert.equal(hardwareReport.totals.uncostedSales, 500, 'Hardware without a purchase cost is excluded from profit')
assert.equal(hardwareReport.totals.profit, 0)

console.log('PASS: invoice sales use issue dates, receipts use payment dates, and outstanding balances stay with their invoice cohort.')
