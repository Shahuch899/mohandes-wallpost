/**
 * Safe diagnostic endpoint for Cloudflare Pages Functions + D1.
 * Route: GET /api/db-check
 * Returns only whether the database and email-provider binding are present.
 * Never returns the secret value or any user/project data.
 */
export async function onRequestGet({ env }) {
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  }
  const emailConfigured = Boolean(env && env.RESEND_API_KEY)

  try {
    if (!env || !env.DB) {
      console.error('Cloudflare Pages D1 binding named DB is unavailable.')
      return new Response(JSON.stringify({
        ok: false,
        database: 'missing',
        emailConfigured,
        message: 'اتصال پایگاه داده در محیط اجرا پیدا نشد.',
      }), { status: 500, headers })
    }

    const result = await env.DB.prepare('SELECT 1 AS connected').first()
    const connected = result?.connected === 1

    return new Response(JSON.stringify({
      ok: connected,
      database: connected ? 'connected' : 'unknown',
      emailConfigured,
      message: connected
        ? 'اتصال پایگاه داده موفق بود؛ وضعیت تنظیم ایمیل نیز در همین پاسخ نمایش داده شده است.'
        : 'پایگاه داده پاسخ غیرمنتظره داد.',
    }), { status: connected ? 200 : 500, headers })
  } catch (error) {
    console.error('Cloudflare D1 smoke test failed:', error)
    return new Response(JSON.stringify({
      ok: false,
      database: 'error',
      emailConfigured,
      message: 'در اجرای آزمایشی پایگاه داده خطا رخ داد.',
    }), { status: 500, headers })
  }
}
