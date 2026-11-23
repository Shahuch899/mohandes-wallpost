export const ORDER_STATUSES = {
  new: 'جدید',
  reviewing: 'در حال بررسی',
  confirmed: 'تأیید شده',
  preparing: 'در حال آماده‌سازی',
  completed: 'تکمیل‌شده',
  cancelled: 'لغوشده',
}

export async function ensureOrdersTable(db) {
  await db.prepare(`CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY,
    invoice_id TEXT NOT NULL UNIQUE,
    invoice_no TEXT NOT NULL,
    buyer_name TEXT NOT NULL DEFAULT '',
    buyer_phone TEXT NOT NULL DEFAULT '',
    buyer_address TEXT NOT NULL DEFAULT '',
    total_toman INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'new',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`).run()
  await db.prepare('CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at DESC)').run()
}

export async function syncWebsiteInvoiceOrders(db) {
  await db.prepare(`CREATE TABLE IF NOT EXISTS invoices (
    id TEXT PRIMARY KEY, invoice_no TEXT NOT NULL, source TEXT NOT NULL, status TEXT NOT NULL,
    buyer_name TEXT NOT NULL DEFAULT '', buyer_phone TEXT NOT NULL DEFAULT '', buyer_address TEXT NOT NULL DEFAULT '',
    total_toman INTEGER NOT NULL DEFAULT 0, invoice_json TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
  )`).run()
  await ensureOrdersTable(db)
  await db.prepare(`INSERT OR IGNORE INTO orders
    (id, invoice_id, invoice_no, buyer_name, buyer_phone, buyer_address, total_toman, status, created_at, updated_at)
    SELECT lower(hex(randomblob(16))), id, invoice_no, buyer_name, buyer_phone, buyer_address,
      total_toman, 'new', created_at, updated_at
    FROM invoices WHERE source = 'website' AND status = 'submitted'`).run()
}
