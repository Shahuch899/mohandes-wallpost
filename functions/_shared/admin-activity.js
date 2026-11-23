export async function ensureAdminActivityTable(db) {
  await db.prepare(`CREATE TABLE IF NOT EXISTS admin_activity_logs (
    id TEXT PRIMARY KEY,
    actor_email TEXT NOT NULL DEFAULT '',
    action TEXT NOT NULL,
    details_json TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL
  )`).run()
  await db.prepare('CREATE INDEX IF NOT EXISTS idx_admin_activity_created_at ON admin_activity_logs(created_at DESC)').run()
}

export async function recordAdminActivity(db, user, action, details = {}) {
  try {
    await ensureAdminActivityTable(db)
    const safeDetails = details && typeof details === 'object' && !Array.isArray(details) ? details : {}
    await db.prepare('INSERT INTO admin_activity_logs (id, actor_email, action, details_json, created_at) VALUES (?1, ?2, ?3, ?4, ?5)')
      .bind(crypto.randomUUID(), String(user?.email || '').slice(0, 254), String(action || 'admin_action').slice(0, 80), JSON.stringify(safeDetails).slice(0, 3000), new Date().toISOString()).run()
  } catch (error) {
    // Audit logging must never block the underlying invoice or pricing operation.
    console.error('Admin activity log write failed:', error)
  }
}
