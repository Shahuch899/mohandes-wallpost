import { currentUser, hasDatabase, jsonResponse } from '../../_shared/auth.js'
import { ensureAdminActivityTable } from '../../_shared/admin-activity.js'

const LABELS = {
  pricing_updated: 'تغییر تنظیمات قیمت‌گذاری',
  pricing_rollback: 'بازگردانی نسخه قیمت‌گذاری',
  invoice_saved: 'ثبت فاکتور',
  invoice_payment_recorded: 'ثبت دریافت وجه',
  order_status_updated: 'تغییر وضعیت سفارش',
  engineer_request_status_updated: 'تغییر وضعیت درخواست مهندسی',
}

export async function onRequestGet({ request, env }) {
  if (!hasDatabase(env)) return jsonResponse({ ok: false, message: 'پایگاه داده در دسترس نیست.' }, 503)
  const user = await currentUser(request, env)
  if (!user) return jsonResponse({ ok: false, message: 'برای مشاهده تاریخچه وارد حساب مدیر شوید.' }, 401)
  if (user.role !== 'admin') return jsonResponse({ ok: false, message: 'دسترسی مدیر اصلی لازم است.' }, 403)
  try {
    await ensureAdminActivityTable(env.DB)
    const url = new URL(request.url)
    const limit = Math.min(100, Math.max(1, Number.parseInt(url.searchParams.get('limit') || '50', 10) || 50))
    const result = await env.DB.prepare('SELECT id, actor_email, action, details_json, created_at FROM admin_activity_logs ORDER BY created_at DESC LIMIT ?1').bind(limit).all()
    const logs = (result.results || []).map((row) => {
      let details = {}
      try { const value = JSON.parse(row.details_json || '{}'); if (value && typeof value === 'object' && !Array.isArray(value)) details = value } catch {}
      return { id: row.id, actorEmail: row.actor_email, action: row.action, label: LABELS[row.action] || 'فعالیت مدیر', details, createdAt: row.created_at }
    })
    return jsonResponse({ ok: true, logs })
  } catch (error) {
    console.error('Admin activity history read failed:', error)
    return jsonResponse({ ok: false, message: 'دریافت تاریخچه فعالیت مدیر ناموفق بود.' }, 500)
  }
}
