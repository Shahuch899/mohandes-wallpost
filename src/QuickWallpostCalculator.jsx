import { useEffect, useRef, useState } from 'react'
import { DEFAULT_WALLPOST_RULES } from './engineering/wallpostRules.js'
import EngineeringReviewPanel from './EngineeringReviewPanel.jsx'
import { SITE_CONFIG, hasSiteValue } from './config/site.ts'
import { trackSiteEvent } from './config/analytics.js'
import { formatFaNumber } from './utils/formatFaNumber.js'
import { ANTI_RUST_PRICE_PER_KG, calculateQuoteTotals, GENERAL_VAT_RATE } from './utils/quoteMath.js'

const MAX_FILE_BYTES = 10 * 1024 * 1024
const allowedTypes = new Set(['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])

function invoiceNumber(value) {
  const normalized = String(value ?? '')
    .replace(/[۰-۹]/g, (digit) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(digit))
    .replace(/[٠-٩]/g, (digit) => '٠١٢٣٤٥٦٧٨٩'.indexOf(digit))
    .replace(/[٬،,]/g, '')
    .replace(/٫/g, '.')
    .trim()
  const number = Number(normalized)
  return normalized && Number.isFinite(number) && number >= 0 ? number : 0
}

function invoiceMoney(value) {
  return formatFaNumber(Number(value || 0), { maximumFractionDigits: 0 })
}

function invoiceDecimal(value, digits = 2) {
  return formatFaNumber(Number(value || 0), { maximumFractionDigits: digits })
}

const initialMaterialItems = [
  { id: 'column-channel', name: 'ناودانی منقطع کنار ستون (بال نمونه ۷ cm)', kind: 'profile', lengthCm: String(DEFAULT_WALLPOST_RULES.columnConnection.interruptedChannelLengthCm), webCm: String(DEFAULT_WALLPOST_RULES.columnConnection.webCmFor15CmWall), flangeCm: String(DEFAULT_WALLPOST_RULES.columnConnection.flangeCm), thicknessMm: String(DEFAULT_WALLPOST_RULES.columnConnection.sheetThicknessMm), quantity: '', unitPrice: '' },
  { id: 'ceiling-channel', name: 'ناودانی منقطع زیر تیر (بال نمونه ۷ cm)', kind: 'profile', lengthCm: String(DEFAULT_WALLPOST_RULES.underBeamConnection.interruptedChannelLengthCm), webCm: String(DEFAULT_WALLPOST_RULES.underBeamConnection.webCmFor15CmWall), flangeCm: String(DEFAULT_WALLPOST_RULES.underBeamConnection.flangeCm), thicknessMm: String(DEFAULT_WALLPOST_RULES.columnConnection.sheetThicknessMm), quantity: '', unitPrice: '' },
  { id: 'middle-post', name: 'وادار میانی H', kind: 'profile', lengthCm: String(DEFAULT_WALLPOST_RULES.verticalProfiles.exampleHeightCm), webCm: String(DEFAULT_WALLPOST_RULES.verticalProfiles.webCmFor15CmWall), flangeCm: String(DEFAULT_WALLPOST_RULES.verticalProfiles.flangeCm), thicknessMm: '2', quantity: '', unitPrice: '' },
  { id: 'end-post', name: 'وادار انتهایی U', kind: 'profile', lengthCm: String(DEFAULT_WALLPOST_RULES.verticalProfiles.exampleHeightCm), webCm: String(DEFAULT_WALLPOST_RULES.verticalProfiles.webCmFor15CmWall), flangeCm: String(DEFAULT_WALLPOST_RULES.verticalProfiles.flangeCm), thicknessMm: '2', quantity: '', unitPrice: '' },
  { id: 'horizontal-post', name: 'وادار افقی (طول نمونه)', kind: 'profile', lengthCm: '100', webCm: '15.5', flangeCm: '5', thicknessMm: '2', quantity: '', unitPrice: '' },
  { id: 'base-plate', name: 'صفحه اتصال ۱۰×۲۰ سانتی‌متر', kind: 'plate', lengthCm: String(DEFAULT_WALLPOST_RULES.basePlate.lengthCm), webCm: String(DEFAULT_WALLPOST_RULES.basePlate.widthCm), flangeCm: '0', thicknessMm: String(DEFAULT_WALLPOST_RULES.basePlate.thicknessMm), quantity: '', unitPrice: '' },
]

function itemWeightKg(item) {
  const lengthM = invoiceNumber(item.lengthCm) / 100
  const widthCm = item.kind === 'plate'
    ? invoiceNumber(item.webCm)
    : invoiceNumber(item.webCm) + 2 * invoiceNumber(item.flangeCm)
  const widthM = widthCm / 100
  const thicknessM = invoiceNumber(item.thicknessMm) / 1000
  return lengthM * widthM * thicknessM * 7850
}

function uploadPlanWithProgress(url, formData, signal, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', url)
    xhr.withCredentials = true
    xhr.timeout = 60000
    xhr.responseType = 'json'
    xhr.upload.addEventListener('progress', (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100))
    })
    xhr.addEventListener('load', () => {
      const payload = xhr.response || {}
      resolve({
        ok: xhr.status >= 200 && xhr.status < 300,
        status: xhr.status,
        json: async () => payload,
      })
    })
    xhr.addEventListener('error', () => reject(new Error('ارتباط اینترنت برقرار نشد.')))
    xhr.addEventListener('timeout', () => reject(new Error('زمان ارسال نقشه به پایان رسید.')))
    xhr.addEventListener('abort', () => reject(new DOMException('درخواست لغو شد.', 'AbortError')))
    if (signal) {
      if (signal.aborted) {
        xhr.abort()
        return
      }
      signal.addEventListener('abort', () => xhr.abort(), { once: true })
    }
    xhr.send(formData)
  })
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const value = String(reader.result || '')
      const comma = value.indexOf(',')
      resolve(comma >= 0 ? value.slice(comma + 1) : '')
    }
    reader.onerror = () => reject(new Error('خواندن فایل ناموفق بود.'))
    reader.readAsDataURL(file)
  })
}

export default function QuickWallpostCalculator({ onOpenAccount, onEngineerRequest, onOpenProducts }) {
  const [file, setFile] = useState(null)
  const [previewUrl, setPreviewUrl] = useState('')
  useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl) }, [previewUrl])

  const [wallHeight, setWallHeight] = useState('3')
  const [clearWallHeightMeters, setClearWallHeightMeters] = useState('')
  const [exteriorWallThicknessCm, setExteriorWallThicknessCm] = useState('15')
  const [interiorWallThicknessCm, setInteriorWallThicknessCm] = useState('10')
  const [antiRust, setAntiRust] = useState(false)
  const [editingHeight, setEditingHeight] = useState(false)
  const [notes, setNotes] = useState('')
  const [busy, setBusy] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const analysisAbortController = useRef(null)
  const [message, setMessage] = useState('')
  const [result, setResult] = useState(null)
  const [materialItems, setMaterialItems] = useState(initialMaterialItems)
  const [invoiceNo, setInvoiceNo] = useState('FACT-001')
  const [invoiceDate, setInvoiceDate] = useState(new Date().toISOString().slice(0, 10))
  const [customerName, setCustomerName] = useState('')
  const [customerPhone, setCustomerPhone] = useState('')
  const [customerAddress, setCustomerAddress] = useState('')
  const [sellerAddress, setSellerAddress] = useState('')
  const [sellerPhone, setSellerPhone] = useState(hasSiteValue(SITE_CONFIG.contact.phone) ? SITE_CONFIG.contact.phone : '')
  const [paymentStatus, setPaymentStatus] = useState('تسویه نشده')
  const [invoiceDiscount, setInvoiceDiscount] = useState('0')
  const [invoiceTaxPercent, setInvoiceTaxPercent] = useState(String(GENERAL_VAT_RATE * 100))
  const [invoiceVatEnabled, setInvoiceVatEnabled] = useState(false)
  const [invoiceDescription, setInvoiceDescription] = useState('فروش و اجرای تخصصی وال‌پست')
  const [bankDetails, setBankDetails] = useState('')



  const materialTotals = materialItems.reduce((sum, item) => {
    const unitWeight = itemWeightKg(item)
    const quantity = invoiceNumber(item.quantity)
    const baseUnitPrice = invoiceNumber(item.unitPrice)
    const antiRustUnitPrice = antiRust ? Math.round(unitWeight * ANTI_RUST_PRICE_PER_KG) : 0
    return {
      weight: sum.weight + unitWeight * quantity,
      baseAmount: sum.baseAmount + baseUnitPrice * quantity,
      antiRustAmount: sum.antiRustAmount + antiRustUnitPrice * quantity,
      amount: sum.amount + (baseUnitPrice + antiRustUnitPrice) * quantity,
    }
  }, { weight: 0, baseAmount: 0, antiRustAmount: 0, amount: 0 })

  const invoiceDiscountAmount = Math.min(materialTotals.amount, invoiceNumber(invoiceDiscount))
  const invoiceTotals = calculateQuoteTotals({
    subtotal: materialTotals.amount,
    discount: invoiceDiscountAmount,
    vatRate: invoiceVatEnabled ? Math.min(100, invoiceNumber(invoiceTaxPercent)) / 100 : 0,
  })
  const invoiceTaxAmount = invoiceTotals.vatAmount
  const invoicePayable = invoiceTotals.total

  function updateMaterialItem(id, field, value) {
    setMaterialItems((current) => current.map((item) =>
      item.id === id ? { ...item, [field]: value } : item
    ))
  }

  function syncVerticalLengthsToHeight() {
    const lengthCm = String(Math.round(invoiceNumber(wallHeight) * 100))
    setMaterialItems((current) => current.map((item) =>
      item.id === 'middle-post' || item.id === 'end-post'
        ? { ...item, lengthCm }
        : item
    ))
  }

  function transferEstimateToInvoice() {
    const estimateItems = Array.isArray(result?.priceEstimate?.items) ? result.priceEstimate.items : []
    const transferable = estimateItems.filter((item) =>
      typeof item.productId === 'string' && item.productId.length > 0 &&
      Number.isFinite(Number(item.quantity)) && Number(item.quantity) > 0
    )
    if (!transferable.length || typeof onOpenProducts !== 'function') {
      setMessage('برای انتقال خودکار، شناسه محصول و تعداد معتبر در برآورد لازم است. می‌توانید اقلام را در صفحه محصولات دستی انتخاب کنید.')
      return
    }

    try {
      const key = 'mohandes-wallpost-invoice-draft'
      const saved = JSON.parse(window.localStorage.getItem(key) || 'null')
      const existingData = saved?.version === 1 && saved.data && typeof saved.data === 'object' ? saved.data : {}
      const quantities = { ...(existingData.quantities || {}) }
      for (const item of transferable) {
        quantities[item.productId] = Math.min(999, Math.max(0, Math.round(Number(item.quantity))))
      }
      const notes = [
        existingData.invoiceNotes || '',
        'اقلام منتقل‌شده از برآورد مقدماتی نقشه؛ تعدادها باید پیش از تأیید سفارش کنترل شوند.',
      ].filter(Boolean).join('\n')
      window.localStorage.setItem(key, JSON.stringify({
        version: 1,
        data: { ...existingData, quantities, antiRust, invoiceNotes: notes },
      }))
      onOpenProducts()
    } catch {
      setMessage('انتقال اقلام به پیش‌فاکتور انجام نشد؛ فضای ذخیره‌سازی مرورگر را بررسی کنید.')
    }
  }

  function chooseFile(event) {
    const selected = event.target.files?.[0] || null
    event.target.value = ''
    if (!selected) return
    if (!allowedTypes.has(selected.type)) {
      setMessage('فقط فایل PDF، JPG، PNG یا WebP قابل قبول است.')
      return
    }
    if (selected.size > MAX_FILE_BYTES) {
      setMessage('حجم نقشه باید حداکثر ۱۰ مگابایت باشد.')
      return
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl)
    setPreviewUrl(selected.type.startsWith('image/') ? URL.createObjectURL(selected) : '')
    setFile(selected)
    setResult(null)
    setMessage('')
  }

  async function calculate(event) {
    event.preventDefault()
    if (!file || busy) {
      if (!file) setMessage('ابتدا نقشه ساختمان را بارگذاری کنید.')
      return
    }
    const height = Number(String(wallHeight).replace(/[۰-۹]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/٫/g, '.'))
    if (!Number.isFinite(height) || height < 1.5 || height > 10) {
      setMessage('ارتفاع طبقه را بین ۱٫۵ تا ۱۰ متر وارد کنید.')
      return
    }
    const exteriorThickness = Number(exteriorWallThicknessCm)
    const interiorThickness = Number(interiorWallThicknessCm)
    if (!Number.isFinite(exteriorThickness) || exteriorThickness < 5 || exteriorThickness > 50 || !Number.isFinite(interiorThickness) || interiorThickness < 5 || interiorThickness > 50) {
      setMessage('ضخامت دیوارهای داخلی و خارجی را بین ۵ تا ۵۰ سانتی‌متر وارد کنید.')
      return
    }
    setMaterialItems((current) => current.map((item) =>
      item.id === 'middle-post' || item.id === 'end-post'
        ? { ...item, lengthCm: String(Math.round(height * 100)) }
        : item
    ))
    trackSiteEvent('plan_submit')
    const controller = new AbortController()
    analysisAbortController.current = controller
    setUploadProgress(0)
    setBusy(true)
    setMessage('نقشه در حال ارسال و بررسی است؛ ممکن است کمی زمان ببرد…')
    setResult(null)
    try {
      const formData = new FormData()
      formData.append('file', file, file.name)
      formData.append('drawingType', 'تشخیص خودکار')
      formData.append('notes', notes.trim())
      formData.append('wallHeight', String(height))
      formData.append('exteriorWallThicknessCm', String(exteriorThickness))
      formData.append('interiorWallThicknessCm', String(interiorThickness))
      formData.append('antiRust', String(antiRust))
      formData.append('projectName', 'محاسبه سریع مشتری')
      formData.append('city', '')
      formData.append('buildingType', 'نامشخص')
      formData.append('floors', '1')
      const response = await uploadPlanWithProgress('/api/analyze-plan', formData, controller.signal, setUploadProgress)
      const data = await response.json().catch(() => ({}))
      if (!response.ok || !data.ok || !data.analysis) {
        setMessage(data.message || 'بررسی نقشه انجام نشد. کمی بعد دوباره تلاش کنید.')
        return
      }
      setResult({ ...data.analysis, priceEstimate: data.priceEstimate || null })
      setMessage('بررسی اولیه تمام شد. موارد نامطمئن باید توسط مهندس کنترل شوند.')
    } catch (error) {
      if (error?.name === 'AbortError') {
        setMessage('درخواست تحلیل لغو شد. در صورت تمایل می‌توانید دوباره تلاش کنید.')
      } else {
        setMessage('در حال حاضر تحلیل نقشه انجام نشد. لطفاً اتصال اینترنت را بررسی کنید و دوباره تلاش کنید یا درخواست بررسی توسط مهندس را ثبت کنید.')
      }
    } finally {
      setBusy(false)
      analysisAbortController.current = null
      setUploadProgress(0)
      setTurnstileToken('')
      if (turnstileWidgetId.current !== null && window.turnstile) window.turnstile.reset(turnstileWidgetId.current)
    }
  }

  return (
    <section className="work-panel quick-calculator">
      <h2>محاسبه وال‌پست</h2>
      <p>فقط نقشه را بارگذاری کنید و ارتفاع طبقه را بررسی کنید. نوشتن توضیحات لازم نیست.</p>
      <form onSubmit={calculate} className="quick-calculator-form">
        <label className="quick-upload">
          <span className="quick-upload-icon" aria-hidden="true">＋</span>
          <strong>{file ? 'تغییر نقشه' : 'بارگذاری نقشه ساختمان'}</strong>
          <span>{file ? file.name : 'PDF، JPG، PNG یا WebP — حداکثر ۱۰ مگابایت'}</span>
          <input type="file" accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp" onChange={chooseFile} />
        </label>

        <div className="quick-height-row">
          <div>
            <span className="quick-field-label">ارتفاع طبقه</span>
            {editingHeight ? (
              <label className="quick-height-input">
                <input autoFocus type="number" min="1.5" max="10" step="0.1" value={wallHeight} onChange={(event) => setWallHeight(event.target.value)} />
                <span>متر</span>
              </label>
            ) : (
              <strong className="quick-height-value">{wallHeight.replace('.', '٫')} متر</strong>
            )}
          </div>
          <button className="secondary-button quick-edit-height" type="button" onClick={() => setEditingHeight((value) => !value)} aria-label={editingHeight ? 'پایان ویرایش ارتفاع' : 'ویرایش ارتفاع طبقه'}>
            {editingHeight ? 'تأیید' : '✎ تغییر ارتفاع'}
          </button>
        </div>

        <div className="quick-thickness-grid">
          <label>
            <span>ضخامت دیوار خارجی</span>
            <div><input type="number" min="5" max="50" step="1" value={exteriorWallThicknessCm} onChange={(event) => setExteriorWallThicknessCm(event.target.value)} required /><b>سانتی‌متر</b></div>
            <small>پیش‌فرض: ۱۵ سانتی‌متر</small>
          </label>
          <label>
            <span>ضخامت دیوار داخلی</span>
            <div><input type="number" min="5" max="50" step="1" value={interiorWallThicknessCm} onChange={(event) => setInteriorWallThicknessCm(event.target.value)} required /><b>سانتی‌متر</b></div>
            <small>پیش‌فرض: ۱۰ سانتی‌متر</small>
          </label>
        </div>

        <label className="customer-coating-option">
          <input type="checkbox" checked={antiRust} onChange={(event) => setAntiRust(event.target.checked)} />
          <span><strong>محاسبه برآورد با ضدزنگ</strong><small>در فاکتور کاتالوگ، قیمت پوشش‌دار هر محصول و در فاکتور دستی، هزینهٔ ضدزنگ هر قطعه بر اساس وزن نظری همان قطعه و نرخ {invoiceMoney(ANTI_RUST_PRICE_PER_KG)} تومان به‌ازای هر کیلوگرم، به قیمت واحد همان قلم اضافه می‌شود.</small></span>
        </label>

        <label className="quick-notes">
          توضیحات <span>(اختیاری)</span>
          <textarea rows="2" value={notes} maxLength={1000} onChange={(event) => setNotes(event.target.value)} placeholder="اگر نکته خاصی هست اینجا بنویسید؛ در غیر این صورت خالی بگذارید." />
        </label>

        <p className="form-message" role="note">تحلیل با Gemini انجام می‌شود؛ نتیجه تخمینی است و باید توسط مهندس مسئول بررسی شود.</p>

        {busy && (
          <div className="quick-upload-progress" role="status" aria-live="polite">
            <span>ارسال نقشه: {formatFaNumber(uploadProgress)}٪</span>
            <progress max="100" value={uploadProgress} aria-label="درصد ارسال نقشه" />
            <button className="secondary-button quick-submit" type="button" onClick={() => analysisAbortController.current?.abort()}>لغو درخواست</button>
          </div>
        )}
        <button className="primary-button quick-submit" type="submit" disabled={busy || !file}>
          {busy ? 'در حال بررسی نقشه…' : 'بررسی نقشه با هوش مصنوعی'}
        </button>
        <button
          className="secondary-button quick-submit no-print"
          type="button"
          onClick={() => {
            setResult({
              drawingType: 'ثبت دستی',
              summary: 'فاکتور دستی؛ تحلیل هوش مصنوعی اجرا نشده است.',
              wallpostRecommendations: [],
              uncertainties: [],
              entities: [],
            })
            setMessage('فاکتور دستی باز شد. تحلیل هوش مصنوعی اجرا نشده است؛ تعداد و قیمت‌ها را خودتان وارد و کنترل کنید.')
          }}
        >
          ساخت فاکتور دستی بدون تحلیل هوشمند
        </button>
      </form>

      {message && <p className="form-message" role="status">{message}</p>}

      {result && (
        <section className="quick-result" aria-live="polite">
          <h3>نتیجه بررسی اولیه</h3>
          <p>{result.summary || 'خلاصه‌ای از نقشه ارائه نشد.'}</p>
          {result.wallSummary && (
            <section className="quick-result-summary">
              <h4>جدول برآورد اولیه دیوارها و اجزای وال‌پست</h4>
              {Array.isArray(result.wallSummary.wallSegments) && result.wallSummary.wallSegments.length > 0 && (
                <div className="quick-result-table-wrap"><table><thead><tr><th>شناسه دیوار</th><th>طول (متر)</th><th>ارتفاع (متر)</th><th>اطمینان</th></tr></thead><tbody>
                  {result.wallSummary.wallSegments.map((wall, index) => <tr key={wall.label + index}><td>{wall.label}</td><td>{wall.lengthMeters === null ? 'نامشخص' : invoiceDecimal(wall.lengthMeters)}</td><td>{wall.heightMeters === null ? 'نامشخص' : invoiceDecimal(wall.heightMeters)}</td><td>{wall.confidence}</td></tr>)}
                </tbody></table></div>
              )}
              <div className="quick-result-table-wrap"><table><thead><tr><th>جزء</th><th>تعداد تخمینی</th></tr></thead><tbody>
                <tr><td>وادار انتهایی U</td><td>{result.wallSummary.uCount === null ? 'نامشخص' : invoiceDecimal(result.wallSummary.uCount, 0)}</td></tr>
                <tr><td>وادار میانی H</td><td>{result.wallSummary.hCount === null ? 'نامشخص' : invoiceDecimal(result.wallSummary.hCount, 0)}</td></tr>
                <tr><td>ناودانی منقطع</td><td>{result.wallSummary.channelCount === null ? 'نامشخص' : invoiceDecimal(result.wallSummary.channelCount, 0)}</td></tr>
              </tbody></table></div>
              {result.wallSummary.countBasis && <p>{result.wallSummary.countBasis}</p>}
            </section>
          )}
          {result.priceEstimate && (
            <section className="quick-result-price">
              <h4>برآورد قیمت بر اساس کاتالوگ محصولات</h4>
              <div className="quick-result-table-wrap"><table><thead><tr><th>محصول</th><th>تعداد</th><th>قیمت واحد</th><th>مبلغ</th></tr></thead><tbody>
                {result.priceEstimate.items.map((item, index) => <tr key={item.name + index}><td>{item.name}</td><td>{invoiceDecimal(item.quantity, 0)}</td><td>{invoiceMoney(item.unitPriceToman)}</td><td>{invoiceMoney(item.amountToman)}</td></tr>)}
              </tbody></table></div>
              <strong>جمع برآورد: {invoiceMoney(result.priceEstimate.totalToman)} تومان</strong>
              <p>{result.priceEstimate.note} آخرین به‌روزرسانی قیمت: {result.priceEstimate.updatedAt}</p>
              <button className="primary-button no-print" type="button" onClick={transferEstimateToInvoice}>
                انتقال اقلام برآوردشده به سبد پیش‌فاکتور
              </button>
              <p className="form-message" role="note">در انتقال، شناسه و تعداد اقلام به سبد منتقل می‌شوند؛ قیمت پایه، هزینهٔ ضدزنگ و مالیات در صفحهٔ پیش‌فاکتور دوباره از کاتالوگ محاسبه می‌شوند.</p>
            </section>
          )}
          <p className="form-message" role="note">نتیجه تخمینی است و جای محاسبهٔ مهندس را نمی‌گیرد.</p>
          <button className="primary-button" type="button" onClick={() => onEngineerRequest?.()} disabled={!onEngineerRequest}>ارسال نتیجه به فرم درخواست بررسی مهندس</button>
          {Array.isArray(result.wallpostRecommendations) && result.wallpostRecommendations.length > 0 && !result.wallpostRecommendations.some((item) => Array.isArray(item.placementPoints) && item.placementPoints.some((point) => Number.isFinite(point.x) && Number.isFinite(point.y))) && (
            <p className="form-message" role="status">هوش مصنوعی برای این نقشه محل‌های جانمایی قابل نمایش با اطمینان کافی برنگرداند. فهرست ابهام‌ها را بررسی کنید؛ نبودن نشان روی نقشه به معنی نبودن نیاز به وال‌پست نیست.</p>
          )}
          {!previewUrl && file?.type === 'application/pdf' && (
            <p className="form-message" role="status">فایل PDF بررسی شده است، اما نمایش نشان‌های جانمایی روی خود PDF هنوز در این نسخه فعال نیست. برای دیدن پیش‌نمایش نشان‌ها، در صورت امکان صفحهٔ نقشه را به‌صورت تصویر واضح JPG یا PNG بارگذاری کنید.</p>
          )}
          {previewUrl && Array.isArray(result.wallpostRecommendations) && result.wallpostRecommendations.some((item) => Array.isArray(item.placementPoints) && item.placementPoints.some((point) => Number.isFinite(point.x) && Number.isFinite(point.y))) && (
            <section className="quick-plan-overlay">
              <h4>پیش‌نمایش جانمایی پیشنهادی روی تصویر نقشه</h4>
              <p>نشان‌ها مکان‌یابی تصویری هوش مصنوعی هستند، نه اندازه‌گذاری اجرایی. نقاط باید با نقشه کنترل شوند.</p>
              <div style={{ position: 'relative', width: '100%', lineHeight: 0 }}>
                <img src={previewUrl} alt="نقشه بارگذاری‌شده با نشان‌های پیشنهادی وال‌پست" style={{ display: 'block', width: '100%', height: 'auto' }} />
                {result.wallpostRecommendations.flatMap((item, recIndex) => (Array.isArray(item.placementPoints) ? item.placementPoints : []).filter((point) => Number.isFinite(point.x) && Number.isFinite(point.y)).map((point, pointIndex) => (
                  <span key={recIndex + '-' + pointIndex} title={(point.label || item.wallLabel || 'محل پیشنهادی') + ' — اطمینان: ' + (point.confidence || 'نامشخص')} style={{ position: 'absolute', left: (point.x / 10) + '%', top: (point.y / 10) + '%', transform: 'translate(-50%, -50%)', width: 22, height: 22, borderRadius: '50%', background: point.confidence === 'بالا' ? '#15803d' : point.confidence === 'متوسط' ? '#d97706' : '#b91c1c', color: '#fff', border: '2px solid #fff', boxShadow: '0 1px 5px #0008', fontSize: 12, fontWeight: 700, lineHeight: '18px', textAlign: 'center', zIndex: 2 }}>{pointIndex + 1}</span>
                )))}
              </div>
              <ul>{result.wallpostRecommendations.flatMap((item) => (Array.isArray(item.placementPoints) ? item.placementPoints : []).map((point) => ({ ...point, wallLabel: item.wallLabel }))).map((point, index) => (
                <li key={index}><strong>{point.label || point.wallLabel || ('نقطه ' + (index + 1))}</strong> — {point.kind || 'محل پیشنهادی'}؛ اطمینان: {point.confidence || 'نامشخص'}{point.basis ? '؛ مبنا: ' + point.basis : ''}</li>
              ))}</ul>
            </section>
          )}
          <EngineeringReviewPanel
            wallRecommendations={Array.isArray(result.wallpostRecommendations) ? result.wallpostRecommendations : []}
            clearWallHeightMeters={clearWallHeightMeters}
            onClearWallHeightChange={setClearWallHeightMeters}
          />
          <div className="quick-result-meta">
            <span><strong>ضخامت خارجی انتخاب‌شده:</strong> {result.wallThicknessAssessment?.exteriorSelectedCm ?? exteriorWallThicknessCm} سانتی‌متر</span>
            <span><strong>ضخامت داخلی انتخاب‌شده:</strong> {result.wallThicknessAssessment?.interiorSelectedCm ?? interiorWallThicknessCm} سانتی‌متر</span>
            {result.wallThicknessAssessment?.exteriorDetectedCm && <span><strong>ضخامت خارجی خوانده‌شده از نقشه:</strong> {result.wallThicknessAssessment.exteriorDetectedCm} سانتی‌متر</span>}
            {result.wallThicknessAssessment?.interiorDetectedCm && <span><strong>ضخامت داخلی خوانده‌شده از نقشه:</strong> {result.wallThicknessAssessment.interiorDetectedCm} سانتی‌متر</span>}
            {result.wallThicknessAssessment?.notes && <span><strong>بررسی ضخامت و کیفیت نقشه:</strong> {result.wallThicknessAssessment.notes}</span>}
            <span><strong>نوع نقشه:</strong> {result.drawingType || 'نامشخص'}</span>
            <span><strong>مقیاس / واحد:</strong> {result.scaleOrUnits || 'نامشخص'}</span>
            <span><strong>عناصر شناسایی‌شده:</strong> {(result.entities || []).length}</span>
          </div>
          {Array.isArray(result.wallpostRecommendations) && result.wallpostRecommendations.length > 0 && (
            <>
              <h4>پیشنهادهای اولیه وال‌پست</h4>
              <div className="quick-recommendations">
                {result.wallpostRecommendations.map((item, index) => (
                  <article key={index}>
                    <strong>{item.wallLabel || ('دیوار ' + (index + 1))}</strong>
                    <span>{item.lengthMeters ? ('طول خوانده‌شده: ' + item.lengthMeters + ' متر') : 'طول دقیق از نقشه تأیید نشد'}</span>
                    <p>{item.action || 'نیازمند بررسی مهندس'}</p>
                    {item.reason && <small>{item.reason}</small>}
                  </article>
                ))}
              </div>
            </>
          )}
          {Array.isArray(result.uncertainties) && result.uncertainties.length > 0 && (
            <>
              <h4>موارد نیازمند بررسی</h4>
              <ul>{result.uncertainties.map((item, index) => <li key={index}>{item}</li>)}</ul>
            </>
          )}
          <section className="invoice-details-form no-print" aria-label="مشخصات فاکتور فروش">
            <h4>مشخصات فاکتور فروش</h4>
            <div className="invoice-fields-grid">
              <label>شماره فاکتور<input value={invoiceNo} onChange={(e) => setInvoiceNo(e.target.value)} /></label>
              <label>تاریخ فاکتور<input type="date" value={invoiceDate} onChange={(e) => setInvoiceDate(e.target.value)} /></label>
              <label>نام مشتری<input value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="نام خریدار" /></label>
              <label>شماره تماس مشتری<input inputMode="tel" value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} placeholder="شماره تماس" /></label>
              <label className="invoice-field-wide">آدرس مشتری<input value={customerAddress} onChange={(e) => setCustomerAddress(e.target.value)} placeholder="آدرس خریدار" /></label>
              <label>شماره تماس فروشنده<input inputMode="tel" value={sellerPhone} onChange={(e) => setSellerPhone(e.target.value)} /></label>
              <label>آدرس فروشنده<input value={sellerAddress} onChange={(e) => setSellerAddress(e.target.value)} placeholder="پس از تأیید نشانی درج شود" /></label>
              <label>وضعیت پرداخت<select value={paymentStatus} onChange={(e) => setPaymentStatus(e.target.value)}><option>تسویه نشده</option><option>تسویه بخشی</option><option>تسویه شده</option></select></label>
              <label>تخفیف کل (تومان)<input inputMode="numeric" value={invoiceDiscount} onChange={(e) => setInvoiceDiscount(e.target.value)} /></label>
              <label className="customer-coating-option invoice-field-wide">
                <input type="checkbox" checked={invoiceVatEnabled} onChange={(event) => setInvoiceVatEnabled(event.target.checked)} aria-label="محاسبه مالیات بر ارزش افزوده" />
                <span><strong>محاسبه مالیات بر ارزش افزوده</strong><small>مالیات فقط در صورت فعال‌بودن این گزینه به مبلغ پس از تخفیف اضافه می‌شود.</small></span>
              </label>
              <label>مالیات بر ارزش افزوده (درصد)<input type="number" min="0" max="100" value={invoiceTaxPercent} disabled={!invoiceVatEnabled} onChange={(e) => setInvoiceTaxPercent(e.target.value)} /></label>
              <label className="invoice-field-wide">توضیحات فاکتور<textarea rows="2" value={invoiceDescription} onChange={(e) => setInvoiceDescription(e.target.value)} /></label>
              <label className="invoice-field-wide">اطلاعات حساب / کارت بانکی<textarea rows="2" value={bankDetails} onChange={(e) => setBankDetails(e.target.value)} placeholder="اطلاعات بانکی را فقط در صورت نیاز وارد کنید" /></label>
            </div>
            <div className="invoice-live-breakdown">
              <span>جمع اقلام{antiRust ? ' (با ضدزنگ در قیمت هر قلم)' : ''}: <strong>{invoiceMoney(materialTotals.amount)} تومان</strong></span>
              <span>تخفیف: <strong>{invoiceMoney(invoiceDiscountAmount)} تومان</strong></span>
              <span>{invoiceVatEnabled ? 'مبلغ مشمول مالیات' : 'جمع پس از تخفیف'}: <strong>{invoiceMoney(invoiceTotals.taxableBase)} تومان</strong></span>
              <span>{invoiceVatEnabled ? `مالیات بر ارزش افزوده (${invoiceNumber(invoiceTaxPercent)}٪)` : 'مالیات بر ارزش افزوده (اعمال نشده)'}: <strong>{invoiceMoney(invoiceTaxAmount)} تومان</strong></span>
            </div>
            <p className="invoice-live-total">مبلغ قابل پرداخت: <strong>{invoiceMoney(invoicePayable)} تومان</strong></p>
            <p className="invoice-tax-disclaimer">{invoiceVatEnabled ? 'مالیات با نرخ انتخاب‌شده محاسبه شده است؛ شمول هر قلم و وضعیت قانونی فروشنده باید پیش از صدور صورتحساب رسمی کنترل شود.' : 'مالیات بر ارزش افزوده در این فاکتور محاسبه نشده است.'}</p>
          </section>
          <section className="quick-material-estimator" aria-label="برآورد وزن و قیمت قطعات">
            <div className="material-estimator-heading">
              <div>
                <h4>برآورد وزن و فاکتور مصالح</h4>
                <p>ابعاد، تعداد و قیمت پایهٔ بدون مالیات را پس از کنترل نقشه وارد کنید؛ با فعال‌بودن ضدزنگ، هزینهٔ آن به قیمت واحد همان قطعه اضافه می‌شود.</p>
              </div>
              <button className="secondary-button" type="button" onClick={syncVerticalLengthsToHeight}>همسان‌سازی طول وادارهای قائم با ارتفاع {wallHeight} متر</button>
            </div>
            <div className="material-table-scroll">
              <table className="material-screen-table">
                <thead><tr><th>شرح قطعه</th><th>طول / جان / بال (cm) و ضخامت (mm)</th><th>تعداد</th><th>وزن واحد</th><th>وزن کل</th><th>قیمت پایه واحد (تومان)</th><th>جمع ردیف{antiRust ? ' با ضدزنگ' : ''} (تومان)</th></tr></thead>
                <tbody>
                  {materialItems.map((item) => {
                    const unitWeight = itemWeightKg(item)
                    const quantity = invoiceNumber(item.quantity)
                    const unitPrice = invoiceNumber(item.unitPrice)
                    const antiRustUnitPrice = antiRust ? Math.round(unitWeight * ANTI_RUST_PRICE_PER_KG) : 0
                    const finalUnitPrice = unitPrice + antiRustUnitPrice
                    return (
                      <tr key={item.id}>
                        <td><strong>{item.name}</strong><small>{item.kind === 'plate' ? 'صفحه تخت؛ وزن بر اساس طول × عرض × ضخامت' : 'مقطع نمونه؛ ورق ۲ میلی‌متر پیش‌فرض'}</small></td>
                        <td>
                          <div className="material-dimensions">
                            <label>طول<input aria-label={item.name + ' طول سانتی‌متر'} inputMode="decimal" value={item.lengthCm} onChange={(event) => updateMaterialItem(item.id, 'lengthCm', event.target.value)} /></label>
                            <label>جان/عرض<input aria-label={item.name + ' جان یا عرض سانتی‌متر'} inputMode="decimal" value={item.webCm} onChange={(event) => updateMaterialItem(item.id, 'webCm', event.target.value)} /></label>
                            <label>بال<input aria-label={item.name + ' بال سانتی‌متر'} inputMode="decimal" value={item.kind === 'plate' ? '—' : item.flangeCm} disabled={item.kind === 'plate'} onChange={(event) => updateMaterialItem(item.id, 'flangeCm', event.target.value)} /></label>
                            <label>ضخامت<input aria-label={item.name + ' ضخامت میلی‌متر'} inputMode="decimal" value={item.thicknessMm} onChange={(event) => updateMaterialItem(item.id, 'thicknessMm', event.target.value)} /></label>
                          </div>
                        </td>
                        <td><input className="material-number-input" aria-label={'تعداد ' + item.name} inputMode="decimal" value={item.quantity} onChange={(event) => updateMaterialItem(item.id, 'quantity', event.target.value)} placeholder="تعداد" /></td>
                        <td>{invoiceDecimal(unitWeight, 3)} kg</td>
                        <td>{invoiceDecimal(unitWeight * quantity, 2)} kg</td>
                        <td><input className="material-price-input" aria-label={'قیمت پایه واحد ' + item.name} inputMode="numeric" value={item.unitPrice} onChange={(event) => updateMaterialItem(item.id, 'unitPrice', event.target.value)} placeholder="وارد کنید" /></td>
                        <td>{invoiceMoney(finalUnitPrice * quantity)}{antiRust && <small>قیمت واحد با ضدزنگ: {invoiceMoney(finalUnitPrice)} تومان</small>}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            <div className="material-estimator-totals">
              <span>وزن کل نظری: <strong>{invoiceDecimal(materialTotals.weight, 2)} کیلوگرم</strong></span>
              <span>جمع اقلام قیمت‌گذاری‌شده: <strong>{invoiceMoney(materialTotals.amount)} تومان</strong></span>
            </div>
            <p className="material-estimator-note">پیش‌فرض جان مقاطع برای دیوار ۱۵ سانتی‌متری ۱۵٫۵ سانتی‌متر است. بال ناودانی منقطع در شرایط مربوط به فاصله EPS برابر نمونه ۷ سانتی‌متر و بال پروفیل‌های H/U برابر نمونه ۵ سانتی‌متر در نظر گرفته شده است؛ همه ابعاد قابل ویرایش‌اند. طول عضو افقی نمونهٔ ۱ متری است. خم، پرت ورق، سوراخ‌کاری، پیچ، رول‌بولت، EPS و سایر متعلقات محاسبه نشده‌اند. مبلغ نهایی تا زمان تکمیل تعداد و قیمت‌های دستی قابل اتکا نیست.</p>
          </section>
          <p className="quick-safety-note">این نتیجه بررسی اولیه هوش مصنوعی است، نه نقشه اجرایی تأییدشده. پیش از خرید مصالح یا اجرا، ابعاد و جانمایی باید کنترل شوند.</p>
          <button className="primary-button no-print" type="button" onClick={() => window.print()}>چاپ پیش‌فاکتور و نقشه (۲ صفحه)</button>
          <div className="print-document" dir="rtl">
            <section className="print-page">
              <header className="print-header">
                <div><strong>مهندس وال‌پست</strong><span>به مدیریت مهندس شاهو چکاله</span></div>
                <div className="print-invoice-title"><strong>پیش‌فاکتور فروش کالا و خدمات</strong><span>مهندس وال‌پست</span></div>
              </header>
              <div className="invoice-print-meta">
                <div><strong>شماره فاکتور:</strong> {invoiceNo || '—'} <span><strong>تاریخ:</strong> {invoiceDate ? new Date(invoiceDate + 'T12:00:00').toLocaleDateString('fa-IR') : '—'}</span></div>
                <div><strong>خریدار:</strong> {customerName || '—'} <span><strong>تماس:</strong> {customerPhone || '—'}</span></div>
                <div><strong>آدرس مشتری:</strong> {customerAddress || '—'}</div>
                <div><strong>فروشنده:</strong> مهندس وال‌پست — به مدیریت مهندس شاهو چکاله <span><strong>تماس:</strong> {sellerPhone || '—'}</span></div>
                {sellerAddress.trim() && <div><strong>نشانی:</strong> {sellerAddress}</div>}
                <div><strong>وضعیت:</strong> {paymentStatus}</div>
              </div>
              <div className="print-warning">پیش‌نویس پیش‌فاکتور؛ تعداد، قیمت‌ها، شمول مالیات و جزئیات اجرا باید پیش از صدور صورتحساب رسمی کنترل و تأیید شوند.</div>
              <h3>مشخصات بررسی</h3>
              <div className="print-meta">
                <span>تاریخ چاپ: {new Date().toLocaleDateString('fa-IR')}</span>
                <span>نوع نقشه: {result.drawingType || 'نامشخص'}</span>
                <span>ارتفاع طبقه: {wallHeight} متر</span>
                <span>ضخامت دیوار خارجی: {exteriorWallThicknessCm} سانتی‌متر</span>
                <span>ضخامت دیوار داخلی: {interiorWallThicknessCm} سانتی‌متر</span>
              </div>
              <h3>اقلام فاکتور</h3>
              <p className="print-footnote">مقادیر و قیمت‌ها باید پیش از تأیید نهایی کنترل شوند.</p>
              <div className="no-print material-sync-row"><button className="secondary-button" type="button" onClick={syncVerticalLengthsToHeight}>تنظیم طول وادارهای قائم برابر ارتفاع طبقه ({wallHeight} متر)</button></div>
              <table className="print-table material-table invoice-items-print">
                <thead><tr><th>ردیف</th><th>عنوان کالا / خدمات</th><th>مقدار</th><th>واحد</th><th>قیمت واحد{antiRust ? ' با ضدزنگ' : ''} (تومان)</th><th>تخفیف (تومان)</th><th>جمع (تومان)</th></tr></thead>
                <tbody>
                  {materialItems.map((item, index) => {
                    const quantity = invoiceNumber(item.quantity)
                    const baseUnitPrice = invoiceNumber(item.unitPrice)
                    const antiRustUnitPrice = antiRust ? Math.round(itemWeightKg(item) * ANTI_RUST_PRICE_PER_KG) : 0
                    const unitPrice = baseUnitPrice + antiRustUnitPrice
                    return (
                      <tr key={item.id}>
                        <td>{index + 1}</td>
                        <td><strong>{item.name}</strong><small>{item.kind === 'plate' ? 'صفحه تخت' : 'پروفیل خم‌شده'}؛ ابعاد {item.lengthCm}×{item.webCm}{item.kind === 'plate' ? '' : '×' + item.flangeCm} سانتی‌متر؛ ضخامت {item.thicknessMm} میلی‌متر</small></td>
                        <td>{invoiceDecimal(quantity, 2)}</td>
                        <td>عدد</td>
                        <td>{invoiceMoney(unitPrice)}</td>
                        <td>۰</td>
                        <td>{invoiceMoney(unitPrice * quantity)}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
              <div className="invoice-summary-box">
                <div><span>جمع کل اقلام{antiRust ? ' (با ضدزنگ)' : ''}</span><strong>{invoiceMoney(materialTotals.amount)} تومان</strong></div>
                <div><span>تخفیف</span><strong>{invoiceMoney(invoiceDiscountAmount)} تومان</strong></div>
                <div><span>{invoiceVatEnabled ? 'مبلغ مشمول مالیات' : 'جمع پس از تخفیف'}</span><strong>{invoiceMoney(invoiceTotals.taxableBase)} تومان</strong></div>
                <div><span>{invoiceVatEnabled ? `مالیات بر ارزش افزوده (${invoiceNumber(invoiceTaxPercent)}٪)` : 'مالیات بر ارزش افزوده (اعمال نشده)'}</span><strong>{invoiceMoney(invoiceTaxAmount)} تومان</strong></div>
                <div className="invoice-payable"><span>مبلغ قابل پرداخت</span><strong>{invoiceMoney(invoicePayable)} تومان</strong></div>
              </div>
              {invoiceDescription && <div className="invoice-print-description"><strong>توضیحات:</strong> {invoiceDescription}</div>}
              {bankDetails && <div className="invoice-print-description"><strong>اطلاعات پرداخت:</strong> {bankDetails}</div>}
              <div className="invoice-signatures"><span>امضای خریدار</span><span>امضای فروشنده</span></div>
              <div className="print-totals"><span>وزن کل نظری قطعات: {invoiceDecimal(materialTotals.weight, 2)} کیلوگرم</span><span>جمع مبالغ اقلام{antiRust ? ' با ضدزنگ' : ''}: {invoiceMoney(materialTotals.amount)} تومان</span></div>
              <p className="print-footnote">وزن نظری بر پایهٔ چگالی فولاد ۷٬۸۵۰ کیلوگرم بر مترمکعب محاسبه می‌شود. خم، پرت ورق، سوراخ‌کاری، پیچ، رول‌بولت، EPS و سایر متعلقات در این جمع نیستند. تعداد و قیمت را فقط پس از کنترل نقشه و تأیید فروشنده وارد کنید.</p>
              <footer className="print-page-number">صفحه ۱ از ۲</footer>
            </section>
            <section className="print-page print-plan-page">
              <header className="print-header"><div><strong>مهندس وال‌پست</strong><span>{result.drawingType === 'ثبت دستی' ? 'نقشه اصلی پیوست فاکتور' : 'نقشه جانمایی پیشنهادی'}</span></div><div className="print-invoice-title"><strong>صفحه دوم</strong><span>{result.drawingType === 'ثبت دستی' ? 'بدون تحلیل هوشمند' : 'نقاط پیشنهادی هوش مصنوعی'}</span></div></header>
              {previewUrl ? (
                <div className="print-plan-image">
                  <img src={previewUrl} alt="نقشه اصلی بارگذاری‌شده" />
                  {(Array.isArray(result.wallpostRecommendations) ? result.wallpostRecommendations : []).flatMap((item, recIndex) => (Array.isArray(item.placementPoints) ? item.placementPoints : []).filter((point) => Number.isFinite(point.x) && Number.isFinite(point.y)).map((point, pointIndex) => ({ ...point, id: recIndex + '-' + pointIndex, number: pointIndex + 1 }))).map((point) => <span key={point.id} style={{left: (point.x / 10) + '%', top: (point.y / 10) + '%'}}>{point.number}</span>)}
                </div>
              ) : <p className="print-warning">تصویر قابل چاپ از خود نقشه در دسترس نیست. فایل PDF در این نسخه به تصویر جانمایی تبدیل نمی‌شود؛ لطفاً تصویر JPG یا PNG واضح بارگذاری شود.</p>}
              <p className="print-footnote">{result.drawingType === 'ثبت دستی' ? 'این صفحه تصویر نقشه پیوست است و هیچ جانمایی هوشمندی روی آن انجام نشده است. جانمایی وال‌پست باید جداگانه توسط مهندس کنترل و مشخص شود.' : 'نشان‌ها صرفاً محل‌های پیشنهادی اولیه هستند. پیش از اجرا باید با ابعاد، بازشوها، ستون‌ها و نقشه اصلی تطبیق داده شوند.'}</p>
              <footer className="print-page-number">صفحه ۲ از ۲</footer>
            </section>
          </div>
          <button className="secondary-button no-print" type="button" onClick={onOpenAccount}>من مشتری دائمی هستم؛ ورود / ثبت‌نام</button>
        </section>
      )}
    </section>
  )
}
