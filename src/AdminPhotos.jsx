import { useEffect, useState } from 'react'

const sections = [
  ['guardrail', 'گاردریل'], ['c-channel', 'پروفیل C'], ['modular-tank', 'مخزن مدولار'],
  ['cable-tray', 'سینی و نردبان کابل'], ['galvanizing', 'گالوانیزه'], ['projects', 'نمونه کار'], ['shipping', 'بارگیری و ارسال'], ['export', 'سنگ و مصالح صادراتی'],
  ['light-pole', 'پایه چراغ و تابلو'], ['camera-pole', 'پایه دوربین'], ['greenhouse', 'گلخانه'], ['steel-structure', 'سوله و اسکلت فلزی'],
]

async function toJpegBase64(file) {
  const image = await createImageBitmap(file)
  for (const [size, quality] of [[1600, 0.82], [1200, 0.75], [900, 0.7]]) {
    const scale = Math.min(1, size / Math.max(image.width, image.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(image.width * scale)
    canvas.height = Math.round(image.height * scale)
    const context = canvas.getContext('2d')
    context.fillStyle = '#fff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    const data = canvas.toDataURL('image/jpeg', quality).split(',')[1]
    if (data.length <= 800000) return data
  }
  throw new Error('حجم عکس زیاد است.')
}

async function send(method, body) {
  const response = await fetch('/api/admin/photos', {
    method, credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  })
  const result = await response.json()
  if (!response.ok || !result.ok) throw new Error(result.message || 'انجام نشد.')
}

export default function AdminPhotos() {
  const [photos, setPhotos] = useState([])
  const [section, setSection] = useState('guardrail')
  const [caption, setCaption] = useState('')
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)

  const load = () => fetch('/api/photos').then((r) => r.json()).then((r) => setPhotos(r.photos || [])).catch(() => setStatus('دریافت عکس‌ها انجام نشد.'))
  useEffect(() => { load() }, [])

  async function upload(event) {
    const input = event.target
    const files = [...input.files]
    setBusy(true)
    try {
      for (const [index, file] of files.entries()) {
        setStatus(`در حال بارگذاری ${index + 1} از ${files.length}…`)
        await send('POST', { section, caption, data: await toJpegBase64(file) })
      }
      setStatus('عکس‌ها بارگذاری شدند.')
      setCaption('')
    } catch (error) {
      setStatus(error.message || 'بارگذاری انجام نشد.')
    }
    input.value = ''
    setBusy(false)
    load()
  }

  async function remove(id) {
    try { await send('DELETE', { id }); load() } catch (error) { setStatus(error.message) }
  }

  return (
    <section className="mw-admin-panel">
      <h2>افزودن عکس و نمونه کار</h2>
      <p>بخش را انتخاب کنید، در صورت تمایل توضیح بنویسید و سپس عکس‌ها را انتخاب کنید.</p>
      <div className="mw-admin-photo-form">
        <label>بخش<select value={section} onChange={(e) => setSection(e.target.value)}>{sections.map(([id, title]) => <option key={id} value={id}>{title}</option>)}</select></label>
        <label>توضیح کوتاه زیر عکس<input value={caption} maxLength={160} onChange={(e) => setCaption(e.target.value)} /></label>
        <label>انتخاب عکس<input type="file" accept="image/*" multiple disabled={busy} onChange={upload} /></label>
      </div>
      <p role="status">{status}</p>
      <div className="mw-admin-photo-grid">
        {photos.map((photo) => <figure key={photo.id}>
          <img src={'/api/photos?id=' + photo.id} alt={photo.caption} loading="lazy" />
          <figcaption>{sections.find(([id]) => id === photo.section)?.[1]} {photo.caption}</figcaption>
          <button type="button" onClick={() => remove(photo.id)}>حذف</button>
        </figure>)}
      </div>
    </section>
  )
}
