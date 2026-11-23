import { currentUser, hasDatabase, jsonResponse } from '../../_shared/auth.js'

export async function onRequestGet({ request, env }) {
  if (!hasDatabase(env)) return jsonResponse({ ok: false, message: 'پایگاه داده در دسترس نیست.' }, 503)
  const user = await currentUser(request, env)
  if (!user) return jsonResponse({ ok: false, message: 'برای مشاهده گزارش مالی وارد حساب مدیر شوید.' }, 401)
  if (user.role !== 'admin') return jsonResponse({ ok: false, message: 'دسترسی مدیر اصلی لازم است.' }, 403)

  try {
    await env.DB.prepare(`CREATE TABLE IF NOT EXISTS invoices (
      id TEXT PRIMARY KEY, invoice_no TEXT NOT NULL, source TEXT NOT NULL, status TEXT NOT NULL,
      buyer_name TEXT NOT NULL DEFAULT '', buyer_phone TEXT NOT NULL DEFAULT '', buyer_address TEXT NOT NULL DEFAULT '',
      total_toman INTEGER NOT NULL DEFAULT 0, invoice_json TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
    )`).run()
    const result = await env.DB.prepare('SELECT invoice_json, source, status, total_toman, created_at FROM invoices ORDER BY created_at DESC LIMIT 10000').all()
    const rows = result.results || []
    let totalSales = 0
    let totalReceived = 0
    let submittedTotal = 0
    let submittedCount = 0
    let issuedCount = 0
    const byMonth = new Map()
    const bySource = new Map()
    for (const row of rows) {
      const total = Math.max(0, Number(row.total_toman || 0))
      const isSubmitted = row.status === 'submitted'
      if (isSubmitted) { submittedCount += 1; submittedTotal += total }
      else { issuedCount += 1; totalSales += total }
      let invoice = {}
      try { invoice = JSON.parse(row.invoice_json || '{}') } catch {}
      const paid = Array.isArray(invoice.payments) ? invoice.payments.reduce((sum, payment) => sum + Math.max(0, Number(payment.amount || 0)), 0) : 0
      if (!isSubmitted) totalReceived += paid
      const month = String(row.created_at || '').slice(0, 7) || 'نامشخص'
      const monthEntry = byMonth.get(month) || { month, count: 0, requests: 0, requestValue: 0, sales: 0, received: 0 }
      monthEntry.count += 1
      if (isSubmitted) { monthEntry.requests += 1; monthEntry.requestValue += total }
      else { monthEntry.sales += total; monthEntry.received += paid }
      byMonth.set(month, monthEntry)
      const source = String(row.source || 'unknown')
      const sourceEntry = bySource.get(source) || { source, count: 0, sales: 0, received: 0 }
      sourceEntry.count += 1
      sourceEntry.sales += total
      sourceEntry.received += paid
      bySource.set(source, sourceEntry)
    }
    return jsonResponse({
      ok: true,
      generatedAt: new Date().toISOString(),
      sampleSize: rows.length,
      truncated: rows.length === 10000,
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
      note: rows.length === 0 ? 'با ثبت فاکتور، گزارش مالی به‌صورت خودکار تکمیل می‌شود.' : 'فروش و مانده فقط از فاکتورهای صادرشده محاسبه می‌شود؛ درخواست‌های پیش‌فاکتور جداگانه و به‌عنوان مبلغ پیشنهادی نمایش داده می‌شوند. فاکتورهای خارج از سامانه در این آمار نیستند.',
    })
  } catch (error) {
    console.error('Admin financial report failed:', error)
    return jsonResponse({ ok: false, message: 'تهیه گزارش مالی ناموفق بود.' }, 500)
  }
}
