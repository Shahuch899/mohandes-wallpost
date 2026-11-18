import { currentUser, hasDatabase, isSameOrigin, jsonResponse, readJsonBody } from '../../_shared/auth.js'
import { DEFAULT_PRICING_SETTINGS, MARKET_PRICE_PER_KG, getPricingSettings, sanitizePricingSettings } from '../../_shared/pricing.js'

async function requireAdmin(request, env) {
  if (!hasDatabase(env)) return { error: jsonResponse({ ok: false, message: 'پایگاه داده در دسترس نیست.' }, 500) }
  const user = await currentUser(request, env)
  if (!user) return { error: jsonResponse({ ok: false, message: 'برای مدیریت قیمت وارد حساب شوید.' }, 401) }
  if (user.role !== 'admin') return { error: jsonResponse({ ok: false, message: 'دسترسی مدیر اصلی لازم است.' }, 403) }
  return { user }
}

export async function onRequestGet({ request, env }) {
  const auth = await requireAdmin(request, env)
  if (auth.error) return auth.error
  const stored = await getPricingSettings(env)
  const settings = { ...(stored.settings || DEFAULT_PRICING_SETTINGS) }
  if (!stored.updatedAt) settings.manualBasePricePerKg = Math.round(MARKET_PRICE_PER_KG)
  return jsonResponse({
    ok: true,
    settings,
    marketPricePerKg: Math.round(MARKET_PRICE_PER_KG),
    updatedAt: stored.updatedAt,
  })
}

export async function onRequestPut({ request, env }) {
  if (!isSameOrigin(request)) return jsonResponse({ ok: false, message: 'درخواست خارج از سایت پذیرفته نیست.' }, 403)
  const auth = await requireAdmin(request, env)
  if (auth.error) return auth.error
  const parsed = await readJsonBody(request, 16000)
  if (!parsed.ok) return jsonResponse({ ok: false, message: parsed.message }, 400)
  const settings = sanitizePricingSettings(parsed.data.settings)
  try {
    await env.DB.prepare(
      'CREATE TABLE IF NOT EXISTS pricing_settings (id INTEGER PRIMARY KEY CHECK (id = 1), settings_json TEXT NOT NULL, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)'
    ).run()
    const now = new Date().toISOString()
    await env.DB.prepare(
      'INSERT INTO pricing_settings (id, settings_json, updated_at) VALUES (1, ?1, ?2) ON CONFLICT(id) DO UPDATE SET settings_json = excluded.settings_json, updated_at = excluded.updated_at'
    ).bind(JSON.stringify(settings), now).run()
    return jsonResponse({ ok: true, settings, updatedAt: now, message: 'تنظیمات قیمت‌گذاری ذخیره شد.' })
  } catch (error) {
    console.error('Pricing settings save failed', error)
    return jsonResponse({ ok: false, message: 'ذخیره تنظیمات قیمت‌گذاری انجام نشد.' }, 500)
  }
}
