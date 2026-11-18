import { useEffect, useMemo, useState } from 'react'
import { SITE_CONFIG, hasSiteValue } from './config/site.ts'
import './ProductPricing.css'
import { trackSiteEvent } from './config/analytics.js'
import { createPortal } from 'react-dom'
import { formatFaNumber, formatFaMoney } from './utils/formatFaNumber.js'
import { calculateQuoteTotals, GENERAL_VAT_RATE } from './utils/quoteMath.js'
import { createInvoicePriceSnapshot, resolveInvoicePrices } from './utils/invoicePriceSnapshot.js'

function ProductProfileDiagram({ product }) {
  const label = `${product.name || ''} ${product.dimensions || ''}`.toLowerCase()
  const isU = /وادار انتهایی|پروفیل u|\bu\b/.test(label)
  const isH = /وادار میانی|پروفیل h|\bh\b/.test(label)
  const isPlate = /اتصال|بست|صفحه|پلیت/.test(label)
  const dimensionText = String(product.dimensions || '').replace(/\s+/g, ' ').trim()
  const mainSize = isU || isH ? '300 cm' : (/40/.test(dimensionText) ? '40 cm' : (/30/.test(dimensionText) ? '30 cm' : '20 cm'))
  const detail = isU ? '10.5 × 5 cm' : isH ? '15.5 × 6 cm' : '10.5 × 7 cm'
  const title = isU ? 'U END PROFILE' : isH ? 'H MIDDLE PROFILE' : isPlate ? 'CONNECTOR' : 'INTERRUPTED CHANNEL'
  return (
    <div className="customer-profile-diagram" role="img" aria-label={`نمای شماتیک ${product.name} با ابعاد ${dimensionText}`}>
      <svg viewBox="0 0 320 142" aria-hidden="true" focusable="false">
        <defs><linearGradient id="mwProfileMetal" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f8fafb"/><stop offset=".48" stopColor="#aeb9c2"/><stop offset="1" stopColor="#657583"/></linearGradient></defs>
        <text x="302" y="13" textAnchor="end" className="mw-profile-kicker">{title}</text>
        {isH ? (
          <g fill="url(#mwProfileMetal)" stroke="#435767" strokeWidth="1.7" strokeLinejoin="round">
            <path d="M105 35 132 22 132 108 105 121Z"/><path d="M132 22 214 37 214 123 132 108Z"/><path d="M105 35 187 50 214 37 132 22Z" fill="#e8edf0"/>
            <path d="M105 35 132 22 132 42 105 55Z"/><path d="M105 101 132 88 132 108 105 121Z"/>
          </g>
        ) : isU ? (
          <g fill="url(#mwProfileMetal)" stroke="#435767" strokeWidth="1.7" strokeLinejoin="round">
            <path d="M104 30 132 17 132 111 104 124Z"/><path d="M132 17 212 32 212 126 132 111Z"/><path d="M104 30 184 45 212 32 132 17Z" fill="#edf1f3"/>
            <path d="M184 45 212 32 212 52 184 65Z"/><path d="M184 106 212 93 212 126 184 139Z"/>
          </g>
        ) : isPlate ? (
          <g fill="url(#mwProfileMetal)" stroke="#435767" strokeWidth="1.7" strokeLinejoin="round">
            <path d="M116 35 190 21 220 38 146 53Z"/><path d="M116 35 146 53 146 112 116 94Z"/><path d="M146 53 220 38 220 97 146 112Z"/>
            <circle cx="157" cy="69" r="5" fill="#536574"/><circle cx="196" cy="61" r="5" fill="#536574"/>
          </g>
        ) : (
          <g fill="url(#mwProfileMetal)" stroke="#435767" strokeWidth="1.7" strokeLinejoin="round">
            <path d="M102 31 129 18 129 111 102 124Z"/><path d="M129 18 211 33 211 126 129 111Z"/><path d="M102 31 184 46 211 33 129 18Z" fill="#edf1f3"/>
            <path d="M102 31 129 18 129 38 102 51Z"/><path d="M184 46 211 33 211 53 184 66Z"/>
            <path d="M102 104 129 91 129 111 102 124Z"/><path d="M184 106 211 93 211 126 184 139Z"/>
          </g>
        )}
        <g fill="none" stroke="#d0a900" strokeWidth="1.35" strokeLinecap="round">
          <path d="M83 24V124M78 24H88M78 124H88"/>
          <path d="M102 132H212M102 128V136M212 128V136"/>
        </g>
        <g fill="#334b5d" fontSize="10" fontWeight="700">
          <text x="72" y="78" textAnchor="end">{mainSize}</text>
          <text x="157" y="141" textAnchor="middle">{detail}</text>
        </g>
        <text x="302" y="28" textAnchor="end" fill="#82909b" fontSize="8.5">SCHEMATIC / NOT TO SCALE</text>
      </svg>
    </div>
  )
}

function formatNumber(value) {
  return formatFaNumber(Number(value) || 0, { maximumFractionDigits: 0 })
}

function formatToman(value) {
  return formatFaMoney(value)
}

function toPersianDate(date = new Date()) {
  return new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date)
}

const INVOICE_DRAFT_KEY = 'mohandes-wallpost-invoice-draft'

function loadInvoiceDraft() {
  try {
    const saved = JSON.parse(localStorage.getItem(INVOICE_DRAFT_KEY) || 'null')
    if (saved?.version !== 1 || !saved.data || typeof saved.data !== 'object') return {}
    return {
      quantities: saved.data.quantities && typeof saved.data.quantities === 'object' ? saved.data.quantities : {},
      customerName: typeof saved.data.customerName === 'string' ? saved.data.customerName.slice(0, 120) : '',
      customerPhone: typeof saved.data.customerPhone === 'string' ? saved.data.customerPhone.slice(0, 30) : '',
      projectAddress: typeof saved.data.projectAddress === 'string' ? saved.data.projectAddress.slice(0, 300) : '',
      discounts: saved.data.discounts && typeof saved.data.discounts === 'object' ? saved.data.discounts : {},
      invoiceNotes: typeof saved.data.invoiceNotes === 'string' ? saved.data.invoiceNotes.slice(0, 1200) : '',
      antiRust: saved.data.antiRust === true,
      vatEnabled: saved.data.vatEnabled === true,
      priceSnapshots: saved.data.priceSnapshots && typeof saved.data.priceSnapshots === 'object' && !Array.isArray(saved.data.priceSnapshots)
        ? Object.fromEntries(Object.entries(saved.data.priceSnapshots).slice(0, 100).flatMap(([id, value]) => {
          const price = value?.priceToman == null ? NaN : Number(value.priceToman)
          if (!/^[a-z0-9-]{1,80}$/.test(id) || !value || typeof value !== 'object' || !Number.isFinite(price) || price < 0) return []
          const coated = value.priceTomanWithAntiRust == null ? NaN : Number(value.priceTomanWithAntiRust)
          return [[id, {
            name: String(value.name || '').slice(0, 160),
            dimensions: String(value.dimensions || '').slice(0, 160),
            unit: String(value.unit || 'عدد').slice(0, 24),
            priceToman: Math.round(price),
            priceTomanWithAntiRust: Number.isFinite(coated) && coated >= 0 ? Math.round(coated) : null,
            capturedAt: String(value.capturedAt || '').slice(0, 40),
          }]]
        }))
        : {},
    }
  } catch {
    return {}
  }
}

export default function ProductPricing() {
  const [initialDraft] = useState(loadInvoiceDraft)
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [priceUpdatedAt, setPriceUpdatedAt] = useState('')
  const [activeWall, setActiveWall] = useState('10')
  const [antiRust, setAntiRust] = useState(initialDraft.antiRust === true)
  const [vatEnabled, setVatEnabled] = useState(initialDraft.vatEnabled === true)
  const [quantities, setQuantities] = useState(initialDraft.quantities || {})
  const [priceSnapshots, setPriceSnapshots] = useState(initialDraft.priceSnapshots || {})
  const [customerName, setCustomerName] = useState(initialDraft.customerName || '')
  const [customerPhone, setCustomerPhone] = useState(initialDraft.customerPhone || '')
  const [projectAddress, setProjectAddress] = useState(initialDraft.projectAddress || '')
  const [discounts, setDiscounts] = useState(initialDraft.discounts || {})
  const [invoiceNotes, setInvoiceNotes] = useState(initialDraft.invoiceNotes || '')
  const [invoiceNo] = useState(() => `WP-${String(Date.now()).slice(-6)}`)
  const invoiceDate = useMemo(() => toPersianDate(), [])

  useEffect(() => {
    let active = true
    fetch('/api/products', { signal: AbortSignal.timeout(10000) })
      .then(async (response) => {
        const data = await response.json().catch(() => ({}))
        if (!response.ok || !data.ok || !Array.isArray(data.products)) {
          throw new Error('Product prices are not available')
        }
        if (!active) return
        setProducts(data.products)
        setPriceUpdatedAt(typeof data.updatedAt === 'string' ? data.updatedAt : '')
        setLoadError(false)
      })
      .catch(() => {
        if (active) setLoadError(true)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [])

  useEffect(() => {
    try {
      localStorage.setItem(INVOICE_DRAFT_KEY, JSON.stringify({
        version: 1,
        data: { quantities, priceSnapshots, customerName, customerPhone, projectAddress, discounts, invoiceNotes, antiRust, vatEnabled },
      }))
    } catch {
      // The invoice remains usable if browser storage is unavailable.
    }
  }, [quantities, priceSnapshots, customerName, customerPhone, projectAddress, discounts, invoiceNotes, antiRust, vatEnabled])

  useEffect(() => {
    if (products.length === 0) return
    setPriceSnapshots((current) => {
      let changed = false
      const next = { ...current }
      for (const product of products) {
        if (Number(quantities[product.id] || 0) <= 0 || next[product.id]) continue
        const snapshot = createInvoicePriceSnapshot(product)
        if (snapshot) {
          next[product.id] = snapshot
          changed = true
        }
      }
      return changed ? next : current
    })
  }, [products, quantities])

  function currentPrice(product) {
    return Number.isFinite(product.priceToman) ? product.priceToman : null
  }

  const visibleProducts = products.filter((product) =>
    Number.isFinite(currentPrice(product)) &&
    (activeWall === 'connections' ? product.wallCm === null : product.wallCm === Number(activeWall))
  )
  const invoiceItems = products
    .filter((product) => Number(quantities[product.id] || 0) > 0 && Number.isFinite(currentPrice(product)))
    .map((product) => {
      const quantity = Number(quantities[product.id])
      const resolved = resolveInvoicePrices(product, priceSnapshots[product.id])
      const basePrice = resolved.basePriceToman
      const coatedPrice = resolved.priceTomanWithAntiRust
      const unitPrice = antiRust && Number.isFinite(coatedPrice) ? coatedPrice : basePrice
      const lineTotal = unitPrice * quantity
      const discountToman = Math.min(lineTotal, Math.max(0, Number(discounts[product.id]) || 0))
      return { ...product, ...resolved, basePriceToman: basePrice, priceToman: unitPrice, quantity, lineTotal, discountToman, payableToman: lineTotal - discountToman }
    })
  const invoiceSubtotal = invoiceItems.reduce((total, item) => total + item.lineTotal, 0)
  const invoiceDiscountTotal = invoiceItems.reduce((total, item) => total + item.discountToman, 0)
  const antiRustMissingCount = antiRust
    ? invoiceItems.filter((item) => item.priceTomanWithAntiRust == null || !Number.isFinite(Number(item.priceTomanWithAntiRust))).length
    : 0
  const invoiceTotals = calculateQuoteTotals({
    subtotal: invoiceSubtotal,
    discount: invoiceDiscountTotal,
    vatRate: vatEnabled ? GENERAL_VAT_RATE : 0,
  })
  const invoiceTaxableTotal = invoiceTotals.taxableBase
  const vatAmount = invoiceTotals.vatAmount
  const invoiceTotal = invoiceTotals.total
  const invoiceTaxLabel = vatEnabled
    ? `مالیات بر ارزش افزوده (${formatNumber(GENERAL_VAT_RATE * 100)}٪)`
    : 'مالیات بر ارزش افزوده (اعمال نشده)'
  const invoiceWhatsAppText = [
    'پیش‌فاکتور مهندس وال‌پست',
    ...invoiceItems.map((item) => `${item.name} | ${formatNumber(item.quantity)} ${item.unit} × ${formatToman(item.priceToman)}${item.discountToman ? ` | تخفیف: ${formatToman(item.discountToman)}` : ''}`),
    `جمع اقلام${antiRust ? ' (قیمت واحد با ضدزنگ)' : ''}: ${formatToman(invoiceSubtotal)}`,
    `تخفیف: ${formatToman(invoiceDiscountTotal)}`,
    `${vatEnabled ? 'مبلغ مشمول مالیات' : 'جمع پس از تخفیف'}: ${formatToman(invoiceTaxableTotal)}`,
    `${invoiceTaxLabel}: ${formatToman(vatAmount)}`,
    `مبلغ قابل پرداخت: ${formatToman(invoiceTotal)}`,
    'قیمت نهایی پس از تأیید کارشناس اعلام می‌شود.',
  ].join('\n')
  const invoiceWhatsAppHref = antiRustMissingCount === 0 && hasSiteValue(SITE_CONFIG.contact.whatsapp)
    ? `https://wa.me/${String(SITE_CONFIG.contact.whatsapp).replace(/\D/g, '')}?text=${encodeURIComponent(invoiceWhatsAppText)}`
    : ''

  function addProduct(product) {
    if (!Number.isFinite(product.priceToman)) return
    trackSiteEvent('quote_add', { productId: product.id })
    setPriceSnapshots((current) => current[product.id] ? current : ({ ...current, [product.id]: createInvoicePriceSnapshot(product) }))
    setQuantities((current) => ({
      ...current,
      [product.id]: Math.min(999, Number(current[product.id] || 0) || 1),
    }))
  }

  function setQuantity(productId, value) {
    const quantity = Math.max(0, Math.min(999, Math.floor(Number(value) || 0)))
    setQuantities((current) => ({ ...current, [productId]: quantity }))
    if (quantity > 0) {
      const product = products.find((item) => item.id === productId)
      if (product) setPriceSnapshots((current) => current[productId] ? current : ({ ...current, [productId]: createInvoicePriceSnapshot(product) }))
    } else {
      setPriceSnapshots((current) => {
        if (!current[productId]) return current
        const next = { ...current }
        delete next[productId]
        return next
      })
      setDiscounts((current) => ({ ...current, [productId]: 0 }))
    }
  }

  function setItemDiscount(productId, value) {
    const discount = Math.max(0, Math.min(1000000000000, Math.floor(Number(value) || 0)))
    setDiscounts((current) => ({ ...current, [productId]: discount }))
  }

  return (
    <section className="work-panel product-pricing" dir="rtl">
      <div className="product-pricing-heading">
        <div>
          <span className="pricing-eyebrow">مهندس وال‌پست</span>
          <h2>محصولات وال‌پست</h2>
          <p>فهرست محصولات و قیمت فروش</p>
        </div>

      </div>

      <div className="customer-price-terms">
        {hasSiteValue(SITE_CONFIG.pricing.vatStatus) && <span>مالیات بر ارزش افزوده: {SITE_CONFIG.pricing.vatStatus}</span>}
        {hasSiteValue(SITE_CONFIG.pricing.shippingStatus) && <span>هزینه حمل: {SITE_CONFIG.pricing.shippingStatus}</span>}
        {hasSiteValue(SITE_CONFIG.pricing.installationStatus) && <span>هزینه اجرا: {SITE_CONFIG.pricing.installationStatus}</span>}
      </div>

      <label className="customer-coating-option">
        <input
          type="checkbox"
          checked={antiRust}
          onChange={(event) => setAntiRust(event.target.checked)}
          aria-label="محاسبه قیمت با ضدزنگ"
        />
        <span>
          <strong>افزودن ضدزنگ به قیمت هر قلم</strong>
          <small>قیمت پوشش‌دار در قیمت واحد و جمع همان کالا لحاظ می‌شود؛ ردیف جداگانه‌ای در انتهای فاکتور اضافه نمی‌شود.</small>
        </span>
      </label>

      <label className="customer-coating-option">
        <input
          type="checkbox"
          checked={vatEnabled}
          onChange={(event) => setVatEnabled(event.target.checked)}
          aria-label="محاسبه مالیات بر ارزش افزوده"
        />
        <span>
          <strong>محاسبه مالیات بر ارزش افزوده (۱۰٪)</strong>
          <small>قیمت پایهٔ کاتالوگ بدون مالیات است؛ مالیات فقط با فعال‌کردن این گزینه به مبلغ پس از تخفیف اضافه می‌شود.</small>
        </span>
      </label>

      <div className="customer-product-toolbar" role="group" aria-label="انتخاب گروه محصولات">
        {[
          { value: '10', label: 'دیوار ۱۰' },
          { value: '15', label: 'دیوار ۱۵' },
          { value: '20', label: 'دیوار ۲۰' },
          { value: 'connections', label: 'اتصالات' },
        ].map((filter) => (
          <button
            key={filter.value}
            type="button"
            className={activeWall === filter.value ? 'customer-filter-button is-active' : 'customer-filter-button'}
            onClick={() => setActiveWall(filter.value)}
          >
            {filter.label}
          </button>
        ))}
      </div>

      {loading && (
        <div className="customer-catalog-message" role="status">در حال نمایش فهرست محصولات…</div>
      )}
      {loadError && (
        <div className="customer-catalog-message" role="alert">
          در حال حاضر دریافت فهرست قیمت امکان‌پذیر نیست. لطفاً صفحه را دوباره باز کنید.
        </div>
      )}

      {priceUpdatedAt && <p className="customer-price-updated">آخرین به‌روزرسانی قیمت: {priceUpdatedAt}</p>}

      {!loading && !loadError && (
        <div className="customer-product-table-wrap">
          <table className="customer-product-table">
            <thead><tr><th>نام محصول</th><th>ابعاد</th><th>قیمت ساده</th><th>قیمت با ضدزنگ</th><th>تعداد</th><th>افزودن</th></tr></thead>
            <tbody>
              {visibleProducts.map((product) => (
                <tr key={product.id}>
                  <td>{product.name}</td>
                  <td>{product.dimensions}</td>
                  <td>{Number.isFinite(product.priceToman) ? formatToman(product.priceToman) : 'به‌زودی'}</td>
                  <td>{Number.isFinite(product.priceTomanWithAntiRust) ? formatToman(product.priceTomanWithAntiRust) : 'به‌زودی'}</td>
                  <td>
                    <div className="customer-table-quantity">
                      <button type="button" aria-label={`کاهش تعداد ${product.name}`} onClick={() => setQuantity(product.id, Number(quantities[product.id] || 0) - 1)}>−</button>
                      <input type="number" min="0" max="999" step="1" inputMode="numeric" aria-label={`تعداد ${product.name}`} value={quantities[product.id] || ''} placeholder="۰" onChange={(event) => setQuantity(product.id, event.target.value)} />
                      <button type="button" aria-label={`افزایش تعداد ${product.name}`} onClick={() => setQuantity(product.id, Number(quantities[product.id] || 0) + 1)}>＋</button>
                    </div>
                  </td>
                  <td><button type="button" className="customer-add-button" onClick={() => addProduct(product)} disabled={!Number.isFinite(currentPrice(product))}>افزودن</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!loading && !loadError && (
        <div className="customer-product-grid">
          {visibleProducts.map((product) => (
            <article className="customer-product-card" key={product.id}>
              <ProductProfileDiagram product={product} />
              <div className="customer-product-card-top">
                <span className="customer-product-category">{product.group}</span>
                <span className="customer-product-icon" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path d="M5 4v16h14M5 8h10M5 16h10" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg></span>
              </div>
              <h3>{product.name}</h3>
              <p className="customer-product-dimensions">{product.dimensions}</p>
              {product.wallCm && <span className="customer-wall-tag">مناسب دیوار {formatFaNumber(product.wallCm)} سانتی‌متر</span>}
              <div className="customer-product-price-row">
                <div>
                  <span className="customer-price-label">قیمت پایه</span>
                  <strong className={product.priceToman == null ? 'customer-product-price is-pending' : 'customer-product-price'}>
                    {currentPrice(product) == null ? 'به‌زودی' : formatToman(currentPrice(product))}
                  </strong>
                  {currentPrice(product) != null && <small>برای هر {product.unit}</small>}
                  {antiRust && <small className="customer-rust-note">قیمت با ضدزنگ بر اساس نرخ ثبت‌شده برای همان کالا محاسبه می‌شود.</small>}
                </div>
                {currentPrice(product) != null ? (
                  <div className="customer-card-buy-controls">
                    <div className="customer-table-quantity">
                      <button type="button" aria-label={`کاهش تعداد ${product.name}`} onClick={() => setQuantity(product.id, Number(quantities[product.id] || 0) - 1)}>−</button>
                      <input type="number" min="0" max="999" step="1" inputMode="numeric" aria-label={`تعداد ${product.name}`} value={quantities[product.id] || ''} placeholder="۰" onChange={(event) => setQuantity(product.id, event.target.value)} />
                      <button type="button" aria-label={`افزایش تعداد ${product.name}`} onClick={() => setQuantity(product.id, Number(quantities[product.id] || 0) + 1)}>＋</button>
                    </div>
                    <button type="button" className="customer-add-button" onClick={() => addProduct(product)}>افزودن به سبد</button>
                  </div>
                ) : (
                  <span className="customer-pending-label">در حال تکمیل</span>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      <section className="customer-invoice-panel" aria-label="پیش‌فاکتور مشتری">
        <p className="customer-invoice-note">قیمت هر کالا هنگام افزودن به پیش‌فاکتور ثبت می‌شود و با تغییر قیمت کاتالوگ عوض نمی‌شود. برای دریافت قیمت تازه، کالا را از سبد حذف و دوباره اضافه کنید.</p>
        <div className="customer-invoice-heading">
          <div>
            <span className="pricing-eyebrow">پیش‌فاکتور</span>
            <h3>پیش‌فاکتور شما</h3>
          </div>
          <button
            type="button"
            className="customer-clear-button"
            onClick={() => { setQuantities({}); setPriceSnapshots({}); setDiscounts({}) }}
            disabled={invoiceItems.length === 0}
          >
            پاک کردن فاکتور
          </button>
        </div>

        <div className="customer-details-grid">
          <label>
            نام خریدار
            <input value={customerName} onChange={(event) => setCustomerName(event.target.value)} maxLength={120} placeholder="نام شخص یا شرکت (اختیاری)" />
          </label>
          <label>
            شماره تماس
            <input value={customerPhone} onChange={(event) => setCustomerPhone(event.target.value)} inputMode="tel" maxLength={30} placeholder="شماره همراه (اختیاری)" />
          </label>
          <label className="customer-address-field">
            نشانی پروژه / تحویل
            <input value={projectAddress} onChange={(event) => setProjectAddress(event.target.value)} maxLength={240} placeholder="نشانی پروژه (اختیاری)" />
          </label>
        </div>
        <label className="customer-invoice-notes-field">
          توضیحات فاکتور (اختیاری)
          <textarea value={invoiceNotes} onChange={(event) => setInvoiceNotes(event.target.value)} maxLength={1200} rows={3} placeholder="توضیحات فنی، نوع ورق، پوشش ضدزنگ یا شرایط تحویل…" />
        </label>

        {invoiceItems.length === 0 ? (
          <div className="customer-invoice-empty">
            <span className="customer-invoice-empty-icon" aria-hidden="true">▤</span>
            <strong>هنوز کالایی انتخاب نشده است</strong>
            <p>محصول موردنظر خود را انتخاب کنید تا پیش‌فاکتور آماده شود.</p>
          </div>
        ) : (
          <>
            <div className="customer-invoice-table-wrap">
              <table className="customer-invoice-table">
                <thead>
                  <tr>
                    <th>شرح کالا</th>
                    <th>مقدار</th>
                    <th>واحد</th>
                    <th>قیمت واحد{antiRust ? ' با ضدزنگ' : ''}</th>
                    <th>تخفیف</th>
                    <th>جمع</th>
                    <th aria-label="حذف" />
                  </tr>
                </thead>
                <tbody>
                  {invoiceItems.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <strong>{item.name}</strong>
                        <small>{item.dimensions}</small>
                      </td>
                      <td>
                        <input
                          type="number"
                          min="0"
                          max="999"
                          step="1"
                          inputMode="numeric"
                          aria-label={`تعداد ${item.name}`}
                          value={item.quantity}
                          onChange={(event) => setQuantity(item.id, event.target.value)}
                        />
                      </td>
                      <td>{item.unit}</td>
                      <td>{formatToman(item.priceToman)}</td>
                      <td>
                        <input
                          type="number"
                          min="0"
                          max={item.lineTotal}
                          step="1000"
                          inputMode="numeric"
                          aria-label={`تخفیف ${item.name}`}
                          value={discounts[item.id] || ''}
                          placeholder="۰"
                          onChange={(event) => setItemDiscount(item.id, event.target.value)}
                        />
                      </td>
                      <td><strong>{formatToman(item.payableToman)}</strong></td>
                      <td>
                        <button type="button" className="customer-remove-button" aria-label={`حذف ${item.name}`} onClick={() => setQuantity(item.id, 0)}>×</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {antiRustMissingCount > 0 && (
              <p className="customer-invoice-warning" role="alert">
                قیمت ضدزنگ برای {formatNumber(antiRustMissingCount)} قلم در کاتالوگ ثبت نشده است. پیش از چاپ یا ارسال پیش‌فاکتور، قیمت پوشش‌دار این اقلام باید تکمیل شود.
              </p>
            )}
            <div className="customer-invoice-total customer-invoice-summary-screen">
              <span>جمع کل اقلام{antiRust ? ' (با ضدزنگ)' : ''}</span><strong>{formatToman(invoiceSubtotal)}</strong>
              <span>تخفیف اقلام</span><strong>− {formatToman(invoiceDiscountTotal)}</strong>
              <span>{vatEnabled ? 'مبلغ مشمول مالیات' : 'جمع پس از تخفیف'}</span><strong>{formatToman(invoiceTaxableTotal)}</strong>
              <span>{invoiceTaxLabel}</span><strong>{formatToman(vatAmount)}</strong>
              <span>مبلغ قابل پرداخت</span><strong>{formatToman(invoiceTotal)}</strong>
            </div>
            <p className="customer-invoice-note">این سند پیش‌فاکتور است، نه صورتحساب رسمی مالیاتی. {vatEnabled ? 'مالیات ۱۰٪ با انتخاب شما منظور شده است؛ شمول هر قلم و وضعیت قانونی فروشنده باید پیش از صدور رسمی کنترل شود.' : 'مالیات بر ارزش افزوده در این پیش‌فاکتور محاسبه نشده است.'}</p>
            {invoiceWhatsAppHref && <a className="customer-print-button customer-whatsapp-button" href={invoiceWhatsAppHref} target="_blank" rel="noopener noreferrer">ارسال در واتساپ</a>}
            <button type="button" className="customer-print-button" onClick={() => window.print()} disabled={antiRustMissingCount > 0}>
              چاپ / ذخیره پیش‌فاکتور
            </button>
          </>
        )}
      </section>

      {invoiceItems.length > 0 && (
        <div className="customer-mobile-invoice-bar" role="status" aria-live="polite">
          <span>{antiRustMissingCount > 0 ? 'قیمت ضدزنگ نیازمند تکمیل است' : `پیش‌فاکتور · ${formatFaNumber(invoiceItems.length)} قلم · ${formatToman(invoiceTotal)}`}</span>
          <button type="button" onClick={() => document.querySelector('.customer-invoice-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>مشاهده</button>
        </div>
      )}

      {createPortal(
        <div className="print-document customer-print-document" dir="rtl">
          <section className="print-page customer-print-page">
            <header className="customer-print-letterhead">
              <div className="customer-print-logo" aria-hidden="true">
                <svg viewBox="0 0 72 66" role="img">
                  <path d="M13 8 30 1l16 8-17 8-16-9Z" fill="#292d33"/>
                  <path d="M13 8v39l16 9V17L13 8Z" fill="#171a1f"/>
                  <path d="m29 17 17-8v38l-17 9V17Z" fill="#343a43"/>
                  <path d="m50 13 11-5-4 39-11 7 4-41Z" fill="#e6bd00"/>
                  <path d="M19 19v6m0 5v6m0 5v4m17-24v6m0 5v6m0 5v4M52 19l5-2m-6 9 5-2m-6 9 5-2m-6 9 5-2" fill="none" stroke="#fff" strokeWidth="1.7" strokeLinecap="round"/>
                </svg>
              </div>
              <strong>{SITE_CONFIG.brand.name}</strong>
              {hasSiteValue(SITE_CONFIG.brand.manager) && <span className="customer-print-manager">{SITE_CONFIG.brand.manager}</span>}
              <div className="customer-print-contactline">
                {hasSiteValue(SITE_CONFIG.contact.officeAddress) && <span>نشانی دفتر: {SITE_CONFIG.contact.officeAddress}</span>}
                {hasSiteValue(SITE_CONFIG.contact.phone) && <span>تلفن: {SITE_CONFIG.contact.phone}</span>}
              </div>
            </header>

            <div className="customer-print-ribbon">
              <span>شماره فاکتور: {invoiceNo}</span>
              <strong>پیش‌فاکتور فروش کالا و خدمات</strong>
              <span>واحد پول: تومان</span>
            </div>

            <div className="customer-print-meta">
              <section>
                <h4>مشخصات فاکتور</h4>
                <p><b>شماره:</b> {invoiceNo}</p>
                <p><b>تاریخ:</b> {invoiceDate}</p>
                <p><b>وضعیت:</b> پیش‌فاکتور</p>
                <p><b>اعتبار:</b> {formatNumber(SITE_CONFIG.pricing.validityDays)} روز</p>
              </section>
              <section>
                <h4>مشخصات خریدار</h4>
                <p><b>طرف حساب:</b> {customerName.trim() || '—'}</p>
                <p><b>شماره تماس:</b> {customerPhone.trim() || '—'}</p>
                <p><b>نشانی پروژه:</b> {projectAddress.trim() || '—'}</p>
                <p><b>پوشش اقلام:</b> {antiRust ? 'با ضدزنگ' : 'بدون ضدزنگ'}</p>
              </section>
            </div>

            <table className="print-table invoice-items-print customer-print-table">
              <thead>
                <tr>
                  <th>ردیف</th><th>شرح کالا / مشخصات</th><th>مقدار</th><th>واحد</th>
                  <th>قیمت واحد{antiRust ? ' با ضدزنگ' : ''}</th><th>تخفیف</th><th>جمع</th>
                </tr>
              </thead>
              <tbody>
                {invoiceItems.map((item, index) => (
                  <tr key={item.id}>
                    <td>{formatNumber(index + 1)}</td>
                    <td><strong>{item.name}</strong><small>{item.dimensions}</small></td>
                    <td>{formatNumber(item.quantity)}</td>
                    <td>{item.unit}</td>
                    <td>{formatNumber(item.priceToman)}</td>
                    <td>{formatNumber(item.discountToman)}</td>
                    <td><strong>{formatNumber(item.payableToman)}</strong></td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="customer-print-bottom-grid">
              <section className="customer-print-summary">
                <h4>خلاصه مبالغ</h4>
                <div><span>جمع کل اقلام{antiRust ? ' (با ضدزنگ)' : ''}</span><strong>{formatToman(invoiceSubtotal)}</strong></div>
                <div><span>جمع تخفیف‌ها</span><strong>{formatToman(invoiceDiscountTotal)}</strong></div>
                <div><span>{vatEnabled ? 'مبلغ مشمول مالیات' : 'جمع پس از تخفیف'}</span><strong>{formatToman(invoiceTaxableTotal)}</strong></div>
                <div><span>{invoiceTaxLabel}</span><strong>{formatToman(vatAmount)}</strong></div>
                <div className="customer-print-summary-final"><span>مبلغ قابل پرداخت</span><strong>{formatToman(invoiceTotal)}</strong></div>
              </section>
              <section className="customer-print-description">
                <h4>توضیحات</h4>
                <p>{invoiceNotes.trim() || '—'}</p>
                <small>این سند پیش‌فاکتور است، نه صورتحساب رسمی مالیاتی. {vatEnabled ? 'مالیات ۱۰٪ با انتخاب شما منظور شده است؛ شمول و نرخ قابل اعمال باید پیش از صدور رسمی کنترل شود.' : 'مالیات بر ارزش افزوده در این پیش‌فاکتور محاسبه نشده است.'}</small>
                <small>{SITE_CONFIG.pricing.shippingAndInstallationMessage}</small>
              </section>
            </div>

            <div className="customer-print-payable">
              <span>مبلغ قابل پرداخت{vatEnabled ? ' با مالیات' : ''}</span>
              <strong>{formatToman(invoiceTotal)}</strong>
            </div>

            <div className="customer-print-signatures">
              <span>امضای خریدار</span>
              <span>امضای فروشنده</span>
              <span>تأیید سفارش / تحویل</span>
            </div>
            <footer className="customer-print-footer">
              <span>مهندس وال‌پست</span>
              <span>این سند پیش‌فاکتور است؛ شمول و نرخ مالیات باید پیش از صدور صورتحساب رسمی بررسی شود.</span>
              <i aria-hidden="true" />
            </footer>
          </section>
        </div>,
        document.body
      )}
    </section>
  )
}
