import { checkSiteEventRateLimit, hasDatabase, isSameOrigin, jsonResponse, readJsonBody } from '../_shared/auth.js'

const ALLOWED_EVENTS = new Set([
  'quote_add',
  'plan_submit',
  'contact_click',
  'whatsapp_click',
])

export async function onRequestPost({ request, env }) {
  if (!isSameOrigin(request)) {
    return jsonResponse({ ok: false, code: 'ORIGIN_REJECTED', message: 'مبدأ درخواست معتبر نیست.' }, 403)
  }
  if (!hasDatabase(env)) {
    return jsonResponse({ ok: false, code: 'SERVICE_UNAVAILABLE', message: 'ثبت رویداد در حال حاضر در دسترس نیست.' }, 503)
  }

  if (!(await checkSiteEventRateLimit(env.DB, request))) {
    return jsonResponse({ ok: false, code: 'EVENT_RATE_LIMIT', message: 'تعداد درخواست‌ها بیش از حد مجاز است.' }, 429)
  }

  const parsed = await readJsonBody(request, 2048)
  if (!parsed.ok) return jsonResponse({ ok: false, code: 'INVALID_EVENT', message: 'رویداد ارسالی معتبر نیست.' }, 400)
  const eventName = String(parsed.data.event || '')
  if (!ALLOWED_EVENTS.has(eventName)) {
    return jsonResponse({ ok: false, code: 'INVALID_EVENT', message: 'نوع رویداد پشتیبانی نمی‌شود.' }, 400)
  }

  const rawProperties = parsed.data.properties && typeof parsed.data.properties === 'object'
    ? parsed.data.properties
    : {}
  const properties = {}
  if (typeof rawProperties.productId === 'string') properties.productId = rawProperties.productId.slice(0, 100)

  try {
    await env.DB.prepare(
      `CREATE TABLE IF NOT EXISTS site_events (
        id TEXT PRIMARY KEY,
        event_name TEXT NOT NULL,
        properties_json TEXT NOT NULL DEFAULT '{}',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      )`,
    ).run()
    await env.DB.prepare(
      'INSERT INTO site_events (id, event_name, properties_json) VALUES (?1, ?2, ?3)',
    ).bind(crypto.randomUUID(), eventName, JSON.stringify(properties)).run()
    return jsonResponse({ ok: true, recorded: true })
  } catch (error) {
    console.error('Site event could not be stored:', error)
    return jsonResponse({ ok: false, code: 'EVENT_STORE_FAILED', message: 'ثبت رویداد در حال حاضر انجام نشد.' }, 503)
  }
}
