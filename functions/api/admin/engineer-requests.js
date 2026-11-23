import { currentUser, hasDatabase, jsonResponse } from '../../_shared/auth.js'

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
      delivery_status TEXT NOT NULL DEFAULT 'pending',
      status TEXT NOT NULL DEFAULT 'new',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`).run()
    await env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_engineer_requests_created_at ON engineer_requests(created_at DESC)').run()
    const url = new URL(request.url)
    const limit = Math.min(100, Math.max(1, Number.parseInt(url.searchParams.get('limit') || '50', 10) || 50))
    const result = await env.DB.prepare(`SELECT id, name, phone, city, notes, file_name, file_type, file_size,
      delivery_status, status, created_at, updated_at
      FROM engineer_requests ORDER BY created_at DESC LIMIT ?1`).bind(limit).all()
    const count = await env.DB.prepare('SELECT COUNT(*) AS total FROM engineer_requests').first()
    return jsonResponse({
      ok: true,
      requests: (result.results || []).map((row) => ({
        id: row.id, name: row.name, phone: row.phone, city: row.city, notes: row.notes,
        fileName: row.file_name, fileType: row.file_type, fileSize: Number(row.file_size || 0),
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
