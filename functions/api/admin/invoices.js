import { currentUser, hasDatabase, isSameOrigin, jsonResponse, readJsonBody } from '../../_shared/auth.js'
import { recordAdminActivity } from '../../_shared/admin-activity.js'

const MAX_BODY_BYTES = 60000
const MAX_TOTAL = 1000000000000

async function requireAdmin(request, env) {
  if (!hasDatabase(env)) return { error: jsonResponse({ ok: false, message: 'پایگاه داده در دسترس نیست.' }, 503) }
  const user = await currentUser(request, env)
  if (!user) return { error: jsonResponse({ ok: false, message: 'برای مشاهده بایگانی وارد حساب مدیر شوید.' }, 401) }
  if (user.role !== 'admin') return { error: jsonResponse({ ok: false, message: 'دسترسی مدیر اصلی لازم است.' }, 403) }
  return { user }
}

async function ensureInvoiceTables(db) {
  await db.prepare(`CREATE TABLE IF NOT EXISTS invoices (
    id TEXT PRIMARY KEY,
    invoice_no TEXT NOT NULL,
    source TEXT NOT NULL,
    status TEXT NOT NULL,
    buyer_name TEXT NOT NULL DEFAULT '',
    buyer_phone TEXT NOT NULL DEFAULT '',
    buyer_address TEXT NOT NULL DEFAULT '',
    total_toman INTEGER NOT NULL DEFAULT 0,
    invoice_json TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`).run()
  await db.prepare('CREATE INDEX IF NOT EXISTS idx_invoices_created_at ON invoices(created_at DESC)').run()
  await db.prepare('CREATE INDEX IF NOT EXISTS idx_invoices_buyer_phone ON invoices(buyer_phone)').run()
  await db.prepare(`CREATE TABLE IF NOT EXISTS invoice_deletions (
    id TEXT PRIMARY KEY,
    deleted_at TEXT NOT NULL
  )`).run()
}

function safeRecord(value, source, status) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const invoiceNo = String(value.invoiceNo || '').trim().slice(0, 80)
  const id = String(value.id || '').trim().slice(0, 100)
  const buyerName = String(value.buyerName || '').trim().slice(0, 120)
  const buyerPhone = String(value.buyerPhone || '').trim().slice(0, 40)
  const buyerAddress = String(value.buyerAddress || '').trim().slice(0, 300)
  const total = Number(value.total)
  const date = typeof value.date === 'string' ? value.date.slice(0, 40) : new Date().toISOString()
  if (!id || !invoiceNo || !Number.isSafeInteger(Math.round(total)) || total < 0 || total > MAX_TOTAL) return null
  if (value.selected != null && (typeof value.selected !== 'object' || Array.isArray(value.selected))) return null
  if (value.items != null && (!Array.isArray(value.items) || value.items.length > 100)) return null
  const record = {
    ...value,
    id,
    invoiceNo,
    date,
    buyerName,
    buyerPhone,
    buyerAddress,
    buyerNotes: String(value.buyerNotes || '').slice(0, 1500),
    total: Math.round(total),
    source,
    status,
    payments: Array.isArray(value.payments) ? value.payments.slice(0, 300) : [],
  }
  return record
}

async function saveRecord(db, record, source, status) {
  const now = new Date().toISOString()
  await db.prepare(`INSERT INTO invoices
    (id, invoice_no, source, status, buyer_name, buyer_phone, buyer_address, total_toman, invoice_json, created_at, updated_at)
    SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?10
    WHERE NOT EXISTS (SELECT 1 FROM invoice_deletions WHERE id = ?1)
    ON CONFLICT(id) DO UPDATE SET
      invoice_no = excluded.invoice_no,
      source = excluded.source,
      status = excluded.status,
      buyer_name = excluded.buyer_name,
      buyer_phone = excluded.buyer_phone,
      buyer_address = excluded.buyer_address,
      total_toman = excluded.total_toman,
      invoice_json = excluded.invoice_json,
      updated_at = excluded.updated_at`)
    .bind(record.id, record.invoiceNo, source, status, record.buyerName, record.buyerPhone,
      record.buyerAddress, record.total, JSON.stringify(record), now).run()
}

export async function onRequestGet({ request, env }) {
  const auth = await requireAdmin(request, env)
  if (auth.error) return auth.error
  try {
    await ensureInvoiceTables(env.DB)
    const url = new URL(request.url)
    const limit = Math.min(500, Math.max(1, Number.parseInt(url.searchParams.get('limit') || '500', 10) || 500))
    const offset = Math.max(0, Number.parseInt(url.searchParams.get('offset') || '0', 10) || 0)
    const [result, countRow, deletionRows] = await Promise.all([
      env.DB.prepare('SELECT invoice_json, source, status, created_at, updated_at FROM invoices ORDER BY created_at DESC LIMIT ?1 OFFSET ?2').bind(limit, offset).all(),
      env.DB.prepare('SELECT COUNT(*) AS total FROM invoices').first(),
      env.DB.prepare('SELECT id FROM invoice_deletions ORDER BY deleted_at DESC').all(),
    ])
    const invoices = (result.results || []).flatMap((row) => {
      try {
        const record = JSON.parse(row.invoice_json)
        return [{ ...record, source: row.source, status: row.status, createdAt: row.created_at, updatedAt: row.updated_at }]
      } catch { return [] }
    })
    const deletedIds = (deletionRows.results || []).map((row) => row.id)
    return jsonResponse({ ok: true, invoices, deletedIds, count: Number(countRow?.total || 0), limit, offset })
  } catch (error) {
    console.error('Admin invoice archive read failed:', error)
    return jsonResponse({ ok: false, message: 'بارگذاری بایگانی فاکتورها ناموفق بود.' }, 500)
  }
}

export async function onRequestPost({ request, env }) {
  if (!isSameOrigin(request)) return jsonResponse({ ok: false, message: 'مبدأ درخواست معتبر نیست.' }, 403)
  const auth = await requireAdmin(request, env)
  if (auth.error) return auth.error
  const parsed = await readJsonBody(request, MAX_BODY_BYTES)
  if (!parsed.ok) return jsonResponse({ ok: false, message: parsed.message }, 400)
  const source = ['website', 'laptop', 'personal-app'].includes(parsed.data.source) ? parsed.data.source : ''
  if (!source) return jsonResponse({ ok: false, message: 'مبدأ فاکتور معتبر نیست.' }, 400)
  const requestedStatus = parsed.data.invoice?.status === 'submitted' && source === 'website' ? 'submitted' : 'issued'
  const record = safeRecord(parsed.data.invoice, source, requestedStatus)
  if (!record) return jsonResponse({ ok: false, message: 'اطلاعات فاکتور معتبر نیست.' }, 400)
  try {
    await ensureInvoiceTables(env.DB)
    const deleted = await env.DB.prepare('SELECT id FROM invoice_deletions WHERE id = ?1 LIMIT 1').bind(record.id).first()
    if (deleted) return jsonResponse({ ok: false, message: 'این فاکتور قبلاً حذف شده و از بایگانی قابل بازیابی نیست.' }, 409)
    await saveRecord(env.DB, record, source, requestedStatus)
    const confirmed = await env.DB.prepare('SELECT id FROM invoices WHERE id = ?1 LIMIT 1').bind(record.id).first()
    if (!confirmed) return jsonResponse({ ok: false, message: 'این فاکتور هم‌زمان حذف شده است و دوباره ذخیره نشد.' }, 409)
    await recordAdminActivity(env.DB, auth.user, 'invoice_saved', {
      invoiceNo: record.invoiceNo,
      source,
      status: requestedStatus,
      total: record.total,
    })
    return jsonResponse({ ok: true, invoice: record })
  } catch (error) {
    console.error('Admin invoice save failed:', error)
    return jsonResponse({ ok: false, message: 'ذخیره فاکتور در بایگانی مشترک انجام نشد.' }, 500)
  }
}

export async function onRequestPut({ request, env }) {
  if (!isSameOrigin(request)) return jsonResponse({ ok: false, message: 'مبدأ درخواست معتبر نیست.' }, 403)
  const auth = await requireAdmin(request, env)
  if (auth.error) return auth.error
  const parsed = await readJsonBody(request, 4096)
  if (!parsed.ok) return jsonResponse({ ok: false, message: parsed.message }, 400)
  const id = String(parsed.data.id || '').trim().slice(0, 100)
  const amount = Math.round(Number(parsed.data.amount))
  const note = String(parsed.data.note || '').trim().slice(0, 500)
  if (!id || !Number.isSafeInteger(amount) || amount <= 0 || amount > MAX_TOTAL) {
    return jsonResponse({ ok: false, message: 'مبلغ یا شناسه پرداخت معتبر نیست.' }, 400)
  }
  try {
    await ensureInvoiceTables(env.DB)
    const row = await env.DB.prepare('SELECT invoice_json FROM invoices WHERE id = ?1 LIMIT 1').bind(id).first()
    if (!row) return jsonResponse({ ok: false, message: 'فاکتور پیدا نشد.' }, 404)
    const invoice = JSON.parse(row.invoice_json)
    invoice.payments = Array.isArray(invoice.payments) ? invoice.payments : []
    const received = invoice.payments.reduce((sum, payment) => sum + Number(payment.amount || 0), 0)
    const balance = Number(invoice.total || 0) - received
    if (amount > balance || balance <= 0) return jsonResponse({ ok: false, message: 'مبلغ پرداخت نباید از مانده فاکتور بیشتر باشد.' }, 400)
    invoice.payments.push({ id: crypto.randomUUID(), amount, date: new Date().toISOString(), note })
    await saveRecord(env.DB, invoice, invoice.source || 'personal-app', invoice.status || 'issued')
    await recordAdminActivity(env.DB, auth.user, 'invoice_payment_recorded', {
      invoiceNo: invoice.invoiceNo,
      amount,
      remainingBalance: balance - amount,
    })
    return jsonResponse({ ok: true, invoice })
  } catch (error) {
    console.error('Invoice payment save failed:', error)
    return jsonResponse({ ok: false, message: 'ثبت دریافت وجه انجام نشد.' }, 500)
  }
}


export async function onRequestDelete({ request, env }) {
  if (!isSameOrigin(request)) return jsonResponse({ ok: false, message: 'مبدأ درخواست معتبر نیست.' }, 403)
  const auth = await requireAdmin(request, env)
  if (auth.error) return auth.error
  const parsed = await readJsonBody(request, 4096)
  if (!parsed.ok) return jsonResponse({ ok: false, message: parsed.message }, 400)
  const id = String(parsed.data.id || '').trim().slice(0, 100)
  if (!id) return jsonResponse({ ok: false, message: 'شناسه فاکتور معتبر نیست.' }, 400)

  try {
    await ensureInvoiceTables(env.DB)
    const existing = await env.DB.prepare('SELECT invoice_no FROM invoices WHERE id = ?1 LIMIT 1').bind(id).first()
    const previousDeletion = await env.DB.prepare('SELECT id FROM invoice_deletions WHERE id = ?1 LIMIT 1').bind(id).first()
    if (!existing && previousDeletion) return jsonResponse({ ok: true, id, alreadyDeleted: true })
    const deletedAt = new Date().toISOString()
    await env.DB.batch([
      env.DB.prepare('INSERT INTO invoice_deletions (id, deleted_at) VALUES (?1, ?2) ON CONFLICT(id) DO UPDATE SET deleted_at = excluded.deleted_at').bind(id, deletedAt),
      env.DB.prepare('DELETE FROM invoices WHERE id = ?1').bind(id),
    ])
    await recordAdminActivity(env.DB, auth.user, 'invoice_deleted', {
      invoiceNo: existing?.invoice_no || '',
      invoiceId: id,
    })
    return jsonResponse({ ok: true, id, deletedAt })
  } catch (error) {
    console.error('Admin invoice delete failed:', error)
    return jsonResponse({ ok: false, message: 'حذف فاکتور از بایگانی مشترک انجام نشد.' }, 500)
  }
}
