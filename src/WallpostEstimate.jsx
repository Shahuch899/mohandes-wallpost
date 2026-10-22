import { useEffect, useState } from 'react'

const NOTES_KEY = 'mohandes-wallpost-calculation-notes'

export default function WallpostEstimate({ projects = [], onOpenProjects }) {
  const [projectId, setProjectId] = useState('')
  const [drawingId, setDrawingId] = useState('')
  const [floorHeight, setFloorHeight] = useState('')
  const [notes, setNotes] = useState('')
  const [message, setMessage] = useState('')
  const [loadedProjectId, setLoadedProjectId] = useState('')

  const project = projects.find((item) => item.id === projectId) || null
  const drawings = project?.attachments || []
  const selectedDrawing = drawings.find((item) => item.id === drawingId) || drawings[0] || null

  useEffect(() => {
    if (!projectId) {
      setFloorHeight('')
      setNotes('')
      setLoadedProjectId('')
      return
    }
    try {
      const saved = JSON.parse(localStorage.getItem(NOTES_KEY) || '{}')
      setFloorHeight(saved[projectId]?.floorHeight || '')
      setNotes(saved[projectId]?.notes || '')
      setLoadedProjectId(projectId)
    } catch {
      setFloorHeight('')
      setNotes('')
      setLoadedProjectId(projectId)
    }
  }, [projectId])

  useEffect(() => {
    if (!projectId || loadedProjectId !== projectId) return
    try {
      const saved = JSON.parse(localStorage.getItem(NOTES_KEY) || '{}')
      saved[projectId] = { floorHeight, notes }
      localStorage.setItem(NOTES_KEY, JSON.stringify(saved))
    } catch {
      setMessage('ذخیره اطلاعات در این مرورگر انجام نشد؛ فضای ذخیره‌سازی را بررسی کن.')
    }
  }, [projectId, loadedProjectId, floorHeight, notes])

  function calculateWallpost() {
    if (!project) {
      setMessage('ابتدا یک پروژه انتخاب کن.')
      return
    }
    if (!selectedDrawing) {
      setMessage('ابتدا نقشه را از بخش مدیریت پروژه‌ها بارگذاری و انتخاب کن.')
      return
    }
    const height = Number(String(floorHeight).replace(/[۰-۹]/g, (digit) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)).replace(/[٠-٩]/g, (digit) => '٠١٢٣٤٥٦٧٨٩'.indexOf(digit)).replace(/٫/g, '.'))
    if (!(height > 0)) {
      setMessage('ارتفاع طبقه را به متر وارد کن؛ مثلاً ۳٫۲۰.')
      return
    }
    setMessage('اطلاعات ثبت شد. محاسبهٔ مهندسی نهایی هنوز به تحلیل واقعی نقشه و کنترل ضوابط نیاز دارد؛ فعلاً تعداد و محل وال‌پست به‌صورت خودکار اعلام نمی‌شود.')
  }

  return (
    <section className="work-panel estimate-panel">
      <h2>محاسبات وال‌پست</h2>
      <p>برای شروع فقط چهار مرحله در این بخش قرار دارد.</p>

      <div className="wallpost-four-options">
        <section className="dimension-tool">
          <h3>۱. بارگذاری نقشه</h3>
          <label>پروژه
            <select value={projectId} onChange={(event) => { setProjectId(event.target.value); setDrawingId(''); setMessage('') }}>
              <option value="">انتخاب پروژه</option>
              {projects.map((item) => <option key={item.id} value={item.id}>{item.name} — {item.city}</option>)}
            </select>
          </label>
          <label>نقشهٔ پروژه
            <select value={selectedDrawing?.id || ''} onChange={(event) => { setDrawingId(event.target.value); setMessage('') }} disabled={!drawings.length}>
              {!drawings.length && <option value="">ابتدا از مدیریت پروژه‌ها نقشه بارگذاری کن</option>}
              {drawings.map((file) => <option key={file.id} value={file.id}>{file.name}</option>)}
            </select>
          </label>
          {!drawings.length && <button type="button" className="secondary-button" onClick={onOpenProjects}>رفتن به مدیریت پروژه‌ها برای بارگذاری نقشه</button>}
          {selectedDrawing && <p className="form-message">نقشهٔ انتخاب‌شده: {selectedDrawing.name}</p>}
        </section>

        <section className="dimension-tool">
          <h3>۲. توضیحات</h3>
          <label>توضیحات پروژه یا نکات نقشه
            <textarea rows="4" value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="مثلاً نوع ساختمان، نکات اجرایی یا بخش‌های مبهم نقشه…" />
          </label>
          <p className="form-message">توضیحات به‌صورت محلی در همین مرورگر ذخیره می‌شود.</p>
        </section>

        <section className="dimension-tool">
          <h3>۳. ارتفاع طبقه</h3>
          <label>ارتفاع طبقه (متر)
            <input inputMode="decimal" value={floorHeight} onChange={(event) => { setFloorHeight(event.target.value); setMessage('') }} placeholder="مثلاً ۳٫۲۰" />
          </label>
        </section>

        <section className="dimension-tool">
          <h3>۴. محاسبه وال‌پست</h3>
          <p>پس از انتخاب نقشه و واردکردن ارتفاع طبقه، این دکمه اطلاعات را بررسی می‌کند.</p>
          <button type="button" className="primary-button" onClick={calculateWallpost}>محاسبه وال‌پست</button>
          {message && <p className="form-message" role="status">{message}</p>}
        </section>
      </div>
    </section>
  )
}
