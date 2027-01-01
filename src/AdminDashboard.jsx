import { useEffect, useState } from 'react'
import { formatFaNumber } from './utils/formatFaNumber.js'
import AdminPhotos from './AdminPhotos.jsx'
import './AdminDashboard.css'

function fa(value) {
  return formatFaNumber(Number(value || 0))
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
  const [pricing, setPricing] = useState(null)
  const [marketPrice, setMarketPrice] = useState(0)
  const [pricingProducts, setPricingProducts] = useState([])
  const [pricingLoading, setPricingLoading] = useState(true)
  const [pricingSaving, setPricingSaving] = useState(false)
  const [pricingError, setPricingError] = useState('')
  const [pricingSaved, setPricingSaved] = useState('')
  const [pricingHistory, setPricingHistory] = useState([])
  const [historyRestoring, setHistoryRestoring] = useState('')
  const [invoices, setInvoices] = useState([])
  const [invoicesLoading, setInvoicesLoading] = useState(true)
  const [invoicesError, setInvoicesError] = useState('')
  const [invoiceSearch, setInvoiceSearch] = useState('')
  const [siteEvents, setSiteEvents] = useState([])
  const [eventsLoading, setEventsLoading] = useState(true)
  const [eventsError, setEventsError] = useState('')
  const [engineerRequests, setEngineerRequests] = useState([])
  const [engineerRequestsLoading, setEngineerRequestsLoading] = useState(true)
  const [engineerRequestsError, setEngineerRequestsError] = useState('')
  const [engineerRequestSaving, setEngineerRequestSaving] = useState('')
  const [financialReport, setFinancialReport] = useState(null)
  const [financialReportLoading, setFinancialReportLoading] = useState(true)
  const [financialReportError, setFinancialReportError] = useState('')
  const [activityLogs, setActivityLogs] = useState([])
  const [activityLogsLoading, setActivityLogsLoading] = useState(true)
  const [activityLogsError, setActivityLogsError] = useState('')
  const [orders, setOrders] = useState([])
  const [ordersLoading, setOrdersLoading] = useState(true)
  const [ordersError, setOrdersError] = useState('')
  const [orderSaving, setOrderSaving] = useState('')

  async function loadOverview() {
    setLoading(true)
    setError('')
    try {
      const response = await fetch('/api/admin/overview', {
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

  async function loadSiteEvents() {
    setEventsLoading(true)
    setEventsError('')
    try {
      const response = await fetch('/api/admin/events?limit=50', { credentials: 'same-origin', cache: 'no-store' })
      const payload = await response.json().catch(() => ({}))
      if (!response.ok || !payload.ok) throw new Error(payload.message || 'دریافت رویدادهای سایت ناموفق بود.')
      setSiteEvents(Array.isArray(payload.events) ? payload.events : [])
    } catch (requestError) {
      setEventsError(requestError instanceof Error ? requestError.message : 'دریافت رویدادهای سایت ناموفق بود.')
    } finally {
      setEventsLoading(false)
    }
  }

  useEffect(() => { loadSiteEvents() }, [])

  async function loadEngineerRequests() {
    setEngineerRequestsLoading(true)
    setEngineerRequestsError('')
    try {
      const response = await fetch('/api/admin/engineer-requests?limit=50', { credentials: 'same-origin', cache: 'no-store' })
      const payload = await response.json().catch(() => ({}))
      if (!response.ok || !payload.ok) throw new Error(payload.message || 'دریافت درخواست‌های بررسی مهندسی ناموفق بود.')
      setEngineerRequests(Array.isArray(payload.requests) ? payload.requests : [])
    } catch (requestError) {
      setEngineerRequestsError(requestError instanceof Error ? requestError.message : 'دریافت درخواست‌ها ناموفق بود.')
    } finally {
      setEngineerRequestsLoading(false)
    }
  }

  useEffect(() => { loadEngineerRequests() }, [])

  async function updateEngineerRequestStatus(requestId, status) {
    setEngineerRequestSaving(requestId)
    setEngineerRequestsError('')
    try {
      const response = await fetch('/api/admin/engineer-requests', {
        method: 'PUT', credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: requestId, status }),
      })
      const payload = await response.json().catch(() => ({}))
      if (!response.ok || !payload.ok) throw new Error(payload.message || 'تغییر وضعیت درخواست ناموفق بود.')
      setEngineerRequests((current) => current.map((item) => item.id === requestId ? { ...item, status, statusLabel: payload.statusLabel, updatedAt: payload.updatedAt } : item))
      loadActivityLogs()
    } catch (requestError) {
      setEngineerRequestsError(requestError instanceof Error ? requestError.message : 'تغییر وضعیت درخواست ناموفق بود.')
      await loadEngineerRequests()
    } finally {
      setEngineerRequestSaving('')
    }
  }


  async function loadFinancialReport() {
    setFinancialReportLoading(true)
    setFinancialReportError('')
    try {
      const response = await fetch('/api/admin/financial-report', { credentials: 'same-origin', cache: 'no-store' })
      const payload = await response.json().catch(() => ({}))
      if (!response.ok || !payload.ok) throw new Error(payload.message || 'دریافت گزارش مالی ناموفق بود.')
      setFinancialReport(payload)
    } catch (requestError) {
      setFinancialReportError(requestError instanceof Error ? requestError.message : 'دریافت گزارش مالی ناموفق بود.')
    } finally {
      setFinancialReportLoading(false)
    }
  }

  useEffect(() => { loadFinancialReport() }, [])

  async function loadActivityLogs() {
    setActivityLogsLoading(true)
    setActivityLogsError('')
    try {
      const response = await fetch('/api/admin/activity-logs?limit=50', { credentials: 'same-origin', cache: 'no-store' })
      const payload = await response.json().catch(() => ({}))
      if (!response.ok || !payload.ok) throw new Error(payload.message || 'دریافت تاریخچه فعالیت ناموفق بود.')
      setActivityLogs(Array.isArray(payload.logs) ? payload.logs : [])
    } catch (requestError) {
      setActivityLogsError(requestError instanceof Error ? requestError.message : 'دریافت تاریخچه فعالیت ناموفق بود.')
    } finally {
      setActivityLogsLoading(false)
    }
  }

  useEffect(() => { loadActivityLogs() }, [])

  async function loadOrders() {
    setOrdersLoading(true)
    setOrdersError('')
    try {
      const response = await fetch('/api/admin/orders?limit=100', { credentials: 'same-origin', cache: 'no-store' })
      const payload = await response.json().catch(() => ({}))
      if (!response.ok || !payload.ok) throw new Error(payload.message || 'دریافت سفارش‌ها ناموفق بود.')
      setOrders(Array.isArray(payload.orders) ? payload.orders : [])
    } catch (requestError) {
      setOrdersError(requestError instanceof Error ? requestError.message : 'دریافت سفارش‌ها ناموفق بود.')
    } finally {
      setOrdersLoading(false)
    }
  }

  async function updateOrderStatus(orderId, status) {
    setOrderSaving(orderId)
    setOrdersError('')
    try {
      const response = await fetch('/api/admin/orders', {
        method: 'PUT', credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: orderId, status }),
      })
      const payload = await response.json().catch(() => ({}))
      if (!response.ok || !payload.ok) throw new Error(payload.message || 'به‌روزرسانی وضعیت سفارش ناموفق بود.')
      setOrders((current) => current.map((order) => order.id === orderId ? { ...order, status, statusLabel: payload.statusLabel, updatedAt: payload.updatedAt } : order))
    } catch (requestError) {
      setOrdersError(requestError instanceof Error ? requestError.message : 'به‌روزرسانی سفارش ناموفق بود.')
      await loadOrders()
    } finally {
      setOrderSaving('')
    }
  }

  useEffect(() => { loadOrders() }, [])

  async function loadInvoices() {
    setInvoicesLoading(true)
    setInvoicesError('')
    try {
      const firstResponse = await fetch('/api/admin/invoices?limit=500&offset=0', { credentials: 'same-origin', cache: 'no-store' })
      const firstPage = await firstResponse.json().catch(() => ({}))
      if (!firstResponse.ok || !firstPage.ok) throw new Error(firstPage.message || 'دریافت بایگانی فاکتورها ناموفق بود.')
      const allInvoices = Array.isArray(firstPage.invoices) ? [...firstPage.invoices] : []
      const total = Number(firstPage.count || allInvoices.length)
      for (let offset = allInvoices.length; offset < total; offset += 500) {
        const response = await fetch(`/api/admin/invoices?limit=500&offset=${offset}`, { credentials: 'same-origin', cache: 'no-store' })
        const page = await response.json().catch(() => ({}))
        if (!response.ok || !page.ok) throw new Error(page.message || 'دریافت ادامه بایگانی ناموفق بود.')
        if (!Array.isArray(page.invoices) || page.invoices.length === 0) break
        allInvoices.push(...page.invoices)
      }
      setInvoices(allInvoices)
    } catch (requestError) {
      setInvoicesError(requestError instanceof Error ? requestError.message : 'دریافت بایگانی ناموفق بود.')
    } finally {
      setInvoicesLoading(false)
    }
  }

  async function recordInvoicePayment(invoice) {
    const received = (invoice.payments || []).reduce((sum, payment) => sum + Number(payment.amount || 0), 0)
    const balance = Number(invoice.total || 0) - received
    const raw = window.prompt(`مبلغ دریافتی به تومان را وارد کنید. مانده فعلی: ${fa(balance)} تومان`)
    if (raw == null) return
    const amount = Math.floor(Number(String(raw).replace(/[٬،, ]/g, '').replace(/[۰-۹]/g, (digit) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)))))
    if (!Number.isSafeInteger(amount) || amount <= 0) {
      window.alert('مبلغ باید عددی بیشتر از صفر باشد.')
      return
    }
    const note = window.prompt('توضیح پرداخت (اختیاری):', '') || ''
    try {
      const response = await fetch('/api/admin/invoices', {
        method: 'PUT', credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: invoice.id, amount, note }),
      })
      const payload = await response.json().catch(() => ({}))
      if (!response.ok || !payload.ok) throw new Error(payload.message || 'ثبت دریافت وجه ناموفق بود.')
      await loadInvoices()
    } catch (requestError) {
      window.alert(requestError instanceof Error ? requestError.message : 'ثبت دریافت وجه ناموفق بود.')
    }
  }

  useEffect(() => { loadInvoices() }, [])

  useEffect(() => {
    let active = true
    Promise.all([
      fetch('/api/admin/pricing', { credentials: 'same-origin', cache: 'no-store' }).then(async (r) => {
        const p = await r.json().catch(() => ({}))
        if (!r.ok || !p.ok) throw new Error(p.message || 'تنظیمات قیمت بارگذاری نشد.')
        return p
      }),
      fetch('/api/products', { cache: 'no-store' }).then(async (r) => {
        const p = await r.json().catch(() => ({}))
        if (!r.ok || !p.ok) throw new Error('فهرست محصولات بارگذاری نشد.')
        return p
      }),
    ]).then(([settings, catalog]) => {
      if (!active) return
      setPricing(settings.settings)
      setPricingHistory(Array.isArray(settings.history) ? settings.history : [])
      setMarketPrice(settings.marketPricePerKg || 0)
      setPricingProducts(catalog.products.filter((item) => Number.isFinite(item.priceToman)))
      setPricingError('')
    }).catch((e) => {
      if (active) setPricingError(e.message || 'خطا در دریافت تنظیمات قیمت')
    }).finally(() => { if (active) setPricingLoading(false) })
    return () => { active = false }
  }, [])

  function changePricing(key, value) {
    setPricing((current) => ({ ...current, [key]: value }))
    setPricingSaved('')
  }

  function changeProductOverride(productId, key, value) {
    setPricing((current) => ({
      ...current,
      productOverrides: {
        ...current.productOverrides,
        [productId]: { ...(current.productOverrides?.[productId] || {}), [key]: value },
      },
    }))
    setPricingSaved('')
  }

  async function savePricing() {
    if (!pricing) return
    setPricingSaving(true)
    setPricingError('')
    setPricingSaved('')
    try {
      const response = await fetch('/api/admin/pricing', {
        method: 'PUT', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ settings: pricing }),
      })
      const result = await response.json().catch(() => ({}))
      if (!response.ok || !result.ok) throw new Error(result.message || 'ذخیره تنظیمات ناموفق بود.')
      setPricing(result.settings)
      setPricingHistory(Array.isArray(result.history) ? result.history : [])
      setPricingSaved('تنظیمات ذخیره شد؛ نسخه قبلی در تاریخچه قابل بازیابی است.')
    } catch (e) {
      setPricingError(e.message || 'ذخیره تنظیمات ناموفق بود.')
    } finally {
      setPricingSaving(false)
    }
  }

  function clearProductOverrides() {
    setPricing((current) => ({ ...current, productOverrides: {} }))
    setPricingSaved('')
  }

  async function restorePricingHistory(entry) {
    const label = entry?.changedAt ? persianDate(entry.changedAt) : 'نسخه انتخاب‌شده'
    if (!entry?.id || !window.confirm(`قیمت‌گذاری مربوط به ${label} بازیابی شود؟ تنظیمات فعلی نیز در تاریخچه حفظ خواهد شد.`)) return
    setHistoryRestoring(entry.id)
    setPricingError('')
    setPricingSaved('')
    try {
      const response = await fetch('/api/admin/pricing', {
        method: 'POST', credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ historyId: entry.id }),
      })
      const result = await response.json().catch(() => ({}))
      if (!response.ok || !result.ok) throw new Error(result.message || 'بازیابی نسخه ناموفق بود.')
      setPricing(result.settings)
      setPricingHistory(Array.isArray(result.history) ? result.history : [])
      setPricingSaved(result.message || 'نسخه انتخاب‌شده بازیابی شد.')
    } catch (e) {
      setPricingError(e.message || 'بازیابی نسخه ناموفق بود.')
    } finally {
      setHistoryRestoring('')
    }
  }

  const customerLedger = Object.values(invoices.reduce((groups, invoice) => {
    const key = String(invoice.buyerPhone || invoice.buyerName || 'بدون‌نام').replace(/\s/g, '').toLowerCase()
    if (!groups[key]) groups[key] = { name: invoice.buyerName || 'مشتری بدون نام', phone: invoice.buyerPhone || '', sales: 0, paid: 0, count: 0 }
    groups[key].sales += Number(invoice.total || 0)
    groups[key].paid += (invoice.payments || []).reduce((sum, payment) => sum + Number(payment.amount || 0), 0)
    groups[key].count += 1
    if (!groups[key].phone && invoice.buyerPhone) groups[key].phone = invoice.buyerPhone
    return groups
  }, {})).sort((a, b) => (b.sales - b.paid) - (a.sales - a.paid))

  return (
    <section className="mw-admin-dashboard" dir="rtl">
      <header className="mw-admin-heading">
        <div>
          <span className="mw-admin-kicker">مدیریت اصلی</span>
          <h2>پنل مدیریت ShahoCo</h2>
          <p>اطلاعات این صفحه مستقیماً از پایگاه داده موجود خوانده می‌شوند.</p>
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button type="button" className="mw-admin-refresh" onClick={loadOverview} disabled={loading}>
            {loading ? 'در حال دریافت…' : 'به‌روزرسانی آمار'}
          </button>
          <button type="button" className="mw-admin-refresh" onClick={async () => {
            if (!window.confirm('از حساب مدیر در تمام دستگاه‌ها خارج می‌شوید. ادامه می‌دهید؟')) return
            try {
              const response = await fetch('/api/auth/logout-all', {
                method: 'POST', credentials: 'same-origin', cache: 'no-store',
                headers: { 'Content-Type': 'application/json' }, body: '{}',
              })
              const payload = await response.json().catch(() => ({}))
              if (!response.ok || !payload.ok) throw new Error(payload.message || 'خروج از همه دستگاه‌ها انجام نشد.')
              window.location.replace('/admin')
            } catch (error) {
              window.alert(error instanceof Error ? error.message : 'ارتباط با سرور برقرار نشد.')
            }
          }}>خروج از همه دستگاه‌ها</button>
        </div>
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
            <article><span>کل فاکتورها</span><strong>{fa(invoices.length || data.stats.totalInvoices || 0)}</strong><small>بایگانی مشترک گوشی، سایت و لپ‌تاپ</small></article>
          </div>
          <div id="admin-wallpost" style={{ border: '2px solid #e2bf43', borderRadius: 14, padding: 10, margin: '18px 0' }}>
            <h2>بخش وال‌پست: فاکتورها و قیمت‌ها</h2>
          <section className="mw-admin-panel mw-admin-invoice-archive">
            <div className="mw-admin-panel-heading">
              <div>
                <h3>بایگانی یکپارچه فاکتورها و حساب مشتریان</h3>
                <p>فاکتورهای برنامهٔ شخصی، سایت و لپ‌تاپ؛ فقط در دسترس مدیر اصلی.</p>
              </div>
              <button type="button" className="mw-admin-refresh" onClick={loadInvoices} disabled={invoicesLoading}>{invoicesLoading ? 'در حال دریافت…' : 'به‌روزرسانی بایگانی'}</button>
            </div>
            <div className="mw-admin-invoice-summary">
              <span>فاکتورها <strong>{fa(invoices.length)}</strong></span>
              <span>مجموع مبالغ <strong>{fa(invoices.reduce((sum, invoice) => sum + Number(invoice.total || 0), 0))} تومان</strong></span>
              <span>دریافت‌شده <strong>{fa(invoices.reduce((sum, invoice) => sum + (invoice.payments || []).reduce((paid, payment) => paid + Number(payment.amount || 0), 0), 0))} تومان</strong></span>
            </div>
            <input className="mw-admin-invoice-search" type="search" value={invoiceSearch} onChange={(event) => setInvoiceSearch(event.target.value)} placeholder="جست‌وجوی شماره فاکتور، نام یا تلفن مشتری" aria-label="جست‌وجوی فاکتورها" />
            {invoicesError && <div className="mw-admin-error" role="alert">{invoicesError}</div>}
            {invoicesLoading ? <div className="mw-admin-state">در حال دریافت فاکتورها از پایگاه داده…</div> : (() => {
              const filtered = invoices.filter((invoice) => [invoice.invoiceNo, invoice.buyerName, invoice.buyerPhone].join(' ').toLowerCase().includes(invoiceSearch.trim().toLowerCase()))
              return filtered.length ? (
                <div className="mw-admin-table-wrap">
                  <table className="mw-admin-invoice-table">
                    <thead><tr><th>مبدأ</th><th>وضعیت</th><th>خریدار</th><th>شماره فاکتور</th><th>مبلغ</th><th>دریافتی</th><th>مانده</th><th>تاریخ</th><th>عملیات</th></tr></thead>
                    <tbody>{filtered.map((invoice) => {
                      const paid = (invoice.payments || []).reduce((sum, payment) => sum + Number(payment.amount || 0), 0)
                      const balance = Number(invoice.total || 0) - paid
                      const source = invoice.source === 'website' ? 'سایت' : invoice.source === 'laptop' ? 'لپ‌تاپ' : 'برنامهٔ شخصی'
                      const status = invoice.status === 'submitted' ? 'درخواست ثبت‌شده' : 'فاکتور صادرشده'
                      return <tr key={invoice.id}>
                        <td>{source}</td><td>{status}</td><td><strong>{invoice.buyerName || 'بدون نام'}</strong><small>{invoice.buyerPhone || '—'}</small></td>
                        <td>{invoice.invoiceNo}</td><td>{fa(invoice.total)} تومان</td><td>{fa(paid)} تومان</td><td>{fa(balance)} تومان</td><td>{persianDate(invoice.createdAt || invoice.date)}</td>
                        <td><button type="button" className="mw-admin-restore-button" onClick={() => recordInvoicePayment(invoice)}>ثبت دریافت</button></td>
                      </tr>
                    })}</tbody>
                  </table>
                </div>
              ) : <div className="mw-admin-state">فاکتوری با این مشخصات پیدا نشد.</div>
            })()}
            <div className="mw-admin-customer-ledger">
              <div className="mw-admin-panel-heading"><div><h3>دفتر حساب یکپارچه مشتریان</h3><p>جمع فاکتورهای سایت، برنامه و لپ‌تاپ بر اساس شماره تماس</p></div><span>{fa(customerLedger.length)} مشتری</span></div>
              {customerLedger.length ? (
                <div className="mw-admin-table-wrap">
                  <table><thead><tr><th>مشتری</th><th>شماره تماس</th><th>تعداد فاکتور</th><th>مجموع خرید</th><th>پرداختی</th><th>مانده حساب</th></tr></thead>
                    <tbody>{customerLedger.map((customer) => <tr key={customer.phone || customer.name}>
                      <td><strong>{customer.name}</strong></td><td>{customer.phone || '—'}</td><td>{fa(customer.count)}</td>
                      <td>{fa(customer.sales)} تومان</td><td>{fa(customer.paid)} تومان</td><td>{fa(customer.sales - customer.paid)} تومان</td>
                    </tr>)}</tbody>
                  </table>
                </div>
              ) : <div className="mw-admin-state">پس از ثبت اولین فاکتور، حساب مشتریان در این بخش نمایش داده می‌شود.</div>}
            </div>
          </section>
          <section className="mw-admin-panel mw-admin-pricing-panel">
            <div className="mw-admin-panel-heading">
              <div>
                <h3>مدیریت قیمت‌گذاری</h3>
                <p>تغییر قیمت پایه، درصد تولید و قیمت اختصاصی محصولات بدون انتشار مجدد سایت.</p>
              </div>
              <span>ویژه مدیر</span>
            </div>
            {pricingLoading ? <div className="mw-admin-state">در حال دریافت تنظیمات قیمت…</div> : pricing ? (
              <>
                <div className="mw-admin-price-mode">
                  <label className={pricing.mode === 'market' ? 'is-selected' : ''}>
                    <input type="radio" name="price-mode" checked={pricing.mode === 'market'} onChange={() => changePricing('mode', 'market')} />
                    <span><strong>قیمت بازار</strong><small>میانگین پنج‌روزه منابع قیمت ورق</small></span>
                  </label>
                  <label className={pricing.mode === 'manual' ? 'is-selected' : ''}>
                    <input type="radio" name="price-mode" checked={pricing.mode === 'manual'} onChange={() => changePricing('mode', 'manual')} />
                    <span><strong>قیمت دستی مدیر</strong><small>مستقل از بازار، قیمت پایه را خودت تعیین کن</small></span>
                  </label>
                </div>
                <div className="mw-admin-price-fields">
                  <label><span>قیمت پایه بازار (تومان/کیلو)</span><strong>{fa(marketPrice)}</strong><small>مقدار فعلی بازار؛ خودکار و فقط برای حالت بازار</small></label>
                  <label><span>قیمت پایه دستی (تومان/کیلو)</span><input type="number" min="1000" step="1000" value={pricing.manualBasePricePerKg} onChange={(e) => changePricing('manualBasePricePerKg', e.target.value)} /></label>
                  <label><span>درصد افزایش تولید، هزینه و سود</span><input type="number" min="-100" max="500" step="0.5" value={Number(pricing.markupRate || 0) * 100} onChange={(e) => changePricing('markupRate', Number(e.target.value) / 100)} /><small>مثلاً ۳۵٪ یعنی ضرب قیمت مواد در ۱٫۳۵</small></label>
                  <label><span>درصد پرت ورق</span><input type="number" min="0" max="100" step="0.1" value={Number(pricing.wasteRate || 0) * 100} onChange={(e) => changePricing('wasteRate', Number(e.target.value) / 100)} /></label>
                  <label><span>هزینه ضدزنگ (تومان/کیلو)</span><input type="number" min="0" max="10000000" step="1000" value={pricing.antiRustPerKg} onChange={(e) => changePricing('antiRustPerKg', e.target.value)} /></label>
                  <label><span>درصد هزینه جانبی بهای آهن برای محاسبه سود</span><input type="number" min="0" max="100" step="0.5" value={Number(pricing.costOverheadPercent ?? 10)} onChange={(e) => changePricing('costOverheadPercent', Number(e.target.value))} /><small>مثلاً ۱۰٪ به هزینه وزن آهن × نرخ هر کیلو اضافه می‌شود؛ در فاکتورهای جدید ذخیره می‌شود.</small></label>
                </div>
                <div className="mw-admin-price-preview">
                  <span>قیمت پایه مؤثر هر کیلو</span>
                  <strong>{fa(pricing.mode === 'manual' ? pricing.manualBasePricePerKg : marketPrice)} تومان</strong>
                  <span>با درصد افزایش و پرت فعلی: حدود {fa(Math.round((Number(pricing.mode === 'manual' ? pricing.manualBasePricePerKg : marketPrice) * (1 + Number(pricing.wasteRate || 0)) * (1 + Number(pricing.markupRate || 0)))/1000)*1000)} تومان/کیلو، بدون ضدزنگ و مالیات</span>
                </div>
                <div className="mw-admin-panel-heading mw-admin-product-price-heading">
                  <div><h3>قیمت اختصاصی محصولات</h3><p>قیمت ثابت یا درصد اضافه/کم روی قیمت عمومی. قیمت ثابت خالی یعنی محاسبه عمومی.</p></div>
                  <button type="button" className="mw-admin-refresh" onClick={clearProductOverrides}>حذف همه قیمت‌های اختصاصی</button>
                </div>
                <div className="mw-admin-table-wrap">
                  <table className="mw-admin-product-prices">
                    <thead><tr><th>محصول</th><th>قیمت ثابت (تومان/عدد)</th><th>تغییر درصدی اختصاصی</th></tr></thead>
                    <tbody>{pricingProducts.map((product) => {
                      const override = pricing.productOverrides?.[product.id] || {}
                      return <tr key={product.id}>
                        <td><strong>{product.name}</strong><small>{product.dimensions}</small></td>
                        <td><input type="number" min="0" step="1000" placeholder="خالی = عمومی" value={override.fixedPriceToman ?? ''} onChange={(e) => changeProductOverride(product.id, 'fixedPriceToman', e.target.value === '' ? null : Number(e.target.value))} /></td>
                        <td><input type="number" min="-100" max="500" step="0.5" value={override.markupPercent ?? 0} onChange={(e) => changeProductOverride(product.id, 'markupPercent', Number(e.target.value))} /></td>
                      </tr>
                    })}</tbody>
                  </table>
                </div>
                <section className="mw-admin-history-section" aria-label="تاریخچه تغییرات قیمت">
                  <div className="mw-admin-panel-heading">
                    <div><h3>تاریخچه تغییرات قیمت</h3><p>۲۰ نسخه آخر نگهداری می‌شود. بازیابی یک نسخه، تنظیمات فعلی را نیز برای بازگشت بعدی ثبت می‌کند.</p></div>
                    <span>{fa(pricingHistory.length)} نسخه</span>
                  </div>
                  {pricingHistory.length === 0 ? (
                    <div className="mw-admin-state">هنوز تغییری ثبت نشده است. پس از اولین تغییر قیمت، نسخه قبلی اینجا نمایش داده می‌شود.</div>
                  ) : (
                    <div className="mw-admin-table-wrap">
                      <table className="mw-admin-history-table">
                        <thead><tr><th>تاریخ تغییر</th><th>روش قیمت</th><th>قیمت پایه (تومان/کیلو)</th><th>درصد افزایش</th><th>پرت ورق</th><th>عملیات</th></tr></thead>
                        <tbody>{pricingHistory.map((entry) => {
                          const old = entry.settings || {}
                          return <tr key={entry.id}>
                            <td>{persianDate(entry.changedAt)}<small>{entry.changedBy || 'مدیر'}</small></td>
                            <td>{old.mode === 'manual' ? 'قیمت دستی' : 'قیمت بازار'}{entry.action === 'rollback' ? <small>ثبت‌شده هنگام بازگردانی</small> : null}</td>
                            <td>{fa(entry.basePricePerKg || (old.mode === 'manual' ? old.manualBasePricePerKg : marketPrice))}</td>
                            <td>{fa(Number(old.markupRate || 0) * 100)}٪</td>
                            <td>{fa(Number(old.wasteRate || 0) * 100)}٪</td>
                            <td><button type="button" className="mw-admin-restore-button" onClick={() => restorePricingHistory(entry)} disabled={Boolean(historyRestoring)}>{historyRestoring === entry.id ? 'در حال بازیابی…' : 'بازگردانی این نسخه'}</button></td>
                          </tr>
                        })}</tbody>
                      </table>
                    </div>
                  )}
                </section>
                <div className="mw-admin-pricing-actions">
                  <button type="button" className="mw-admin-refresh" onClick={savePricing} disabled={pricingSaving}>{pricingSaving ? 'در حال ذخیره…' : 'ذخیره و اعمال قیمت‌ها'}</button>
                  <span>مالیات و ضدزنگ در پیش‌فاکتور همچنان گزینه‌های جداگانه هستند.</span>
                </div>
              </>
            ) : <div className="mw-admin-state">تنظیمات قیمت در دسترس نیست.</div>}
            {pricingError && <div className="mw-admin-error" role="alert">{pricingError}</div>}
            {pricingSaved && <div className="mw-admin-pricing-success" role="status">{pricingSaved}</div>}
          </section>
          </div>

          <AdminPhotos />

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
                <h3>رویدادهای ثبت‌شده در سایت</h3>
                <p>آخرین تعامل‌هایی که سایت واقعاً در پایگاه داده ثبت کرده است؛ این فهرست جایگزین گزارش کامل فعالیت مدیر نیست.</p>
              </div>
              <button type="button" className="mw-admin-refresh" onClick={loadSiteEvents} disabled={eventsLoading}>
                {eventsLoading ? 'در حال دریافت…' : 'به‌روزرسانی رویدادها'}
              </button>
            </div>
            {eventsError && <div className="mw-admin-error" role="alert">{eventsError}</div>}
            {eventsLoading ? <div className="mw-admin-state">در حال دریافت رویدادها…</div> : siteEvents.length ? (
              <div className="mw-admin-table-wrap">
                <table>
                  <thead><tr><th>رویداد</th><th>جزئیات</th><th>زمان ثبت</th></tr></thead>
                  <tbody>{siteEvents.map((event) => (
                    <tr key={event.id}>
                      <td><strong>{event.label}</strong></td>
                      <td>{event.properties?.productId || '—'}</td>
                      <td>{persianDate(event.createdAt)}</td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            ) : <div className="mw-admin-state">هنوز رویدادی در سایت ثبت نشده است.</div>}
          </section>

          <section className="mw-admin-panel">
            <div className="mw-admin-panel-heading">
              <div>
                <h3>درخواست‌های «محاسبه توسط مهندس»</h3>
                <p>وضعیت بررسی را از همین‌جا تغییر دهید. برای جلوگیری از هزینه اضافه، فایل نقشه به پیوست ایمیل دفتر ارسال می‌شود؛ اگر ذخیره‌سازی ابری رایگان متصل نباشد، فایل را از پیوست همان ایمیل دریافت کنید.</p>
              </div>
              <div>
                <span>{fa(engineerRequests.length)} مورد</span>
                <button type="button" className="mw-admin-refresh" onClick={loadEngineerRequests} disabled={engineerRequestsLoading}>
                  {engineerRequestsLoading ? 'در حال دریافت…' : 'به‌روزرسانی درخواست‌ها'}
                </button>
              </div>
            </div>
            {engineerRequestsError && <div className="mw-admin-error" role="alert">{engineerRequestsError}</div>}
            {engineerRequestsLoading ? <div className="mw-admin-state">در حال دریافت درخواست‌ها…</div> : engineerRequests.length ? (
              <div className="mw-admin-table-wrap">
                <table>
                  <thead><tr><th>درخواست‌کننده</th><th>تماس</th><th>شهر</th><th>فایل نقشه</th><th>وضعیت ایمیل</th><th>وضعیت بررسی</th><th>توضیحات</th><th>تاریخ ثبت</th></tr></thead>
                  <tbody>{engineerRequests.map((item) => (
                    <tr key={item.id}>
                      <td><strong>{item.name}</strong></td>
                      <td dir="ltr">{item.phone}</td>
                      <td>{item.city}</td>
                      <td><strong>{item.fileName}</strong><small>{fa(Math.round(item.fileSize / 1024))} کیلوبایت</small>{item.fileStored ? <a className="mw-admin-refresh" href={'/api/admin/engineer-requests?download=' + encodeURIComponent(item.id)} target="_blank" rel="noreferrer">دانلود فایل</a> : <small>{item.deliveryStatus === 'sent' ? 'فایل به پیوست ایمیل دفتر ارسال شده؛ از ایمیل دانلود کنید' : item.deliveryStatus === 'failed' ? 'ارسال فایل ناموفق؛ درخواست در سامانه ثبت شده' : 'فایل هنوز ارسال نشده است'}</small>}</td>
                      <td>{item.deliveryStatus === 'sent' ? 'ارسال‌شده' : item.deliveryStatus === 'failed' ? 'ارسال ناموفق؛ اطلاعات درخواست ذخیره شده' : item.deliveryStatus === 'missing_recipient' ? 'ایمیل مدیر تنظیم نشده' : 'در انتظار ارسال'}</td>
                      <td><select aria-label={'وضعیت درخواست ' + item.name} value={item.status || 'new'} disabled={engineerRequestSaving === item.id} onChange={(event) => updateEngineerRequestStatus(item.id, event.target.value)}><option value="new">جدید</option><option value="reviewing">در حال بررسی</option><option value="need_info">نیازمند اطلاعات تکمیلی</option><option value="quoted">پیشنهاد قیمت ارسال شد</option><option value="completed">انجام‌شده</option><option value="rejected">ردشده</option></select></td>
                      <td>{item.notes || '—'}</td>
                      <td>{persianDate(item.createdAt)}</td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            ) : <div className="mw-admin-state">هنوز درخواست بررسی مهندسی ثبت نشده است.</div>}
          </section>

          <section className="mw-admin-panel">
            <div className="mw-admin-panel-heading">
              <div>
                <h3>گزارش مالی</h3>
                <p>فروش و دریافت بر اساس تاریخ واقعی؛ سود برآوردی بر پایه وزن ورق و نرخ آهن ذخیره‌شده در هر فاکتور. اتصالات فاقد بهای خرید جداگانه‌اند.</p>
              </div>
              <button type="button" className="mw-admin-refresh" onClick={loadFinancialReport} disabled={financialReportLoading}>
                {financialReportLoading ? 'در حال دریافت…' : 'به‌روزرسانی گزارش'}
              </button>
            </div>
            {financialReportError && <div className="mw-admin-error" role="alert">{financialReportError}</div>}
            {financialReportLoading ? <div className="mw-admin-state">در حال محاسبه گزارش مالی…</div> : financialReport ? (
              <>
                <div className="mw-admin-stats">
                  <article><span>تعداد فاکتورها</span><strong>{fa(financialReport.totals.invoiceCount)}</strong><small>فاکتورهای موجود در بایگانی</small></article>
                  <article><span>مجموع فروش قطعی</span><strong>{fa(financialReport.totals.totalSales)} تومان</strong><small>فقط فاکتورهای صادرشده</small></article>
                  <article><span>مجموع دریافتی</span><strong>{fa(financialReport.totals.totalReceived)} تومان</strong><small>پرداخت‌های ثبت‌شده</small></article>
                  <article><span>مانده حساب</span><strong>{fa(financialReport.totals.outstanding)} تومان</strong><small>فروش منهای دریافتی</small></article>
                  <article><span>سود برآوردی ورق‌کاری</span><strong>{fa(financialReport.totals.profit)} تومان</strong><small>فروش اقلام ورق‌کاری بدون مالیات منهای بهای آهن</small></article>
                  <article><span>بهای تمام‌شده آهن</span><strong>{fa(financialReport.totals.steelCost)} تومان</strong><small>وزن × نرخ زمان فاکتور + هزینه جانبی</small></article>
                  <article><span>وزن آهن مصرفی</span><strong>{fa(financialReport.totals.steelWeightKg)} کیلوگرم</strong><small>وزن ثبت‌شده اقلام ورق‌کاری</small></article>
                </div>
                <div className="mw-admin-invoice-summary">
                  <span>درخواست‌های پیش‌فاکتور <strong>{fa(financialReport.totals.submittedCount)}</strong> · مبلغ پیشنهادی: <strong>{fa(financialReport.totals.submittedTotal)} تومان</strong></span>
                  <span>فاکتورهای صادرشده <strong>{fa(financialReport.totals.issuedCount)}</strong></span>
                </div>
                {financialReport.byMonth?.length ? (
                  <div className="mw-admin-table-wrap">
                    <table>
                      <thead><tr><th>ماه صدور / دریافت</th><th>فاکتور/درخواست</th><th>مبلغ درخواست‌ها</th><th>فروش صادرشده</th><th>دریافتی در همان ماه</th><th>مانده فاکتورهای همان ماه</th><th>وزن آهن (کیلو)</th><th>بهای آهن + هزینه جانبی</th><th>سود برآوردی (بدون مالیات)</th><th>فروش اتصالات بدون بهای خرید</th></tr></thead>
                      <tbody>{financialReport.byMonth.map((item) => (
                        <tr key={item.month}><td>{item.month}</td><td>{fa(item.count)} ({fa(item.requests)} درخواست)</td><td>{fa(item.requestValue)} تومان</td><td>{fa(item.sales)} تومان</td><td>{fa(item.received)} تومان</td><td>{fa(item.outstanding)} تومان</td><td>{fa(item.steelWeightKg)}</td><td>{fa(item.steelCost)} تومان</td><td>{fa(item.profit)} تومان</td><td>{fa(item.uncostedSales)} تومان</td></tr>
                      ))}</tbody>
                    </table>
                  </div>
                ) : <div className="mw-admin-state">{financialReport.note}</div>}
                <small className="mw-admin-notice">{financialReport.totals.profitMissingCount ? `سود ${fa(financialReport.totals.profitMissingCount)} فاکتور به دلیل ثبت‌نشدن وزن یا نرخ آهن در زمان صدور محاسبه نشده است؛ برای جلوگیری از برآورد نادرست، از سود حذف شده‌اند. ` : ''}{financialReport.totals.uncostedSales ? `فروش ${fa(financialReport.totals.uncostedSales)} تومان از اتصالاتی که بهای خریدشان ثبت نشده، در سود لحاظ نشده است. ` : ''}{financialReport.truncated ? 'گزارش به ۱۰٬۰۰۰ فاکتور اخیر محدود شده است.' : financialReport.note}</small>
              </>
            ) : null}
          </section>

          <section className="mw-admin-panel">
            <div className="mw-admin-panel-heading">
              <div>
                <h3>تاریخچه فعالیت مدیر</h3>
                <p>تغییر قیمت‌گذاری، بازگردانی نسخه، ثبت فاکتور و ثبت دریافت وجه از این پس ثبت می‌شوند.</p>
              </div>
              <button type="button" className="mw-admin-refresh" onClick={loadActivityLogs} disabled={activityLogsLoading}>
                {activityLogsLoading ? 'در حال دریافت…' : 'به‌روزرسانی تاریخچه'}
              </button>
            </div>
            {activityLogsError && <div className="mw-admin-error" role="alert">{activityLogsError}</div>}
            {activityLogsLoading ? <div className="mw-admin-state">در حال دریافت تاریخچه فعالیت…</div> : activityLogs.length ? (
              <div className="mw-admin-table-wrap">
                <table>
                  <thead><tr><th>فعالیت</th><th>مدیر</th><th>جزئیات</th><th>زمان</th></tr></thead>
                  <tbody>{activityLogs.map((item) => (
                    <tr key={item.id}>
                      <td><strong>{item.label}</strong></td>
                      <td>{item.actorEmail || 'مدیر'}</td>
                      <td>{Object.entries(item.details || {}).map(([key, value]) => `${key}: ${String(value)}`).join('، ') || '—'}</td>
                      <td>{persianDate(item.createdAt)}</td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            ) : <div className="mw-admin-state">از این پس فعالیت‌های مدیریتی در این بخش ثبت می‌شوند.</div>}
          </section>

          <section className="mw-admin-panel">
            <div className="mw-admin-panel-heading">
              <div>
                <h3>مدیریت سفارش‌ها</h3>
                <p>درخواست‌های پیش‌فاکتور ثبت‌شده از سایت به‌صورت سفارش جدید وارد این فهرست می‌شوند.</p>
              </div>
              <div>
                <span>{fa(orders.length)} سفارش</span>
                <button type="button" className="mw-admin-refresh" onClick={loadOrders} disabled={ordersLoading}>
                  {ordersLoading ? 'در حال دریافت…' : 'به‌روزرسانی سفارش‌ها'}
                </button>
              </div>
            </div>
            {ordersError && <div className="mw-admin-error" role="alert">{ordersError}</div>}
            {ordersLoading ? <div className="mw-admin-state">در حال دریافت سفارش‌ها…</div> : orders.length ? (
              <div className="mw-admin-table-wrap">
                <table>
                  <thead><tr><th>شماره</th><th>خریدار</th><th>تماس</th><th>مبلغ</th><th>وضعیت سفارش</th><th>تاریخ</th></tr></thead>
                  <tbody>{orders.map((order) => (
                    <tr key={order.id}>
                      <td><strong>{order.invoiceNo}</strong></td>
                      <td>{order.buyerName || '—'}<small>{order.buyerAddress || ''}</small></td>
                      <td dir="ltr">{order.buyerPhone || '—'}</td>
                      <td>{fa(order.total)} تومان</td>
                      <td>
                        <select aria-label={`وضعیت سفارش ${order.invoiceNo}`} value={order.status} disabled={orderSaving === order.id} onChange={(event) => updateOrderStatus(order.id, event.target.value)}>
                          <option value="new">جدید</option>
                          <option value="reviewing">در حال بررسی</option>
                          <option value="confirmed">تأیید شده</option>
                          <option value="preparing">در حال آماده‌سازی</option>
                          <option value="completed">تکمیل‌شده</option>
                          <option value="cancelled">لغوشده</option>
                        </select>
                        {orderSaving === order.id && <small>در حال ذخیره…</small>}
                      </td>
                      <td>{persianDate(order.createdAt)}</td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            ) : <div className="mw-admin-state">هنوز سفارش جدیدی از سایت ثبت نشده است.</div>}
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
