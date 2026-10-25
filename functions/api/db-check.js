/**
 * Safe diagnostic endpoint for Cloudflare Pages Functions + D1.
 * Route: GET /api/db-check
 * Reports only whether required bindings exist; never returns secret values.
 */
export async function onRequestGet({ env }) {
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  }
  const openaiApiKeyConfigured = Boolean(env?.OPENAI_API_KEY)

  try {
    if (!env || !env.DB) {
      console.error('Cloudflare Pages D1 binding named DB is unavailable.')
      return new Response(JSON.stringify({
        ok: false,
        database: 'missing',
        openaiApiKeyConfigured,
        message: 'اتصال پایگاه داده در محیط اجرا پیدا نشد. نام Binding باید DB باشد و سپس سایت دوباره منتشر شود.',
      }), { status: 500, headers })
    }

    const result = await env.DB.prepare('SELECT 1 AS connected').first()
    const connected = result?.connected === 1

    return new Response(JSON.stringify({
      ok: connected,
      database: connected ? 'connected' : 'unknown',
      openaiApiKeyConfigured,
      message: connected
        ? 'اتصال آزمایشی به پایگاه دادهٔ ابری موفق بود.'
        : 'پایگاه داده پاسخ غیرمنتظره داد.',
    }), { status: connected ? 200 : 500, headers })
  } catch (error) {
    console.error('Cloudflare D1 smoke test failed:', error)
    return new Response(JSON.stringify({
      ok: false,
      database: env?.DB ? 'present_but_query_failed' : 'missing',
      openaiApiKeyConfigured,
      message: 'در اجرای پرس‌وجوی آزمایشی پایگاه داده خطا رخ داد. نام Binding و انتشار مجدد را بررسی کنید.',
    }), { status: 500, headers })
  }
}
