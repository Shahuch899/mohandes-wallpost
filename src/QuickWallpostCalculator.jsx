import { useState } from 'react'

const MAX_FILE_BYTES = 15 * 1024 * 1024
const allowedTypes = new Set(['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])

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

export default function QuickWallpostCalculator({ onOpenAccount }) {
  const [file, setFile] = useState(null)
  const [wallHeight, setWallHeight] = useState('3')
  const [editingHeight, setEditingHeight] = useState(false)
  const [notes, setNotes] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [result, setResult] = useState(null)

  function chooseFile(event) {
    const selected = event.target.files?.[0] || null
    event.target.value = ''
    if (!selected) return
    if (!allowedTypes.has(selected.type)) {
      setMessage('فقط فایل PDF، JPG، PNG یا WebP قابل قبول است.')
      return
    }
    if (selected.size > MAX_FILE_BYTES) {
      setMessage('حجم نقشه باید حداکثر ۱۵ مگابایت باشد.')
      return
    }
    setFile(selected)
    setResult(null)
    setMessage('')
  }

  async function calculate(event) {
    event.preventDefault()
    if (!file || busy) {
      if (!file) setMessage('ابتدا نقشه ساختمان را بارگذاری کن.')
      return
    }
    const height = Number(String(wallHeight).replace(/[۰-۹]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/٫/g, '.'))
    if (!Number.isFinite(height) || height < 1.5 || height > 10) {
      setMessage('ارتفاع طبقه را بین ۱٫۵ تا ۱۰ متر وارد کن.')
      return
    }
    setBusy(true)
    setMessage('نقشه در حال بررسی است؛ ممکن است کمی زمان ببرد…')
    setResult(null)
    try {
      const formData = new FormData()
      formData.append('file', file, file.name)
      formData.append('drawingType', 'تشخیص خودکار')
      formData.append('notes', notes.trim())
      formData.append('wallHeight', String(height))
      formData.append('projectName', 'محاسبه سریع مشتری')
      formData.append('city', '')
      formData.append('buildingType', 'نامشخص')
      formData.append('floors', '1')
      const response = await fetch('/api/analyze-plan', {
        method: 'POST',
        credentials: 'same-origin',
        body: formData,
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok || !data.ok || !data.analysis) {
        setMessage(data.message || 'بررسی نقشه انجام نشد. کمی بعد دوباره تلاش کن.')
        return
      }
      setResult(data.analysis)
      setMessage('بررسی اولیه تمام شد. موارد نامطمئن باید توسط مهندس کنترل شوند.')
    } catch (error) {
      console.error('Guest wallpost analysis failed:', error)
      setMessage(`ارتباط با مسیر /api/analyze-plan برقرار نشد. ${error instanceof Error && error.message ? `جزئیات: ${error.message}. ` : ''}یک تصویر JPG/PNG زیر ۱ مگابایت را امتحان کن؛ اگر همین خطا ماند، باید انتشار Cloudflare Pages و گزارش خطای Function بررسی شود.`)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="work-panel quick-calculator">
      <h2>محاسبه وال‌پست</h2>
      <p>فقط نقشه را بارگذاری کن و ارتفاع طبقه را بررسی کن. نوشتن توضیحات لازم نیست.</p>
      <form onSubmit={calculate} className="quick-calculator-form">
        <label className="quick-upload">
          <span className="quick-upload-icon" aria-hidden="true">＋</span>
          <strong>{file ? 'تغییر نقشه' : 'بارگذاری نقشه ساختمان'}</strong>
          <span>{file ? file.name : 'PDF، JPG، PNG یا WebP — حداکثر ۱۵ مگابایت'}</span>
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

        <label className="quick-notes">
          توضیحات <span>(اختیاری)</span>
          <textarea rows="2" value={notes} maxLength={1000} onChange={(event) => setNotes(event.target.value)} placeholder="اگر نکته خاصی هست اینجا بنویس؛ در غیر این صورت خالی بگذار." />
        </label>

        <button className="primary-button quick-submit" type="submit" disabled={busy || !file}>
          {busy ? 'در حال بررسی نقشه…' : 'بررسی نقشه و برآورد اولیه وال‌پست'}
        </button>
      </form>

      {message && <p className="form-message" role="status">{message}</p>}

      {result && (
        <section className="quick-result" aria-live="polite">
          <h3>نتیجه بررسی اولیه</h3>
          <p>{result.summary || 'خلاصه‌ای از نقشه ارائه نشد.'}</p>
          <div className="quick-result-meta">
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
          <p className="quick-safety-note">این نتیجه بررسی اولیه هوش مصنوعی است، نه نقشه اجرایی تأییدشده. پیش از خرید مصالح یا اجرا، ابعاد و جانمایی باید کنترل شوند.</p>
          <button className="secondary-button" type="button" onClick={onOpenAccount}>من مشتری دائمی هستم؛ ورود / ثبت‌نام</button>
        </section>
      )}
    </section>
  )
}
