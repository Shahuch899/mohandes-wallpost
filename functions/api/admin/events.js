import { currentUser, hasDatabase, jsonResponse } from '../../_shared/auth.js'

const EVENT_LABELS = {
  quote_add: 'افزودن کالا به پیش‌فاکتور',
  plan_submit: 'ارسال نقشه',
  contact_click: 'کلیک روی راه ارتباطی',
  whatsapp_click: 'کلیک روی واتساپ',
}

export async function onRequestGet({ request, env }) {
  if (!hasDatabase(env)) return jsonResponse({ ok: false, message: 'پایگاه داده در دسترس نیست.' }, 503)
  const user = await currentUser(request, env)
  if (!user) return jsonResponse({ ok: false, message: 'برای مشاهده رویدادها وارد حساب مدیر شوید.' }, 401)
  if (user.role !== 'admin') return jsonResponse({ ok: false, message: 'دسترسی مدیر اصلی لازم است.' }, 403)

  try {
    await env.DB.prepare(`CREATE TABLE IF NOT EXISTS site_events (
      id TEXT PRIMARY KEY,
      event_name TEXT NOT NULL,
      properties_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`).run()
    const url = new URL(request.url)
    const limit = Math.min(100, Math.max(1, Number.parseInt(url.searchParams.get('limit') || '50', 10) || 50))
    const result = await env.DB.prepare(
      'SELECT id, event_name, properties_json, created_at FROM site_events ORDER BY created_at DESC LIMIT ?1',
    ).bind(limit).all()
    const events = (result.results || []).map((row) => {
      let properties = {}
      try {
        const parsed = JSON.parse(row.properties_json || '{}')
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) properties = parsed
      } catch { /* Keep malformed historical properties empty. */ }
      return {
        id: row.id,
        event: row.event_name,
        label: EVENT_LABELS[row.event_name] || 'رویداد سایت',
        properties,
        createdAt: row.created_at,
      }
    })
    return jsonResponse({ ok: true, events })
  } catch (error) {
    console.error('Admin site events read failed:', error)
    return jsonResponse({ ok: false, message: 'دریافت رویدادهای سایت ناموفق بود.' }, 500)
  }
}
