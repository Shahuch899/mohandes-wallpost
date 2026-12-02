import { currentUser, hasDatabase, jsonResponse } from '../../_shared/auth.js'
import { buildFinancialReport } from '../../_shared/financial-report.js'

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
    const report = buildFinancialReport(rows)
    return jsonResponse({
      ok: true,
      generatedAt: new Date().toISOString(),
      sampleSize: rows.length,
      truncated: rows.length === 10000,
      ...report,
      note: rows.length === 0
        ? 'با ثبت فاکتور، گزارش مالی به‌صورت خودکار تکمیل می‌شود.'
        : 'فروش و مانده بر اساس تاریخ صدور فاکتور و دریافت‌ها بر اساس تاریخ واقعی پرداخت محاسبه می‌شوند. سود برآوردی اقلام ورق‌کاری بدون مالیات و بر پایه وزن، نرخ آهن زمان صدور و درصد هزینه جانبی ثبت‌شده محاسبه می‌شود؛ اقلام بدون بهای خرید ثبت‌شده از سود کنار گذاشته می‌شوند. درخواست‌های پیش‌فاکتور جداگانه‌اند؛ فاکتورهای خارج از سامانه در این آمار نیستند.',
    })
  } catch (error) {
    console.error('Admin financial report failed:', error)
    return jsonResponse({ ok: false, message: 'تهیه گزارش مالی ناموفق بود.' }, 500)
  }
}
