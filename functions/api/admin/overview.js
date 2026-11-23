import {
  currentUser,
  hasDatabase,
  jsonResponse,
} from '../../_shared/auth.js'

export async function onRequestGet({ request, env }) {
  if (!hasDatabase(env)) {
    return jsonResponse({ ok: false, message: 'اتصال پایگاه داده در دسترس نیست.' }, 500)
  }

  const user = await currentUser(request, env)
  if (!user) {
    return jsonResponse({ ok: false, message: 'برای دسترسی به پنل مدیریت وارد حساب کاربری شوید.' }, 401)
  }
  if (user.role !== 'admin') {
    return jsonResponse({ ok: false, message: 'دسترسی مدیر اصلی برای این حساب فعال نیست.' }, 403)
  }

  try {
    await env.DB.prepare(`CREATE TABLE IF NOT EXISTS invoices (id TEXT PRIMARY KEY, invoice_no TEXT NOT NULL, source TEXT NOT NULL, status TEXT NOT NULL, buyer_name TEXT NOT NULL DEFAULT '', buyer_phone TEXT NOT NULL DEFAULT '', buyer_address TEXT NOT NULL DEFAULT '', total_toman INTEGER NOT NULL DEFAULT 0, invoice_json TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)`).run()
    const now = new Date().toISOString()
    const stats = await env.DB.prepare(
      `SELECT
        (SELECT COUNT(*) FROM users) AS total_users,
        (SELECT COUNT(*) FROM projects) AS total_projects,
        (SELECT COUNT(*) FROM sessions WHERE expires_at > ?1) AS active_sessions,
        (SELECT COUNT(*) FROM invoices) AS total_invoices`
    ).bind(now).first()

    const recent = await env.DB.prepare(
      `SELECT
        p.id,
        p.name,
        p.city,
        p.building_type,
        p.floors,
        p.created_at,
        u.email AS owner_email
       FROM projects p
       LEFT JOIN users u ON u.id = p.owner_id
       ORDER BY p.created_at DESC
       LIMIT 10`
    ).all()

    return jsonResponse({
      ok: true,
      generatedAt: now,
      stats: {
        totalUsers: Number(stats?.total_users || 0),
        totalProjects: Number(stats?.total_projects || 0),
        activeSessions: Number(stats?.active_sessions || 0),
        totalInvoices: Number(stats?.total_invoices || 0),
      },
      recentProjects: (recent.results || []).map((row) => ({
        id: row.id,
        name: row.name,
        city: row.city || '',
        buildingType: row.building_type || '',
        floors: Number(row.floors || 0),
        createdAt: row.created_at || '',
        ownerEmail: row.owner_email || '',
      })),
      unavailableModules: [],
      notice: 'آمار کاربران، پروژه‌ها، نشست‌ها و فاکتورها از پایگاه داده D1 خوانده می‌شود. گزارش مالی از بایگانی فاکتورها و تاریخچه فعالیت از رویدادهای مدیریتی ثبت‌شده تهیه می‌شود. سفارش‌های ثبت‌شده از سایت نیز در ماژول مدیریت سفارش‌ها پیگیری می‌شوند.',
    })
  } catch (error) {
    console.error('Admin overview failed:', error)
    return jsonResponse({ ok: false, message: 'دریافت اطلاعات پنل مدیریت ناموفق بود.' }, 500)
  }
}
