import { checkSiteEventRateLimit, hasDatabase, isSameOrigin, jsonResponse, readJsonBody, normalizeIranianMobile } from '../_shared/auth.js'

const MAX_BODY_BYTES = 30000
const MAX_TOTAL = 1000000000000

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
}

export async function onRequestPost({ request, env }) {
  if (!isSameOrigin(request)) return jsonResponse({ ok: false, message: 'مبدأ درخواست معتبر نیست.' }, 403)
  if (!hasDatabase(env)) return jsonResponse({ ok: false, message: 'ثبت درخواست در حال حاضر در دسترس نیست.' }, 503)
  if (!await checkSiteEventRateLimit(env.DB, request)) {
    return jsonResponse({ ok: false, code: 'REQUEST_RATE_LIMIT', message: 'تعداد درخواست‌ها بیش از حد مجاز است؛ کمی بعد دوباره تلاش کنید.' }, 429)
  }

  const parsed = await readJsonBody(request, MAX_BODY_BYTES)
  if (!parsed.ok) return jsonResponse({ ok: false, message: parsed.message }, 400)
  const data = parsed.data
  const invoiceNo = String(data.invoiceNo || '').trim().slice(0, 80)
  const buyerName = String(data.buyerName || '').trim().slice(0, 120)
  const buyerPhone = normalizeIranianMobile(data.buyerPhone).slice(0, 40)
  const buyerAddress = String(data.buyerAddress || '').trim().slice(0, 300)
  const buyerNotes = String(data.buyerNotes || '').trim().slice(0, 1500)
  const total = Math.round(Number(data.total))
  const items = Array.isArray(data.items) ? data.items.slice(0, 100) : []

  if (!invoiceNo || buyerName.length < 2 || buyerPhone.length < 7 || buyerPhone.length > 20) {
    return jsonResponse({ ok: false, message: 'برای ثبت درخواست، نام خریدار و شماره تماس معتبر را وارد کنید.' }, 400)
  }
  if (!items.length || !Number.isSafeInteger(total) || total <= 0 || total > MAX_TOTAL) {
    return jsonResponse({ ok: false, message: 'اقلام یا مبلغ پیش‌فاکتور معتبر نیست.' }, 400)
  }
  const cleanItems = items.map((item) => ({
    id: String(item.id || '').slice(0, 80),
    name: String(item.name || '').slice(0, 160),
    dimensions: String(item.dimensions || '').slice(0, 160),
    unit: String(item.unit || 'عدد').slice(0, 24),
    quantity: Math.max(0, Math.min(999, Number(item.quantity) || 0)),
    unitPrice: Math.max(0, Math.round(Number(item.priceToman) || 0)),
    basePrice: Math.max(0, Math.round(Number(item.basePriceToman ?? item.priceToman) || 0)),
    rustPrice: Math.max(0, Math.round(Number(item.priceTomanWithAntiRust ?? item.priceToman) || 0)),
    discount: Math.max(0, Math.round(Number(item.discountToman) || 0)),
    lineTotal: Math.max(0, Math.round(Number(item.payableToman) || 0)),
  }))
  if (cleanItems.some((item) => !item.id || !item.name || item.quantity <= 0)) {
    return jsonResponse({ ok: false, message: 'جزئیات یکی از اقلام پیش‌فاکتور معتبر نیست.' }, 400)
  }

  const id = String(data.id || '').trim().slice(0, 100) || `website-${crypto.randomUUID()}`
  const createdAt = new Date().toISOString()
  const invoice = {
    id, invoiceNo, date: createdAt, buyerName, buyerPhone, buyerAddress, buyerNotes,
    antiRust: data.antiRust === true,
    vat: data.vat === true,
    items: cleanItems,
    selected: Object.fromEntries(cleanItems.map((item) => [item.id, { quantity: item.quantity, basePrice: item.basePrice, rustPrice: item.rustPrice, discount: item.discount }])),
    subtotal: Math.max(0, Math.round(Number(data.subtotal) || 0)),
    discountTotal: Math.max(0, Math.round(Number(data.discountTotal) || 0)),
    vatAmount: Math.max(0, Math.round(Number(data.vatAmount) || 0)),
    total,
    source: 'website',
    status: 'submitted',
    payments: [],
  }

  try {
    await ensureInvoiceTables(env.DB)
    await env.DB.prepare(`INSERT INTO invoices
      (id, invoice_no, source, status, buyer_name, buyer_phone, buyer_address, total_toman, invoice_json, created_at, updated_at)
      VALUES (?1, ?2, 'website', 'submitted', ?3, ?4, ?5, ?6, ?7, ?8, ?8)
      ON CONFLICT(id) DO UPDATE SET
        invoice_no = excluded.invoice_no,
        buyer_name = excluded.buyer_name,
        buyer_phone = excluded.buyer_phone,
        buyer_address = excluded.buyer_address,
        total_toman = excluded.total_toman,
        invoice_json = excluded.invoice_json,
        updated_at = excluded.updated_at
      WHERE invoices.source = 'website'`)
      .bind(id, invoiceNo, buyerName, buyerPhone, buyerAddress, total, JSON.stringify(invoice), createdAt).run()
    return jsonResponse({
      ok: true,
      requestId: id,
      message: 'درخواست شما ثبت شد و برای بررسی در بایگانی مهندس وال‌پست قرار گرفت.',
    }, 201)
  } catch (error) {
    console.error('Website invoice request save failed:', error)
    return jsonResponse({ ok: false, message: 'ثبت درخواست انجام نشد. لطفاً دوباره تلاش کنید.' }, 500)
  }
}
