import { currentUser, hasDatabase, isSameOrigin } from './_shared/auth.js'

const SECURITY_HEADERS = {
  'Content-Security-Policy': "default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'; frame-src https://challenges.cloudflare.com; script-src 'self' https://challenges.cloudflare.com https://static.cloudflareinsights.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' https://challenges.cloudflare.com https://cloudflareinsights.com; upgrade-insecure-requests",
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'X-Frame-Options': 'DENY',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(self), geolocation=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
}

const API_METHODS = {
  '/api/products': ['GET', 'HEAD'],
  '/api/events': ['POST'],
  '/api/photos': ['GET'],
  '/api/admin/photos': ['POST', 'DELETE'],
  '/api/projects': ['GET', 'POST', 'DELETE'],
  '/api/analyze-plan': ['POST'],
  '/api/ai': ['POST'],
  '/api/engineer-request': ['POST'],
  '/api/assistant': ['POST'],
  '/api/auth/login': ['POST'],
  '/api/auth/register': ['POST'],
  '/api/auth/logout': ['POST'],
  '/api/auth/logout-all': ['POST'],
  '/api/auth/admin-totp/verify': ['POST'],
  '/api/auth/admin-activity': ['POST'],
  '/api/auth/me': ['GET'],
  '/api/admin/overview': ['GET'],
  '/api/admin/setup-code': ['POST'],
  '/api/admin/setup-verify': ['POST'],
  '/api/admin/pricing': ['GET', 'PUT', 'POST'],
  '/api/admin/invoices': ['GET', 'POST', 'PUT', 'DELETE'],
  '/api/invoice-request': ['POST'],
  '/api/db-check': ['GET'],
}

function jsonError(status, code, message, headers = {}) {
  return Response.json({ ok: false, code, message }, {
    status,
    headers: { 'Cache-Control': 'no-store', ...headers },
  })
}

function allowedSiteOrigin(env) {
  if (!env?.SITE_URL) return null
  try { return new URL(env.SITE_URL).origin } catch { return null }
}

function withSecurityHeaders(response, request, env) {
  const headers = new Headers(response.headers)
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) headers.set(name, value)
  const url = new URL(request.url)
  if (url.pathname === '/admin' || url.pathname.startsWith('/admin/')) {
    headers.set('X-Robots-Tag', 'noindex, nofollow')
    headers.set('Cache-Control', 'private, no-store')
  }
  if (url.pathname.startsWith('/api/')) {
    if (url.pathname !== '/api/products') headers.set('Cache-Control', 'no-store')
    const siteOrigin = allowedSiteOrigin(env)
    const requestOrigin = request.headers.get('Origin')
    if (siteOrigin && requestOrigin) {
      try {
        if (new URL(requestOrigin).origin === siteOrigin) {
          headers.set('Access-Control-Allow-Origin', siteOrigin)
          headers.set('Vary', 'Origin')
        }
      } catch { /* Invalid Origin receives no CORS permission. */ }
    }
  }
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers })
}

export async function onRequest({ request, env, next }) {
  const url = new URL(request.url)

  // Once an administrator exists, the one-time setup document must not exist.
  if (url.pathname === '/admin-setup.html' && ['GET', 'HEAD'].includes(request.method)) {
    if (!hasDatabase(env)) return new Response('Not Found', { status: 404, headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' } })
    try {
      const existingAdmin = await env.DB.prepare("SELECT id FROM users WHERE role = 'admin' LIMIT 1").first()
      if (existingAdmin) return new Response('Not Found', { status: 404, headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' } })
    } catch {
      return new Response('Not Found', { status: 404, headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' } })
    }
  }

  if (url.pathname.startsWith('/api/')) {
    const method = request.method.toUpperCase()
    const allowedMethods = API_METHODS[url.pathname]

    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method) && !isSameOrigin(request)) {
      return withSecurityHeaders(
        jsonError(403, 'ORIGIN_REJECTED', 'مبدأ درخواست معتبر نیست. صفحه را تازه‌سازی کنید و دوباره تلاش کنید.'),
        request, env,
      )
    }

    if (method === 'OPTIONS') {
      const siteOrigin = allowedSiteOrigin(env)
      const requestOrigin = request.headers.get('Origin')
      const requestedMethod = request.headers.get('Access-Control-Request-Method')
      if (!siteOrigin || requestOrigin !== siteOrigin || !allowedMethods?.includes(requestedMethod)) {
        return withSecurityHeaders(jsonError(403, 'ORIGIN_REJECTED', 'مبدأ درخواست معتبر نیست.'), request, env)
      }
      return withSecurityHeaders(new Response(null, {
        status: 204,
        headers: {
          'Access-Control-Allow-Methods': allowedMethods.join(', '),
          'Access-Control-Allow-Headers': 'Content-Type',
          'Access-Control-Max-Age': '600',
          'Cache-Control': 'no-store',
        },
      }), request, env)
    }

    if (allowedMethods && !allowedMethods.includes(method)) {
      return withSecurityHeaders(
        jsonError(405, 'METHOD_NOT_ALLOWED', 'روش ارسال درخواست برای این مسیر پشتیبانی نمی‌شود.', { Allow: allowedMethods.join(', ') }),
        request, env,
      )
    }

    if (!allowedMethods && method === 'OPTIONS') {
      return withSecurityHeaders(jsonError(404, 'API_NOT_FOUND', 'مسیر درخواستی پیدا نشد.'), request, env)
    }

    // Enforce administrator role centrally for every management API route.
    // Initial account setup is the only exception and independently returns 404
    // as soon as any administrator account exists.
    if (url.pathname.startsWith('/api/admin/') &&
      !['/api/admin/setup-code', '/api/admin/setup-verify'].includes(url.pathname)) {
      if (!hasDatabase(env)) return withSecurityHeaders(jsonError(503, 'DATABASE_UNAVAILABLE', 'پایگاه داده در دسترس نیست.'), request, env)
      const user = await currentUser(request, env)
      if (!user) return withSecurityHeaders(jsonError(401, 'AUTH_REQUIRED', 'نشست معتبر مدیر لازم است.'), request, env)
      if (user.role !== 'admin') return withSecurityHeaders(jsonError(403, 'ADMIN_REQUIRED', 'دسترسی مدیر لازم است.'), request, env)
    }
  }

  const response = await next()
  const contentType = response.headers.get('Content-Type') || ''
  if (url.pathname.startsWith('/api/') && contentType.includes('text/html')) {
    return withSecurityHeaders(jsonError(404, 'API_NOT_FOUND', 'مسیر درخواستی پیدا نشد.'), request, env)
  }
  return withSecurityHeaders(response, request, env)
}
