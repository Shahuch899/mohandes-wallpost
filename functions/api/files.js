import {
  currentUser,
  hasDatabase,
  isSameOrigin,
  jsonResponse,
} from '../_shared/auth.js'

const MAX_FILE_BYTES = 15 * 1024 * 1024
const MAX_FILES_PER_PROJECT = 10
const ALLOWED_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
])

function safeFilename(value) {
  const name = String(value || 'drawing')
    .replace(/[\\/\\r\\n\\0]/g, '_')
    .replace(/[^\\p{L}\\p{N} ._()\\-]/gu, '_')
    .trim()
    .slice(0, 180)
  return name || 'drawing'
}

function fileResponse(message, status) {
  return jsonResponse({ ok: false, message }, status)
}

async function authenticate(request, env) {
  if (!hasDatabase(env)) return { error: fileResponse('پایگاه داده در دسترس نیست.', 503) }
  if (!env.FILES || typeof env.FILES.put !== 'function') {
    return { error: fileResponse('فضای ذخیره فایل هنوز پیکربندی نشده است.', 503) }
  }
  const user = await currentUser(request, env)
  if (!user) return { error: fileResponse('برای ادامه وارد حساب کاربری شوید.', 401) }
  return { user }
}

async function ownedProject(env, userId, projectId) {
  return env.DB.prepare(
    'SELECT id FROM projects WHERE id = ?1 AND owner_id = ?2 LIMIT 1',
  ).bind(projectId, userId).first()
}

function validFileSignature(type, bytes) {
  if (type === 'application/pdf') {
    return bytes.length >= 5 && bytes[0] === 0x25 && bytes[1] === 0x50 &&
      bytes[2] === 0x44 && bytes[3] === 0x46 && bytes[4] === 0x2d
  }
  if (type === 'image/jpeg') {
    return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
  }
  if (type === 'image/png') {
    return bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 &&
      bytes[2] === 0x4e && bytes[3] === 0x47 && bytes[4] === 0x0d &&
      bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a
  }
  if (type === 'image/webp') {
    return bytes.length >= 12 &&
      String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' &&
      String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP'
  }
  return false
}

function toPublicFile(row) {
  return {
    id: row.id,
    projectId: row.project_id,
    name: row.filename,
    type: row.content_type,
    size: row.size_bytes,
    createdAt: row.created_at,
    cloud: true,
  }
}

export async function onRequestGet({ request, env }) {
  const auth = await authenticate(request, env)
  if (auth.error) return auth.error

  try {
    const url = new URL(request.url)
    const id = url.searchParams.get('id')
    const projectId = url.searchParams.get('projectId')

    if (id) {
      if (id.length > 100) return fileResponse('شناسه فایل معتبر نیست.', 400)
      const row = await env.DB.prepare(
        'SELECT id, owner_id, project_id, object_key, filename, content_type, size_bytes, created_at FROM project_files WHERE id = ?1 AND owner_id = ?2 LIMIT 1',
      ).bind(id, auth.user.id).first()
      if (!row) return fileResponse('فایل پیدا نشد.', 404)

      const object = await env.FILES.get(row.object_key)
      if (!object) return fileResponse('محتوای فایل در فضای ذخیره‌سازی پیدا نشد.', 404)

      const headers = new Headers()
      headers.set('Content-Type', row.content_type)
      headers.set('Content-Length', String(row.size_bytes))
      headers.set('Content-Disposition', `inline; filename="drawing"; filename*=UTF-8''${encodeURIComponent(row.filename)}`)
      headers.set('Cache-Control', 'private, no-store')
      headers.set('X-Content-Type-Options', 'nosniff')
      headers.set('Content-Security-Policy', "default-src 'none'; sandbox")
      return new Response(object.body, { status: 200, headers })
    }

    if (!projectId || projectId.length > 100) {
      return fileResponse('شناسه پروژه معتبر نیست.', 400)
    }
    if (!await ownedProject(env, auth.user.id, projectId)) {
      return fileResponse('پروژه پیدا نشد.', 404)
    }

    const result = await env.DB.prepare(
      'SELECT id, project_id, filename, content_type, size_bytes, created_at FROM project_files WHERE owner_id = ?1 AND project_id = ?2 ORDER BY created_at DESC',
    ).bind(auth.user.id, projectId).all()
    return jsonResponse({ ok: true, files: (result.results || []).map(toPublicFile) })
  } catch (error) {
    console.error('Could not read project files:', error)
    return fileResponse('دریافت فهرست یا محتوای فایل ناموفق بود.', 500)
  }
}

export async function onRequestPost({ request, env }) {
  if (!isSameOrigin(request)) return fileResponse('مبدأ درخواست معتبر نیست.', 403)
  const auth = await authenticate(request, env)
  if (auth.error) return auth.error

  const declaredLength = Number(request.headers.get('Content-Length') || 0)
  if (declaredLength > MAX_FILE_BYTES + 128 * 1024) {
    return fileResponse('حجم فایل از ۱۵ مگابایت بیشتر است.', 413)
  }

  try {
    const form = await request.formData()
    const file = form.get('file')
    const projectId = String(form.get('projectId') || '')
    if (!(file instanceof File) || !projectId || projectId.length > 100) {
      return fileResponse('فایل یا شناسه پروژه معتبر نیست.', 400)
    }
    if (file.size < 1 || file.size > MAX_FILE_BYTES) {
      return fileResponse('حجم فایل باید بیشتر از صفر و حداکثر ۱۵ مگابایت باشد.', 413)
    }

    const type = String(file.type || '').toLowerCase()
    if (!ALLOWED_TYPES.has(type)) return fileResponse('فقط PDF، JPG، PNG و WebP مجاز هستند.', 415)

    const project = await ownedProject(env, auth.user.id, projectId)
    if (!project) return fileResponse('پروژه پیدا نشد.', 404)

    const count = await env.DB.prepare(
      'SELECT COUNT(*) AS count FROM project_files WHERE owner_id = ?1 AND project_id = ?2',
    ).bind(auth.user.id, projectId).first()
    if (Number(count?.count || 0) >= MAX_FILES_PER_PROJECT) {
      return fileResponse('هر پروژه حداکثر می‌تواند ۱۰ فایل ابری داشته باشد.', 409)
    }

    const bytes = new Uint8Array(await file.arrayBuffer())
    if (!validFileSignature(type, bytes)) {
      return fileResponse('محتوای فایل با نوع اعلام‌شده مطابقت ندارد.', 415)
    }

    const id = crypto.randomUUID()
    const objectKey = `${auth.user.id}/${projectId}/${id}`
    const filename = safeFilename(file.name)
    await env.FILES.put(objectKey, bytes, {
      httpMetadata: { contentType: type, cacheControl: 'private, no-store' },
      customMetadata: { ownerId: auth.user.id, projectId, fileId: id },
    })

    try {
      await env.DB.prepare(
        'INSERT INTO project_files (id, owner_id, project_id, object_key, filename, content_type, size_bytes) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)',
      ).bind(id, auth.user.id, projectId, objectKey, filename, type, file.size).run()
    } catch (error) {
      await env.FILES.delete(objectKey).catch(() => {})
      throw error
    }

    return jsonResponse({
      ok: true,
      file: { id, projectId, name: filename, type, size: file.size, cloud: true },
    }, 201)
  } catch (error) {
    console.error('Could not upload project file:', error)
    return fileResponse('بارگذاری فایل انجام نشد. اگر این خطا ادامه داشت، تنظیمات فضای ابری را بررسی کنید.', 500)
  }
}

export async function onRequestDelete({ request, env }) {
  if (!isSameOrigin(request)) return fileResponse('مبدأ درخواست معتبر نیست.', 403)
  const auth = await authenticate(request, env)
  if (auth.error) return auth.error

  try {
    const id = new URL(request.url).searchParams.get('id')
    if (!id || id.length > 100) return fileResponse('شناسه فایل معتبر نیست.', 400)

    const row = await env.DB.prepare(
      'SELECT object_key FROM project_files WHERE id = ?1 AND owner_id = ?2 LIMIT 1',
    ).bind(id, auth.user.id).first()
    if (!row) return fileResponse('فایل پیدا نشد.', 404)

    await env.FILES.delete(row.object_key)
    await env.DB.prepare(
      'DELETE FROM project_files WHERE id = ?1 AND owner_id = ?2',
    ).bind(id, auth.user.id).run()
    return jsonResponse({ ok: true, deleted: true })
  } catch (error) {
    console.error('Could not delete project file:', error)
    return fileResponse('حذف فایل ناموفق بود.', 500)
  }
}
