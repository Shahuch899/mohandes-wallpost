import { useEffect, useState } from 'react'
import { formatFaNumber } from './utils/formatFaNumber.js'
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
      setPricingSaved('تنظیمات ذخیره شد و از این پس قیمت‌های کاتالوگ با همین روش محاسبه می‌شوند.')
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
                <div className="mw-admin-pricing-actions">
                  <button type="button" className="mw-admin-refresh" onClick={savePricing} disabled={pricingSaving}>{pricingSaving ? 'در حال ذخیره…' : 'ذخیره و اعمال قیمت‌ها'}</button>
                  <span>مالیات و ضدزنگ در پیش‌فاکتور همچنان گزینه‌های جداگانه هستند.</span>
                </div>
              </>
            ) : <div className="mw-admin-state">تنظیمات قیمت در دسترس نیست.</div>}
            {pricingError && <div className="mw-admin-error" role="alert">{pricingError}</div>}
            {pricingSaved && <div className="mw-admin-pricing-success" role="status">{pricingSaved}</div>}
          </section>

          <p className="mw-admin-notice">{data.notice}</p>
          <small className="mw-admin-updated">آخرین دریافت: {persianDate(data.generatedAt)}</small>
        </>
      ) : null}
    </section>
  )
}
