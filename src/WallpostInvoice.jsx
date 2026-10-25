import { useEffect, useMemo, useState } from 'react'

const DENSITY = 7850
const THICKNESS_M = 0.002
const PRICE_FACTOR = 1.2

const initialItems = [
  { id: 'column-channel', name: 'ناودانی منقطع کنار ستون', code: 'C', lengthCm: 30, webCm: 15.5, flangeCm: 7, quantity: 0 },
  { id: 'ceiling-channel', name: 'ناودانی منقطع زیر سقف', code: 'C', lengthCm: 20, webCm: 15.5, flangeCm: 7, quantity: 0 },
  { id: 'middle-post', name: 'وادار میانی', code: 'H', lengthCm: 300, webCm: 15.5, flangeCm: 5, quantity: 0 },
  { id: 'end-post', name: 'وادار انتهایی', code: 'U', lengthCm: 300, webCm: 15.5, flangeCm: 5, quantity: 0 },
  { id: 'horizontal-post', name: 'وادار افقی', code: 'H', lengthCm: 100, webCm: 15.5, flangeCm: 5, quantity: 0 },
]

function toNumber(value) {
  const normalized = String(value ?? '')
    .replace(/[۰-۹]/g, (digit) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(digit))
    .replace(/٫/g, '.')
    .replace(/[٬،,]/g, '')
    .trim()
  const number = Number(normalized)
  return normalized && Number.isFinite(number) ? number : 0
}

function formatNumber(value, digits = 2) {
  return Number(value || 0).toLocaleString('fa-IR', { maximumFractionDigits: digits })
}

function itemWeightKg(item) {
  // Estimate from developed flat width = web + two flanges. Bend allowance/waste are not included.
  const developedWidthM = (item.webCm + 2 * item.flangeCm) / 100
  const lengthM = item.lengthCm / 100
  return developedWidthM * lengthM * THICKNESS_M * DENSITY
}

export default function WallpostInvoice({ analysis, file }) {
  const [planUrl, setPlanUrl] = useState('')
  useEffect(() => {
    if (!file) { setPlanUrl(''); return undefined }
    const url = URL.createObjectURL(file)
    setPlanUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [file])
  const [basePrice, setBasePrice] = useState('180000')
  const [items, setItems] = useState(initialItems)
  const [projectName, setProjectName] = useState('')
  const [city, setCity] = useState('')
  const [priceSource, setPriceSource] = useState('')

  const totals = useMemo(() => {
    return items.reduce((sum, item) => {
      const weight = itemWeightKg(item)
      const totalWeight = weight * item.quantity
      const unitPrice = weight * toNumber(basePrice) * PRICE_FACTOR
      return {
        weight: sum.weight + totalWeight,
        amount: sum.amount + unitPrice * item.quantity,
      }
    }, { weight: 0, amount: 0 })
  }, [items, basePrice])

  function updateItem(id, field, value) {
    setItems((current) => current.map((item) => item.id === id
      ? { ...item, [field]: Math.max(0, toNumber(value)) }
      : item))
  }

  return (
    <section className="work-panel wallpost-invoice-tool" dir="rtl">
      <div className="invoice-tool-heading">
        <div>
          <h3>برآورد وزن و فاکتور وال‌پست</h3>
          <p>تعدادها را پس از کنترل نقشه وارد کن. این نسخه وزن نظری ورق را محاسبه می‌کند.</p>
        </div>
        <button className="primary-button" type="button" onClick={() => window.print()}>چاپ / ذخیره PDF</button>
      </div>

      <div className="invoice-input-grid">
        <label>نام پروژه<input value={projectName} maxLength={120} onChange={(event) => setProjectName(event.target.value)} placeholder="نام پروژه" /></label>
        <label>شهر<input value={city} maxLength={80} onChange={(event) => setCity(event.target.value)} placeholder="شهر پروژه" /></label>
        <label>قیمت پایه هر کیلو ورق (تومان)<input inputMode="decimal" value={basePrice} onChange={(event) => setBasePrice(event.target.value)} placeholder="قیمت را از منبع روز وارد کن" /></label>
        <label>منبع و تاریخ قیمت<input value={priceSource} maxLength={180} onChange={(event) => setPriceSource(event.target.value)} placeholder="نام سایت و تاریخ بررسی" /></label>
        <div className="invoice-effective-price"><span>قیمت مؤثر پس از ضریب ۱٫۲۰</span><strong>{formatNumber(toNumber(basePrice) * PRICE_FACTOR, 0)} تومان به‌ازای هر کیلوگرم</strong></div>
      </div>

      <div className="invoice-table-wrap">
        <table className="invoice-table">
          <thead><tr><th>شرح قطعه</th><th>ابعاد (سانتی‌متر)</th><th>تعداد</th><th>وزن واحد (کیلوگرم)</th><th>وزن کل</th><th>قیمت واحد (تومان)</th><th>مبلغ کل</th></tr></thead>
          <tbody>
            {items.map((item) => {
              const weight = itemWeightKg(item)
              const unitPrice = weight * toNumber(basePrice) * PRICE_FACTOR
              return <tr key={item.id}>
                <td><strong>{item.name}</strong><small>{item.code} — ورق ۲ میلی‌متر</small></td>
                <td>
                  <div className="dimension-inputs">
                    <label>طول<input aria-label={item.name + ' طول'} inputMode="decimal" value={item.lengthCm} onChange={(event) => updateItem(item.id, 'lengthCm', event.target.value)} /></label>
                    <label>جان<input aria-label={item.name + ' جان'} inputMode="decimal" value={item.webCm} onChange={(event) => updateItem(item.id, 'webCm', event.target.value)} /></label>
                    <label>بال<input aria-label={item.name + ' بال'} inputMode="decimal" value={item.flangeCm} onChange={(event) => updateItem(item.id, 'flangeCm', event.target.value)} /></label>
                  </div>
                </td>
                <td><input className="quantity-input" aria-label={'تعداد ' + item.name} inputMode="numeric" value={item.quantity} onChange={(event) => updateItem(item.id, 'quantity', event.target.value)} /></td>
                <td>{formatNumber(weight, 3)}</td>
                <td>{formatNumber(weight * item.quantity, 2)}</td>
                <td>{formatNumber(unitPrice, 0)}</td>
                <td>{formatNumber(unitPrice * item.quantity, 0)}</td>
              </tr>
            })}
          </tbody>
        </table>
      </div>

      <div className="invoice-total-row">
        <div><span>وزن کل نظری</span><strong>{formatNumber(totals.weight)} کیلوگرم</strong></div>
        <div><span>ضریب قیمت</span><strong>۱٫۲۰</strong></div>
        <div><span>مبلغ کل برآورد</span><strong>{formatNumber(totals.amount, 0)} تومان</strong></div>
      </div>

      {analysis && <div className="invoice-analysis-summary">
        <strong>خلاصه بررسی نقشه بارگذاری‌شده:</strong> {analysis.summary || 'خلاصه‌ای ثبت نشده است'}
        <p>تعداد قطعات این فاکتور هنوز از روی مختصات و اندازه‌های قطعی نقشه به‌صورت خودکار تأیید نشده؛ تعدادها را فقط پس از بازبینی وارد کن.</p>
      </div>}

      <p className="invoice-caveat">مبنای محاسبه: چگالی فولاد ۷٬۸۵۰ کیلوگرم بر مترمکعب، ضخامت ۲ میلی‌متر و ضریب ۱٫۲۰. وزن بالا نظری است و پرت ورق، شعاع خم، سوراخ‌کاری، صفحه اتصال، پیچ و رول‌پلاک را شامل نمی‌شود. قیمت پایه و منبع آن در این نسخه دستی وارد می‌شود؛ قیمت زنده از سایت‌های فروش آهن هنوز متصل نشده است.</p>
      {priceSource && <p className="invoice-price-source">منبع قیمت ثبت‌شده: {priceSource}</p>}
      <section className="invoice-plan-page">
        <h2>صفحه دوم — نقشه اصلی پروژه</h2>
        <p>این صفحه فقط نسخه اصلی نقشه بارگذاری‌شده را نشان می‌دهد. جانمایی خودکار وال‌پست و نشانه‌گذاری تأییدشده هنوز آماده نیست؛ هیچ محل اجرایی به‌صورت حدسی روی نقشه اضافه نشده است.</p>
        {planUrl && file?.type?.startsWith('image/') && <img className="invoice-plan-image" src={planUrl} alt="نقشه اصلی بارگذاری‌شده" />}
        {planUrl && file?.type === 'application/pdf' && <iframe className="invoice-plan-pdf" src={planUrl} title="نقشه اصلی PDF" />}
        {!planUrl && <p>فایل نقشه برای نمایش در دسترس نیست.</p>}
      </section>
      <style>{`
        .wallpost-invoice-tool { margin-top: 22px; }
        .invoice-tool-heading { display:flex; justify-content:space-between; align-items:flex-start; gap:14px; flex-wrap:wrap; }
        .invoice-tool-heading h3 { margin:0 0 8px; }
        .invoice-tool-heading p,.invoice-caveat,.invoice-analysis-summary p { color:#667085; font-size:12px; line-height:1.9; }
        .invoice-effective-price { display:grid; align-content:center; gap:6px; padding:10px 12px; border:1px solid #dfe3e8; border-radius:7px; }
        .invoice-effective-price span { font-size:12px; color:#667085; }
        .invoice-effective-price strong { font-size:15px; }
        .invoice-input-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:12px; margin:18px 0; }
        .invoice-input-grid label { display:grid; gap:6px; font-size:12px; font-weight:700; }
        .invoice-input-grid input,.dimension-inputs input,.quantity-input { width:100%; min-width:58px; border:1px solid #dfe3e8; border-radius:7px; padding:8px; background:#fff; color:#20242b; }
        .invoice-table-wrap { overflow-x:auto; }
        .invoice-table { width:100%; border-collapse:collapse; font-size:12px; background:#fff; }
        .invoice-table th,.invoice-table td { border:1px solid #e5e7eb; padding:9px 7px; text-align:center; white-space:nowrap; }
        .invoice-table th { background:#f7f8fa; }
        .invoice-table td:first-child { text-align:right; }
        .invoice-table small { display:block; color:#667085; margin-top:4px; }
        .dimension-inputs { display:flex; gap:4px; }
        .dimension-inputs label { display:grid; gap:3px; font-size:10px; }
        .dimension-inputs input { width:58px; padding:5px; }
        .quantity-input { width:72px; }
        .invoice-total-row { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:10px; margin-top:16px; }
        .invoice-total-row div { background:#f7f8fa; border-radius:9px; padding:12px; }
        .invoice-total-row span,.invoice-total-row strong { display:block; }
        .invoice-total-row span { color:#667085; font-size:11px; }
        .invoice-total-row strong { margin-top:6px; font-size:15px; }
        .invoice-analysis-summary { margin-top:16px; padding:12px; border:1px solid #ead8a7; border-radius:8px; line-height:1.9; }
        .invoice-caveat { margin-top:14px; }
        .invoice-plan-page { margin-top:24px; padding-top:18px; border-top:2px solid #222; break-before:page; page-break-before:always; }
        .invoice-plan-page h2 { font-size:18px; }
        .invoice-plan-page p { font-size:12px; line-height:1.8; color:#667085; }
        .invoice-plan-image { display:block; max-width:100%; max-height:230mm; width:auto; height:auto; object-fit:contain; margin:12px auto; }
        .invoice-plan-pdf { width:100%; height:230mm; border:0; }
        @media(max-width:650px) { .invoice-input-grid,.invoice-total-row { grid-template-columns:1fr; } }
        @media print {
          body * { visibility:hidden; }
          .wallpost-invoice-tool,.wallpost-invoice-tool * { visibility:visible; }
          .wallpost-invoice-tool { position:absolute; inset:0; width:100%; margin:0; border:0; box-shadow:none; }
          .wallpost-invoice-tool button { display:none; }
          .invoice-table { font-size:9px; }
          .invoice-plan-page { break-before:page; page-break-before:always; }
          .invoice-plan-image { max-height:235mm; }
          .invoice-plan-pdf { height:235mm; }
          .invoice-table th,.invoice-table td { padding:4px 3px; }
        }
      `}</style>
    </section>
  )
}
