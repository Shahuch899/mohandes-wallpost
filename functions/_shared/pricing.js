import marketHistory from './market-price-history.js'
import { DEFAULT_PRICING_SETTINGS, sanitizePricingSettings } from './pricing-settings.js'
export { DEFAULT_PRICING_SETTINGS, sanitizePricingSettings } from './pricing-settings.js'

const validMarketPrices = marketHistory
  .filter(record => Number.isFinite(record.average) && record.average > 0)
  .sort((a, b) => a.date.localeCompare(b.date))
const latestMarketDate = validMarketPrices.at(-1)?.date
const windowStart = latestMarketDate
  ? new Date(new Date(latestMarketDate + 'T00:00:00Z').getTime() - 4 * 86400000).toISOString().slice(0, 10)
  : null
const recentPrices = marketHistory.filter(record =>
  latestMarketDate && record.date >= windowStart && record.date <= latestMarketDate
).flatMap(record => Object.values(record.prices || {}).filter(price => Number.isFinite(price) && price > 0))
export const MARKET_PRICE_PER_KG = recentPrices.length
  ? recentPrices.reduce((sum, price) => sum + price, 0) / recentPrices.length
  : validMarketPrices.at(-1)?.average || 162728.5

export async function getPricingSettings(env) {
  try {
    await env.DB.prepare(
      'CREATE TABLE IF NOT EXISTS pricing_settings (id INTEGER PRIMARY KEY CHECK (id = 1), settings_json TEXT NOT NULL, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)'
    ).run()
    const row = await env.DB.prepare('SELECT settings_json, updated_at FROM pricing_settings WHERE id = 1').first()
    if (!row?.settings_json) {
      // Keep the first-run manual price identical across the admin panel and public catalog.
      // The admin pricing endpoint already presents the current market average until a manual
      // price is explicitly saved; the public catalog must use that same effective base price.
      return {
        settings: { ...DEFAULT_PRICING_SETTINGS, manualBasePricePerKg: Math.round(MARKET_PRICE_PER_KG) },
        updatedAt: null,
      }
    }

    const saved = JSON.parse(row.settings_json)
    const settings = sanitizePricingSettings(saved)

    // Move the previous market/default configuration to the requested
    // administrator-supplied steel rate. Preserve any already-custom manual rate.
    const needsManualRateMigration = saved?.mode !== 'manual' || Number(saved?.manualBasePricePerKg) === 160000
    const needsMarkupMigration = Number(saved?.markupRate) === 0.2
    if (needsManualRateMigration || needsMarkupMigration) {
      if (needsManualRateMigration) {
        settings.mode = 'manual'
        settings.manualBasePricePerKg = 185000
      }
      if (needsMarkupMigration) settings.markupRate = 0.30
      const now = new Date().toISOString()
      await env.DB.prepare(
        'UPDATE pricing_settings SET settings_json = ?1, updated_at = ?2 WHERE id = 1'
      ).bind(JSON.stringify(settings), now).run()
      return { settings, updatedAt: now }
    }

    return { settings, updatedAt: row.updated_at || null }
  } catch {
    return { settings: DEFAULT_PRICING_SETTINGS, updatedAt: null }
  }
}
