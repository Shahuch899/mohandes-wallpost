import { createPortal } from 'react-dom'
import { useMemo, useState } from 'react'
import { SITE_CONFIG, hasSiteValue } from './config/site.ts'
import { trackSiteEvent } from './config/analytics.js'

const MAX_FILE_SIZE = 10 * 1024 * 1024
const ACCEPTED_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
])
const ENGINEER_WHATSAPP = hasSiteValue(SITE_CONFIG.contact.whatsapp) ? SITE_CONFIG.contact.whatsapp : ''

function currentPersianDate() {
  return new Intl.DateTimeFormat('fa-IR-u-ca-persian', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
}

const initialEstimateRows = [
  { id: 1, name: 'ناودانی منقطع', dimensions: '', quantity: '', unit: 'عدد', unitPrice: '' },
  { id: 2, name: 'وادار میانی H', dimensions: '', quantity: '', unit: 'عدد', unitPrice: '' },
  { id: 3, name: 'وادار انتهایی U', dimensions: '', quantity: '', unit: 'عدد', unitPrice: '' },
]

function normalizeDigits(value) {
  const map = { '۰':'0','۱':'1','۲':'2','۳':'3','۴':'4','۵':'5','۶':'6','۷':'7','۸':'8','۹':'9','٠':'0','١':'1','٢':'2','٣':'3','٤':'4','٥':'5','٦':'6','٧':'7','٨':'8','٩':'9' }
  return String(value ?? '').replace(/[۰-۹٠-٩]/g, digit => map[digit]).replace(/[٬،,\\s]/g, '').replace(/٫/g, '.')
}

function parsePositiveNumber(value) {
  const normalized = normalizeDigits(value)
  if (!normalized) return null
  const number = Number(normalized)
  return Number.isFinite(number) && number >= 0 ? number : null
}

function formatToman(value) {
  if (!Number.isFinite(Number(value))) return '—'
  return new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 0 }).format(Math.round(Number(value))) + ' تومان'
}

function whatsappPhone(value) {
  let digits = normalizeDigits(value).replace(/[^0-9]/g, '')
  if (digits.startsWith('00')) digits = digits.slice(2)
  if (digits.startsWith('0')) digits = '98' + digits.slice(1)
  return digits.length >= 8 && digits.length <= 15 ? digits : ''
}

function formatFileSize(bytes) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} کیلوبایت`
  return `${(bytes / (1024 * 1024)).toFixed(1)} مگابایت`
}

export default function EngineerRequest() {
  const [customerName, setCustomerName] = useState('')
  const [phone, setPhone] = useState('')
  const [city, setCity] = useState('')
  const [notes, setNotes] = useState('')
  const [planFile, setPlanFile] = useState(null)
  const [message, setMessage] = useState('')
  const [messageType, setMessageType] = useState('info')
  const [sharing, setSharing] = useState(false)
  const [estimateRows, setEstimateRows] = useState(initialEstimateRows)
  const [estimateNotes, setEstimateNotes] = useState('')
  const [estimateMessage, setEstimateMessage] = useState('')
  const [estimateMessageType, setEstimateMessageType] = useState('info')
  const [estimateSharing, setEstimateSharing] = useState(false)
  const estimateDate = useMemo(() => currentPersianDate(), [])

  const requestText = useMemo(() => {
    const lines = [
      'درخواست محاسبه وال‌پست توسط مهندس',
      'مهندس وال‌پست',
      `نام درخواست‌کننده: ${customerName.trim() || 'ذکر نشده'}`,
      `شماره تماس: ${phone.trim() || 'ذکر نشده'}`,
      `شهر پروژه: ${city.trim() || 'ذکر نشده'}`,
      `فایل نقشه: ${planFile?.name || 'انتخاب نشده'}`,
      `توضیحات: ${notes.trim() || 'ندارد'}`,
      '',
      'لطفاً نقشه بررسی و فهرست اقلام و برآورد قیمت توسط مهندس تهیه شود.',
      'این درخواست بدون استفاده از تحلیل هوش مصنوعی پولی آماده شده است.',
    ]
    return lines.join('\n')
  }, [customerName, phone, city, notes, planFile])

  const pricedEstimateLines = useMemo(() => estimateRows
    .map((row) => {
      const quantity = parsePositiveNumber(row.quantity)
      const unitPrice = row.unitPrice === '' ? null : parsePositiveNumber(row.unitPrice)
      const active = row.name.trim() && quantity !== null && quantity > 0
      return { ...row, quantity, unitPrice, amount: unitPrice === null ? null : quantity * unitPrice, active }
    })
    .filter((row) => row.active), [estimateRows])
  const estimateTotal = pricedEstimateLines.reduce((sum, row) => sum + (row.amount ?? 0), 0)
  const unpricedEstimateCount = pricedEstimateLines.filter((row) => row.unitPrice === null).length

  const estimateText = useMemo(() => {
    const lines = [
      'برآورد فهرست اقلام وال‌پست',
      'مهندس وال‌پست | به مدیریت مهندس شاهو چکاله',
      `مشتری: ${customerName.trim() || '—'}`,
      `شماره تماس: ${phone.trim() || '—'}`,
      `فایل نقشه: ${planFile?.name || '—'}`,
      '',
      'ردیف | شرح کالا و ابعاد | تعداد | واحد | قیمت واحد | مبلغ',
      ...pricedEstimateLines.map((row, index) => [
        new Intl.NumberFormat('fa-IR').format(index + 1),
        [row.name.trim(), row.dimensions.trim()].filter(Boolean).join('، '),
        new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 3 }).format(row.quantity),
        row.unit.trim() || 'عدد',
        row.unitPrice === null ? 'قیمت وارد نشده' : formatToman(row.unitPrice),
        row.amount === null ? '—' : formatToman(row.amount),
      ].join(' | ')),
      '',
      `جمع مبالغ قیمت‌گذاری‌شده: ${formatToman(estimateTotal)}`,
      unpricedEstimateCount ? `توجه: قیمت واحد ${new Intl.NumberFormat('fa-IR').format(unpricedEstimateCount)} ردیف هنوز وارد نشده است.` : 'قیمت تمام ردیف‌های فهرست وارد شده است.',
      `توضیحات برآورد: ${estimateNotes.trim() || 'ندارد'}`,
      '',
      'این برآورد برای بررسی و تأیید نهایی تهیه شده است.',
    ]
    return lines.join('\\n')
  }, [customerName, phone, planFile, pricedEstimateLines, estimateTotal, unpricedEstimateCount, estimateNotes])

  function updateEstimateRow(id, field, value) {
    setEstimateRows((current) => current.map((row) => row.id === id ? { ...row, [field]: value } : row))
  }

  function addEstimateRow() {
    setEstimateRows((current) => [...current, {
      id: Date.now() + Math.floor(Math.random() * 1000),
      name: '', dimensions: '', quantity: '', unit: 'عدد', unitPrice: '',
    }])
  }

  function removeEstimateRow(id) {
    setEstimateRows((current) => current.filter((row) => row.id !== id))
  }

  async function shareEstimate() {
    if (!pricedEstimateLines.length) {
      setEstimateMessage('ابتدا دست‌کم یک ردیف با شرح کالا و تعداد بیشتر از صفر وارد کن.')
      setEstimateMessageType('error')
      return
    }
    let canShareText = false
    try { canShareText = typeof navigator !== 'undefined' && typeof navigator.share === 'function' } catch { canShareText = false }
    if (!canShareText) {
      try {
        await navigator.clipboard.writeText(estimateText)
        setEstimateMessage('متن فهرست کپی شد؛ آن را در واتساپ، تلگرام یا روبیکا جای‌گذاری کن.')
        setEstimateMessageType('success')
      } catch {
        setEstimateMessage('اشتراک‌گذاری در این مرورگر در دسترس نیست. از دکمهٔ دانلود متن یا لینک پیام‌رسان استفاده کن.')
        setEstimateMessageType('info')
      }
      return
    }
    setEstimateSharing(true)
    try {
      await navigator.share({ title: 'برآورد فهرست اقلام وال‌پست', text: estimateText })
      setEstimateMessage('برگهٔ اشتراک‌گذاری باز شد؛ مقصد را انتخاب و ارسال نهایی را تأیید کن.')
      setEstimateMessageType('success')
    } catch (error) {
      if (error?.name !== 'AbortError') {
        setEstimateMessage('اشتراک‌گذاری انجام نشد. از لینک واتساپ یا تلگرام یا دانلود متن استفاده کن.')
        setEstimateMessageType('error')
      }
    } finally {
      setEstimateSharing(false)
    }
  }

  function downloadEstimateText() {
    if (!pricedEstimateLines.length) {
      setEstimateMessage('ابتدا دست‌کم یک ردیف با شرح کالا و تعداد بیشتر از صفر وارد کن.')
      setEstimateMessageType('error')
      return
    }
    const blob = new Blob(['\\uFEFF', estimateText], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = 'baravord-wallpost.txt'
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    URL.revokeObjectURL(url)
    setEstimateMessage('فایل متنی برآورد آماده شد؛ می‌توانی آن را همراه پیام برای مشتری ارسال کنی.')
    setEstimateMessageType('success')
  }

  function printEstimate() {
    if (!pricedEstimateLines.length) {
      setEstimateMessage('ابتدا دست‌کم یک ردیف با شرح کالا و تعداد بیشتر از صفر وارد کن.')
      setEstimateMessageType('error')
      return
    }
    document.body.classList.add('mw-print-engineer-estimate')
    const cleanup = () => document.body.classList.remove('mw-print-engineer-estimate')
    window.addEventListener('afterprint', cleanup, { once: true })
    window.print()
    window.setTimeout(cleanup, 60000)
  }

  function handleFileChange(event) {
    const file = event.target.files?.[0] || null
    event.target.value = ''
    setMessage('')
    if (!file) return

    if (!ACCEPTED_TYPES.has(file.type)) {
      setPlanFile(null)
      setMessage('فقط فایل PDF، JPG یا PNG پذیرفته می‌شود.')
      setMessageType('error')
      return
    }
    if (file.size > MAX_FILE_SIZE) {
      setPlanFile(null)
      setMessage('حجم فایل باید حداکثر ۱۰ مگابایت باشد.')
      setMessageType('error')
      return
    }
    setPlanFile(file)
  }

  async function shareRequest(event) {
    event.preventDefault()
    setMessage('')
    const normalizedPhone = normalizeDigits(phone).replace(/[\\s()-]/g, '')
    if (customerName.trim().length < 2) {
      setMessage('نام درخواست‌کننده را وارد کنید.')
      setMessageType('error')
      return
    }
    if (!/^09\\d{9}$/.test(normalizedPhone)) {
      setMessage('شماره موبایل باید با قالب ۰۹xxxxxxxxx وارد شود.')
      setMessageType('error')
      return
    }
    if (city.trim().length < 2) {
      setMessage('شهر پروژه را وارد کنید.')
      setMessageType('error')
      return
    }
    if (!planFile) {
      setMessage('ابتدا فایل نقشه را انتخاب کنید.')
      setMessageType('error')
      return
    }

    setSharing(true)
    try {
      const formData = new FormData()
      formData.append('name', customerName.trim())
      formData.append('phone', normalizedPhone)
      formData.append('city', city.trim())
      formData.append('notes', notes.trim())
      formData.append('file', planFile, planFile.name)
      const response = await fetch('/api/engineer-request', {
        method: 'POST',
        credentials: 'same-origin',
        body: formData,
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok || data.ok !== true) {
        throw new Error(data.message || 'ارسال درخواست انجام نشد. لطفاً دوباره تلاش کنید.')
      }
      setMessage(data.message || 'درخواست شما ثبت شد.')
      setMessageType(data.delivery?.telegram && data.delivery?.email ? 'success' : 'info')
      trackSiteEvent('engineer_request_submit')
    } catch (error) {
      setMessage(error.message || 'ارتباط با سامانه ارسال درخواست برقرار نشد.')
      setMessageType('error')
    } finally {
      setSharing(false)
    }
  }

  const whatsappHref = ENGINEER_WHATSAPP ? `https://wa.me/${ENGINEER_WHATSAPP}?text=${encodeURIComponent(requestText)}` : ''
  const customerWhatsAppNumber = whatsappPhone(phone)
  const estimateWhatsAppHref = customerWhatsAppNumber
    ? `https://wa.me/${customerWhatsAppNumber}?text=${encodeURIComponent(estimateText)}`
    : `https://wa.me/?text=${encodeURIComponent(estimateText)}`
  const estimateTelegramHref = `https://t.me/share/url?url=${encodeURIComponent('https://mohandes-wallpost.pages.dev/')}&text=${encodeURIComponent(estimateText)}`

  return (
    <section className="work-panel engineer-request" dir="rtl">
      <div className="engineer-request-hero">
        <span className="engineer-request-icon" aria-hidden="true">⌁</span>
        <div>
          <span className="pricing-eyebrow">خدمات مهندسی</span>
          <h2>محاسبه توسط مهندس</h2>
          <p>نقشه‌ات را بفرست تا بررسی و فهرست اقلام وال‌پست و برآورد آن توسط مهندس آماده شود.</p>
        </div>
      </div>

      <div className="engineer-request-points">
        <span>بدون نیاز به ثبت‌نام</span>
        <span>بدون تحلیل هوش مصنوعی پولی</span>
        <span>بررسی توسط نیروی انسانی</span>
      </div>

      <form className="engineer-request-form" onSubmit={shareRequest}>
        <label className="engineer-request-field">
          فایل نقشه <strong>*</strong>
          <span className="engineer-upload-box">
            <span className="engineer-upload-icon" aria-hidden="true">⇧</span>
            <strong>{planFile ? planFile.name : 'برای بارگذاری نقشه ضربه بزن'}</strong>
            <small>{planFile ? formatFileSize(planFile.size) : 'PDF، JPG یا PNG · حداکثر ۱۰ مگابایت'}</small>
            <input type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" onChange={handleFileChange} />
          </span>
        </label>

        <label className="engineer-request-field">
          شماره موبایل برای پیگیری <strong>*</strong>
          <input
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            required
            maxLength={30}
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            placeholder="شماره همراه"
          />
        </label>

        <label className="engineer-request-field">
          نام درخواست‌کننده <strong>*</strong>
          <input
            type="text"
            autoComplete="name"
            maxLength={100}
            required
            value={customerName}
            onChange={(event) => setCustomerName(event.target.value)}
            placeholder="نام شما یا نام پروژه"
          />
        </label>

        <label className="engineer-request-field">
          شهر پروژه <strong>*</strong>
          <input
            type="text"
            autoComplete="address-level2"
            maxLength={100}
            required
            value={city}
            onChange={(event) => setCity(event.target.value)}
            placeholder="مثلاً پیرانشهر"
          />
        </label>

        <label className="engineer-request-field engineer-request-notes">
          توضیحات موردنیاز <span>(اختیاری)</span>
          <textarea
            rows={4}
            maxLength={1500}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="مثلاً تعداد طبقات، ارتفاع طبقه، ضخامت دیوار یا مواردی که باید در محاسبه لحاظ شود"
          />
        </label>

        {message && (
          <p className={`engineer-request-message is-${messageType}`} role="status">
            {message}
          </p>
        )}

        <button className="engineer-share-button" type="submit" disabled={sharing}>
          {sharing ? 'در حال ارسال درخواست به تلگرام و ایمیل…' : 'ارسال درخواست و فایل نقشه'}
        </button>
        <p className="engineer-share-hint">درخواست و فایل نقشه به‌صورت خودکار به تلگرام و ایمیل دفتر ارسال می‌شود.</p>

        {whatsappHref && <>
          <a className="engineer-whatsapp-button" href={whatsappHref} target="_blank" rel="noopener noreferrer" onClick={() => trackSiteEvent('whatsapp_click')}>
            باز کردن واتساپ و ارسال متن درخواست
          </a>
          <p className="engineer-share-hint">اگر واتساپ را جداگانه باز کردید، فایل نقشه را هم به پیام پیوست کنید.</p>
        </>}
      </form>

      <section className="engineer-estimate-panel" aria-labelledby="engineer-estimate-title">
        <div className="engineer-estimate-heading">
          <div>
            <span className="pricing-eyebrow">خروجی مهندس</span>
            <h3 id="engineer-estimate-title">فهرست اقلام و برآورد قیمت</h3>
            <p>پس از بررسی نقشه، اقلام و قیمت‌های مورد تأیید خودت را وارد کن. مبلغ هر ردیف و جمع کل به‌طور خودکار حساب می‌شود.</p>
          </div>
          <button type="button" className="engineer-add-row-button" onClick={addEstimateRow}>＋ افزودن ردیف</button>
        </div>

        <div className="engineer-estimate-table-wrap">
          <table className="engineer-estimate-table">
            <thead><tr><th>شرح کالا</th><th>ابعاد / مشخصات</th><th>تعداد</th><th>واحد</th><th>قیمت واحد (تومان)</th><th>مبلغ ردیف</th><th aria-label="حذف ردیف" /></tr></thead>
            <tbody>
              {estimateRows.map((row) => {
                const quantity = parsePositiveNumber(row.quantity)
                const unitPrice = row.unitPrice === '' ? null : parsePositiveNumber(row.unitPrice)
                const amount = quantity !== null && quantity > 0 && unitPrice !== null ? quantity * unitPrice : null
                return (
                  <tr key={row.id}>
                    <td><input aria-label="شرح کالا" value={row.name} maxLength={120} onChange={(event) => updateEstimateRow(row.id, 'name', event.target.value)} placeholder="مثلاً ناودانی منقطع" /></td>
                    <td><input aria-label="ابعاد و مشخصات" value={row.dimensions} maxLength={120} onChange={(event) => updateEstimateRow(row.id, 'dimensions', event.target.value)} placeholder="مثلاً ۳۰ × ۱۵٫۵ × ۷" /></td>
                    <td><input aria-label="تعداد" type="number" min="0" step="0.001" value={row.quantity} onChange={(event) => updateEstimateRow(row.id, 'quantity', event.target.value)} placeholder="۰" /></td>
                    <td><input aria-label="واحد" value={row.unit} maxLength={20} onChange={(event) => updateEstimateRow(row.id, 'unit', event.target.value)} placeholder="عدد" /></td>
                    <td><input aria-label="قیمت واحد" type="number" min="0" step="1" value={row.unitPrice} onChange={(event) => updateEstimateRow(row.id, 'unitPrice', event.target.value)} placeholder="تومان" /></td>
                    <td className="engineer-estimate-amount">{amount === null ? '—' : formatToman(amount)}</td>
                    <td><button type="button" className="engineer-remove-row-button" aria-label="حذف ردیف" onClick={() => removeEstimateRow(row.id)}>×</button></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <p className="engineer-estimate-table-hint">ردیف فقط وقتی وارد برآورد می‌شود که شرح کالا و تعداد بیشتر از صفر داشته باشد. اگر قیمت واحد خالی بماند، مبلغ آن ردیف و جمع فاکتور ناقص اعلام می‌شود.</p>

        <label className="engineer-estimate-notes">توضیحات برآورد برای مشتری (اختیاری)
          <textarea rows={3} maxLength={1500} value={estimateNotes} onChange={(event) => setEstimateNotes(event.target.value)} placeholder="مثلاً قیمت بر اساس نقشه ارسالی است؛ ابعاد نهایی پس از بازدید تأیید شود." />
        </label>

        <div className="engineer-estimate-total">
          <span>جمع مبالغ قیمت‌گذاری‌شده</span>
          <strong>{formatToman(estimateTotal)}</strong>
          {unpricedEstimateCount > 0 && <small>توجه: قیمت واحد {new Intl.NumberFormat('fa-IR').format(unpricedEstimateCount)} ردیف هنوز وارد نشده است.</small>}
        </div>

        {estimateMessage && <p className={`engineer-request-message is-${estimateMessageType}`} role="status">{estimateMessage}</p>}

        <div className="engineer-estimate-actions">
          <button type="button" className="engineer-estimate-primary" onClick={printEstimate}>چاپ / ذخیره برآورد به PDF</button>
          <button type="button" className="engineer-estimate-secondary" onClick={downloadEstimateText}>دانلود متن فهرست</button>
          <button type="button" className="engineer-estimate-secondary" onClick={shareEstimate} disabled={estimateSharing}>{estimateSharing ? 'در حال آماده‌سازی…' : 'اشتراک‌گذاری در پیام‌رسان'}</button>
        </div>
        <div className="engineer-estimate-messenger-links">
          <a className="engineer-whatsapp-button" href={estimateWhatsAppHref} target="_blank" rel="noopener noreferrer">ارسال برآورد برای مشتری در واتساپ</a>
          <a className="engineer-telegram-button" href={estimateTelegramHref} target="_blank" rel="noopener noreferrer">باز کردن تلگرام برای ارسال برآورد</a>
        </div>
        <p className="engineer-share-hint">برای روبیکا و برنامه‌های دیگر از «اشتراک‌گذاری در پیام‌رسان» استفاده کن؛ فایل PDF را می‌توانی با گزینهٔ چاپ/ذخیره به PDF بسازی و جداگانه پیوست کنی.</p>
      </section>

      <div className="engineer-request-privacy">
        <strong>نکتهٔ مهم دربارهٔ فایل</strong>
        <p>این فرم از هوش مصنوعی پولی استفاده نمی‌کند و نقشه را روی سرور سایت ذخیره نمی‌کند. فایل فقط زمانی به پیام‌رسان منتقل می‌شود که خودت اشتراک‌گذاری را انتخاب و ارسال را تأیید کنی.</p>
      </div>

      {createPortal(
        <div className="print-document engineer-estimate-print-document" dir="rtl">
          <section className="engineer-estimate-print-page">
            <header className="engineer-estimate-print-header">
              <div>
                <strong>مهندس وال‌پست</strong>
                <span>به مدیریت مهندس شاهو چکاله</span>
                {hasSiteValue(SITE_CONFIG.contact.officeAddress) && <span>{SITE_CONFIG.contact.officeAddress}</span>}
                {hasSiteValue(SITE_CONFIG.contact.phone) && <span>تماس: {SITE_CONFIG.contact.phone}</span>}
              </div>
              <div className="engineer-estimate-print-title"><strong>برآورد فهرست اقلام وال‌پست</strong><span>برگهٔ برآورد مهندسی</span></div>
            </header>
            <div className="engineer-estimate-print-meta">
              <span>مشتری: {customerName.trim() || '—'}</span>
              <span>شماره تماس: {phone.trim() || '—'}</span>
              <span>فایل نقشه: {planFile?.name || '—'}</span>
              <span>تاریخ: {estimateDate}</span>
            </div>
            <table className="engineer-estimate-print-table">
              <thead><tr><th>ردیف</th><th>شرح کالا</th><th>ابعاد / مشخصات</th><th>تعداد</th><th>واحد</th><th>قیمت واحد (تومان)</th><th>مبلغ (تومان)</th></tr></thead>
              <tbody>
                {pricedEstimateLines.map((row, index) => (
                  <tr key={row.id}>
                    <td>{new Intl.NumberFormat('fa-IR').format(index + 1)}</td>
                    <td>{row.name.trim()}</td>
                    <td>{row.dimensions.trim() || '—'}</td>
                    <td>{new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 3 }).format(row.quantity)}</td>
                    <td>{row.unit.trim() || 'عدد'}</td>
                    <td>{row.unitPrice === null ? 'وارد نشده' : new Intl.NumberFormat('fa-IR').format(row.unitPrice)}</td>
                    <td>{row.amount === null ? 'وارد نشده' : new Intl.NumberFormat('fa-IR').format(Math.round(row.amount))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="engineer-estimate-print-total"><span>جمع مبالغ قیمت‌گذاری‌شده</span><strong>{formatToman(estimateTotal)}</strong></div>
            {unpricedEstimateCount > 0 && <p className="engineer-estimate-print-warning">توجه: قیمت واحد {new Intl.NumberFormat('fa-IR').format(unpricedEstimateCount)} ردیف هنوز وارد نشده است؛ این برآورد کامل نیست.</p>}
            {estimateNotes.trim() && <div className="engineer-estimate-print-notes"><strong>توضیحات:</strong> {estimateNotes.trim()}</div>}
            <div className="engineer-estimate-print-signatures"><span>تأیید مشتری</span><span>تهیه‌کنندهٔ برآورد: مهندس وال‌پست</span></div>
            <footer className="engineer-estimate-print-footer">این برآورد بر اساس اطلاعات موجود تهیه شده و پیش از سفارش باید تأیید نهایی شود.</footer>
          </section>
        </div>,
        document.body
      )}
    </section>
  )
}
