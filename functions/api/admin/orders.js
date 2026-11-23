import { currentUser, hasDatabase, isSameOrigin, jsonResponse, readJsonBody } from '../../_shared/auth.js'
import { ORDER_STATUSES, syncWebsiteInvoiceOrders } from '../../_shared/orders.js'
import { recordAdminActivity } from '../../_shared/admin-activity.js'

async function requireAdmin(request, env) {
  if (!hasDatabase(env)) return { error: jsonResponse({ ok: false, message: 'پایگاه داده در دسترس نیست.' }, 503) }
  const user = await currentUser(request, env)
  if (!user) return { error: jsonResponse({ ok: false, message: 'برای مشاهده سفارش‌ها وارد حساب مدیر شوید.' }, 401) }
  if (user.role !== 'admin') return { error: jsonResponse({ ok: false, message: 'دسترسی مدیر اصلی لازم است.' }, 403) }
  return { user }
}

export async function onRequestGet({ request, env }) {
  const auth = await requireAdmin(request, env)
  if (auth.error) return auth.error
  try {
    await syncWebsiteInvoiceOrders(env.DB)
    const url = new URL(request.url)
    const limit = Math.min(200, Math.max(1, Number.parseInt(url.searchParams.get('limit') || '100', 10) || 100))
    const result = await env.DB.prepare(`SELECT id, invoice_id, invoice_no, buyer_name, buyer_phone, buyer_address,
      total_toman, status, created_at, updated_at FROM orders ORDER BY created_at DESC LIMIT ?1`).bind(limit).all()
    const orders = (result.results || []).map((row) => ({
      id: row.id, invoiceId: row.invoice_id, invoiceNo: row.invoice_no,
      buyerName: row.buyer_name, buyerPhone: row.buyer_phone, buyerAddress: row.buyer_address,
      total: Number(row.total_toman || 0), status: row.status,
      statusLabel: ORDER_STATUSES[row.status] || 'نامشخص',
      createdAt: row.created_at, updatedAt: row.updated_at,
    }))
    const count = await env.DB.prepare('SELECT COUNT(*) AS total FROM orders').first()
    return jsonResponse({ ok: true, orders, count: Number(count?.total || 0), statuses: ORDER_STATUSES })
  } catch (error) {
    console.error('Admin orders read failed:', error)
    return jsonResponse({ ok: false, message: 'دریافت سفارش‌ها ناموفق بود.' }, 500)
  }
}

export async function onRequestPut({ request, env }) {
  if (!isSameOrigin(request)) return jsonResponse({ ok: false, message: 'مبدأ درخواست معتبر نیست.' }, 403)
  const auth = await requireAdmin(request, env)
  if (auth.error) return auth.error
  const parsed = await readJsonBody(request, 4096)
  if (!parsed.ok) return jsonResponse({ ok: false, message: parsed.message }, 400)
  const id = String(parsed.data.id || '').trim()
  const status = String(parsed.data.status || '')
  if (!id || !Object.hasOwn(ORDER_STATUSES, status)) {
    return jsonResponse({ ok: false, message: 'شناسه سفارش یا وضعیت انتخاب‌شده معتبر نیست.' }, 400)
  }
  try {
    await syncWebsiteInvoiceOrders(env.DB)
    const now = new Date().toISOString()
    const result = await env.DB.prepare('UPDATE orders SET status = ?1, updated_at = ?2 WHERE id = ?3')
      .bind(status, now, id).run()
    if (!result.meta?.changes) return jsonResponse({ ok: false, message: 'سفارش پیدا نشد.' }, 404)
    await recordAdminActivity(env.DB, auth.user, 'order_status_updated', { orderId: id, status, statusLabel: ORDER_STATUSES[status] })
    return jsonResponse({ ok: true, id, status, statusLabel: ORDER_STATUSES[status], updatedAt: now })
  } catch (error) {
    console.error('Admin order update failed:', error)
    return jsonResponse({ ok: false, message: 'به‌روزرسانی وضعیت سفارش ناموفق بود.' }, 500)
  }
}
