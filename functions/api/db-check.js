import { jsonResponse } from '../_shared/auth.js'

/** Safe availability probe. It never reveals binding names or secret presence. */
export async function onRequestGet({ env }) {
  try {
    if (!env?.DB) {
      console.error('D1 health check failed: DB binding is unavailable.')
      return jsonResponse({ ok: false, code: 'SERVICE_UNAVAILABLE', message: 'در حال حاضر دسترسی به اطلاعات امکان‌پذیر نیست. لطفاً کمی بعد تلاش کنید.' }, 503)
    }
    const result = await env.DB.prepare('SELECT 1 AS connected').first()
    if (result?.connected !== 1) {
      console.error('D1 health check returned an unexpected result.')
      return jsonResponse({ ok: false, code: 'SERVICE_UNAVAILABLE', message: 'در حال حاضر دسترسی به اطلاعات امکان‌پذیر نیست.' }, 503)
    }
    return jsonResponse({ ok: true, database: 'connected' })
  } catch (error) {
    console.error('D1 health check failed:', error)
    return jsonResponse({ ok: false, code: 'SERVICE_UNAVAILABLE', message: 'در حال حاضر دسترسی به اطلاعات امکان‌پذیر نیست. لطفاً کمی بعد تلاش کنید.' }, 503)
  }
}
