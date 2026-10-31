import { useEffect, useState } from 'react'
import { fetchWithTimeout } from './config/fetch.js'
import './AdminDashboard.css'

function fa(value) {
  return Number(value || 0).toLocaleString('fa-IR')
}

function persianDate(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
    year: 'numeric', month: 'short', day: 'numeric',
  }).format(date)
}

const unavailableLabels = {
  orders: 'سفارش‌ها',
  invoices: 'فاکتورها',
  financialReports: 'گزارش مالی',
  activityLogs: 'تاریخچه فعالیت',
}

export default function AdminDashboard() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  async function loadOverview() {
    setLoading(true)
    setError('')
    try {
      const response = await fetchWithTimeout('/api/admin/overview', {
        credentials: 'same-origin',
        cache: 'no-store',
      })
      const payload = await response.json().catch(() => ({}))
      if (!response.ok || !payload.ok) {
        throw new Error(payload.message || 'دریافت اطلاعات پنل مدیریت ناموفق بود.')
      }
      setData(payload)
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'خطای نامشخص در دریافت اطلاعات')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { loadOverview() }, [])

  return (
    <section className="mw-admin-dashboard" dir="rtl">
      <header className="mw-admin-heading">
        <div>
          <span className="mw-admin-kicker">مدیریت اصلی</span>
          <h2>پنل مدیریت مهندس وال‌پست</h2>
          <p>اطلاعات این صفحه مستقیماً از پایگاه داده موجود خوانده می‌شوند.</p>
        </div>
        <button type="button" className="mw-admin-refresh" onClick={loadOverview} disabled={loading}>
          {loading ? 'در حال دریافت…' : 'به‌روزرسانی آمار'}
        </button>
      </header>

      {error && <div className="mw-admin-error" role="alert">{error}</div>}

      {loading && !data ? (
        <div className="mw-admin-state">در حال دریافت آمار واقعی از D1…</div>
      ) : data ? (
        <>
          <div className="mw-admin-stats">
            <article><span>کل کاربران</span><strong>{fa(data.stats.totalUsers)}</strong><small>تعداد رکوردهای جدول users</small></article>
            <article><span>کل پروژه‌ها</span><strong>{fa(data.stats.totalProjects)}</strong><small>پروژه‌های ثبت‌شده در D1</small></article>
            <article><span>نشست‌های فعال</span><strong>{fa(data.stats.activeSessions)}</strong><small>نشست‌های دارای زمان انقضای معتبر</small></article>
          </div>

          <section className="mw-admin-panel">
            <div className="mw-admin-panel-heading">
              <div>
                <h3>آخرین پروژه‌های ثبت‌شده</h3>
                <p>۱۰ رکورد اخیر از جدول پروژه‌ها</p>
              </div>
              <span>{fa(data.recentProjects.length)} رکورد</span>
            </div>
            {data.recentProjects.length === 0 ? (
              <div className="mw-admin-state">هنوز پروژه‌ای در D1 ثبت نشده است.</div>
            ) : (
              <div className="mw-admin-table-wrap">
                <table>
                  <thead><tr><th>نام پروژه</th><th>شهر</th><th>نوع</th><th>طبقات</th><th>ایمیل مالک</th><th>تاریخ ثبت</th></tr></thead>
                  <tbody>
                    {data.recentProjects.map((project) => (
                      <tr key={project.id}>
                        <td><strong>{project.name}</strong></td>
                        <td>{project.city || '—'}</td>
                        <td>{project.buildingType || '—'}</td>
                        <td>{fa(project.floors)}</td>
                        <td dir="ltr">{project.ownerEmail || '—'}</td>
                        <td>{persianDate(project.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="mw-admin-panel">
            <div className="mw-admin-panel-heading">
              <div>
                <h3>ماژول‌های تجاری متصل‌نشده</h3>
                <p>این بخش‌ها تا وجود داده و API واقعی، آمار ساختگی نشان نمی‌دهند.</p>
              </div>
            </div>
            <div className="mw-admin-unavailable">
              {(data.unavailableModules || []).map((key) => (
                <span key={key}>{unavailableLabels[key] || key} · متصل نشده</span>
              ))}
            </div>
          </section>

          <p className="mw-admin-notice">{data.notice}</p>
          <small className="mw-admin-updated">آخرین دریافت: {persianDate(data.generatedAt)}</small>
        </>
      ) : null}
    </section>
  )
}
