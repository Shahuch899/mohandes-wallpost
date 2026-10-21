/**
 * Safe diagnostic endpoint for Cloudflare Pages Functions + D1.
 * Route: GET /api/db-check
 * Returns no user/project data; only confirms whether the DB binding can query.
 */
export async function onRequestGet({ env }) {
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  }

  try {
    // Diagnostic only: logs presence/absence, never any secret or database contents.
    console.log('[db-check] D1 DB binding present:', Boolean(env && env.DB))
    if (!env || !env.DB) {
      console.error('Cloudflare Pages D1 binding named DB is unavailable.')
      return new Response(JSON.stringify({
        ok: false,
        message: 'اتصال پایگاه داده در محیط اجرا پیدا نشد. نام Binding باید DB باشد و سپس سایت دوباره منتشر شود.',
      }), { status: 500, headers })
    }

    const result = await env.DB.prepare('SELECT 1 AS connected').first()
    const connected = result?.connected === 1

    return new Response(JSON.stringify({
      ok: connected,
      database: connected ? 'connected' : 'unknown',
      message: connected
        ? 'اتصال آزمایشی به پایگاه دادهٔ ابری موفق بود.'
        : 'پایگاه داده پاسخ غیرمنتظره داد.',
    }), { status: connected ? 200 : 500, headers })
  } catch (error) {
    console.error('Cloudflare D1 smoke test failed:', error)
    return new Response(JSON.stringify({
      ok: false,
      message: 'در اجرای پرس‌وجوی آزمایشی پایگاه داده خطا رخ داد. نام Binding و انتشار مجدد را بررسی کنید.',
    }), { status: 500, headers })
  }
}
