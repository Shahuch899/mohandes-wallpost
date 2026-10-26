import { useEffect, useState } from 'react'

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
  const [previewUrl, setPreviewUrl] = useState('')
  useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl) }, [previewUrl])
  const [wallHeight, setWallHeight] = useState('3')
  const [exteriorWallThicknessCm, setExteriorWallThicknessCm] = useState('15')
  const [interiorWallThicknessCm, setInteriorWallThicknessCm] = useState('10')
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
    if (previewUrl) URL.revokeObjectURL(previewUrl)
    setPreviewUrl(selected.type.startsWith('image/') ? URL.createObjectURL(selected) : '')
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
    const exteriorThickness = Number(exteriorWallThicknessCm)
    const interiorThickness = Number(interiorWallThicknessCm)
    if (!Number.isFinite(exteriorThickness) || exteriorThickness < 5 || exteriorThickness > 50 || !Number.isFinite(interiorThickness) || interiorThickness < 5 || interiorThickness > 50) {
      setMessage('ضخامت دیوارهای داخلی و خارجی را بین ۵ تا ۵۰ سانتی‌متر وارد کن.')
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
      formData.append('exteriorWallThicknessCm', String(exteriorThickness))
      formData.append('interiorWallThicknessCm', String(interiorThickness))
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
          {Array.isArray(result.wallpostRecommendations) && result.wallpostRecommendations.length > 0 && !result.wallpostRecommendations.some((item) => Array.isArray(item.placementPoints) && item.placementPoints.some((point) => Number.isFinite(point.x) && Number.isFinite(point.y))) && (
            <p className="form-message" role="status">هوش مصنوعی برای این نقشه محل‌های جانمایی قابل نمایش با اطمینان کافی برنگرداند. فهرست ابهام‌ها را بررسی کن؛ نبودن نشان روی نقشه به معنی نبودن نیاز به وال‌پست نیست.</p>
          )}
          {!previewUrl && file?.type === 'application/pdf' && (
            <p className="form-message" role="status">فایل PDF بررسی شده است، اما نمایش نشان‌های جانمایی روی خود PDF هنوز در این نسخه فعال نیست. برای دیدن پیش‌نمایش نشان‌ها، در صورت امکان صفحهٔ نقشه را به‌صورت تصویر واضح JPG یا PNG بارگذاری کن.</p>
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
          <p className="quick-safety-note">این نتیجه بررسی اولیه هوش مصنوعی است، نه نقشه اجرایی تأییدشده. پیش از خرید مصالح یا اجرا، ابعاد و جانمایی باید کنترل شوند.</p>
          <button className="secondary-button" type="button" onClick={onOpenAccount}>من مشتری دائمی هستم؛ ورود / ثبت‌نام</button>
        </section>
      )}
    </section>
  )
}
