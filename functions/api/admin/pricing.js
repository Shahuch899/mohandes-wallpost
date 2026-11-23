import { currentUser, hasDatabase, isSameOrigin, jsonResponse, readJsonBody } from '../../_shared/auth.js'
import { DEFAULT_PRICING_SETTINGS, MARKET_PRICE_PER_KG, getPricingSettings, sanitizePricingSettings } from '../../_shared/pricing.js'
import { recordAdminActivity } from '../../_shared/admin-activity.js'

async function requireAdmin(request, env) {
  if (!hasDatabase(env)) return { error: jsonResponse({ ok: false, message: 'پایگاه داده در دسترس نیست.' }, 500) }
  const user = await currentUser(request, env)
  if (!user) return { error: jsonResponse({ ok: false, message: 'برای مدیریت قیمت وارد حساب شوید.' }, 401) }
  if (user.role !== 'admin') return { error: jsonResponse({ ok: false, message: 'دسترسی مدیر اصلی لازم است.' }, 403) }
  return { user }
}

async function ensurePricingTables(env) {
  await env.DB.prepare(
    'CREATE TABLE IF NOT EXISTS pricing_settings (id INTEGER PRIMARY KEY CHECK (id = 1), settings_json TEXT NOT NULL, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)'
  ).run()
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS pricing_history (
      id TEXT PRIMARY KEY,
      settings_json TEXT NOT NULL,
      action TEXT NOT NULL DEFAULT 'update',
      changed_by TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    )`
  ).run()
  await env.DB.prepare(
    'CREATE INDEX IF NOT EXISTS idx_pricing_history_created_at ON pricing_history(created_at DESC)'
  ).run()
}

async function readHistory(env) {
  const result = await env.DB.prepare(
    'SELECT id, settings_json, action, changed_by, created_at FROM pricing_history ORDER BY created_at DESC, rowid DESC LIMIT 20'
  ).all()
  return (result.results || []).flatMap((row) => {
    try {
      const stored = JSON.parse(row.settings_json)
      const settings = sanitizePricingSettings(stored)
      return [{
        id: row.id,
        settings,
        action: row.action || 'update',
        changedBy: row.changed_by || '',
        basePricePerKg: Number(stored.__basePricePerKg || (settings.mode === 'manual' ? settings.manualBasePricePerKg : 0)),
        changedAt: row.created_at || '',
      }]
    } catch {
      return []
    }
  })
}

async function saveCurrentVersion(env, settings, action, email, timestamp) {
  await env.DB.prepare(
    'INSERT INTO pricing_history (id, settings_json, action, changed_by, created_at) VALUES (?1, ?2, ?3, ?4, ?5)'
  ).bind(crypto.randomUUID(), JSON.stringify({ ...sanitizePricingSettings(settings), __basePricePerKg: Math.round(settings.mode === 'manual' ? settings.manualBasePricePerKg : MARKET_PRICE_PER_KG) }), action, String(email || '').slice(0, 254), timestamp).run()
  await env.DB.prepare(
    'DELETE FROM pricing_history WHERE id NOT IN (SELECT id FROM pricing_history ORDER BY created_at DESC, rowid DESC LIMIT 20)'
  ).run()
}

async function writeSettings(env, settings, timestamp) {
  await env.DB.prepare(
    'INSERT INTO pricing_settings (id, settings_json, updated_at) VALUES (1, ?1, ?2) ON CONFLICT(id) DO UPDATE SET settings_json = excluded.settings_json, updated_at = excluded.updated_at'
  ).bind(JSON.stringify(settings), timestamp).run()
}

export async function onRequestGet({ request, env }) {
  const auth = await requireAdmin(request, env)
  if (auth.error) return auth.error
  try {
    await ensurePricingTables(env)
    const stored = await getPricingSettings(env)
    const settings = { ...(stored.settings || DEFAULT_PRICING_SETTINGS) }
    if (!stored.updatedAt) settings.manualBasePricePerKg = Math.round(MARKET_PRICE_PER_KG)
    return jsonResponse({
      ok: true,
      settings,
      marketPricePerKg: Math.round(MARKET_PRICE_PER_KG),
      updatedAt: stored.updatedAt,
      history: await readHistory(env),
    })
  } catch (error) {
    console.error('Pricing settings read failed', error)
    return jsonResponse({ ok: false, message: 'دریافت تنظیمات و تاریخچه قیمت‌گذاری انجام نشد.' }, 500)
  }
}

export async function onRequestPut({ request, env }) {
  if (!isSameOrigin(request)) return jsonResponse({ ok: false, message: 'درخواست خارج از سایت پذیرفته نیست.' }, 403)
  const auth = await requireAdmin(request, env)
  if (auth.error) return auth.error
  const parsed = await readJsonBody(request, 16000)
  if (!parsed.ok) return jsonResponse({ ok: false, message: parsed.message }, 400)
  const settings = sanitizePricingSettings(parsed.data.settings)
  try {
    await ensurePricingTables(env)
    const row = await env.DB.prepare('SELECT settings_json FROM pricing_settings WHERE id = 1').first()
    const previous = row?.settings_json
      ? sanitizePricingSettings(JSON.parse(row.settings_json))
      : { ...DEFAULT_PRICING_SETTINGS, manualBasePricePerKg: Math.round(MARKET_PRICE_PER_KG) }
    const now = new Date().toISOString()
    if (JSON.stringify(previous) !== JSON.stringify(settings)) {
      await saveCurrentVersion(env, previous, 'update', auth.user.email, now)
      await writeSettings(env, settings, now)
      await recordAdminActivity(env.DB, auth.user, 'pricing_updated', {
        mode: settings.mode,
        manualBasePricePerKg: settings.manualBasePricePerKg,
        markupRate: settings.markupRate,
        wasteRate: settings.wasteRate,
        antiRustPerKg: settings.antiRustPerKg,
      })
    }
    return jsonResponse({
      ok: true,
      settings,
      updatedAt: now,
      history: await readHistory(env),
      message: 'تنظیمات ذخیره شد و نسخه قبلی در تاریخچه باقی ماند.',
    })
  } catch (error) {
    console.error('Pricing settings save failed', error)
    return jsonResponse({ ok: false, message: 'ذخیره تنظیمات قیمت‌گذاری انجام نشد.' }, 500)
  }
}

export async function onRequestPost({ request, env }) {
  if (!isSameOrigin(request)) return jsonResponse({ ok: false, message: 'درخواست خارج از سایت پذیرفته نیست.' }, 403)
  const auth = await requireAdmin(request, env)
  if (auth.error) return auth.error
  const parsed = await readJsonBody(request, 4000)
  if (!parsed.ok) return jsonResponse({ ok: false, message: parsed.message }, 400)
  const historyId = String(parsed.data.historyId || '')
  if (!/^[0-9a-f-]{36}$/i.test(historyId)) {
    return jsonResponse({ ok: false, message: 'نسخه انتخاب‌شده معتبر نیست.' }, 400)
  }

  try {
    await ensurePricingTables(env)
    const target = await env.DB.prepare(
      'SELECT settings_json FROM pricing_history WHERE id = ?1 LIMIT 1'
    ).bind(historyId).first()
    if (!target?.settings_json) return jsonResponse({ ok: false, message: 'نسخه موردنظر در تاریخچه پیدا نشد.' }, 404)

    const currentRow = await env.DB.prepare('SELECT settings_json FROM pricing_settings WHERE id = 1').first()
    const current = currentRow?.settings_json
      ? sanitizePricingSettings(JSON.parse(currentRow.settings_json))
      : { ...DEFAULT_PRICING_SETTINGS, manualBasePricePerKg: Math.round(MARKET_PRICE_PER_KG) }
    const restored = sanitizePricingSettings(JSON.parse(target.settings_json))
    const now = new Date().toISOString()

    // Keep the current version before restoring so the action can be undone.
    if (JSON.stringify(current) !== JSON.stringify(restored)) {
      await saveCurrentVersion(env, current, 'rollback', auth.user.email, now)
      await writeSettings(env, restored, now)
      await recordAdminActivity(env.DB, auth.user, 'pricing_rollback', {
        mode: restored.mode,
        manualBasePricePerKg: restored.manualBasePricePerKg,
        markupRate: restored.markupRate,
        wasteRate: restored.wasteRate,
      })
    }
    return jsonResponse({
      ok: true,
      settings: restored,
      updatedAt: now,
      history: await readHistory(env),
      message: 'تنظیمات نسخه انتخاب‌شده بازیابی شد؛ نسخه قبلی نیز در تاریخچه نگه داشته شد.',
    })
  } catch (error) {
    console.error('Pricing settings rollback failed', error)
    return jsonResponse({ ok: false, message: 'بازیابی نسخه انتخاب‌شده انجام نشد.' }, 500)
  }
}
