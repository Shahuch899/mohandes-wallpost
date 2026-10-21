import { useEffect, useMemo, useState } from 'react'

function toNumber(value) {
  const map = { '۰':'0','۱':'1','۲':'2','۳':'3','۴':'4','۵':'5','۶':'6','۷':'7','۸':'8','۹':'9','٠':'0','١':'1','٢':'2','٣':'3','٤':'4','٥':'5','٦':'6','٧':'7','٨':'8','٩':'9' }
  const normalized = String(value || '').replace(/[۰-۹٠-٩]/g, (digit) => map[digit]).replace(/[،٬,]/g, '').replace(/٫/g, '.').trim()
  return normalized ? Number(normalized) : NaN
}

export default function EngineeringAssistant() {
  const [photo, setPhoto] = useState(null)
  const [description, setDescription] = useState('')
  const [wallLength, setWallLength] = useState('')
  const [spacing, setSpacing] = useState('')
  const [wallHeight, setWallHeight] = useState('')
  const [wallThickness, setWallThickness] = useState('')
  const [wallType, setWallType] = useState('خارجی')
  const [result, setResult] = useState('')
  const [fileMessage, setFileMessage] = useState('')
  const [rotation, setRotation] = useState(0)
  const [zoom, setZoom] = useState(1)
  const photoUrl = useMemo(() => photo ? URL.createObjectURL(photo) : '', [photo])

  useEffect(() => () => { if (photoUrl) URL.revokeObjectURL(photoUrl) }, [photoUrl])

  function handlePlanFile(event) {
    const file = event.target.files?.[0] || null
    event.target.value = ''
    setFileMessage('')
    setResult('')
    setRotation(0)
    setZoom(1)
    if (!file) return
    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')
    const isImage = ['image/jpeg', 'image/png', 'image/webp'].includes(file.type)
    if (!isPdf && !isImage) {
      setFileMessage('این فرمت پشتیبانی نمی‌شود. فایل PDF، JPG، PNG یا WebP انتخاب کن.')
      return
    }
    if (file.size > 15 * 1024 * 1024) {
      setFileMessage('حجم فایل بیشتر از ۱۵ مگابایت است. لطفاً فایل کوچک‌تری انتخاب کن.')
      return
    }
    setPhoto(file)
  }

  function createReviewDraft(event) {
    event.preventDefault()
    const length = toNumber(wallLength)
    const maxSpacing = toNumber(spacing)
    const height = toNumber(wallHeight)
    const thickness = toNumber(wallThickness)
    const lines = [
      'گزارش اولیه بررسی وال‌پست',
      'زمان تهیه گزارش: ' + new Date().toLocaleString('fa-IR'),
      'نوع دیوار: ' + wallType,
      'طول دیوار: ' + (Number.isFinite(length) && length > 0 ? length + ' متر' : 'ثبت نشده یا نامعتبر'),
      'ارتفاع دیوار: ' + (Number.isFinite(height) && height > 0 ? height + ' متر' : 'ثبت نشده یا نامعتبر'),
      'ضخامت دیوار: ' + (Number.isFinite(thickness) && thickness > 0 ? thickness + ' سانتی‌متر' : 'ثبت نشده یا نامعتبر'),
      'فاصلهٔ مدنظر وادارها: ' + (Number.isFinite(maxSpacing) && maxSpacing > 0 ? maxSpacing + ' سانتی‌متر' : 'ثبت نشده یا نامعتبر'),
    ]
    if (Number.isFinite(length) && length > 0 && Number.isFinite(maxSpacing) && maxSpacing > 0) {
      const spans = Math.ceil(length * 100 / maxSpacing)
      const estimatedSpacing = (length * 100) / spans
      lines.push('برآورد هندسی ساده: ' + spans + ' دهانه لازم است تا فاصلهٔ متوسط هر دهانه از ' + maxSpacing + ' سانتی‌متر بیشتر نشود.')
      lines.push('فاصلهٔ متوسط محاسباتی در این تقسیم‌بندی: حدود ' + estimatedSpacing.toFixed(1) + ' سانتی‌متر.')
      lines.push('این محاسبه فقط تقسیم طول صاف دیوار است؛ تعداد و محل نهایی وادارها را از آن به‌تنهایی تعیین نکن.')
    } else {
      lines.push('برای برآورد فاصله‌گذاری، طول دیوار و فاصلهٔ مدنظر را به‌صورت عدد مثبت وارد کن.')
    }
    if (!(Number.isFinite(height) && height > 0)) {
      lines.push('نیاز به تکمیل: ارتفاع دیوار را با واحد متر وارد و با نقشه کنترل کن.')
    }
    if (!(Number.isFinite(thickness) && thickness > 0)) {
      lines.push('نیاز به تکمیل: ضخامت دیوار را با واحد سانتی‌متر وارد و با مشخصات مصالح تطبیق بده.')
    }
    lines.push('')
    lines.push('اطلاعات و توضیحات ثبت‌شده:')
    lines.push(description.trim() || 'توضیحی وارد نشده است.')
    lines.push('')
    lines.push('مواردی که باید بررسی شوند:')
    lines.push('۱. مقیاس و اندازه‌های درج‌شده روی نقشه')
    lines.push('۲. بازشوهای در و پنجره و محل برخورد دیوارها')
    lines.push('۳. ارتفاع آزاد دیوار و شرایط اتصال به قاب')
    lines.push('۴. نوع و ضخامت دیوار و جزئیات اجرایی')
    lines.push('۵. تطبیق نهایی با نقشه سازه و ضوابط معتبر توسط مهندس مسئول')
    lines.push('')
    lines.push('محدودیت: این نسخه تصویر را خودکار نمی‌خواند و متن را به سرویس هوش مصنوعی ارسال نمی‌کند. گزارش بر اساس داده‌های دستی واردشده ساخته شده است.')
    setResult(lines.join('\n'))
  }

  function downloadReport() {
    if (!result) return
    const blob = new Blob([result], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'گزارش-اولیه-والپست.txt'
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <section className="work-panel engineering-assistant" aria-labelledby="engineering-assistant-title">
      <h2 id="engineering-assistant-title">دستیار مهندسی و اسکن نقشه</h2>
      <p>با دوربین گوشی عکس بگیر یا تصویر و PDF را مستقیم انتخاب کن. فایل فقط برای پیش‌نمایش همین صفحه استفاده می‌شود و فعلاً به پروژه ذخیره نمی‌شود؛ تشخیص خودکار خطوط و اندازه‌ها هنوز فعال نیست.</p>

      <div className="scan-card">
        <h3>۱. عکس گرفتن از نقشه یا انتخاب تصویر</h3>
        <ul className="plan-photo-tips">
          <li>کل نقشه و حاشیه‌های اندازه‌گذاری داخل عکس باشد.</li>
          <li>گوشی را تا حد ممکن موازی کاغذ نگه دار؛ از سایه و تاری دوری کن.</li>
          <li>اگر نوشته‌ها ریزند، از هر بخش یک عکس نزدیک و واضح هم بگیر.</li>
          <li>فایل‌های این بخش فقط پیش‌نمایش می‌شوند؛ برای نگهداری در پروژه از بخش «مدیریت پروژه‌ها» استفاده کن.</li>
        </ul>
        {fileMessage && <p className="file-validation-message" role="alert">{fileMessage}</p>}
        <label className="camera-picker">
          <span aria-hidden="true">📷</span>
          <strong>باز کردن دوربین / انتخاب عکس</strong>
          <small>در گوشی، اگر مرورگر پشتیبانی کند، دوربین پشت باز می‌شود.</small>
          <input type="file" accept="image/jpeg,image/png,image/webp,application/pdf,.pdf" capture="environment" onChange={handlePlanFile} />
        </label>
        {photoUrl && (
          <div className="scan-preview">
            {photo?.type === 'application/pdf' || photo?.name?.toLowerCase().endsWith('.pdf') ? (
              <iframe className="scan-pdf-preview" src={photoUrl} title="پیش‌نمایش فایل PDF نقشه" />
            ) : (
              <img src={photoUrl} alt="پیش‌نمایش عکس نقشه انتخاب‌شده" style={{ transform: `rotate(${rotation}deg) scale(${zoom})` }} />
            )}
            <div className="form-actions">
              <span>{photo?.name || 'فایل نقشه'}</span>
              {photo?.type !== 'application/pdf' && !photo?.name?.toLowerCase().endsWith('.pdf') && (
                <>
                  <button className="secondary-button" type="button" onClick={() => setRotation((value) => (value + 90) % 360)}>چرخش ۹۰ درجه</button>
                  <button className="secondary-button" type="button" onClick={() => setZoom((value) => value >= 2 ? 1 : Number((value + 0.25).toFixed(2)))}>{zoom >= 2 ? 'اندازه اصلی' : 'بزرگ‌نمایی'}</button>
                </>
              )}
              <button className="secondary-button" type="button" onClick={() => { setPhoto(null); setResult(''); setFileMessage(''); setRotation(0); setZoom(1) }}>حذف فایل</button>
            </div>
          </div>
        )}
      </div>

      <form className="project-form" onSubmit={createReviewDraft}>
        <h3 className="full-field">۲. مشخصات دیوار را وارد کن</h3>
        <label>
          نوع دیوار
          <select value={wallType} onChange={(event) => setWallType(event.target.value)}>
            <option>خارجی</option><option>داخلی</option><option>جان‌پناه</option><option>دیوار پیرامون راه‌پله</option><option>سایر</option>
          </select>
        </label>
        <label>
          طول دیوار (متر)
          <input inputMode="decimal" value={wallLength} onChange={(event) => setWallLength(event.target.value)} placeholder="مثلاً ۵٫۲" />
        </label>
        <label>
          ارتفاع دیوار (متر)
          <input inputMode="decimal" value={wallHeight} onChange={(event) => setWallHeight(event.target.value)} placeholder="مثلاً ۳" />
        </label>
        <label>
          ضخامت دیوار (سانتی‌متر)
          <input inputMode="decimal" value={wallThickness} onChange={(event) => setWallThickness(event.target.value)} placeholder="مثلاً ۱۵" />
        </label>
        <label className="full-field">
          فاصلهٔ مدنظر بین وادارها (سانتی‌متر)
          <input inputMode="decimal" value={spacing} onChange={(event) => setSpacing(event.target.value)} placeholder="طبق نقشه یا ضابطه پروژه وارد کن" />
        </label>
        <label className="full-field">
          توضیح فنی برای دستیار
          <textarea rows="4" value={description} onChange={(event) => setDescription(event.target.value)} placeholder="مثلاً دیوار خارجی طبقه دوم، یک پنجره دارد، طول‌های معلوم ۲٫۱ و ۱٫۴ متر هستند؛ محل بازشو و اتصال‌ها باید بررسی شود." />
        </label>
        <div className="full-field form-actions">
          <button className="primary-button" type="submit">ساخت گزارش و برآورد اولیه</button>
          <button className="secondary-button" type="button" onClick={() => { setPhoto(null); setDescription(''); setWallLength(''); setSpacing(''); setWallHeight(''); setWallThickness(''); setResult(''); setFileMessage(''); setRotation(0); setZoom(1) }}>پاک کردن فرم</button>
        </div>
      </form>

      {result && (
        <div className="assistant-result" aria-live="polite">
          <h3>گزارش اولیه</h3>
          <pre>{result}</pre>
          <button className="primary-button" type="button" onClick={downloadReport}>دانلود گزارش</button>
        </div>
      )}
      <p className="form-message" role="note">توجه فنی: این ابزار در حال حاضر یک فرم کمکی و برآورد هندسی ساده است، نه تحلیل هوش مصنوعی و نه تأیید طراحی اجرایی. تعداد و جزئیات نهایی وال‌پست باید با نقشه سازه، شرایط پروژه و ضوابط معتبر توسط مهندس مسئول کنترل شود.</p>
    </section>
  )
}
