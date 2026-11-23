import { currentUser, hasDatabase, isSameOrigin, jsonResponse, readJsonBody } from '../../_shared/auth.js'
import { recordAdminActivity } from '../../_shared/admin-activity.js'

const REQUEST_STATUSES = { new: 'جدید', reviewing: 'در حال بررسی', need_info: 'نیازمند اطلاعات تکمیلی', quoted: 'پیشنهاد قیمت ارسال شد', completed: 'انجام‌شده', rejected: 'ردشده' }

export async function onRequestGet({ request, env }) {
  if (!hasDatabase(env)) return jsonResponse({ ok: false, message: 'پایگاه داده در دسترس نیست.' }, 503)
  const user = await currentUser(request, env)
  if (!user) return jsonResponse({ ok: false, message: 'برای مشاهده درخواست‌ها وارد حساب مدیر شوید.' }, 401)
  if (user.role !== 'admin') return jsonResponse({ ok: false, message: 'دسترسی مدیر اصلی لازم است.' }, 403)

  try {
    await env.DB.prepare(`CREATE TABLE IF NOT EXISTS engineer_requests (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      phone TEXT NOT NULL,
      city TEXT NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      file_name TEXT NOT NULL,
      file_type TEXT NOT NULL,
      file_size INTEGER NOT NULL DEFAULT 0,
      file_key TEXT,
      delivery_status TEXT NOT NULL DEFAULT 'pending',
      status TEXT NOT NULL DEFAULT 'new',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`).run()
    await env.DB.prepare('ALTER TABLE engineer_requests ADD COLUMN file_key TEXT').run().catch(() => {})
    await env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_engineer_requests_created_at ON engineer_requests(created_at DESC)').run()
    const url = new URL(request.url)
    const downloadId = String(url.searchParams.get('download') || '').trim()
    if (downloadId) {
      if (!env.ENGINEER_FILES) return jsonResponse({ ok: false, message: 'فضای ذخیره‌سازی فایل هنوز متصل نشده است.' }, 503)
      const row = await env.DB.prepare('SELECT file_key, file_name, file_type FROM engineer_requests WHERE id = ?1 LIMIT 1').bind(downloadId).first()
      if (!row?.file_key) return jsonResponse({ ok: false, message: 'فایل ذخیره‌شده‌ای برای این درخواست پیدا نشد.' }, 404)
      const object = await env.ENGINEER_FILES.get(row.file_key)
      if (!object) return jsonResponse({ ok: false, message: 'فایل در فضای ذخیره‌سازی پیدا نشد.' }, 404)
      const headers = new Headers({ 'Content-Type': row.file_type || 'application/octet-stream', 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff', 'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(row.file_name || 'plan')}` })
      if (object.size) headers.set('Content-Length', String(object.size))
      return new Response(object.body, { headers })
    }
    const limit = Math.min(100, Math.max(1, Number.parseInt(url.searchParams.get('limit') || '50', 10) || 50))
    const result = await env.DB.prepare(`SELECT id, name, phone, city, notes, file_name, file_type, file_size, file_key,
      delivery_status, status, created_at, updated_at
      FROM engineer_requests ORDER BY created_at DESC LIMIT ?1`).bind(limit).all()
    const count = await env.DB.prepare('SELECT COUNT(*) AS total FROM engineer_requests').first()
    return jsonResponse({
      ok: true,
      requests: (result.results || []).map((row) => ({
        id: row.id, name: row.name, phone: row.phone, city: row.city, notes: row.notes,
        fileName: row.file_name, fileType: row.file_type, fileSize: Number(row.file_size || 0), fileStored: Boolean(row.file_key),
        deliveryStatus: row.delivery_status, status: row.status,
        createdAt: row.created_at, updatedAt: row.updated_at,
      })),
      count: Number(count?.total || 0),
    })
  } catch (error) {
    console.error('Admin engineer requests read failed:', error)
    return jsonResponse({ ok: false, message: 'دریافت درخواست‌های بررسی مهندسی ناموفق بود.' }, 500)
  }
}


export async function onRequestPut({ request, env }) {
  if (!isSameOrigin(request)) return jsonResponse({ ok: false, message: 'مبدأ درخواست معتبر نیست.' }, 403)
  if (!hasDatabase(env)) return jsonResponse({ ok: false, message: 'پایگاه داده در دسترس نیست.' }, 503)
  const user = await currentUser(request, env)
  if (!user) return jsonResponse({ ok: false, message: 'برای تغییر درخواست وارد حساب مدیر شوید.' }, 401)
  if (user.role !== 'admin') return jsonResponse({ ok: false, message: 'دسترسی مدیر اصلی لازم است.' }, 403)
  const parsed = await readJsonBody(request, 4096)
  if (!parsed.ok) return jsonResponse({ ok: false, message: parsed.message }, 400)
  const id = String(parsed.data.id || '').trim().slice(0, 80)
  const status = String(parsed.data.status || '')
  if (!id || !Object.hasOwn(REQUEST_STATUSES, status)) return jsonResponse({ ok: false, message: 'شناسه یا وضعیت درخواست معتبر نیست.' }, 400)
  try {
    await env.DB.prepare(`CREATE TABLE IF NOT EXISTS engineer_requests (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, phone TEXT NOT NULL, city TEXT NOT NULL,
      notes TEXT NOT NULL DEFAULT '', file_name TEXT NOT NULL, file_type TEXT NOT NULL,
      file_size INTEGER NOT NULL DEFAULT 0, delivery_status TEXT NOT NULL DEFAULT 'pending',
      status TEXT NOT NULL DEFAULT 'new', created_at TEXT NOT NULL, updated_at TEXT NOT NULL
    )`).run()
    const existing = await env.DB.prepare('SELECT status FROM engineer_requests WHERE id = ?1 LIMIT 1').bind(id).first()
    if (!existing) return jsonResponse({ ok: false, message: 'درخواست موردنظر پیدا نشد.' }, 404)
    const updatedAt = new Date().toISOString()
    await env.DB.prepare('UPDATE engineer_requests SET status = ?1, updated_at = ?2 WHERE id = ?3').bind(status, updatedAt, id).run()
    await recordAdminActivity(env.DB, user, 'engineer_request_status_updated', { requestId: id, from: existing.status, to: status })
    return jsonResponse({ ok: true, status, statusLabel: REQUEST_STATUSES[status], updatedAt })
  } catch (error) {
    console.error('Engineer request status update failed:', error)
    return jsonResponse({ ok: false, message: 'به‌روزرسانی وضعیت درخواست انجام نشد.' }, 500)
  }
}
