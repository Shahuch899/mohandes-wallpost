import { useEffect, useMemo, useState } from 'react'
import { evaluateWallpostRules, estimateAssemblyChannels } from './wallpostRules.js'
import { estimateWallpostHardware } from './wallpostHardware.js'
import { getSuggestedPostPoints } from './wallpostGeometry.js'
import { estimateConfirmedPlanTakeoff } from './wallpostTakeoff.js'

function toNumber(value) {
  const map = { '۰':'0','۱':'1','۲':'2','۳':'3','۴':'4','۵':'5','۶':'6','۷':'7','۸':'8','۹':'9','٠':'0','١':'1','٢':'2','٣':'3','٤':'4','٥':'5','٦':'6','٧':'7','٨':'8','٩':'9' }
  const normalized = String(value || '').replace(/[۰-۹٠-٩]/g, (digit) => map[digit]).replace(/[،٬,]/g, '').replace(/٫/g, '.').trim()
  return normalized ? Number(normalized) : NaN
}

function confidenceLabel(value) {
  const confidence = Number(value) || 0
  if (confidence >= 0.85) return 'اطمینان بالا'
  if (confidence >= 0.6) return 'اطمینان متوسط'
  return 'نیازمند بررسی دقیق'
}

function sourceLabel(source) {
  if (source === 'dimension_label') return 'خوانده‌شده از اندازه‌گذاری نقشه'
  if (source === 'derived_from_dimensions') return 'محاسبه‌شده از اندازه‌های درج‌شده'
  return 'طول قابل تأیید نیست'
}

async function prepareImage(file) {
  const bitmap = await createImageBitmap(file)
  const maxSide = 1800
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(bitmap.width * scale))
  canvas.height = Math.max(1, Math.round(bitmap.height * scale))
  const context = canvas.getContext('2d')
  if (!context) throw new Error('مرورگر نتوانست تصویر را آماده کند.')
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  const blob = await new Promise((resolve, reject) => {
    canvas.toBlob((value) => value ? resolve(value) : reject(new Error('تبدیل تصویر انجام نشد.')), 'image/jpeg', 0.84)
  })
  const dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(new Error('خواندن تصویر انجام نشد.'))
    reader.readAsDataURL(blob)
  })
  return { imageBase64: String(dataUrl).split(',')[1], mimeType: 'image/jpeg' }
}

export default function EngineeringAssistant() {
  const [photo, setPhoto] = useState(null)
  const [description, setDescription] = useState('')
  const [wallLength, setWallLength] = useState('')
  const [spacing, setSpacing] = useState('')
  const [wallHeight, setWallHeight] = useState('')
  const [wallThickness, setWallThickness] = useState('')
  const [wallType, setWallType] = useState('خارجی')
  const [slidingPostCount, setSlidingPostCount] = useState('0')
  const [columnChannelCount, setColumnChannelCount] = useState('0')
  const [beamChannelCount, setBeamChannelCount] = useState('0')
  const [fastenerType, setFastenerType] = useState('screwPlug')
  const [result, setResult] = useState('')
  const [fileMessage, setFileMessage] = useState('')
  const [rotation, setRotation] = useState(0)
  const [zoom, setZoom] = useState(1)
  const [analysis, setAnalysis] = useState(null)
  const [analysisBusy, setAnalysisBusy] = useState(false)
  const [analysisMessage, setAnalysisMessage] = useState('')
  const [confirmedEntities, setConfirmedEntities] = useState([])
  const photoUrl = useMemo(() => photo ? URL.createObjectURL(photo) : '', [photo])
  const hardwareEstimate = useMemo(() => estimateWallpostHardware({
    slidingPostCount: toNumber(slidingPostCount),
    columnChannelCount: toNumber(columnChannelCount),
    beamChannelCount: toNumber(beamChannelCount),
    fastenerType,
  }), [slidingPostCount, columnChannelCount, beamChannelCount, fastenerType])
  const planTakeoff = useMemo(() => estimateConfirmedPlanTakeoff({
    walls: analysis?.walls || [],
    openings: analysis?.openings || [],
    confirmedEntities,
    fastenerType,
  }), [analysis, confirmedEntities, fastenerType])

  useEffect(() => () => { if (photoUrl) URL.revokeObjectURL(photoUrl) }, [photoUrl])

  function handlePlanFile(event) {
    const file = event.target.files?.[0] || null
    event.target.value = ''
    setFileMessage('')
    setResult('')
    setAnalysis(null)
    setAnalysisMessage('')
    setConfirmedEntities([])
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
    if (isPdf) {
      setAnalysisMessage('PDF برای پیش‌نمایش پذیرفته می‌شود؛ تحلیل هوش مصنوعی در این نسخه به تصویر نیاز دارد. از صفحهٔ موردنظر PDF یک عکس یا اسکرین‌شات واضح بگیر و همان را انتخاب کن.')
    }
  }

  async function analyzePlan() {
    if (!photo) {
      setAnalysisMessage('اول عکس نقشه را انتخاب کن.')
      return
    }
    if (photo.type === 'application/pdf' || photo.name.toLowerCase().endsWith('.pdf')) {
      setAnalysisMessage('برای تحلیل خودکار، فعلاً صفحهٔ نقشه را به‌صورت تصویر JPG یا PNG انتخاب کن. PDF فقط پیش‌نمایش می‌شود.')
      return
    }
    setAnalysisBusy(true)
    setAnalysisMessage('در حال آماده‌سازی تصویر و بررسی نقشه با هوش مصنوعی…')
    setAnalysis(null)
    setConfirmedEntities([])
    try {
      const image = await prepareImage(photo)
      const response = await fetch('/api/plan/analyze', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(image),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok || !data.ok || !data.analysis) {
        throw new Error(data.message || 'تحلیل نقشه انجام نشد.')
      }
      setAnalysis(data.analysis)
      setAnalysisMessage('تحلیل اولیه آماده شد. موارد را با خود نقشه تطبیق بده و فقط موارد درست را تأیید کن.')
    } catch (error) {
      setAnalysisMessage(error instanceof Error ? error.message : 'تحلیل نقشه ناموفق بود.')
    } finally {
      setAnalysisBusy(false)
    }
  }

  function applyLengthBasedChannelSuggestions() {
    const length = toNumber(wallLength)
    const columnSuggestion = estimateAssemblyChannels(length, 'column')
    const beamSuggestion = estimateAssemblyChannels(length, 'beam')
    if (!columnSuggestion || !beamSuggestion) {
      setAnalysisMessage('برای پیشنهاد تعداد ناودانی‌ها، ابتدا طول دیوار را به‌صورت عدد مثبت وارد کن.')
      return
    }
    setColumnChannelCount(String(columnSuggestion.count))
    setBeamChannelCount(String(beamSuggestion.count))
    setAnalysisMessage('تعدادهای تقریبی ناودانی بر اساس طول واردشده قرار گرفتند. پیش از استفاده، محل ابتدا و انتهای دیوار، بازشوها و جزئیات اتصال را بررسی کن.')
  }

  function toggleConfirmed(id) {
    setConfirmedEntities((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id])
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
    if (!(Number.isFinite(height) && height > 0)) lines.push('نیاز به تکمیل: ارتفاع دیوار را با واحد متر وارد و با نقشه کنترل کن.')
    if (!(Number.isFinite(thickness) && thickness > 0)) lines.push('نیاز به تکمیل: ضخامت دیوار را با واحد سانتی‌متر وارد و با مشخصات مصالح تطبیق بده.')
    lines.push('', 'اطلاعات و توضیحات ثبت‌شده:', description.trim() || 'توضیحی وارد نشده است.')
    if (analysis) {
      lines.push('', 'فهرست اولیه مصالح استخراج‌شده از موارد تأییدشده نقشه:')
      lines.push(`دیوارهای تأییدشده: ${planTakeoff.confirmedWallCount} | دیوارهای دارای طول: ${planTakeoff.measuredWallCount} | بازشوهای تأییدشده: ${planTakeoff.confirmedOpeningCount} | وادارهای میانی قابل جانمایی: ${planTakeoff.intermediatePostCount}`)
      planTakeoff.hardware.items.filter((item) => item.quantity > 0).forEach((item) => lines.push(`- ${item.name}: ${item.quantity} ${item.unit}`))
      lines.push(...planTakeoff.warnings.map((warning) => 'هشدار برآورد از نقشه: ' + warning))
    }
    lines.push('', 'فهرست اولیه مصالح و اتصالات (بر اساس تعدادهای واردشده):')
    hardwareEstimate.items.filter((item) => item.quantity > 0).forEach((item) => {
      lines.push(`- ${item.name}: ${item.quantity} ${item.unit}`)
    })
    lines.push(...hardwareEstimate.warnings.map((warning) => 'هشدار فهرست مصالح: ' + warning))
    if (analysis) {
      lines.push('', 'خلاصه تحلیل هوش مصنوعی:', analysis.summary || 'خلاصه ثبت نشده است.')
      lines.push('نوع نقشه: ' + (analysis.drawingType || 'نامشخص'))
      lines.push('تشخیص پلان معماری: ' + (analysis.isArchitecturalPlan ? 'بله، با بررسی انسانی' : 'تأیید نشده'))
      lines.push('دیوارهای تأییدشده توسط کاربر: ' + confirmedEntities.filter((id) => analysis.walls.some((wall) => wall.id === id)).join(', '))
      lines.push('ستون‌های تأییدشده توسط کاربر: ' + confirmedEntities.filter((id) => analysis.columns.some((column) => column.id === id)).join(', '))
      lines.push('بازشوهای تأییدشده توسط کاربر: ' + confirmedEntities.filter((id) => analysis.openings.some((opening) => opening.id === id)).join(', '))
      lines.push('', 'دیوارهای تشخیص‌داده‌شده و قواعد اولیه وال‌پست:')
      analysis.walls.forEach((wall) => {
        lines.push(`${wall.id} | ${wall.wallType === 'exterior' ? 'پیرامونی' : wall.wallType === 'interior' ? 'تیغه داخلی' : 'نامشخص'} | طول: ${wall.lengthM == null ? 'نامشخص' : wall.lengthM + ' متر'} | ${sourceLabel(wall.source)} | ${confidenceLabel(wall.confidence)}`)
        if (wall.lengthM != null) {
          const rules = evaluateWallpostRules({ lengthM: wall.lengthM, heightM: toNumber(wallHeight) })
          lines.push(...rules.notes.map((note) => `قاعده برای ${wall.id}: ${note}`))
          if (rules.middlePost) lines.push(`تذکر ${wall.id}: محل وادار میانی فقط پس از تعیین هندسه دقیق دیوار مشخص شود؛ نقطه AI برای جانمایی قطعی کافی نیست.`)
          const postPoints = getSuggestedPostPoints(wall)
          if (postPoints.length) lines.push(`جانمایی هندسی پیشنهادی برای ${wall.id}: ${postPoints.map((point) => `${point.distanceM} متر از ابتدای خط تشخیص‌داده‌شده`).join('، ')}؛ فقط پس از تأیید دو انتهای خط روی تصویر قابل استفاده است.`)
          else if (rules.middlePost) lines.push(`جانمایی ${wall.id}: دو انتهای خط دیوار برای تعیین نقطه قابل‌اعتماد در دسترس نیست؛ محل وادار روی تصویر مشخص نشد.`)
          const channels = estimateAssemblyChannels(wall.lengthM, 'column')
          if (channels) lines.push(`برآورد ناودانی مونتاژیِ فرضی برای طول ${wall.id}: حدود ${channels.count} عدد با طول ${channels.pieceLengthCm} سانتی‌متر؛ ${channels.note}`)
        }
      })
      lines.push('', 'هشدارهای تحلیل:')
      lines.push(...(analysis.warnings || []))
    }
    lines.push('', 'مواردی که باید بررسی شوند:', '۱. مقیاس و اندازه‌های درج‌شده روی نقشه', '۲. بازشوهای در و پنجره و محل برخورد دیوارها', '۳. ارتفاع آزاد دیوار و شرایط اتصال به قاب', '۴. نوع و ضخامت دیوار و جزئیات اجرایی', '۵. تطبیق نهایی با نقشه سازه و ضوابط معتبر توسط مهندس مسئول')
    lines.push('', 'محدودیت: تشخیص هوش مصنوعی اولیه است. طول‌هایی که از اندازه‌گذاری روشن نقشه قابل استنتاج نباشند عمداً نامشخص گزارش می‌شوند. این گزارش تأیید طراحی اجرایی نیست.')
    setResult(lines.join('\n'))
  }

  async function downloadAnnotatedPlan() {
    if (!photo || !analysis || !analysis.isArchitecturalPlan) {
      setAnalysisMessage('برای ساخت نقشه علامت‌گذاری‌شده، یک تصویر قابل تحلیل از پلان معماری لازم است.')
      return
    }
    try {
      const bitmap = await createImageBitmap(photo)
      const footerHeight = Math.max(100, Math.round(bitmap.width * 0.055))
      const canvas = document.createElement('canvas')
      canvas.width = bitmap.width
      canvas.height = bitmap.height + footerHeight
      const context = canvas.getContext('2d')
      if (!context) throw new Error('ساخت تصویر خروجی در این مرورگر ممکن نیست.')
      context.fillStyle = '#ffffff'
      context.fillRect(0, 0, canvas.width, canvas.height)
      context.drawImage(bitmap, 0, 0)
      bitmap.close()
      const fontSize = Math.max(14, Math.min(30, Math.round(canvas.width * 0.018)))
      const drawMarker = (x, y, label, color) => {
        const px = Math.max(0, Math.min(canvas.width, x * canvas.width))
        const py = Math.max(0, Math.min(canvas.height - footerHeight, y * (canvas.height - footerHeight)))
        context.beginPath()
        context.arc(px, py, fontSize * 0.72, 0, Math.PI * 2)
        context.fillStyle = color
        context.fill()
        context.lineWidth = Math.max(2, fontSize * 0.12)
        context.strokeStyle = '#ffffff'
        context.stroke()
        context.font = `bold ${fontSize}px Tahoma, sans-serif`
        context.direction = 'rtl'
        context.textAlign = 'right'
        const textWidth = context.measureText(label).width
        const boxWidth = textWidth + fontSize * 0.8
        const boxHeight = fontSize * 1.7
        const boxX = Math.max(0, Math.min(canvas.width - boxWidth, px - boxWidth * 0.12))
        const boxY = Math.max(0, Math.min(canvas.height - footerHeight - boxHeight, py + fontSize))
        context.fillStyle = 'rgba(255,255,255,0.94)'
        context.fillRect(boxX, boxY, boxWidth, boxHeight)
        context.strokeStyle = color
        context.lineWidth = Math.max(1, fontSize * 0.06)
        context.strokeRect(boxX, boxY, boxWidth, boxHeight)
        context.fillStyle = '#20242b'
        context.fillText(label, boxX + boxWidth - fontSize * 0.35, boxY + fontSize * 1.15)
      }
      const hasPoint = (item) => Number.isFinite(item?.x) && Number.isFinite(item?.y)
      const hasSegment = (wall) => [wall?.startX, wall?.startY, wall?.endX, wall?.endY].every((value) => Number.isFinite(value) && value >= 0 && value <= 1)
      analysis.walls.forEach((wall) => {
        if (!confirmedEntities.includes(wall.id)) return
        if (hasSegment(wall)) {
          const x1 = wall.startX * canvas.width
          const y1 = wall.startY * (canvas.height - footerHeight)
          const x2 = wall.endX * canvas.width
          const y2 = wall.endY * (canvas.height - footerHeight)
          context.beginPath()
          context.moveTo(x1, y1)
          context.lineTo(x2, y2)
          context.strokeStyle = '#1769aa'
          context.lineWidth = Math.max(3, fontSize * 0.16)
          context.stroke()
          drawMarker(wall.startX, wall.startY, wall.id, '#1769aa')
          const suggestedPoints = getSuggestedPostPoints(wall)
          suggestedPoints.forEach((point) => drawMarker(point.x, point.y, `وادار ${point.index} · ${wall.id}`, '#c73535'))
          if (wall.lengthM != null && wall.lengthM > 4.5 && suggestedPoints.length === 0) {
            drawMarker(wall.endX, wall.endY, `بررسی وادار · ${wall.id}`, '#c73535')
          }
        } else if (hasPoint(wall)) {
          drawMarker(wall.x, wall.y, wall.lengthM != null && wall.lengthM > 4.5 ? `محل تقریبی · ${wall.id}` : `${wall.id} · دیوار تأییدشده`, wall.lengthM != null && wall.lengthM > 4.5 ? '#c73535' : '#1769aa')
        }
      })
      analysis.columns.forEach((column) => {
        if (confirmedEntities.includes(column.id) && hasPoint(column)) {
          drawMarker(column.x, column.y, `${column.id} · ستون`, '#5c4b9a')
        }
      })
      analysis.openings.forEach((opening) => {
        if (confirmedEntities.includes(opening.id) && hasPoint(opening)) {
          drawMarker(opening.x, opening.y, `${opening.id} · بازشو`, '#18794e')
        }
      })
      context.direction = 'rtl'
      context.textAlign = 'right'
      context.fillStyle = '#ffffff'
      context.fillRect(0, canvas.height - footerHeight, canvas.width, footerHeight)
      context.fillStyle = '#20242b'
      context.font = `bold ${Math.max(14, Math.round(fontSize * 0.8))}px Tahoma, sans-serif`
      context.fillText('مهندس وال‌پست | نقشه علامت‌گذاری‌شده — نسخه بررسی اولیه', canvas.width - fontSize * 0.6, canvas.height - footerHeight * 0.58)
      context.font = `${Math.max(11, Math.round(fontSize * 0.55))}px Tahoma, sans-serif`
      context.fillStyle = '#9b2929'
      context.fillText('نقاط تقریبی هوش مصنوعی؛ محل وادار باید روی نقشه اصلی توسط مهندس تأیید شود. این خروجی نقشه اجرایی تأییدشده نیست.', canvas.width - fontSize * 0.6, canvas.height - footerHeight * 0.22)
      const blob = await new Promise((resolve, reject) => canvas.toBlob((value) => value ? resolve(value) : reject(new Error('ذخیره تصویر خروجی انجام نشد.')), 'image/jpeg', 0.92))
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = 'نقشه-علامتگذاری-اولیه-والپست.jpg'
      link.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 1500)
      setAnalysisMessage('تصویر علامت‌گذاری‌شده آماده شد. فقط مواردی که تیک زده و تأیید کرده‌ای روی تصویر مشخص شده‌اند؛ محل‌ها تقریبی هستند.')
    } catch (error) {
      setAnalysisMessage(error instanceof Error ? error.message : 'ساخت تصویر علامت‌گذاری‌شده ناموفق بود.')
    }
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
      <p>عکس واضح پلان را انتخاب کن و «تحلیل خودکار با هوش مصنوعی» را بزن. سیستم نوع نقشه، دیوارهای پیرامونی و داخلی، ستون‌ها، بازشوها و اندازه‌های خوانا را بررسی می‌کند؛ سپس نتیجه را برای تأیید تو نشان می‌دهد.</p>

      <div className="scan-card">
        <h3>۱. عکس گرفتن از نقشه یا انتخاب تصویر</h3>
        <ul className="plan-photo-tips">
          <li>کل نقشه و زنجیره‌های اندازه‌گذاری داخل عکس باشد.</li>
          <li>گوشی را تا حد ممکن موازی کاغذ نگه دار؛ از سایه و تاری دوری کن.</li>
          <li>اگر نوشته‌ها ریزند، از هر بخش یک عکس نزدیک و واضح هم بگیر.</li>
          <li>سیستم طولی را که از اندازه‌های قابل‌خواندن قابل اثبات نباشد، حدس نمی‌زند و نامشخص می‌گذارد.</li>
        </ul>
        {fileMessage && <p className="file-validation-message" role="alert">{fileMessage}</p>}
        <label className="camera-picker">
          <span aria-hidden="true">📷</span>
          <strong>باز کردن دوربین / انتخاب عکس</strong>
          <small>فایل PDF برای پیش‌نمایش پذیرفته می‌شود؛ تحلیل فعلی هوش مصنوعی به تصویر نیاز دارد.</small>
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
              <button className="secondary-button" type="button" onClick={() => { setPhoto(null); setResult(''); setAnalysis(null); setAnalysisMessage(''); setConfirmedEntities([]); setFileMessage(''); setRotation(0); setZoom(1) }}>حذف فایل</button>
            </div>
          </div>
        )}
        <div className="form-actions">
          <button className="primary-button" type="button" onClick={analyzePlan} disabled={!photo || analysisBusy || (photo.type === 'application/pdf' || photo.name.toLowerCase().endsWith('.pdf'))}>
            {analysisBusy ? 'در حال تحلیل…' : 'تحلیل خودکار با هوش مصنوعی'}
          </button>
        </div>
        {analysisMessage && <p className="form-message" role="status">{analysisMessage}</p>}
      </div>

      {analysis && (
        <div className="assistant-result" aria-live="polite">
          <h3>۲. نتیجهٔ تشخیص اولیه</h3>
          <p><strong>نوع نقشه:</strong> {analysis.drawingType || 'نامشخص'} — <strong>میزان اطمینان کلی:</strong> {Math.round((analysis.overallConfidence || 0) * 100)}٪</p>
          <p>{analysis.summary || 'خلاصه‌ای ثبت نشده است.'}</p>
          <div className="form-actions">
            <button className="primary-button" type="button" onClick={downloadAnnotatedPlan} disabled={!analysis.isArchitecturalPlan || !photo || analysisBusy}>ساخت و دانلود نقشه علامت‌گذاری‌شده</button>
            <span className="form-message">فقط موارد تیک‌خورده روی تصویر علامت می‌خورند. مکان‌ها تقریبی‌اند و باید بررسی شوند.</span>
          </div>
          {!analysis.isArchitecturalPlan && <p className="file-validation-message">سیستم نتوانسته با اطمینان تأیید کند که تصویر، پلان معماری است. نتیجه را مبنای محاسبات قرار نده.</p>}
          <h4>دیوارها ({analysis.walls.length})</h4>
          {analysis.walls.length === 0 ? <p>دیوار قابل تشخیصی گزارش نشد؛ تصویر واضح‌تر یا برش نزدیک‌تر بفرست.</p> : analysis.walls.map((wall) => (
            <label key={wall.id} className="detected-entity">
              <input type="checkbox" checked={confirmedEntities.includes(wall.id)} onChange={() => toggleConfirmed(wall.id)} />
              <span><strong>{wall.id} · {wall.wallType === 'exterior' ? 'دیوار پیرامونی' : wall.wallType === 'interior' ? 'تیغه داخلی' : 'نوع نامشخص'}</strong>
                <small>طول: {wall.lengthM == null ? 'قابل تأیید نیست' : `${wall.lengthM} متر`} — {sourceLabel(wall.source)}</small>
                <small>{wall.label || 'توضیحی ثبت نشده'} · {confidenceLabel(wall.confidence)} ({Math.round(wall.confidence * 100)}٪)</small>
                {wall.lengthM != null && <small className="wallpost-rule-note">{evaluateWallpostRules({ lengthM: wall.lengthM, heightM: toNumber(wallHeight) }).notes.join(' ')}</small>}
                {wall.lengthM != null && evaluateWallpostRules({ lengthM: wall.lengthM }).middlePost && <small className="wallpost-rule-alert">وادار میانی پیشنهادی — طول بیشتر از ۴٫۵ متر؛ محل دقیق هنوز تعیین نشده است.</small>}
                {wall.lengthM != null && getSuggestedPostPoints(wall).length > 0 && <small className="wallpost-rule-note">نقاط پیشنهادی روی خط تقریبی دیوار: {getSuggestedPostPoints(wall).map((point) => `${point.distanceM} متر از ابتدا`).join('، ')}. این جانمایی فقط وقتی معتبر است که دو انتهای خط روی تصویر درست تشخیص داده شده باشند.</small>}
                {wall.lengthM != null && wall.lengthM > 4.5 && getSuggestedPostPoints(wall).length === 0 && <small className="wallpost-rule-alert">برای جانمایی روی تصویر، دو انتهای دیوار با اطمینان کافی تشخیص داده نشده‌اند؛ محل وادار روی نقشه علامت‌گذاری نمی‌شود.</small>}
              </span>
            </label>
          ))}
          <h4>ستون‌ها ({analysis.columns.length})</h4>
          {analysis.columns.length === 0 ? <p>ستونی با اطمینان کافی شناسایی نشد.</p> : analysis.columns.map((column) => (
            <label key={column.id} className="detected-entity">
              <input type="checkbox" checked={confirmedEntities.includes(column.id)} onChange={() => toggleConfirmed(column.id)} />
              <span><strong>{column.id} · ستون احتمالی</strong><small>{column.sizeText || column.label || 'ابعاد خوانا نیست'} · {confidenceLabel(column.confidence)} ({Math.round(column.confidence * 100)}٪)</small></span>
            </label>
          ))}
          <h4>درها و پنجره‌ها ({analysis.openings.length})</h4>
          {analysis.openings.length === 0 ? <p>بازشویی شناسایی نشد.</p> : analysis.openings.map((opening) => (
            <label key={opening.id} className="detected-entity">
              <input type="checkbox" checked={confirmedEntities.includes(opening.id)} onChange={() => toggleConfirmed(opening.id)} />
              <span><strong>{opening.id} · {opening.openingType === 'door' ? 'در' : opening.openingType === 'window' ? 'پنجره' : 'بازشوی نامشخص'}</strong><small>{opening.label || 'توضیحی ثبت نشده'} · {confidenceLabel(opening.confidence)}</small></span>
            </label>
          ))}
          <h4>اندازه‌های خوانده‌شده ({analysis.dimensions.length})</h4>
          {analysis.dimensions.length ? <ul>{analysis.dimensions.map((dimension, index) => <li key={`${dimension.label}-${index}`}>{dimension.label || 'اندازه'}: {dimension.value == null ? 'مقدار نامشخص' : `${dimension.value} ${dimension.unit === 'unknown' ? '' : dimension.unit}`} ({Math.round(dimension.confidence * 100)}٪)</li>)}</ul> : <p>اندازهٔ قابل‌خواندنی ثبت نشد.</p>}
          {analysis.warnings?.length > 0 && <><h4>موارد نیازمند بررسی</h4><ul>{analysis.warnings.map((warning, index) => <li key={index}>{warning}</li>)}</ul></>}
          <p className="form-message">تیک کنار هر مورد یعنی تو آن مورد را با نقشه تطبیق داده و تأیید کرده‌ای؛ این تیک، تأیید مهندسی یا تأیید ضوابط نیست.</p>
        </div>
      )}

      <form className="project-form" onSubmit={createReviewDraft}>
        <h3 className="full-field">۳. مشخصات دیوار برای برآورد اولیه</h3>
        <label>نوع دیوار
          <select value={wallType} onChange={(event) => setWallType(event.target.value)}>
            <option>خارجی</option><option>داخلی</option><option>جان‌پناه</option><option>دیوار پیرامون راه‌پله</option><option>سایر</option>
          </select>
        </label>
        <label>طول دیوار (متر)
          <input inputMode="decimal" value={wallLength} onChange={(event) => setWallLength(event.target.value)} placeholder="مثلاً ۵٫۲" />
        </label>
        <label>ارتفاع دیوار (متر)
          <input inputMode="decimal" value={wallHeight} onChange={(event) => setWallHeight(event.target.value)} placeholder="مثلاً ۳" />
        </label>
        <label>ضخامت دیوار (سانتی‌متر)
          <input inputMode="decimal" value={wallThickness} onChange={(event) => setWallThickness(event.target.value)} placeholder="مثلاً ۱۵" />
        </label>
        <label className="full-field">فاصلهٔ مدنظر بین وادارها (سانتی‌متر)
          <input inputMode="decimal" value={spacing} onChange={(event) => setSpacing(event.target.value)} placeholder="طبق نقشه یا ضابطه پروژه وارد کن" />
        </label>
        <label className="full-field">توضیح فنی برای دستیار
          <textarea rows="4" value={description} onChange={(event) => setDescription(event.target.value)} placeholder="توضیحات پروژه یا نکات مبهم نقشه…" />
        </label>
        <div className="full-field form-actions">
          <button className="primary-button" type="submit">ساخت گزارش و برآورد اولیه</button>
          <button className="secondary-button" type="button" onClick={() => { setPhoto(null); setDescription(''); setWallLength(''); setSpacing(''); setWallHeight(''); setWallThickness(''); setResult(''); setAnalysis(null); setAnalysisMessage(''); setConfirmedEntities([]); setFileMessage(''); setRotation(0); setZoom(1) }}>پاک کردن فرم</button>
        </div>
      </form>

      {analysis && (
        <section className="scan-card" aria-labelledby="plan-takeoff-title">
          <h3 id="plan-takeoff-title">فهرست اولیه مصالح از نقشه تأییدشده</h3>
          <p>این فهرست فقط از دیوارها و بازشوهایی ساخته می‌شود که تیک تأییدشان را زده‌ای. برای ثبت محل وادار روی تصویر، دو انتهای خط دیوار هم باید قابل تشخیص باشند.</p>
          <div className="project-summary-grid">
            <div><strong>{planTakeoff.confirmedWallCount}</strong><span>دیوار تأییدشده</span></div>
            <div><strong>{planTakeoff.measuredWallCount}</strong><span>دیوار دارای طول</span></div>
            <div><strong>{planTakeoff.confirmedOpeningCount}</strong><span>بازشوی تأییدشده</span></div>
            <div><strong>{planTakeoff.intermediatePostCount}</strong><span>وادار میانی قابل جانمایی</span></div>
          </div>
          {planTakeoff.unplacedLongWallCount > 0 && <p className="wallpost-rule-alert">{planTakeoff.unplacedLongWallCount} دیوار بلند به دلیل نبود مختصات معتبر ابتدا و انتها، وادار میانی قابل جانمایی ندارد.</p>}
          <ul className="hardware-estimate-list">
            {planTakeoff.hardware.items.filter((item) => item.quantity > 0).map((item) => (
              <li key={item.key}><strong>{item.quantity} {item.unit}</strong> — {item.name}</li>
            ))}
          </ul>
          <ul>{planTakeoff.warnings.map((warning, index) => <li key={index}>{warning}</li>)}</ul>
        </section>
      )}

      <section className="scan-card" aria-labelledby="hardware-estimate-title">
        <h3 id="hardware-estimate-title">۴. فهرست اولیه قطعات و اتصالات</h3>
        <p>تعدادها را پس از بررسی نقشه وارد کن. این بخش هنوز تعداد وادارها را به‌طور خودکار از هندسه نقشه استخراج نمی‌کند.</p>
        <div className="form-actions">
          <button className="secondary-button" type="button" onClick={applyLengthBasedChannelSuggestions}>پیشنهاد تقریبی ناودانی از طول دیوار</button>
        </div>
        <div className="project-form">
          <label>تعداد وادارهای انتهایی/کشویی
            <input inputMode="numeric" value={slidingPostCount} onChange={(event) => setSlidingPostCount(event.target.value)} />
          </label>
          <label>ناودانی ۳۰ سانتی‌متری کنار ستون (عدد)
            <input inputMode="numeric" value={columnChannelCount} onChange={(event) => setColumnChannelCount(event.target.value)} />
          </label>
          <label>ناودانی ۲۰ سانتی‌متری زیر تیر (عدد)
            <input inputMode="numeric" value={beamChannelCount} onChange={(event) => setBeamChannelCount(event.target.value)} />
          </label>
          <label>روش اتصال ناودانی
            <select value={fastenerType} onChange={(event) => setFastenerType(event.target.value)}>
              <option value="screwPlug">پیچ ۱۰×۸۰ و رول‌پلاک</option>
              <option value="anchorBolt">انکربولت ۱۰×۸۰</option>
            </select>
          </label>
        </div>
        <h4>خروجی برآورد قطعات</h4>
        <ul className="hardware-estimate-list">
          {hardwareEstimate.items.filter((item) => item.quantity > 0).map((item) => (
            <li key={item.key}><strong>{item.quantity} {item.unit}</strong> — {item.name}</li>
          ))}
        </ul>
        <ul>{hardwareEstimate.warnings.map((warning, index) => <li key={index}>{warning}</li>)}</ul>
      </section>

      {result && <div className="assistant-result" aria-live="polite"><h3>گزارش قابل دانلود</h3><pre>{result}</pre><button className="primary-button" type="button" onClick={downloadReport}>دانلود گزارش</button></div>}
      <p className="form-message" role="note">توجه فنی: تشخیص خودکار به‌صورت اولیه انجام می‌شود و ممکن است خطوط یا نوشته‌ها را اشتباه بخواند. طول‌هایی که از اندازه‌گذاری قابل‌خواندن قابل اثبات نباشند عمداً نامشخص می‌مانند. پیش از هر محاسبه یا تصمیم اجرایی، نتیجه باید با نقشهٔ معماری و سازه توسط مهندس مسئول کنترل شود.</p>
    </section>
  )
}
