import { useEffect, useMemo, useState } from 'react'

const DENSITY = 7850
const THICKNESS_M = 0.002
const PRICE_FACTOR = 1.2

const initialItems = [
  { id: 'column-channel', name: 'ناودانی منقطع کنار ستون', code: 'C', lengthCm: 30, webCm: 15.5, flangeCm: 7, quantity: 0, manualUnitPrice: '' },
  { id: 'ceiling-channel', name: 'ناودانی منقطع زیر سقف', code: 'C', lengthCm: 20, webCm: 15.5, flangeCm: 7, quantity: 0, manualUnitPrice: '' },
  { id: 'middle-post', name: 'وادار میانی', code: 'H', lengthCm: 300, webCm: 15.5, flangeCm: 5, quantity: 0, manualUnitPrice: '' },
  { id: 'end-post', name: 'وادار انتهایی', code: 'U', lengthCm: 300, webCm: 15.5, flangeCm: 5, quantity: 0, manualUnitPrice: '' },
  { id: 'horizontal-post', name: 'وادار افقی', code: 'H', lengthCm: 100, webCm: 15.5, flangeCm: 5, quantity: 0, manualUnitPrice: '' },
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
  const [customer, setCustomer] = useState('')
  const [customerPhone, setCustomerPhone] = useState('')
  const [invoiceNumber, setInvoiceNumber] = useState('FACT-225')
  const [invoiceDate, setInvoiceDate] = useState('1405/08/04')
  const [paymentStatus, setPaymentStatus] = useState('تسویه نشده')
  const [discount, setDiscount] = useState('0')
  const [taxPercent, setTaxPercent] = useState('0')
  const [deposit, setDeposit] = useState('0')
  const [previousDebt, setPreviousDebt] = useState('0')
  const [shipping, setShipping] = useState('0')
  const [description, setDescription] = useState('ورق سیاه ۲ میلی‌متر، فولاد ST37\\nمطابق آیین‌نامه ۲۸۰۰؛ ویرایش پنجم')

  const totals = useMemo(() => {
    return items.reduce((sum, item) => {
      const weight = itemWeightKg(item)
      const totalWeight = weight * item.quantity
      const unitPrice = item.manualUnitPrice !== '' ? toNumber(item.manualUnitPrice) : weight * toNumber(basePrice) * PRICE_FACTOR
      return {
        weight: sum.weight + totalWeight,
        amount: sum.amount + unitPrice * item.quantity,
      }
    }, { weight: 0, amount: 0 })
  }, [items, basePrice])

  const discountAmount = Math.min(totals.amount, Math.max(0, toNumber(discount)))
  const taxAmount = Math.max(0, totals.amount - discountAmount) * Math.max(0, toNumber(taxPercent)) / 100
  const payable = Math.max(0, totals.amount - discountAmount + taxAmount + Math.max(0, toNumber(previousDebt)) + Math.max(0, toNumber(shipping)) - Math.max(0, toNumber(deposit)))

  function updateItem(id, field, value) {
    setItems((current) => current.map((item) => item.id === id
      ? { ...item, [field]: Math.max(0, toNumber(value)) }
      : item))
  }

  return (
    <section className="work-panel wallpost-invoice-tool" dir="rtl">
      <div className="invoice-print-header"><div className="invoice-brand-mark">م</div><h1>مهندس وال‌پست</h1><p>فروش و اجرای تخصصی وال‌پست</p><p>خیابان قدس، ساختمان ریزدنس، طبقه اول — تلفن: 09149458870</p><div className="invoice-yellow-title">فاکتور فروش کالا / سرویس</div></div>
      <div className="invoice-tool-heading">
        <div>
          <h3>برآورد وزن و فاکتور وال‌پست</h3>
          <p>تعدادها را پس از کنترل نقشه وارد کن. این نسخه وزن نظری ورق را محاسبه می‌کند.</p>
        </div>
        <button className="primary-button" type="button" onClick={() => window.print()}>چاپ / ذخیره PDF</button>
      </div>

      <div className="invoice-meta-grid"><label>شماره فاکتور<input value={invoiceNumber} onChange={(event) => setInvoiceNumber(event.target.value)} /></label><label>تاریخ فاکتور<input value={invoiceDate} onChange={(event) => setInvoiceDate(event.target.value)} /></label><label>طرف حساب / مشتری<input value={customer} onChange={(event) => setCustomer(event.target.value)} placeholder="نام مشتری یا شرکت" /></label><label>شماره تماس مشتری<input value={customerPhone} onChange={(event) => setCustomerPhone(event.target.value)} inputMode="tel" /></label><label>وضعیت پرداخت<select value={paymentStatus} onChange={(event) => setPaymentStatus(event.target.value)}><option>تسویه نشده</option><option>بخشی پرداخت شده</option><option>تسویه شده</option></select></label></div>
      <div className="invoice-input-grid">
        <label>نام پروژه<input value={projectName} maxLength={120} onChange={(event) => setProjectName(event.target.value)} placeholder="نام پروژه" /></label>
        <label>شهر<input value={city} maxLength={80} onChange={(event) => setCity(event.target.value)} placeholder="شهر پروژه" /></label>
        <label>قیمت پایه هر کیلو ورق (تومان)<input inputMode="decimal" value={basePrice} onChange={(event) => setBasePrice(event.target.value)} placeholder="قیمت را از منبع روز وارد کن" /></label>
        <label>منبع و تاریخ قیمت<input value={priceSource} maxLength={180} onChange={(event) => setPriceSource(event.target.value)} placeholder="نام سایت و تاریخ بررسی" /></label>
        <div className="invoice-effective-price"><span>قیمت مؤثر پس از ضریب ۱٫۲۰</span><strong>{formatNumber(toNumber(basePrice) * PRICE_FACTOR, 0)} تومان به‌ازای هر کیلوگرم</strong></div>
      </div>

      <div className="invoice-table-wrap">
        <table className="invoice-table">
          <thead><tr><th>شرح قطعه</th><th>ابعاد (سانتی‌متر)</th><th>تعداد</th><th>وزن واحد (کیلوگرم)</th><th>وزن کل</th><th>قیمت واحد (قابل ویرایش)</th><th>مبلغ کل</th></tr></thead>
          <tbody>
            {items.map((item) => {
              const weight = itemWeightKg(item)
              const unitPrice = item.manualUnitPrice !== '' ? toNumber(item.manualUnitPrice) : weight * toNumber(basePrice) * PRICE_FACTOR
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
                <td><input className="unit-price-input" aria-label={"قیمت واحد " + item.name} inputMode="numeric" placeholder={formatNumber(weight * toNumber(basePrice) * PRICE_FACTOR, 0)} value={item.manualUnitPrice} onChange={(event) => setItems((current) => current.map((row) => row.id === item.id ? { ...row, manualUnitPrice: event.target.value.replace(/[^0-9۰-۹٬,]/g, "") } : row))} /><small>خالی = محاسبه وزنی</small></td>
                <td>{formatNumber(unitPrice * item.quantity, 0)}</td>
              </tr>
            })}
          </tbody>
        </table>
      </div>

      <div className="invoice-adjustments"><label>تخفیف (تومان)<input inputMode="decimal" value={discount} onChange={(event) => setDiscount(event.target.value)} /></label><label>مالیات (%)<input inputMode="decimal" value={taxPercent} onChange={(event) => setTaxPercent(event.target.value)} /></label><label>بیعانه (تومان)<input inputMode="decimal" value={deposit} onChange={(event) => setDeposit(event.target.value)} /></label><label>بدهی قبلی (تومان)<input inputMode="decimal" value={previousDebt} onChange={(event) => setPreviousDebt(event.target.value)} /></label><label>هزینه ارسال (تومان)<input inputMode="decimal" value={shipping} onChange={(event) => setShipping(event.target.value)} /></label></div>
      <div className="invoice-total-row">
        <div><span>وزن کل نظری</span><strong>{formatNumber(totals.weight)} کیلوگرم</strong></div>
        <div><span>ضریب قیمت</span><strong>۱٫۲۰</strong></div>
        <div><span>جمع اقلام</span><strong>{formatNumber(totals.amount, 0)} تومان</strong></div>
      </div>

      <div className="invoice-bottom-grid"><section className="invoice-bank-box"><h4>اطلاعات پرداخت</h4><p>بانک: بانک مهر ایران</p><p>نام صاحب حساب: شاهو چکاله</p><p>شماره کارت / حساب / شبا: برای تکمیل توسط فروشنده</p></section><section className="invoice-description-box"><label>توضیحات فنی فاکتور<textarea value={description} onChange={(event) => setDescription(event.target.value)} rows={4} /></label></section></div><div className="invoice-payable"><span>مبلغ قابل پرداخت</span><strong>{formatNumber(payable, 0)} تومان</strong><small>جمع اقلام − تخفیف + مالیات + بدهی قبلی + ارسال − بیعانه</small></div><div className="invoice-signatures"><span>امضای خریدار</span><span>امضای فروشنده</span><span>تأیید اجرای ساختمان</span></div>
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
        .wallpost-invoice-tool { margin-top: 22px; color:#20242b; }
        .invoice-print-header { text-align:center; border-bottom:2px solid #d6c600; padding:8px 0 12px; margin-bottom:14px; }
        .invoice-brand-mark { width:42px; height:42px; display:grid; place-items:center; margin:0 auto 5px; background:#252525; color:#e2ce00; font-weight:900; font-size:26px; }
        .invoice-print-header h1 { font-size:24px; margin:4px 0; } .invoice-print-header p { font-size:11px; margin:4px 0; }
        .invoice-yellow-title { margin-top:12px; padding:8px; background:#d6c600; color:#fff; font-size:17px; font-weight:800; }
        .invoice-meta-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:10px 16px; margin:16px 0; }
        .invoice-meta-grid label,.invoice-adjustments label { display:grid; gap:5px; font-size:12px; font-weight:700; }
        .invoice-meta-grid input,.invoice-meta-grid select,.invoice-adjustments input,.invoice-description-box textarea { width:100%; min-width:0; border:1px solid #dfe3e8; border-radius:6px; padding:8px; background:#fff; color:#20242b; font:inherit; }
        .invoice-adjustments { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:10px; margin-top:14px; }
        .invoice-bottom-grid { display:grid; grid-template-columns:1fr 1fr; gap:12px; margin-top:16px; }
        .invoice-bank-box,.invoice-description-box { border:1px solid #c8c8c8; padding:12px; font-size:12px; line-height:1.8; }
        .invoice-bank-box h4 { margin:0 0 6px; } .invoice-bank-box p { margin:4px 0; }
        .invoice-description-box label { display:grid; gap:8px; font-weight:700; }
        .invoice-payable { margin-top:12px; background:#d6c600; color:#fff; padding:14px; display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; }
        .invoice-payable strong { font-size:19px; } .invoice-payable small { flex-basis:100%; }
        .invoice-signatures { display:flex; justify-content:space-between; gap:12px; margin:45px 0 12px; font-size:11px; }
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
        .quantity-input { width:72px; }\n        .unit-price-input { width:115px; max-width:100%; border:1px solid #dfe3e8; border-radius:6px; padding:7px; background:#fff; color:#20242b; }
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
        @media(max-width:650px) { .invoice-input-grid,.invoice-total-row,.invoice-meta-grid,.invoice-adjustments,.invoice-bottom-grid { grid-template-columns:1fr; } }
        @media print {
          @page { size: A4 portrait; margin: 10mm; }
          body * { visibility:hidden; }
          .wallpost-invoice-tool,.wallpost-invoice-tool * { visibility:visible; }
          .wallpost-invoice-tool { position:absolute; left:0; top:0; width:100%; margin:0; padding:0; border:0; box-shadow:none; background:#fff; color:#111; }
          .wallpost-invoice-tool button { display:none !important; }
          .invoice-table { font-size:8px; table-layout:auto; }
          .invoice-table th,.invoice-table td { padding:3px 2px; white-space:normal; }
          .dimension-inputs { gap:2px; }
          .dimension-inputs input { width:38px; min-width:0; padding:2px; border:0; }
          .quantity-input,.unit-price-input,.invoice-meta-grid input,.invoice-meta-grid select,.invoice-input-grid input,.invoice-adjustments input,.invoice-description-box textarea { border:0; padding:1px; background:transparent; color:#111; appearance:none; }
          .invoice-plan-page { break-before:page; page-break-before:always; margin:0; padding:0; border:0; }
          .invoice-plan-image { max-height:250mm; max-width:100%; }
          .invoice-plan-pdf { height:250mm; }
          .invoice-signatures { break-inside:avoid; }
          .invoice-bottom-grid,.invoice-payable,.invoice-total-row { break-inside:avoid; }
        }
      `}</style>
    </section>
  )
}
