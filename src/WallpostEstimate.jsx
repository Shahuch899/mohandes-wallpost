import { useEffect, useMemo, useState } from 'react'

const digits = (value) => String(value).replace(/[۰-۹]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))
const num = (value) => {
  const parsed = digits(value).replace(/٫/g, '.').replace(/[٬،,\s]/g, '').trim()
  return parsed === '' ? 0 : Number(parsed)
}
const money = (value) => Math.round(value || 0).toLocaleString('fa-IR')
const fa = (value, max = 2) => Number(value || 0).toLocaleString('fa-IR', { maximumFractionDigits: max })

const DB_NAME = 'mohandes-wallpost-files'
const STORE_NAME = 'attachments'

async function loadDrawingBlob(id) {
  const db = await new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1)
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
  return new Promise((resolve, reject) => {
    const request = db.transaction(STORE_NAME, 'readonly').objectStore(STORE_NAME).get(id)
    request.onsuccess = () => { db.close(); resolve(request.result?.blob || null) }
    request.onerror = () => { db.close(); reject(request.error) }
  })
}

const defaultItems = [
  { id: 'end', name: 'وادار انتهایی', spec: 'ناودانی U / C مطابق طراحی', unit: 'متر', qty: 0, price: '0' },
  { id: 'middle', name: 'وادار میانی', spec: 'ناودانی مطابق طراحی', unit: 'متر', qty: 0, price: '0' },
  { id: 'opening', name: 'عضو اطراف بازشو', spec: 'طبق جزئیات اجرایی', unit: 'متر', qty: 0, price: '0' },
  { id: 'plate', name: 'صفحه اتصال', spec: 'ابعاد طبق جزئیات', unit: 'عدد', qty: 0, price: '0' },
  { id: 'anchor', name: 'انکر / پیچ و اتصالات', spec: 'طبق جزئیات اتصال', unit: 'عدد', qty: 0, price: '0' },
]

export default function WallpostEstimate({ projects = [], onOpenProjects }) {
  const [projectId, setProjectId] = useState('')
  const [drawingId, setDrawingId] = useState('')
  const [customer, setCustomer] = useState('')
  const [invoiceNo, setInvoiceNo] = useState('WP-001')
  const [wallLength, setWallLength] = useState('6')
  const [wallHeight, setWallHeight] = useState('3')
  const [maxSpan, setMaxSpan] = useState('4.5')
  const [openingCount, setOpeningCount] = useState('1')
  const [openingWidth, setOpeningWidth] = useState('1.5')
  const [openingHeight, setOpeningHeight] = useState('1.4')
  const [thickness, setThickness] = useState('15')
  const [profileSize, setProfileSize] = useState('C 15×7')
  const [items, setItems] = useState(defaultItems)
  const [notes, setNotes] = useState('مقادیر اولیه بوده و پیش از اجرا باید با نقشه و جزئیات اتصال کنترل شوند.')
  const [calculated, setCalculated] = useState(false)
  const [drawingUrl, setDrawingUrl] = useState('')
  const [drawingError, setDrawingError] = useState('')
  const [markers, setMarkers] = useState([])
  const [markersReady, setMarkersReady] = useState(false)
  const [markersForDrawingId, setMarkersForDrawingId] = useState('')
  const [markerType, setMarkerType] = useState('وادار میانی')
  const [planWalls, setPlanWalls] = useState([
    { id: 'wall-1', name: 'دیوار ۱', length: '6', height: '3', openings: '1' },
    { id: 'wall-2', name: 'دیوار ۲', length: '4', height: '3', openings: '0' },
  ])
  const [planWallsCalculated, setPlanWallsCalculated] = useState(false)

  const project = projects.find((p) => p.id === projectId) || null
  const drawings = project?.attachments || []
  const selectedDrawing = drawings.find((f) => f.id === drawingId) || drawings[0] || null

  useEffect(() => {
    let objectUrl = ''
    let cancelled = false
    setDrawingUrl('')
    setDrawingError('')
    setMarkers([])
    setMarkersReady(false)
    setMarkersForDrawingId('')
    if (!selectedDrawing?.id) return undefined
    try {
      const saved = JSON.parse(localStorage.getItem('mohandes-wallpost-plan-markers') || '{}')
      setMarkers(Array.isArray(saved[selectedDrawing.id]) ? saved[selectedDrawing.id] : [])
    } catch {
      setMarkers([])
    }
    setMarkersReady(true)
    setMarkersForDrawingId(selectedDrawing.id)
    loadDrawingBlob(selectedDrawing.id).then((blob) => {
      if (cancelled) return
      if (!blob) { setDrawingError('فایل در حافظه این مرورگر پیدا نشد. همان مرورگری را استفاده کن که نقشه را در آن بارگذاری کردی.'); return }
      objectUrl = URL.createObjectURL(blob)
      setDrawingUrl(objectUrl)
    }).catch(() => { if (!cancelled) setDrawingError('خواندن فایل ناموفق بود؛ دوباره صفحه را باز کن یا فایل را مجدداً بارگذاری کن.') })
    return () => { cancelled = true; if (objectUrl) URL.revokeObjectURL(objectUrl) }
  }, [selectedDrawing?.id])

  useEffect(() => {
    if (!selectedDrawing?.id || !markersReady || markersForDrawingId !== selectedDrawing.id) return
    try {
      const saved = JSON.parse(localStorage.getItem('mohandes-wallpost-plan-markers') || '{}')
      saved[selectedDrawing.id] = markers
      localStorage.setItem('mohandes-wallpost-plan-markers', JSON.stringify(saved))
    } catch {
      setDrawingError('ذخیره نشانگرها در این مرورگر انجام نشد؛ فضای ذخیره‌سازی را بررسی کن.')
    }
  }, [markers, markersReady, markersForDrawingId, selectedDrawing?.id])

  const estimate = useMemo(() => {
    const L = num(wallLength), H = num(wallHeight), S = num(maxSpan)
    const N = num(openingCount), OW = num(openingWidth), OH = num(openingHeight)
    if (!(L > 0 && H > 0 && S > 0) || N < 0 || !Number.isInteger(N) ||
      (N > 0 && (!(OW > 0 && OH > 0) || N * OW >= L || OH > H))) return null
    const bays = Math.ceil(L / S)
    const mainPosts = bays + 1
    const openingPosts = N * 2
    const endMiddleLength = mainPosts * H
    const openingLength = N * (2 * OH + OW)
    const plateCount = mainPosts * 2 + openingPosts * 2
    const anchorCount = plateCount * 2
    return { L, H, S, N, OW, OH, bays, mainPosts, middlePosts: Math.max(0, bays - 1), openingPosts, endMiddleLength, openingLength, plateCount, anchorCount }
  }, [wallLength, wallHeight, maxSpan, openingCount, openingWidth, openingHeight])

  const invoiceItems = useMemo(() => {
    if (!estimate || !calculated) return items
    return items.map((item) => ({
      ...item,
      spec: item.id === 'end' || item.id === 'middle' ? `${profileSize} · ضخامت دیوار ${thickness} سانتی‌متر` : item.spec,
      qty: item.id === 'end' ? 2 * estimate.H
        : item.id === 'middle' ? estimate.middlePosts * estimate.H
        : item.id === 'opening' ? estimate.openingLength
        : item.id === 'plate' ? estimate.plateCount
        : item.id === 'anchor' ? estimate.anchorCount
        : item.qty,
    }))
  }, [items, estimate, calculated])

  const subtotal = invoiceItems.reduce((sum, item) => sum + Math.max(0, Number(item.qty) || 0) * Math.max(0, num(item.price)), 0)

  function calculate() {
    if (!estimate) {
      setCalculated(false)
      return
    }
    setCalculated(true)
    setItems((current) => current.map((item) => ({
      ...item,
      qty: item.id === 'end' ? 2 * estimate.H
        : item.id === 'middle' ? estimate.middlePosts * estimate.H
        : item.id === 'opening' ? estimate.openingLength
        : item.id === 'plate' ? estimate.plateCount
        : item.id === 'anchor' ? estimate.anchorCount
        : item.qty,
    })))
  }

  function updatePlanWall(id, field, value) {
    setPlanWalls((current) => current.map((wall) => wall.id === id ? { ...wall, [field]: value } : wall))
    setPlanWallsCalculated(false)
  }

  function addPlanWall() {
    setPlanWalls((current) => [...current, {
      id: `wall-${Date.now()}-${current.length}`,
      name: `دیوار ${current.length + 1}`,
      length: '',
      height: wallHeight,
      openings: '0',
    }])
    setPlanWallsCalculated(false)
  }

  const planWallResults = planWalls.map((wall) => {
    const length = num(wall.length)
    const height = num(wall.height)
    const openings = num(wall.openings)
    const span = num(maxSpan)
    const valid = length > 0 && height > 0 && span > 0 &&
      Number.isInteger(openings) && openings >= 0
    const bays = valid ? Math.ceil(length / span) : 0
    return {
      ...wall,
      length,
      height,
      openings,
      valid,
      bays,
      intermediatePosts: Math.max(0, bays - 1),
      mainPosts: valid ? bays + 1 : 0,
      mainPostLength: valid ? (bays + 1) * height : 0,
      openingSidePosts: valid ? openings * 2 : 0,
    }
  })
  const planWallsValid = planWallResults.length > 0 && planWallResults.every((wall) => wall.valid)

  function updateItem(id, field, value) {
    setItems((current) => current.map((item) => item.id === id ? { ...item, [field]: value } : item))
  }

  async function exportAnnotatedDrawing() {
    if (!drawingUrl || !selectedDrawing || !markers.length) {
      setDrawingError('برای خروجی گرفتن، یک تصویر و دست‌کم یک نشانگر انتخاب کن.')
      return
    }

    try {
      const image = new Image()
      image.src = drawingUrl
      await new Promise((resolve, reject) => {
        image.onload = resolve
        image.onerror = () => reject(new Error('image-load-failed'))
      })

      const canvas = document.createElement('canvas')
      canvas.width = image.naturalWidth
      canvas.height = image.naturalHeight
      const context = canvas.getContext('2d')
      if (!context) throw new Error('canvas-unavailable')
      context.drawImage(image, 0, 0)

      const scale = Math.max(1, Math.min(canvas.width, canvas.height) / 700)
      const radius = 15 * scale
      context.font = `bold ${Math.max(14, 16 * scale)}px Tahoma, Arial, sans-serif`
      context.textAlign = 'center'
      context.textBaseline = 'middle'

      markers.forEach((marker, index) => {
        const x = (marker.x / 100) * canvas.width
        const y = (marker.y / 100) * canvas.height
        context.beginPath()
        context.arc(x, y, radius, 0, Math.PI * 2)
        context.fillStyle = '#f5bd32'
        context.fill()
        context.lineWidth = Math.max(2, 3 * scale)
        context.strokeStyle = '#20242b'
        context.stroke()
        context.fillStyle = '#20242b'
        context.fillText(String(index + 1), x, y)
      })

      canvas.toBlob((blob) => {
        if (!blob) {
          setDrawingError('ساخت تصویر خروجی انجام نشد؛ دوباره تلاش کن.')
          return
        }
        const url = URL.createObjectURL(blob)
        const link = document.createElement('a')
        link.href = url
        link.download = `${selectedDrawing.name.replace(/\.[^.]+$/, '')}-marked.png`
        document.body.appendChild(link)
        link.click()
        link.remove()
        setTimeout(() => URL.revokeObjectURL(url), 1000)
        setDrawingError('')
      }, 'image/png')
    } catch {
      setDrawingError('خروجی تصویر ساخته نشد. مطمئن شو فایل تصویر قابل نمایش است.')
    }
  }

  return (
    <section className="work-panel estimate-panel">
      <h2>محاسبات وال‌پست و صدور فاکتور</h2>
      <p>نقشه پروژه را انتخاب کن، مشخصات دیوار را وارد کن، برآورد مصالح بگیر و قیمت‌ها را برای فاکتور تنظیم کن.</p>
      {selectedDrawing && (
        <section className="dimension-tool">
          <h3>پیش‌نمایش نقشه انتخاب‌شده</h3>
          <p>نوع نشانگر را انتخاب کن و سپس روی تصویر بزن. این جانمایی دستی است؛ هنوز تشخیص خودکار دیوارها انجام نمی‌شود.</p>
          <label>نوع نشانگر روی نقشه
            <select value={markerType} onChange={(event) => setMarkerType(event.target.value)}>
              <option>وادار انتهایی</option><option>وادار میانی</option><option>عضو کنار بازشو</option><option>بازشو</option><option>ستون</option>
            </select>
          </label>
          {drawingError && <p className="form-message" role="status">{drawingError}</p>}
          {drawingUrl && selectedDrawing.name?.match(/\.(png|jpe?g|webp|gif|bmp)$/i) && (
            <div className="drawing-markup" onClick={(event) => {
              const rect = event.currentTarget.getBoundingClientRect()
              const x = ((event.clientX - rect.left) / rect.width) * 100
              const y = ((event.clientY - rect.top) / rect.height) * 100
              setMarkers((current) => [...current, { x, y, id: Date.now(), type: markerType }])
            }}>
              <img src={drawingUrl} alt={'نقشه ' + selectedDrawing.name} />
              {markers.map((marker, index) => <button type="button" key={marker.id} className="drawing-marker" style={{ left: marker.x + '%', top: marker.y + '%' }} title={marker.type + ' - برای حذف کلیک کن'} aria-label={'حذف نشانگر ' + (index + 1)} onClick={(event) => { event.stopPropagation(); setMarkers((current) => current.filter((item) => item.id !== marker.id)) }}>{index + 1}</button>)}
            </div>
          )}
          {drawingUrl && selectedDrawing.name?.match(/\.pdf$/i) && <iframe className="drawing-pdf-preview" src={drawingUrl} title={'پیش‌نمایش ' + selectedDrawing.name} />}
          {drawingUrl && !selectedDrawing.name?.match(/\.(png|jpe?g|webp|gif|bmp|pdf)$/i) && <p>پیش‌نمایش این نوع فایل در صفحه پشتیبانی نشده است؛ از مدیریت پروژه‌ها برای باز کردن فایل استفاده کن.</p>}
          {markers.length > 0 && <div className="form-actions no-print"><span>نشانگرهای دستی: {markers.length} — {markers.map((marker, index) => (index ? '، ' : '') + (index + 1) + ': ' + marker.type)}</span><button type="button" className="secondary-button" onClick={() => setMarkers([])}>پاک‌کردن نشانگرها</button>{drawingUrl && selectedDrawing.name?.match(/\.(png|jpe?g|webp|gif|bmp)$/i) && <button type="button" className="secondary-button" onClick={exportAnnotatedDrawing}>ذخیره تصویر علامت‌گذاری‌شده</button>}</div>}
        </section>
      )}
      <section className="dimension-tool plan-multiwall-tool">
        <h3>محاسبه چند دیوار از روی نقشه</h3>
        <p>برای هر دیوار، طول و ارتفاع خوانده‌شده از نقشه را وارد کن. برنامه دهانه‌ها و تعداد پیشنهادی وادارهای میانی را جداگانه برآورد می‌کند؛ این بخش هنوز اندازه‌ها را خودکار از تصویر استخراج نمی‌کند.</p>
        <div className="plan-wall-list">
          {planWalls.map((wall, index) => (
            <div className="plan-wall-row" key={wall.id}>
              <label>نام / محل دیوار
                <input value={wall.name} onChange={(event) => updatePlanWall(wall.id, 'name', event.target.value)} placeholder={`دیوار ${index + 1}`} />
              </label>
              <label>طول (متر)
                <input inputMode="decimal" value={wall.length} onChange={(event) => updatePlanWall(wall.id, 'length', event.target.value)} placeholder="مثلاً ۶٫۲۰" />
              </label>
              <label>ارتفاع (متر)
                <input inputMode="decimal" value={wall.height} onChange={(event) => updatePlanWall(wall.id, 'height', event.target.value)} placeholder="مثلاً ۳٫۲۰" />
              </label>
              <label>تعداد بازشو
                <input type="number" min="0" step="1" value={wall.openings} onChange={(event) => updatePlanWall(wall.id, 'openings', event.target.value)} />
              </label>
              <button type="button" className="secondary-button" disabled={planWalls.length === 1} onClick={() => { setPlanWalls((current) => current.filter((item) => item.id !== wall.id)); setPlanWallsCalculated(false) }}>حذف دیوار</button>
            </div>
          ))}
        </div>
        <div className="form-actions">
          <button type="button" className="secondary-button" onClick={addPlanWall}>افزودن دیوار</button>
          <button type="button" className="primary-button" onClick={() => setPlanWallsCalculated(true)}>محاسبه مجموع دیوارها</button>
        </div>
        {planWallsCalculated && !planWallsValid && <p className="form-message" role="alert">برای همه دیوارها طول و ارتفاع مثبت و تعداد بازشوها عدد صحیحِ صفر یا بیشتر وارد کن؛ معیار طول دهانه هم باید معتبر باشد.</p>}
        {planWallsCalculated && planWallsValid && (
          <div className="plan-wall-results">
            <div className="wallpost-result-grid">
              <div><span>تعداد دیوارهای معتبر</span><strong>{fa(planWallResults.length)} عدد</strong></div>
              <div><span>مجموع طول دیوارها</span><strong>{fa(planWallResults.reduce((sum, wall) => sum + wall.length, 0))} متر</strong></div>
              <div><span>مجموع وادارهای میانی پیشنهادی</span><strong>{fa(planWallResults.reduce((sum, wall) => sum + wall.intermediatePosts, 0))} عدد</strong></div>
              <div><span>طول خام اعضای عمودی اصلی</span><strong>{fa(planWallResults.reduce((sum, wall) => sum + wall.mainPostLength, 0))} متر</strong></div>
              <div><span>محل‌های کنار بازشو (جداگانه)</span><strong>{fa(planWallResults.reduce((sum, wall) => sum + wall.openingSidePosts, 0))} محل</strong></div>
            </div>
            <div className="table-scroll">
              <table className="estimate-invoice-table">
                <thead><tr><th>دیوار</th><th>طول</th><th>ارتفاع</th><th>دهانه محاسباتی</th><th>وادار میانی پیشنهادی</th><th>وادار اصلی</th><th>کنار بازشو</th></tr></thead>
                <tbody>{planWallResults.map((wall) => <tr key={wall.id}>
                  <td>{wall.name || 'بدون نام'}</td><td>{fa(wall.length)} متر</td><td>{fa(wall.height)} متر</td>
                  <td>{fa(wall.bays)} دهانه</td><td>{fa(wall.intermediatePosts)} عدد</td>
                  <td>{fa(wall.mainPosts)} عدد / {fa(wall.mainPostLength)} متر</td>
                  <td>{fa(wall.openingSidePosts)} محل</td>
                </tr>)}</tbody>
              </table>
            </div>
            <p className="form-message">هشدار مهندسی: این برآورد طولی مقدماتی است. وادارهای ابتدا/انتها، کنار بازشوها و اعضای مشترک ممکن است هم‌پوشانی داشته باشند؛ این اعداد جمع قطعی مصالح یا تأیید آیین‌نامه‌ای نیستند. محل واقعی بازشو، ستون‌ها، نوع اتصال و ضوابط پروژه باید توسط مهندس بررسی شوند.</p>
          </div>
        )}
      </section>
      <div className="project-form">
        <label>پروژه
          <select value={projectId} onChange={(e) => { setProjectId(e.target.value); setDrawingId(''); setCalculated(false) }}>
            <option value="">انتخاب پروژه</option>
            {projects.map((p) => <option key={p.id} value={p.id}>{p.name} — {p.city}</option>)}
          </select>
        </label>
        <label>نقشه پیوست‌شده
          <select value={selectedDrawing?.id || ''} onChange={(e) => setDrawingId(e.target.value)} disabled={!drawings.length}>
            {!drawings.length && <option value="">ابتدا نقشه را در مدیریت پروژه‌ها بارگذاری کن</option>}
            {drawings.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
          </select>
        </label>
        <label>نام کارفرما / مشتری
          <input value={customer} onChange={(e) => setCustomer(e.target.value)} placeholder="نام مشتری" />
        </label>
        <label>شماره فاکتور
          <input value={invoiceNo} onChange={(e) => setInvoiceNo(e.target.value)} />
        </label>
        <label>طول دیوار (متر)
          <input inputMode="decimal" value={wallLength} onChange={(e) => { setWallLength(e.target.value); setCalculated(false) }} />
        </label>
        <label>ارتفاع دیوار (متر)
          <input inputMode="decimal" value={wallHeight} onChange={(e) => { setWallHeight(e.target.value); setCalculated(false) }} />
        </label>
        <label>ضخامت دیوار
          <select value={thickness} onChange={(e) => setThickness(e.target.value)}>
            <option value="10">۱۰ سانتی‌متر</option><option value="15">۱۵ سانتی‌متر</option><option value="20">۲۰ سانتی‌متر</option>
          </select>
        </label>
        <label>مقطع انتخابی (قابل ویرایش)
          <input value={profileSize} onChange={(e) => setProfileSize(e.target.value)} />
        </label>
        <label>حداکثر طول دهانه برای برآورد (متر)
          <input inputMode="decimal" value={maxSpan} onChange={(e) => { setMaxSpan(e.target.value); setCalculated(false) }} />
        </label>
        <label>تعداد بازشوهای هم‌اندازه
          <input type="number" min="0" step="1" value={openingCount} onChange={(e) => { setOpeningCount(e.target.value); setCalculated(false) }} />
        </label>
        <label>عرض هر بازشو (متر)
          <input inputMode="decimal" value={openingWidth} onChange={(e) => { setOpeningWidth(e.target.value); setCalculated(false) }} />
        </label>
        <label>ارتفاع هر بازشو (متر)
          <input inputMode="decimal" value={openingHeight} onChange={(e) => { setOpeningHeight(e.target.value); setCalculated(false) }} />
        </label>
      </div>
      <div className="form-actions">
        <button className="primary-button" type="button" onClick={calculate}>محاسبه و ساخت جدول مصالح</button>
        {!projects.length && <button className="secondary-button" type="button" onClick={onOpenProjects}>ثبت پروژه و بارگذاری نقشه</button>}
      </div>
      {calculated && !estimate && <p className="form-message" role="alert">ابعاد واردشده را بررسی کن؛ طول‌ها باید مثبت و ابعاد بازشو با دیوار سازگار باشند.</p>}
      {calculated && estimate && (
        <>
          <section className="dimension-tool">
            <h3>جانمایی شماتیک اعضای دیوار</h3>
            <p>طرح زیر شماتیک است و هنوز روی تصویر واقعی نقشه ترسیم نشده؛ فاصله‌ها بر اساس طول و معیار واردشده تقسیم شده‌اند.</p>
            <div className="estimate-wall" role="img" aria-label="طرح شماتیک محل وادارهای دیوار">
              {Array.from({ length: estimate.bays + 1 }, (_, i) => <span key={i} className="estimate-post" style={{ left: `${i / estimate.bays * 100}%` }} title={i === 0 || i === estimate.bays ? 'وادار انتهایی' : 'وادار میانی'} />)}
              {estimate.N > 0 && <div className="estimate-opening" style={{ left: '35%', width: '15%' }}><span>بازشو (شماتیک)</span></div>}
            </div>
            <div className="estimate-legend"><span>■ وادار انتهایی</span><span>■ وادار میانی</span><span>طول دیوار: {fa(estimate.L)} متر</span></div>
            <div className="wallpost-result-grid">
              <div><span>وادارهای انتهایی</span><strong>۲ عدد / {fa(2 * estimate.H)} متر</strong></div>
              <div><span>وادارهای میانی پیشنهادی</span><strong>{fa(estimate.middlePosts)} عدد / {fa(estimate.middlePosts * estimate.H)} متر</strong></div>
              <div><span>عضوهای عمودی کنار بازشو</span><strong>{fa(estimate.openingPosts)} عضو</strong></div>
              <div><span>طول اعضای اطراف بازشو</span><strong>{fa(estimate.openingLength)} متر</strong></div>
            </div>
          </section>
          <section className="dimension-tool invoice-preview">
            <div className="invoice-header">
              <div><h3>مهندس وال‌پست</h3><p>پیش‌فاکتور مصالح و اجرای وال‌پست</p></div>
              <div><strong>شماره: {invoiceNo || '—'}</strong><p>تاریخ: {new Date().toLocaleDateString('fa-IR')}</p></div>
            </div>
            <p>مشتری: {customer || 'ثبت نشده'} {project ? ` · پروژه: ${project.name}` : ''}</p>
            <div className="table-scroll">
              <table className="estimate-invoice-table">
                <thead><tr><th>شرح کالا</th><th>مشخصات / ابعاد</th><th>واحد</th><th>تعداد / مقدار</th><th>قیمت واحد (تومان)</th><th>مبلغ (تومان)</th></tr></thead>
                <tbody>{invoiceItems.map((item) => <tr key={item.id}>
                  <td><input aria-label="شرح کالا" value={item.name} onChange={(e) => updateItem(item.id, 'name', e.target.value)} /></td>
                  <td><input aria-label="مشخصات کالا" value={item.spec} onChange={(e) => updateItem(item.id, 'spec', e.target.value)} /></td>
                  <td>{item.unit}</td>
                  <td><input aria-label="مقدار" inputMode="decimal" value={item.qty} onChange={(e) => updateItem(item.id, 'qty', e.target.value)} /></td>
                  <td><input aria-label="قیمت واحد" inputMode="numeric" value={item.price} onChange={(e) => updateItem(item.id, 'price', e.target.value)} /></td>
                  <td>{money(Math.max(0, num(item.qty)) * Math.max(0, num(item.price)))}</td>
                </tr>)}</tbody>
                <tfoot><tr><th colSpan="5">جمع کل (تومان)</th><th>{money(subtotal)}</th></tr></tfoot>
              </table>
            </div>
            <label className="invoice-notes">توضیحات فاکتور
              <textarea rows="2" value={notes} onChange={(e) => setNotes(e.target.value)} />
            </label>
            <div className="form-actions no-print">
              <button className="primary-button" type="button" onClick={() => window.print()}>چاپ / ذخیره PDF فاکتور</button>
            </div>
            <p className="form-message">قیمت‌ها را خودت وارد کن. مقدار پیچ، صفحه و انکر فعلاً برآورد فرضی بر اساس تعداد اعضاست؛ قبل از سفارش باید نوع اتصال و نقشه اجرایی مشخص شود. جانمایی روی نقشه واقعی و استخراج خودکار ابعاد هنوز به مرحله بعد نیاز دارد.</p>
          </section>
        </>
      )}
    </section>
  )
}
