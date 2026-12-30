import { hasDatabase, jsonResponse } from '../_shared/auth.js'
import { ensurePhotoTable } from '../_shared/photos.js'

export async function onRequestGet({ request, env }) {
  if (!hasDatabase(env)) return jsonResponse({ ok: true, photos: [] })
  try {
    await ensurePhotoTable(env)
    const id = new URL(request.url).searchParams.get('id')
    if (id) {
      const row = await env.DB.prepare('SELECT data FROM site_photos WHERE id = ?1').bind(id).first()
      if (!row) return jsonResponse({ ok: false, message: 'عکس پیدا نشد.' }, 404)
      const bytes = Uint8Array.from(atob(row.data), (char) => char.charCodeAt(0))
      return new Response(bytes, { headers: { 'Content-Type': 'image/jpeg' } })
    }
    const result = await env.DB.prepare('SELECT id, section, caption FROM site_photos ORDER BY created_at DESC LIMIT 100').all()
    return jsonResponse({ ok: true, photos: result.results || [] })
  } catch (error) {
    console.error('Photo read failed', error)
    return jsonResponse({ ok: false, message: 'دریافت عکس‌ها انجام نشد.' }, 500)
  }
}
