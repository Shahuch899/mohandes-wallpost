import { useMemo, useState } from 'react'

const MAX_FILE_SIZE = 15 * 1024 * 1024
const ACCEPTED_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
])
const ENGINEER_WHATSAPP = '989149458870'

function formatFileSize(bytes) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} کیلوبایت`
  return `${(bytes / (1024 * 1024)).toFixed(1)} مگابایت`
}

export default function EngineerRequest() {
  const [customerName, setCustomerName] = useState('')
  const [phone, setPhone] = useState('')
  const [notes, setNotes] = useState('')
  const [planFile, setPlanFile] = useState(null)
  const [message, setMessage] = useState('')
  const [messageType, setMessageType] = useState('info')
  const [sharing, setSharing] = useState(false)

  const requestText = useMemo(() => {
    const lines = [
      'درخواست محاسبه وال‌پست توسط مهندس',
      'مهندس وال‌پست',
      `نام درخواست‌کننده: ${customerName.trim() || 'ذکر نشده'}`,
      `شماره تماس: ${phone.trim() || 'ذکر نشده'}`,
      `فایل نقشه: ${planFile?.name || 'انتخاب نشده'}`,
      `توضیحات: ${notes.trim() || 'ندارد'}`,
      '',
      'لطفاً نقشه بررسی و فهرست اقلام و برآورد قیمت توسط مهندس تهیه شود.',
      'این درخواست بدون استفاده از تحلیل هوش مصنوعی پولی آماده شده است.',
    ]
    return lines.join('\n')
  }, [customerName, phone, notes, planFile])

  function handleFileChange(event) {
    const file = event.target.files?.[0] || null
    event.target.value = ''
    setMessage('')
    if (!file) return

    if (!ACCEPTED_TYPES.has(file.type)) {
      setPlanFile(null)
      setMessage('فرمت فایل پشتیبانی نمی‌شود. لطفاً PDF، JPG، PNG یا WebP بارگذاری کن.')
      setMessageType('error')
      return
    }
    if (file.size > MAX_FILE_SIZE) {
      setPlanFile(null)
      setMessage('حجم فایل باید حداکثر ۱۵ مگابایت باشد.')
      setMessageType('error')
      return
    }
    setPlanFile(file)
  }

  async function shareRequest(event) {
    event.preventDefault()
    setMessage('')
    if (!planFile) {
      setMessage('ابتدا فایل نقشه را انتخاب کن.')
      setMessageType('error')
      return
    }
    if (!phone.trim()) {
      setMessage('شماره تماس برای پیگیری درخواست الزامی است.')
      setMessageType('error')
      return
    }

    const shareData = {
      title: 'درخواست محاسبه وال‌پست',
      text: requestText,
      files: [planFile],
    }

    let supportsFileShare = false
    try {
      supportsFileShare = typeof navigator !== 'undefined' &&
        typeof navigator.share === 'function' &&
        typeof navigator.canShare === 'function' &&
        navigator.canShare({ files: [planFile] })
    } catch {
      supportsFileShare = false
    }

    if (!supportsFileShare) {
      setMessage('مرورگر فعلی ارسال مستقیم فایل را پشتیبانی نمی‌کند. از دکمهٔ واتساپ پایین استفاده کن و فایل نقشه را در گفت‌وگو پیوست کن.')
      setMessageType('info')
      return
    }

    setSharing(true)
    try {
      await navigator.share(shareData)
      setMessage('پنجرهٔ اشتراک‌گذاری باز شد. ارسال نهایی را در واتساپ، تلگرام یا روبیکا تأیید کن.')
      setMessageType('success')
    } catch (error) {
      if (error?.name !== 'AbortError') {
        setMessage('اشتراک‌گذاری انجام نشد. می‌توانی متن درخواست را در واتساپ باز کنی و فایل را دستی پیوست کنی.')
        setMessageType('error')
      }
    } finally {
      setSharing(false)
    }
  }

  const whatsappHref = `https://wa.me/${ENGINEER_WHATSAPP}?text=${encodeURIComponent(requestText)}`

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
            <small>{planFile ? formatFileSize(planFile.size) : 'PDF، JPG، PNG یا WebP · حداکثر ۱۵ مگابایت'}</small>
            <input type="file" accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp" onChange={handleFileChange} />
          </span>
        </label>

        <label className="engineer-request-field">
          شماره تماس برای پیگیری <strong>*</strong>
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
          نام درخواست‌کننده <span>(اختیاری)</span>
          <input
            type="text"
            autoComplete="name"
            maxLength={100}
            value={customerName}
            onChange={(event) => setCustomerName(event.target.value)}
            placeholder="نام شما یا نام پروژه"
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
          {sharing ? 'در حال آماده‌سازی اشتراک‌گذاری…' : 'اشتراک‌گذاری درخواست و فایل نقشه'}
        </button>
        <p className="engineer-share-hint">در گوشی، فهرست اشتراک‌گذاری باز می‌شود؛ واتساپ، تلگرام یا روبیکا را انتخاب کن و ارسال را داخل همان برنامه تأیید کن.</p>

        <a className="engineer-whatsapp-button" href={whatsappHref} target="_blank" rel="noopener noreferrer">
          باز کردن واتساپ و ارسال متن درخواست
        </a>
        <p className="engineer-share-hint">اگر واتساپ را جداگانه باز کردی، فایل نقشه را هم به پیام پیوست کن.</p>
      </form>

      <div className="engineer-request-privacy">
        <strong>نکتهٔ مهم دربارهٔ فایل</strong>
        <p>این فرم از هوش مصنوعی پولی استفاده نمی‌کند و نقشه را روی سرور سایت ذخیره نمی‌کند. فایل فقط زمانی به پیام‌رسان منتقل می‌شود که خودت اشتراک‌گذاری را انتخاب و ارسال را تأیید کنی.</p>
      </div>
    </section>
  )
}
