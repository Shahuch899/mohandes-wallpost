import { currentUser, hasDatabase, isSameOrigin, jsonResponse, readJsonBody } from '../../_shared/auth.js'
import { PHOTO_SECTIONS, ensurePhotoTable } from '../../_shared/photos.js'

async function guard(request, env) {
  if (!hasDatabase(env)) return jsonResponse({ ok: false, message: 'پایگاه داده در دسترس نیست.' }, 500)
  if (!isSameOrigin(request)) return jsonResponse({ ok: false, message: 'درخواست خارج از سایت پذیرفته نیست.' }, 403)
  const user = await currentUser(request, env)
  if (!user || user.role !== 'admin') return jsonResponse({ ok: false, message: 'دسترسی مدیر لازم است.' }, 403)
  return null
}

export async function onRequestPost({ request, env }) {
  const denied = await guard(request, env)
  if (denied) return denied
  const parsed = await readJsonBody(request, 900000)
  if (!parsed.ok) return jsonResponse({ ok: false, message: parsed.message }, 400)
  const section = String(parsed.data.section || '')
  const caption = String(parsed.data.caption || '').trim().slice(0, 160)
  const data = String(parsed.data.data || '')
  // Only JPEG (base64 of FF D8 FF starts with "/9j/")
  if (!PHOTO_SECTIONS.includes(section) || !data.startsWith('/9j/') || !/^[A-Za-z0-9+/]+=*$/.test(data) || data.length > 800000) {
    return jsonResponse({ ok: false, message: 'عکس یا بخش انتخاب‌شده معتبر نیست.' }, 400)
  }
  await ensurePhotoTable(env)
  await env.DB.prepare('INSERT INTO site_photos (id, section, caption, data, created_at) VALUES (?1, ?2, ?3, ?4, ?5)')
    .bind(crypto.randomUUID(), section, caption, data, new Date().toISOString()).run()
  return jsonResponse({ ok: true })
}

export async function onRequestDelete({ request, env }) {
  const denied = await guard(request, env)
  if (denied) return denied
  const parsed = await readJsonBody(request, 1000)
  if (!parsed.ok) return jsonResponse({ ok: false, message: parsed.message }, 400)
  await ensurePhotoTable(env)
  await env.DB.prepare('DELETE FROM site_photos WHERE id = ?1').bind(String(parsed.data.id || '')).run()
  return jsonResponse({ ok: true })
}
