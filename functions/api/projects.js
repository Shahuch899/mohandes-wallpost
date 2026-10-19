
import {
  currentUser,
  hasDatabase,
  isSameOrigin,
  jsonResponse,
  readJsonBody,
} from '../_shared/auth.js'

const MAX_BODY_BYTES = 20000

function validProject(data) {
  return (
    data &&
    typeof data.name === 'string' &&
    data.name.trim().length > 0 &&
    data.name.trim().length <= 200 &&
    typeof (data.city ?? '') === 'string' &&
    (data.city ?? '').length <= 200 &&
    typeof (data.buildingType ?? 'مسکونی') === 'string' &&
    (data.buildingType ?? 'مسکونی').length <= 100 &&
    Number.isInteger(Number(data.floors ?? 1)) &&
    Number(data.floors ?? 1) >= 1 &&
    Number(data.floors ?? 1) <= 300 &&
    typeof (data.notes ?? '') === 'string' &&
    (data.notes ?? '').length <= 10000
  )
}

function toProject(row) {
  return {
    id: row.id,
    name: row.name,
    city: row.city,
    buildingType: row.building_type,
    floors: row.floors,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

async function requireUser(request, env) {
  if (!hasDatabase(env)) {
    return { error: jsonResponse({ ok: false, message: 'پایگاه داده در دسترس نیست.' }, 500) }
  }

  const user = await currentUser(request, env)
  if (!user) {
    return { error: jsonResponse({ ok: false, message: 'برای ادامه وارد حساب کاربری شوید.' }, 401) }
  }

  return { user }
}

export async function onRequestGet({ request, env }) {
  const auth = await requireUser(request, env)
  if (auth.error) return auth.error

  try {
    const result = await env.DB.prepare(
      `SELECT id, name, city, building_type, floors, notes, created_at, updated_at
       FROM projects WHERE owner_id = ?1 ORDER BY created_at DESC`
    ).bind(auth.user.id).all()

    return jsonResponse({ ok: true, projects: (result.results || []).map(toProject) })
  } catch (error) {
    console.error('Could not load projects:', error)
    return jsonResponse({ ok: false, message: 'بارگذاری پروژه‌ها ناموفق بود.' }, 500)
  }
}

export async function onRequestPost({ request, env }) {
  if (!isSameOrigin(request)) {
    return jsonResponse({ ok: false, message: 'مبدأ درخواست معتبر نیست.' }, 403)
  }

  const auth = await requireUser(request, env)
  if (auth.error) return auth.error

  const body = await readJsonBody(request, MAX_BODY_BYTES)
  if (!body.ok) return jsonResponse({ ok: false, message: body.message }, 400)

  const data = body.data
  if (!validProject(data)) {
    return jsonResponse({ ok: false, message: 'اطلاعات پروژه معتبر نیست.' }, 400)
  }

  const id = typeof data.id === 'string' && data.id.length <= 100
    ? data.id
    : crypto.randomUUID()

  try {
    const existing = await env.DB.prepare(
      'SELECT id FROM projects WHERE id = ?1 AND owner_id = ?2 LIMIT 1'
    ).bind(id, auth.user.id).first()

    if (existing) {
      await env.DB.prepare(
        `UPDATE projects SET name = ?1, city = ?2, building_type = ?3,
         floors = ?4, notes = ?5, updated_at = CURRENT_TIMESTAMP
         WHERE id = ?6 AND owner_id = ?7`
      ).bind(
        data.name.trim(),
        (data.city ?? '').trim(),
        data.buildingType ?? 'مسکونی',
        Number(data.floors ?? 1),
        data.notes ?? '',
        id,
        auth.user.id
      ).run()
    } else {
      await env.DB.prepare(
        `INSERT INTO projects
         (id, owner_id, name, city, building_type, floors, notes)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)`
      ).bind(
        id,
        auth.user.id,
        data.name.trim(),
        (data.city ?? '').trim(),
        data.buildingType ?? 'مسکونی',
        Number(data.floors ?? 1),
        data.notes ?? ''
      ).run()
    }

    const row = await env.DB.prepare(
      `SELECT id, name, city, building_type, floors, notes, created_at, updated_at
       FROM projects WHERE id = ?1 AND owner_id = ?2 LIMIT 1`
    ).bind(id, auth.user.id).first()

    return jsonResponse({ ok: true, project: toProject(row) }, existing ? 200 : 201)
  } catch (error) {
    console.error('Could not save project:', error)
    return jsonResponse({ ok: false, message: 'ذخیره پروژه ناموفق بود.' }, 500)
  }
}

export async function onRequestDelete({ request, env }) {
  if (!isSameOrigin(request)) {
    return jsonResponse({ ok: false, message: 'مبدأ درخواست معتبر نیست.' }, 403)
  }

  const auth = await requireUser(request, env)
  if (auth.error) return auth.error

  let id
  try {
    const url = new URL(request.url)
    id = url.searchParams.get('id')
  } catch {
    return jsonResponse({ ok: false, message: 'شناسه پروژه معتبر نیست.' }, 400)
  }

  if (!id || id.length > 100) {
    return jsonResponse({ ok: false, message: 'شناسه پروژه معتبر نیست.' }, 400)
  }

  try {
    const project = await env.DB.prepare(
      'SELECT id FROM projects WHERE id = ?1 AND owner_id = ?2 LIMIT 1'
    ).bind(id, auth.user.id).first()
    if (!project) return jsonResponse({ ok: true, deleted: false })

    // Clean up private drawing objects even if a client bypasses the frontend.
    const filesResult = await env.DB.prepare(
      'SELECT id, object_key FROM project_files WHERE project_id = ?1 AND owner_id = ?2'
    ).bind(id, auth.user.id).all()
    const files = filesResult.results || []
    if (files.length > 0 && (!env.FILES || typeof env.FILES.delete !== 'function')) {
      return jsonResponse({ ok: false, message: 'فضای فایل ابری در دسترس نیست؛ پروژه حذف نشد.' }, 503)
    }

    for (const file of files) {
      await env.FILES.delete(file.object_key)
    }
    if (files.length > 0) {
      await env.DB.prepare(
        'DELETE FROM project_files WHERE project_id = ?1 AND owner_id = ?2'
      ).bind(id, auth.user.id).run()
    }

    const result = await env.DB.prepare(
      'DELETE FROM projects WHERE id = ?1 AND owner_id = ?2'
    ).bind(id, auth.user.id).run()

    return jsonResponse({ ok: true, deleted: (result.meta?.changes ?? 0) > 0 })
  } catch (error) {
    console.error('Could not delete project:', error)
    return jsonResponse({ ok: false, message: 'حذف پروژه ناموفق بود.' }, 500)
  }
}
