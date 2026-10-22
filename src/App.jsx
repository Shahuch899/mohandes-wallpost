
import { useEffect, useState } from 'react'
import './App.css'
import WallpostEstimate from './WallpostEstimate.jsx'

const STORAGE_KEY = 'mohandes-wallpost-projects'
const DB_NAME = 'mohandes-wallpost-files'
const STORE_NAME = 'attachments'
const ANALYSIS_KEY = 'mohandes-wallpost-analysis'

const emptyForm = {
  name: '',
  city: '',
  buildingType: 'مسکونی',
  floors: '3',
  notes: '',
}

function loadProjects() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]')
  } catch {
    return []
  }
}

function openFileDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1)

    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' })
        store.createIndex('projectId', 'projectId', { unique: false })
      }
    }

    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function saveAttachment(record) {
  const db = await openFileDatabase()

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readwrite')
    transaction.objectStore(STORE_NAME).put(record)
    transaction.oncomplete = () => {
      db.close()
      resolve()
    }
    transaction.onerror = () => {
      db.close()
      reject(transaction.error)
    }
  })
}

async function getAttachment(id) {
  const db = await openFileDatabase()

  return new Promise((resolve, reject) => {
    const request = db.transaction(STORE_NAME, 'readonly')
      .objectStore(STORE_NAME).get(id)

    request.onsuccess = () => {
      db.close()
      resolve(request.result)
    }
    request.onerror = () => {
      db.close()
      reject(request.error)
    }
  })
}

async function deleteProjectAttachments(projectId) {
  const db = await openFileDatabase()

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readwrite')
    const store = transaction.objectStore(STORE_NAME)
    const request = store.index('projectId').openCursor(
      IDBKeyRange.only(projectId)
    )

    request.onsuccess = () => {
      const cursor = request.result
      if (cursor) {
        cursor.delete()
        cursor.continue()
      }
    }

    transaction.oncomplete = () => {
      db.close()
      resolve()
    }
    transaction.onerror = () => {
      db.close()
      reject(transaction.error)
    }
  })
}

function formatSize(bytes) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} کیلوبایت`
  return `${(bytes / (1024 * 1024)).toFixed(1)} مگابایت`
}

function emptyDimensionWorksheet() {
  return {
    total: '',
    segments: [
      { label: 'بخش ۱', value: '' },
      { label: 'بخش ۲', value: '' },
      { label: 'بخش ۳', value: '' },
    ],
    result: null,
  }
}

function parseDimensionNumber(value) {
  const digitMap = {
    '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4',
    '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9',
    '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4',
    '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9',
  }
  const normalized = String(value ?? '')
    .replace(/[۰-۹٠-٩]/g, (digit) => digitMap[digit])
    .replace(/[،٬,]/g, '')
    .replace(/٫/g, '.')
    .trim()
  return normalized === '' ? NaN : Number(normalized)
}

const modules = [
  { number: '01', icon: '▦', title: 'مدیریت پروژه‌ها', description: 'ثبت مشخصات ساختمان و بارگذاری نقشه‌ها' },
  { number: '02', icon: '▤', title: 'محاسبات وال‌پست', description: 'جانمایی اعضا، برآورد مصالح و صدور فاکتور' },
  { number: '03', icon: '✓', title: 'کنترل ضوابط', description: 'بررسی موارد فنی پیش از تأیید نهایی' },
]

function AuthScreen({ mode, setMode, form, setForm, message, busy, onSubmit }) {
  const registerMode = mode === 'register'
  const fieldStyle = {
    width: '100%', boxSizing: 'border-box', padding: '12px 13px',
    border: '1px solid #d9dee7', borderRadius: '10px', fontSize: '15px',
    background: '#fff', color: '#20242b', outlineOffset: '2px',
  }
  const labelStyle = { display: 'grid', gap: '7px', fontWeight: 600, color: '#303846', fontSize: '14px' }
  const buttonStyle = {
    width: '100%', border: 0, borderRadius: '10px', padding: '13px 16px',
    background: '#f2bd27', color: '#171717', fontWeight: 800, fontSize: '15px',
    cursor: busy ? 'wait' : 'pointer', opacity: busy ? 0.7 : 1,
  }

  return (
    <div dir="rtl" style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: '20px', boxSizing: 'border-box', background: '#f3f5f8', fontFamily: 'Tahoma, Arial, sans-serif' }}>
      <section style={{ width: 'min(440px, 100%)', boxSizing: 'border-box', background: '#fff', border: '1px solid #e1e5eb', borderRadius: '20px', padding: '28px', boxShadow: '0 18px 55px rgba(30,41,59,.09)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '13px', marginBottom: '22px' }}>
          <div style={{ width: '52px', height: '52px', display: 'grid', placeItems: 'center', borderRadius: '14px', background: '#f2bd27', color: '#171717', fontSize: '28px', fontWeight: 900 }}>و</div>
          <div>
            <h1 style={{ margin: 0, fontSize: '22px', color: '#171b22' }}>مهندس وال‌پست</h1>
            <p style={{ margin: '5px 0 0', color: '#697386', fontSize: '13px' }}>ورود امن به فضای کاری</p>
          </div>
        </div>
        <h2 style={{ margin: '0 0 8px', fontSize: '20px', color: '#20242b' }}>{registerMode ? 'ساخت حساب کاربری' : 'ورود به حساب کاربری'}</h2>
        <p style={{ margin: '0 0 22px', color: '#5e6878', lineHeight: 1.8, fontSize: '14px' }}>
          {registerMode ? 'برای استفاده از محیط کاری یک حساب بساز.' : 'ایمیل و رمز عبور حساب خود را وارد کن.'}
        </p>
        <form onSubmit={onSubmit} style={{ display: 'grid', gap: '15px' }}>
          <label style={labelStyle}>
            ایمیل
            <input
              type="email" name="email" value={form.email} onChange={(event) => setForm((old) => ({ ...old, email: event.target.value }))}
              autoComplete="email" required maxLength={254} style={fieldStyle} placeholder="name@example.com"
            />
          </label>
          <label style={labelStyle}>
            رمز عبور {registerMode ? '(حداقل ۱۲ نویسه)' : ''}
            <input
              type="password" name="password" value={form.password} onChange={(event) => setForm((old) => ({ ...old, password: event.target.value }))}
              autoComplete={registerMode ? 'new-password' : 'current-password'} required minLength={registerMode ? 12 : 1} maxLength={128}
              style={fieldStyle} placeholder={registerMode ? 'حداقل ۱۲ نویسه' : 'رمز عبور'}
            />
          </label>
          {message && <p role="status" style={{ margin: 0, padding: '11px 12px', background: '#fff4e5', border: '1px solid #f2d1a3', borderRadius: '9px', color: '#7a4310', fontSize: '13px', lineHeight: 1.8 }}>{message}</p>}
          <button type="submit" disabled={busy} style={buttonStyle}>{busy ? 'لطفاً صبر کن…' : registerMode ? 'ساخت حساب و ورود' : 'ورود'}</button>
        </form>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', marginTop: '18px', color: '#596273', fontSize: '14px' }}>
          <span>{registerMode ? 'قبلاً حساب ساخته‌ای؟' : 'حساب نداری؟'}</span>
          <button type="button" onClick={() => setMode(registerMode ? 'login' : 'register')} style={{ border: 0, background: 'transparent', padding: '5px', color: '#8a6500', fontWeight: 800, cursor: 'pointer' }}>
            {registerMode ? 'وارد شو' : 'حساب بساز'}
          </button>
        </div>
        <p style={{ margin: '20px 0 0', paddingTop: '14px', borderTop: '1px solid #eceff3', color: '#737d8e', fontSize: '11px', lineHeight: 1.8 }}>
          نسخهٔ آزمایشی: تأیید ایمیل و بازیابی رمز عبور هنوز فعال نشده است. فعلاً اطلاعات محرمانه یا پرونده‌های حساس واقعی بارگذاری نکن.
        </p>
      </section>
    </div>
  )
}

export default function App() {
  const authEnabled = import.meta.env.PROD
  const [authUser, setAuthUser] = useState(null)
  const [authLoading, setAuthLoading] = useState(authEnabled)
  const [authMode, setAuthMode] = useState('register')
  const [authForm, setAuthForm] = useState({ email: '', password: '' })
  const [authMessage, setAuthMessage] = useState('')
  const [authBusy, setAuthBusy] = useState(false)
  const [userStorageReady, setUserStorageReady] = useState(!authEnabled)
  const [selected, setSelected] = useState(null)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [projects, setProjects] = useState(() => authEnabled ? [] : loadProjects())
  const [form, setForm] = useState(emptyForm)
  const [files, setFiles] = useState([])
  const [message, setMessage] = useState('')
  const [saving, setSaving] = useState(false)
  const [analysisProjectId, setAnalysisProjectId] = useState('')
  const [analysisFileId, setAnalysisFileId] = useState('')
  const [visionBusy, setVisionBusy] = useState(false)
  const [previewUrl, setPreviewUrl] = useState('')
  const [analysisRecords, setAnalysisRecords] = useState(() => {
    if (authEnabled) return {}
    try {
      return JSON.parse(localStorage.getItem(ANALYSIS_KEY) || '{}')
    } catch {
      return {}
    }
  })

  const currentAnalysisProject =
    projects.find((project) => project.id === analysisProjectId) || projects[0] || null
  const currentAnalysisFiles = currentAnalysisProject?.attachments || []
  const currentAnalysisFile =
    currentAnalysisFiles.find((file) => file.id === analysisFileId) || currentAnalysisFiles[0] || null
  const activeAnalysisRecord = currentAnalysisFile
    ? analysisRecords[currentAnalysisFile.id] || { drawingType: 'پلان معماری', notes: '' }
    : { drawingType: 'پلان معماری', notes: '' }
  const activeDimensionWorksheet = activeAnalysisRecord.worksheet || emptyDimensionWorksheet()
  const activePlanEntities = Array.isArray(activeAnalysisRecord.entities) ? activeAnalysisRecord.entities : []


  useEffect(() => {
    let cancelled = false
    let objectUrl = ''
    setPreviewUrl('')

    if (!currentAnalysisFile?.id) return undefined

    getAttachment(currentAnalysisFile.id)
      .then((record) => {
        if (cancelled || !record?.blob) return
        objectUrl = URL.createObjectURL(record.blob)
        setPreviewUrl(objectUrl)
      })
      .catch((error) => {
        console.error('Plan preview could not be loaded:', error)
        if (!cancelled) setPreviewUrl('')
      })

    return () => {
      cancelled = true
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [currentAnalysisFile?.id])

  useEffect(() => {
    if (!authEnabled) {
      setAuthLoading(false)
      return undefined
    }
    let cancelled = false
    fetch('/api/auth/me', { credentials: 'same-origin', cache: 'no-store' })
      .then(async (response) => {
        const data = await response.json().catch(() => ({}))
        if (!cancelled && response.ok && data.ok && data.user) setAuthUser(data.user)
        if (!cancelled && !response.ok && response.status !== 401) {
          setAuthMessage(data.message || 'سرویس حساب کاربری پاسخ مناسبی نداد.')
        }
      })
      .catch(() => {
        if (!cancelled) setAuthMessage('اتصال به سرویس حساب کاربری برقرار نشد. وضعیت انتشار آخرین نسخه را بررسی کن.')
      })
      .finally(() => {
        if (!cancelled) setAuthLoading(false)
      })
    return () => { cancelled = true }
  }, [authEnabled])

  useEffect(() => {
    if (!authEnabled || authLoading || !authUser?.id) return
    try {
      const userProjectsKey = `${STORAGE_KEY}:user:${authUser.id}`
      let savedProjects = localStorage.getItem(userProjectsKey)
      if (savedProjects === null) {
        const legacyProjects = localStorage.getItem(STORAGE_KEY)
        if (legacyProjects !== null) {
          localStorage.setItem(userProjectsKey, legacyProjects)
          localStorage.removeItem(STORAGE_KEY)
          savedProjects = legacyProjects
        }
      }
      setProjects(savedProjects ? JSON.parse(savedProjects) : [])

      const userAnalysisKey = `${ANALYSIS_KEY}:user:${authUser.id}`
      let savedAnalysis = localStorage.getItem(userAnalysisKey)
      if (savedAnalysis === null) {
        const legacyAnalysis = localStorage.getItem(ANALYSIS_KEY)
        if (legacyAnalysis !== null) {
          localStorage.setItem(userAnalysisKey, legacyAnalysis)
          localStorage.removeItem(ANALYSIS_KEY)
          savedAnalysis = legacyAnalysis
        }
      }
      setAnalysisRecords(savedAnalysis ? JSON.parse(savedAnalysis) : {})
    } catch (error) {
      console.error('Could not load per-user local data:', error)
      setProjects([])
      setAnalysisRecords({})
      setMessage('اطلاعات محلی قبلی بارگذاری نشد؛ نسخهٔ پشتیبان آن را نگه دار.')
    } finally {
      setUserStorageReady(true)
    }
  }, [authEnabled, authLoading, authUser?.id])

  useEffect(() => {
    if (authEnabled && (!authUser?.id || authLoading || !userStorageReady)) return
    const key = authEnabled ? `${STORAGE_KEY}:user:${authUser.id}` : STORAGE_KEY
    try {
      localStorage.setItem(key, JSON.stringify(projects))
    } catch {
      setMessage('ذخیره اطلاعات پروژه ناموفق بود. فضای ذخیره مرورگر را بررسی کنید.')
    }
  }, [projects, authEnabled, authUser?.id, authLoading, userStorageReady])

  useEffect(() => {
    if (authEnabled && (!authUser?.id || authLoading || !userStorageReady)) return
    const key = authEnabled ? `${ANALYSIS_KEY}:user:${authUser.id}` : ANALYSIS_KEY
    try {
      localStorage.setItem(key, JSON.stringify(analysisRecords))
    } catch {
      setMessage('ذخیره اطلاعات بررسی نقشه ناموفق بود. فضای ذخیره مرورگر را بررسی کن.')
    }
  }, [analysisRecords, authEnabled, authUser?.id, authLoading, userStorageReady])

  async function submitAuth(event) {
    event.preventDefault()
    if (authBusy) return
    const email = authForm.email.trim().toLowerCase()
    if (authMode === 'register' && authForm.password.length < 12) {
      setAuthMessage('رمز عبور باید دست‌کم ۱۲ نویسه باشد.')
      return
    }
    setAuthBusy(true)
    setAuthMessage('')
    try {
      const response = await fetch(`/api/auth/${authMode}`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password: authForm.password }),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok || !data.ok || !data.user) {
        setAuthMessage(data.message || 'درخواست انجام نشد؛ دوباره امتحان کن.')
        return
      }
      setUserStorageReady(false)
      setAuthUser(data.user)
      setAuthForm({ email, password: '' })
      setAuthMessage('')
    } catch (error) {
      console.error('Authentication request failed:', error)
      setAuthMessage('ارتباط با سرور برقرار نشد. اتصال اینترنت و انتشار Cloudflare را بررسی کن.')
    } finally {
      setAuthBusy(false)
    }
  }

  async function logout() {
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      })
    } catch (error) {
      console.error('Logout request failed:', error)
    }
    setAuthUser(null)
    setAuthForm({ email: '', password: '' })
    setAuthMode('login')
    setAuthMessage('')
    setProjects([])
    setAnalysisRecords({})
    setUserStorageReady(false)
  }

  function updateField(event) {
    setForm({ ...form, [event.target.name]: event.target.value })
    setMessage('')
  }

  function navigateTo(section = null) {
    setSelected(section)
    setMobileMenuOpen(false)
  }

  function selectFiles(event) {
    const selectedFiles = Array.from(event.target.files || [])
    const allowed = selectedFiles.filter((file) => {
      const validType =
        file.type === 'application/pdf' ||
        ['image/jpeg', 'image/png', 'image/webp'].includes(file.type)

      if (!validType) {
        setMessage(`فرمت «${file.name}» پشتیبانی نمی‌شود. PDF، JPG، PNG یا WebP انتخاب کن.`)
        return false
      }

      if (file.size > 15 * 1024 * 1024) {
        setMessage(`حجم «${file.name}» بیشتر از ۱۵ مگابایت است.`)
        return false
      }

      return true
    })

    setFiles((current) => {
      const combined = [...current, ...allowed]
      const unique = combined.filter(
        (file, index, array) =>
          array.findIndex((other) =>
            other.name === file.name &&
            other.size === file.size &&
            other.lastModified === file.lastModified
          ) === index
      )

      if (unique.length > 10) {
        setMessage('برای هر پروژه حداکثر ۱۰ فایل انتخاب کن.')
        return unique.slice(0, 10)
      }

      return unique
    })

    event.target.value = ''
  }

  function removeSelectedFile(index) {
    setFiles((current) => current.filter((_, i) => i !== index))
  }

  async function saveProject(event) {
    event.preventDefault()
    if (saving) return

    if (!form.name.trim() || !form.city.trim()) {
      setMessage('نام پروژه و شهر را وارد کن.')
      return
    }

    setSaving(true)
    setMessage('در حال ذخیره پروژه و فایل‌ها...')

    try {
      const projectId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
      const attachments = files.map((file, index) => ({
        id: `${projectId}-file-${index}`,
        name: file.name,
        type: file.type,
        size: file.size,
      }))

      const project = {
        id: projectId,
        name: form.name.trim(),
        city: form.city.trim(),
        buildingType: form.buildingType,
        floors: Number(form.floors),
        notes: form.notes.trim(),
        createdAt: new Date().toLocaleDateString('fa-IR'),
        attachments,
      }

      for (let i = 0; i < files.length; i++) {
        await saveAttachment({
          id: attachments[i].id,
          projectId,
          name: files[i].name,
          type: files[i].type,
          blob: files[i],
        })
      }

      setProjects((current) => [project, ...current])
      setForm(emptyForm)
      setFiles([])
      setMessage('پروژه و فایل‌های انتخاب‌شده ذخیره شدند.')
    } catch (error) {
      console.error(error)
      setMessage('ذخیره فایل ناموفق بود. فضای مرورگر را بررسی کن و دوباره تلاش کن.')
    } finally {
      setSaving(false)
    }
  }



  async function deleteProject(project) {
    if (!window.confirm(`پروژه «${project.name}» و فایل‌های پیوست آن حذف شوند؟`)) return

    try {
      await deleteProjectAttachments(project.id)
      setProjects((current) => current.filter((item) => item.id !== project.id))
      setMessage('پروژه حذف شد.')
    } catch (error) {
      console.error(error)
      setMessage('حذف پروژه ناموفق بود.')
    }
  }
async function openSavedFile(file) {
  try {
    const record = await getAttachment(file.id)

    if (!record?.blob) {
      setMessage(`فایل «${file.name}» پیدا نشد.`)
      return
    }

    const url = URL.createObjectURL(record.blob)
    const newWindow = window.open(url, '_blank')

    if (!newWindow) {
      const link = document.createElement('a')
      link.href = url
      link.download = file.name
      link.click()
    }

    setTimeout(() => URL.revokeObjectURL(url), 60000)
  } catch (error) {
    console.error(error)
    setMessage('بازکردن فایل ناموفق بود.')
  }
}

  function updateAnalysisRecord(field, value) {
    if (!currentAnalysisFile) return

    setAnalysisRecords((current) => ({
      ...current,
      [currentAnalysisFile.id]: {
        ...(current[currentAnalysisFile.id] || {}),
        projectId: currentAnalysisProject?.id || '',
        fileName: currentAnalysisFile.name,
        drawingType: field === 'drawingType'
          ? value
          : (current[currentAnalysisFile.id]?.drawingType || 'پلان معماری'),
        notes: field === 'notes'
          ? value
          : (current[currentAnalysisFile.id]?.notes || ''),
      },
    }))
    setMessage('')
  }

  function updateDimensionWorksheet(updater) {
    if (!currentAnalysisFile || !currentAnalysisProject) return

    const fileId = currentAnalysisFile.id
    setAnalysisRecords((current) => {
      const existing = current[fileId] || {}
      const existingWorksheet = existing.worksheet || emptyDimensionWorksheet()
      const nextWorksheet = typeof updater === 'function'
        ? updater(existingWorksheet)
        : updater

      return {
        ...current,
        [fileId]: {
          ...existing,
          projectId: currentAnalysisProject.id,
          fileName: currentAnalysisFile.name,
          drawingType: existing.drawingType || 'پلان معماری',
          notes: existing.notes || '',
          worksheet: nextWorksheet,
        },
      }
    })
    setMessage('')
  }

  function updateDimensionSegment(index, field, value) {
    updateDimensionWorksheet((worksheet) => ({
      ...worksheet,
      segments: worksheet.segments.map((segment, segmentIndex) =>
        segmentIndex === index ? { ...segment, [field]: value } : segment
      ),
      result: null,
    }))
  }

  function calculateMissingDimension() {
    if (!currentAnalysisFile) {
      setMessage('ابتدا یک فایل نقشه انتخاب کن.')
      return
    }

    const worksheet = activeDimensionWorksheet
    const total = parseDimensionNumber(worksheet.total)
    const missingIndexes = worksheet.segments
      .map((segment, index) => segment.value.trim() === '' ? index : -1)
      .filter((index) => index !== -1)

    if (!Number.isFinite(total) || total <= 0) {
      setMessage('طول کلی را با عددی بزرگ‌تر از صفر وارد کن.')
      return
    }

    if (missingIndexes.length !== 1) {
      setMessage('برای محاسبه، دقیقاً مقدار یکی از سه بخش را خالی بگذار و دو مقدار دیگر را وارد کن.')
      return
    }

    const missingIndex = missingIndexes[0]
    const knownValues = worksheet.segments.map((segment, index) => ({
      index,
      value: index === missingIndex ? null : parseDimensionNumber(segment.value),
    }))

    if (knownValues.some((item) => item.index !== missingIndex && (!Number.isFinite(item.value) || item.value <= 0))) {
      setMessage('دو مقدار معلوم باید عددی بزرگ‌تر از صفر باشند.')
      return
    }

    const knownSum = knownValues.reduce((sum, item) => sum + (item.value ?? 0), 0)
    const remainder = total - knownSum
    const stamp = new Date().toLocaleString('fa-IR')

    if (remainder <= 0) {
      updateDimensionWorksheet({
        ...worksheet,
        result: {
          status: 'contradiction',
          message: `تناقض: مجموع بخش‌های معلوم (${knownSum.toLocaleString('fa-IR')}) با طول کلی (${total.toLocaleString('fa-IR')}) سازگار نیست.`,
          updatedAt: stamp,
        },
      })
      setMessage('تناقض ابعادی ثبت شد؛ اعداد ورودی را بررسی کن.')
      return
    }

    const rounded = Math.round((remainder + Number.EPSILON) * 100) / 100
    const missingLabel = worksheet.segments[missingIndex].label.trim() || `بخش ${missingIndex + 1}`
    updateDimensionWorksheet({
      ...worksheet,
      result: {
        status: 'needs-review',
        missingIndex,
        missingLabel,
        value: rounded,
        message: `مقدار محاسبه‌شده برای «${missingLabel}»: ${rounded.toLocaleString('fa-IR')} سانتی‌متر.`,
        updatedAt: stamp,
      },
    })
    setMessage('بعد نامعلوم محاسبه و ذخیره شد؛ پیش از استفاده اجرایی آن را تأیید کن.')
  }

  async function runVisionPlanAnalysis() {
    if (!currentAnalysisFile || visionBusy) return
    setVisionBusy(true)
    setMessage('در حال آماده‌سازی فایل برای موتور واقعی تحلیل نقشه…')
    try {
      const record = await getAttachment(currentAnalysisFile.id)
      if (!record?.blob) {
        setMessage('فایل اصلی در فضای ذخیره مرورگر پیدا نشد؛ دوباره بارگذاری‌اش کن.')
        return
      }
      const body = new FormData()
      body.append('file', record.blob, currentAnalysisFile.name)
      const response = await fetch('/api/plan-analysis', {
        method: 'POST',
        credentials: 'same-origin',
        body,
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok || !data.ok || !data.analysis) {
        setMessage(data.message || 'تحلیل انجام نشد؛ هیچ نتیجه‌ای به‌عنوان تحلیل موفق ذخیره نشد.')
        return
      }
      const analysis = data.analysis
      setAnalysisRecords((current) => ({
        ...current,
        [currentAnalysisFile.id]: {
          ...(current[currentAnalysisFile.id] || {}),
          projectId: currentAnalysisProject?.id || '',
          fileName: currentAnalysisFile.name,
          visionAnalysis: analysis,
          visionAnalysisAt: new Date().toLocaleString('fa-IR'),
        },
      }))
      setMessage('مرحله اول تمام شد: خواندن و درک اولیه نقشه ذخیره شد. جانمایی وال‌پست و فاکتور هنوز انجام نشده‌اند.')
    } catch (error) {
      console.error('Plan analysis request failed:', error)
      setMessage('ارتباط با موتور تحلیل برقرار نشد؛ نتیجه‌ای صادر نشد.')
    } finally {
      setVisionBusy(false)
    }
  }

  function saveAnalysisRecord() {
    if (!currentAnalysisProject) {
      setMessage('ابتدا یک پروژه انتخاب کن.')
      return
    }
    if (!currentAnalysisFile) {
      setMessage('این پروژه هنوز فایل نقشه‌ای ندارد. ابتدا از بخش مدیریت پروژه‌ها نقشه اضافه کن.')
      return
    }

    setAnalysisRecords((current) => ({
      ...current,
      [currentAnalysisFile.id]: {
        ...(current[currentAnalysisFile.id] || {}),
        projectId: currentAnalysisProject.id,
        fileName: currentAnalysisFile.name,
        drawingType: activeAnalysisRecord.drawingType || 'پلان معماری',
        notes: activeAnalysisRecord.notes || '',
        updatedAt: new Date().toLocaleString('fa-IR'),
      },
    }))
    setMessage('اطلاعات بررسی اولیه ذخیره شد. هنوز تحلیل خودکار ابعاد و تشخیص دیوارها فعال نشده است.')
  }

  function updatePlanEntities(updater) {
    if (!currentAnalysisProject || !currentAnalysisFile) return

    const fileId = currentAnalysisFile.id
    setAnalysisRecords((current) => {
      const existing = current[fileId] || {}
      const previousEntities = Array.isArray(existing.entities) ? existing.entities : []
      const nextEntities = typeof updater === 'function' ? updater(previousEntities) : updater

      return {
        ...current,
        [fileId]: {
          ...existing,
          projectId: currentAnalysisProject.id,
          fileName: currentAnalysisFile.name,
          drawingType: existing.drawingType || activeAnalysisRecord.drawingType || 'پلان معماری',
          notes: existing.notes ?? activeAnalysisRecord.notes ?? '',
          entities: nextEntities,
          updatedAt: new Date().toLocaleString('fa-IR'),
        },
      }
    })
    setMessage('')
  }

  function handlePreviewImageClick(event) {
    if (!currentAnalysisProject || !currentAnalysisFile || currentAnalysisFile.type === 'application/pdf') return
    const rect = event.currentTarget.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    const x = Math.max(0, Math.min(100, ((event.clientX - rect.left) / rect.width) * 100))
    const y = Math.max(0, Math.min(100, ((event.clientY - rect.top) / rect.height) * 100))
    const entity = {
      id: `mark-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      type: 'سایر',
      label: `علامت دستی ${activePlanEntities.filter((item) => item.position).length + 1}`,
      dimensions: '',
      status: 'نیازمند بررسی',
      notes: 'این محل به‌صورت دستی روی تصویر علامت‌گذاری شده است؛ نوع و ابعاد آن هنوز تأیید نشده‌اند.',
      source: 'علامت دستی روی نقشه',
      position: { x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100 },
    }
    updatePlanEntities((entities) => [...entities, entity])
    setMessage('علامت روی تصویر ذخیره شد. نوع و ابعاد آن را در فهرست عناصر بررسی کن.')
  }

  function addPlanEntity() {
    const entity = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      type: 'دیوار',
      label: '',
      dimensions: '',
      status: 'نیازمند بررسی',
      notes: '',
      source: 'ثبت دستی',
    }
    updatePlanEntities((entities) => [...entities, entity])
    setMessage('یک ردیف جدید اضافه شد. اطلاعات را از روی نقشه وارد و بررسی کن.')
  }

  function updatePlanEntity(entityId, field, value) {
    updatePlanEntities((entities) => entities.map((entity) =>
      entity.id === entityId ? { ...entity, [field]: value } : entity
    ))
  }

  function removePlanEntity(entityId) {
    updatePlanEntities((entities) => entities.filter((entity) => entity.id !== entityId))
  }

  function exportAnalysisFileRecord() {
    if (!currentAnalysisProject || !currentAnalysisFile) {
      setMessage('ابتدا پروژه و فایل نقشه را انتخاب کن.')
      return
    }

    const record = analysisRecords[currentAnalysisFile.id] || {}
    const exportData = {
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      project: {
        id: currentAnalysisProject.id,
        name: currentAnalysisProject.name,
        city: currentAnalysisProject.city,
        buildingType: currentAnalysisProject.buildingType,
        floors: currentAnalysisProject.floors,
      },
      drawing: {
        id: currentAnalysisFile.id,
        fileName: currentAnalysisFile.name,
        fileType: currentAnalysisFile.type,
        drawingType: record.drawingType || 'پلان معماری',
        notes: record.notes || '',
      },
      dimensionWorksheet: record.worksheet || emptyDimensionWorksheet(),
      elements: Array.isArray(record.entities) ? record.entities : [],
      limitations: 'فهرست عناصر این نسخه دستی است؛ عناصر، ابعاد یا ویژگی‌ها به‌طور خودکار از تصویر نقشه استخراج نشده‌اند.',
    }

    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    const safeName = currentAnalysisFile.name.replace(/[^a-zA-Z0-9؀-ۿ._-]/g, '_')
    link.href = url
    link.download = `wallpost-analysis-${safeName || 'drawing'}.json`
    document.body.appendChild(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    setMessage('پرونده ساختاریافته تحلیل دانلود شد.')
  }

  if (authEnabled && authLoading) {
    return <div dir="rtl" style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', fontFamily: 'Tahoma, Arial, sans-serif', color: '#444' }}>در حال بررسی حساب کاربری…</div>
  }
  if (authEnabled && !authUser) {
    return <AuthScreen mode={authMode} setMode={(mode) => { setAuthMode(mode); setAuthMessage('') }} form={authForm} setForm={setAuthForm} message={authMessage} busy={authBusy} onSubmit={submitAuth} />
  }

  return (
    <div className="app" dir="rtl">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-logo" aria-hidden="true">و</div>
          <div className="brand-copy">
            <h2>مهندس وال‌پست</h2>
            <span>دستیار هوشمند مهندسی</span>
          </div>
          <button
            type="button"
            className="mobile-menu-toggle"
            aria-expanded={mobileMenuOpen}
            aria-controls="primary-navigation"
            onClick={() => setMobileMenuOpen((open) => !open)}
          >
            <span aria-hidden="true">{mobileMenuOpen ? '×' : '☰'}</span>
            {mobileMenuOpen ? 'بستن منو' : 'منو'}
          </button>
        </div>

        <nav id="primary-navigation" className={`sidebar-nav ${mobileMenuOpen ? 'is-open' : ''}`} aria-label="منوی اصلی">
          <div className="menu-label">منوی اصلی</div>
          <button type="button" className={`menu-item ${!selected ? 'active' : ''}`} aria-current={!selected ? 'page' : undefined} onClick={() => navigateTo(null)}>
            <span aria-hidden="true">▦</span> داشبورد
          </button>
          <button type="button" className={`menu-item ${selected === 'مدیریت پروژه‌ها' ? 'active' : ''}`} aria-current={selected === 'مدیریت پروژه‌ها' ? 'page' : undefined} onClick={() => navigateTo('مدیریت پروژه‌ها')}>
            <span aria-hidden="true">▤</span> پروژه‌های من
          </button>
          <button type="button" className={`menu-item ${selected === 'محاسبات وال‌پست' ? 'active' : ''}`} aria-current={selected === 'محاسبات وال‌پست' ? 'page' : undefined} onClick={() => navigateTo('محاسبات وال‌پست')}>
            <span aria-hidden="true">⌗</span> محاسبات وال‌پست
          </button>
        </nav>

        <div className="sidebar-bottom">
          <div className="status-dot" />
          نسخه اولیه نرم‌افزار
          <small>در حال توسعه</small>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <div>
            <span className="breadcrumb">صفحه اصلی / {selected || 'داشبورد'}</span>
            <h1>{selected || 'داشبورد مهندسی'}</h1>
          </div>
          <div className="user-badge">
            <div className="user-avatar">م</div>
            <div>
              <strong>{authEnabled && authUser ? authUser.email : 'مهندس وال‌پست'}</strong>
              <span>{authEnabled && authUser ? 'حساب کاربری' : 'مدیریت پروژه'}</span>
              {authEnabled && authUser && <button type="button" onClick={logout} style={{ marginTop: '5px', border: 0, background: 'transparent', padding: 0, color: '#7b5b00', cursor: 'pointer', fontSize: '12px' }}>خروج از حساب</button>}
            </div>
          </div>
        </header>

        {!selected && (
          <>
            <section className="welcome">
              <div className="welcome-content">
                <span className="eyebrow">دستیار تخصصی ساختمان</span>
                <h2>به مهندس وال‌پست خوش آمدید</h2>
                <p>پروژه‌ها و نقشه‌های ساختمانی را در یک محیط یکپارچه مدیریت کن.</p>
                <button className="primary-button" onClick={() => setSelected('مدیریت پروژه‌ها')}>
                  + ایجاد پروژه جدید
                </button>
              </div>
              <div className="blueprint" aria-hidden="true">
                <div className="blueprint-frame">
                  <div className="blueprint-building"><div /><div /><div /><div /></div>
                  <span>W</span>
                </div>
              </div>
            </section>

            <div className="section-heading">
              <div>
                <h2>ابزارهای نرم‌افزار</h2>
                <p>بخش موردنظر خود را انتخاب کن.</p>
              </div>
              <span className="version-tag">نسخه اولیه</span>
            </div>

            <section className="module-grid">
              {modules.map((module) => (
                <button className="module-card" key={module.number} onClick={() => setSelected(module.title)}>
                  <div className="card-top">
                    <div className="module-icon">{module.icon}</div>
                    <span className="module-number">{module.number}</span>
                  </div>
                  <h3>{module.title}</h3>
                  <p>{module.description}</p>
                  <div className="card-action">ورود به بخش <span>←</span></div>
                </button>
              ))}
            </section>
          </>
        )}

        {selected === 'مدیریت پروژه‌ها' && (
          <section className="work-panel">
            <h2>ثبت پروژه و بارگذاری نقشه</h2>
            <p>اطلاعات ساختمان را وارد کن و نقشه‌های PDF یا عکس را به پروژه پیوست کن.</p>
            {authEnabled && <p className="form-message" role="note">حساب کاربری ابری فعال است؛ اما اطلاعات پروژه‌ها و فایل‌های نقشه در این نسخه هنوز در مرورگر همین دستگاه نگهداری می‌شوند و به D1 یا فضای فایل ابری منتقل نشده‌اند.</p>}

            <form className="project-form" onSubmit={saveProject}>
              <label>
                نام پروژه *
                <input name="name" value={form.name} onChange={updateField} placeholder="مثلاً ساختمان مسکونی" required />
              </label>

              <label>
                شهر محل پروژه *
                <input name="city" value={form.city} onChange={updateField} placeholder="مثلاً پیرانشهر" required />
              </label>

              <label>
                نوع ساختمان
                <select name="buildingType" value={form.buildingType} onChange={updateField}>
                  <option>مسکونی</option>
                  <option>تجاری</option>
                  <option>اداری</option>
                  <option>صنعتی</option>
                  <option>مختلط</option>
                  <option>سایر</option>
                </select>
              </label>

              <label>
                تعداد طبقات روی زمین
                <input name="floors" type="number" min="1" max="200" value={form.floors} onChange={updateField} required />
              </label>

              <label className="full-field">
                توضیحات پروژه
                <textarea name="notes" value={form.notes} onChange={updateField} placeholder="توضیحات اختیاری..." rows="3" />
              </label>

              <div className="full-field">
                <label htmlFor="plan-files">فایل‌های نقشه</label>
                <div className="upload-area">
                  <span className="upload-symbol">＋</span>
                  <strong>انتخاب نقشه‌های ساختمان</strong>
                  <p>فایل PDF یا عکس JPG، PNG و WebP</p>
                  <p>حداکثر ۱۰ فایل، هر فایل تا ۱۵ مگابایت</p>
                  <input
                    id="plan-files"
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
                    multiple
                    onChange={selectFiles}
                  />
                </div>

                {files.length > 0 && (
                  <div className="selected-files">
                    {files.map((file, index) => (
                      <div className="file-row" key={`${file.name}-${file.lastModified}-${index}`}>
                        <span className="file-icon">{file.type === 'application/pdf' ? 'PDF' : 'IMG'}</span>
                        <div className="file-info">
                          <strong>{file.name}</strong>
                          <small>{formatSize(file.size)}</small>
                        </div>
                        <button type="button" className="delete-button" onClick={() => removeSelectedFile(index)}>
                          حذف
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="full-field form-actions">
                <button className="primary-button" type="submit" disabled={saving}>
                  {saving ? 'در حال ذخیره...' : 'ذخیره پروژه و نقشه‌ها'}
                </button>
                <button className="secondary-button" type="button" onClick={() => {
                  setForm(emptyForm)
                  setFiles([])
                  setMessage('')
                }}>
                  پاک کردن فرم
                </button>
              </div>
            </form>

            {message && <p className="form-message" role="status">{message}</p>}

            <div className="projects-heading">
              <h2>پروژه‌های ثبت‌شده</h2>
              <span>{projects.length} پروژه</span>
            </div>

            {projects.length === 0 ? (
              <p>هنوز پروژه‌ای ثبت نشده است.</p>
            ) : (
              <div className="saved-projects">
                {projects.map((project) => (
                  <article className="saved-project" key={project.id}>
                    <div className="saved-project-content">
                      <h3>{project.name}</h3>
                      <p>{project.city} · {project.buildingType} · {project.floors} طبقه</p>
                      {project.notes && <p>{project.notes}</p>}
                      <small>تاریخ ثبت: {project.createdAt}</small>

                      <div className="saved-files">
                        {(project.attachments || []).map((file) => (
                          <button className="saved-file-link" type="button" key={file.id} onClick={() => openSavedFile(file)}>
                            <span>{file.type === 'application/pdf' ? 'PDF' : 'IMG'}</span>
                            {file.name} · {formatSize(file.size)}
                          </button>
                        ))}
                        {(!project.attachments || project.attachments.length === 0) && (
                          <small>فایلی برای این پروژه پیوست نشده است.</small>
                        )}
                      </div>
                    </div>
                    <button className="delete-button" type="button" onClick={() => deleteProject(project)}>
                      حذف پروژه
                    </button>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {selected === 'تحلیل هوشمند نقشه' && (
          <section className="work-panel">
            <button className="close-button" onClick={() => setSelected(null)}>بازگشت به داشبورد ×</button>
            <h2>آماده‌سازی نقشه برای بررسی</h2>
            <p>
              پروژه و فایل نقشه را انتخاب کن و نوع نقشه و یادداشت‌های مهندسی را ثبت کن.
              اطلاعات این بخش در همین مرورگر ذخیره می‌شود.
            </p>

            {projects.length === 0 ? (
              <div>
                <p>هنوز پروژه‌ای ثبت نشده است. ابتدا یک پروژه بساز و نقشه را به آن پیوست کن.</p>
                <button className="primary-button" type="button" onClick={() => setSelected('مدیریت پروژه‌ها')}>
                  رفتن به مدیریت پروژه‌ها
                </button>
              </div>
            ) : (
              <>
                <div className="project-form">
                  <label>
                    انتخاب پروژه
                    <select
                      value={currentAnalysisProject?.id || ''}
                      onChange={(event) => {
                        const project = projects.find((item) => item.id === event.target.value)
                        setAnalysisProjectId(event.target.value)
                        setAnalysisFileId(project?.attachments?.[0]?.id || '')
                        setMessage('')
                      }}
                    >
                      {projects.map((project) => (
                        <option key={project.id} value={project.id}>
                          {project.name} — {project.city}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label>
                    انتخاب فایل نقشه
                    <select
                      value={currentAnalysisFile?.id || ''}
                      onChange={(event) => {
                        setAnalysisFileId(event.target.value)
                        setMessage('')
                      }}
                      disabled={currentAnalysisFiles.length === 0}
                    >
                      {currentAnalysisFiles.length === 0 ? (
                        <option value="">برای این پروژه فایلی ثبت نشده است</option>
                      ) : (
                        currentAnalysisFiles.map((file) => (
                          <option key={file.id} value={file.id}>{file.name}</option>
                        ))
                      )}
                    </select>
                  </label>

                  <label>
                    نوع نقشه
                    <select
                      value={activeAnalysisRecord.drawingType || 'پلان معماری'}
                      onChange={(event) => updateAnalysisRecord('drawingType', event.target.value)}
                      disabled={!currentAnalysisFile}
                    >
                      <option>پلان معماری</option>
                      <option>پلان سازه</option>
                      <option>نما</option>
                      <option>برش</option>
                      <option>جزئیات اجرایی</option>
                      <option>سایر</option>
                    </select>
                  </label>

                  <label className="full-field">
                    یادداشت‌ها و اطلاعاتی که مهندس می‌داند
                    <textarea
                      rows="4"
                      value={activeAnalysisRecord.notes || ''}
                      onChange={(event) => updateAnalysisRecord('notes', event.target.value)}
                      placeholder="مثلاً مقیاس نقشه، شماره طبقه، ابعاد معلوم یا نکته‌ای که باید بررسی شود..."
                      disabled={!currentAnalysisFile}
                    />
                  </label>
                </div>

                {currentAnalysisFile && (
                  <section className="plan-preview" aria-label="پیش‌نمایش نقشه انتخاب‌شده">
                    <div className="plan-preview-heading">
                      <div>
                        <h3>پیش‌نمایش نقشه</h3>
                        <p>{currentAnalysisFile.name} · {formatSize(currentAnalysisFile.size)}</p>
                      </div>
                      <span className="version-tag">فایل اصلی</span>
                    </div>
                    {previewUrl ? (
                      currentAnalysisFile.type === 'application/pdf' ? (
                        <iframe
                          className="plan-preview-frame"
                          src={previewUrl}
                          title={`پیش‌نمایش ${currentAnalysisFile.name}`}
                        />
                      ) : (
                        <div className="plan-image-stage">
                          <img
                            className="plan-preview-image"
                            src={previewUrl}
                            alt={`تصویر نقشه ${currentAnalysisFile.name}`}
                            onClick={handlePreviewImageClick}
                            title="برای ثبت علامت دستی، روی محل موردنظر کلیک کن"
                          />
                          {activePlanEntities.filter((entity) => entity.position && Number.isFinite(entity.position.x) && Number.isFinite(entity.position.y)).map((entity, index) => (
                            <span
                              className="plan-image-marker"
                              key={entity.id}
                              style={{ left: `${entity.position.x}%`, top: `${entity.position.y}%` }}
                              title={entity.label || `علامت ${index + 1}`}
                            >
                              {index + 1}
                            </span>
                          ))}
                        </div>
                      )
                    ) : (
                      <p className="form-message">در حال آماده‌سازی پیش‌نمایش فایل…</p>
                    )}
                    <p className="plan-preview-note">
                      {currentAnalysisFile.type === 'application/pdf'
                        ? 'برای PDF از ابزارهای مرورگر جهت بزرگ‌نمایی استفاده کن. ثبت علامت روی خود صفحه PDF در این نسخه فعال نیست.'
                        : 'برای ثبت محل‌های مشکوک، روی تصویر کلیک کن. هر علامت در فهرست عناصر ذخیره می‌شود و باید جداگانه بررسی شود.'}
                      {' '}نمایش یا علامت‌گذاری، به معنی تأیید خودکار ابعاد یا تشخیص مهندسی نیست.
                    </p>
                  </section>
                )}

                <div className="form-actions">
                  <button
                    className="secondary-button"
                    type="button"
                    disabled={!currentAnalysisFile}
                    onClick={() => openSavedFile(currentAnalysisFile)}
                  >
                    بازکردن نقشه انتخاب‌شده
                  </button>
                  <button
                    className="primary-button"
                    type="button"
                    disabled={!currentAnalysisFile || visionBusy}
                    onClick={runVisionPlanAnalysis}
                  >
                    {visionBusy ? 'در حال تحلیل واقعی…' : 'تحلیل هوشمند نقشه'}
                  </button>
                  <button
                    className="primary-button"
                    type="button"
                    disabled={!currentAnalysisFile}
                    onClick={saveAnalysisRecord}
                  >
                    ذخیره اطلاعات بررسی
                  </button>
                  <button
                    className="secondary-button"
                    type="button"
                    onClick={() => setSelected('مدیریت پروژه‌ها')}
                  >
                    افزودن یا تغییر نقشه
                  </button>
                </div>

                {activeAnalysisRecord.visionAnalysis && (
                  <section className="dimension-tool" aria-labelledby="vision-analysis-result-title">
                    <h3 id="vision-analysis-result-title">نتیجه خواندن و درک اولیه نقشه</h3>
                    <p>آخرین بررسی: {activeAnalysisRecord.visionAnalysisAt || '—'}</p>
                    <div className="wallpost-result-grid">
                      <div><span>صفحه‌های بررسی‌شده</span><strong>{activeAnalysisRecord.visionAnalysis.pages?.length || 0}</strong></div>
                      <div><span>عناصر شناسایی‌شده</span><strong>{activeAnalysisRecord.visionAnalysis.observations?.length || 0}</strong></div>
                      <div><span>ابعاد خوانده‌شده</span><strong>{activeAnalysisRecord.visionAnalysis.dimensions?.length || 0}</strong></div>
                      <div><span>روابط هندسی</span><strong>{activeAnalysisRecord.visionAnalysis.relationships?.length || 0}</strong></div>
                    </div>
                    <p><strong>وضعیت:</strong> {activeAnalysisRecord.visionAnalysis.status === 'reliable' ? 'خواندن اولیه قابل اتکا' : activeAnalysisRecord.visionAnalysis.status === 'needs_review' ? 'نیازمند بازبینی' : 'اطلاعات ناکافی'}</p>
                    <p>{activeAnalysisRecord.visionAnalysis.summary || 'خلاصه‌ای از سوی مدل ارائه نشده است.'}</p>
                    <h4>صفحه‌ها و نوع نقشه</h4>
                    <ul>{(activeAnalysisRecord.visionAnalysis.pages || []).slice(0, 30).map((page, index) => (
                      <li key={page.pageIndex ?? index}>صفحه {(page.pageIndex ?? index) + 1}: {page.pageType || 'نامشخص'}؛ خوانایی: {page.readability || 'نامشخص'}{page.floor ? '؛ طبقه: ' + page.floor : ''}{page.title ? '؛ عنوان: ' + page.title : ''}</li>
                    ))}</ul>
                    <h4>ابعاد شناسایی‌شده</h4>
                    <ul>{(activeAnalysisRecord.visionAnalysis.dimensions || []).slice(0, 40).map((dimension, index) => (
                      <li key={index}>صفحه {(dimension.pageIndex ?? 0) + 1}: «{dimension.text || 'متن ناخوانا'}»{dimension.value != null ? ' — مقدار: ' + dimension.value + (dimension.unit ? ' ' + dimension.unit : '') : ' — مقدار تأییدنشده'}؛ اطمینان: {Math.round(Math.max(0, Math.min(1, Number(dimension.confidence) || 0)) * 100)}٪</li>
                    ))}</ul>
                    <h4>عناصر دیده‌شده</h4>
                    <ul>{(activeAnalysisRecord.visionAnalysis.observations || []).slice(0, 40).map((item, index) => (
                      <li key={index}>صفحه {(item.pageIndex ?? 0) + 1}: {item.type || 'عنصر نامشخص'}{item.label ? ' — ' + item.label : ''}؛ اطمینان: {Math.round(Math.max(0, Math.min(1, Number(item.confidence) || 0)) * 100)}٪؛ {item.evidence === 'direct_observation' ? 'مشاهده مستقیم' : 'استنباط مدل'}</li>
                    ))}</ul>
                    {(activeAnalysisRecord.visionAnalysis.conflicts || []).length > 0 && (
                      <p className="form-message">تعارض‌های احتمالی: {activeAnalysisRecord.visionAnalysis.conflicts.join('؛ ')}</p>
                    )}
                    {(activeAnalysisRecord.visionAnalysis.missingInformation || []).length > 0 && (
                      <p className="form-message">اطلاعات ناقص: {activeAnalysisRecord.visionAnalysis.missingInformation.join('؛ ')}</p>
                    )}
                    <p className="form-message">این مرحله فقط نقشه را می‌خواند و ساختار آن را ثبت می‌کند. هنوز محل وال‌پست تأیید نشده و فاکتور نهایی ساخته نمی‌شود.</p>
                  </section>
                )}

                <section className="dimension-tool" aria-labelledby="dimension-tool-title">
                  <h3 id="dimension-tool-title">محاسبهٔ یک بُعد نامعلوم از ابعاد معلوم</h3>
                  <p>
                    این ابزار طولِ باقی‌مانده را از رابطهٔ طول کلی = مجموع سه بخش محاسبه می‌کند.
                    دو بخش را وارد کن و مقدار بخش سوم را خالی بگذار. واحد همهٔ مقادیر سانتی‌متر است.
                  </p>

                  <div className="project-form">
                    <label>
                      طول کلی (سانتی‌متر)
                      <input
                        type="text"
                        inputMode="decimal"
                        value={activeDimensionWorksheet.total}
                        onChange={(event) => updateDimensionWorksheet((worksheet) => ({
                          ...worksheet,
                          total: event.target.value,
                          result: null,
                        }))}
                        placeholder="مثلاً ۶۰۰"
                        disabled={!currentAnalysisFile}
                      />
                    </label>

                    {activeDimensionWorksheet.segments.map((segment, index) => (
                      <div className="dimension-segment" key={index}>
                        <label>
                          نام بخش {index + 1}
                          <input
                            type="text"
                            value={segment.label}
                            onChange={(event) => updateDimensionSegment(index, 'label', event.target.value)}
                            placeholder={`بخش ${index + 1}`}
                            disabled={!currentAnalysisFile}
                          />
                        </label>
                        <label>
                          طول بخش {index + 1} (سانتی‌متر)
                          <input
                            type="text"
                            inputMode="decimal"
                            value={segment.value}
                            onChange={(event) => updateDimensionSegment(index, 'value', event.target.value)}
                            placeholder={index === 2 ? 'اگر نامعلوم است خالی بگذار' : 'مثلاً ۱۸۰'}
                            disabled={!currentAnalysisFile}
                          />
                        </label>
                      </div>
                    ))}
                  </div>

                  <div className="form-actions">
                    <button
                      className="primary-button"
                      type="button"
                      onClick={calculateMissingDimension}
                      disabled={!currentAnalysisFile}
                    >
                      محاسبه و ذخیره بُعد نامعلوم
                    </button>
                    <button
                      className="secondary-button"
                      type="button"
                      disabled={!currentAnalysisFile}
                      onClick={() => updateDimensionWorksheet(emptyDimensionWorksheet())}
                    >
                      پاک‌کردن محاسبه
                    </button>
                  </div>

                  {activeDimensionWorksheet.result && (
                    <div className="form-message" role="status">
                      <strong>
                        {activeDimensionWorksheet.result.status === 'contradiction'
                          ? 'نیازمند بررسی — تناقض ابعادی'
                          : 'نتیجهٔ محاسبه — نیازمند تأیید مهندس'}
                      </strong>
                      <p>{activeDimensionWorksheet.result.message}</p>
                      <small>
                        این نتیجه فقط بر اساس اعدادی است که دستی وارد کرده‌ای؛ برنامه هنوز نقشه را به‌طور خودکار نخوانده است.
                        {activeDimensionWorksheet.result.updatedAt && ` آخرین محاسبه: ${activeDimensionWorksheet.result.updatedAt}`}
                      </small>
                    </div>
                  )}
                </section>

                <section className="dimension-tool" aria-labelledby="plan-elements-title" style={{ marginTop: '24px' }}>
                  <h3 id="plan-elements-title">فهرست عناصر نقشه و وضعیت بررسی</h3>
                  <p>
                    این فهرست فعلاً برای ثبت دستی اطلاعات قابل مشاهده روی نقشه است. هر عنصر به‌صورت مستقل ذخیره می‌شود و می‌توانی وضعیت تأیید آن را مشخص کنی.
                    تشخیص خودکار دیوار، ستون، بازشو یا اندازه هنوز به موتور تحلیل نقشه متصل نشده است.
                  </p>

                  <div className="form-actions">
                    <button className="primary-button" type="button" onClick={addPlanEntity} disabled={!currentAnalysisFile}>
                      + افزودن عنصر نقشه
                    </button>
                    <button className="secondary-button" type="button" onClick={exportAnalysisFileRecord} disabled={!currentAnalysisFile}>
                      خروجی پرونده تحلیل (JSON)
                    </button>
                  </div>

                  {activePlanEntities.length === 0 ? (
                    <p className="form-message">هنوز عنصری ثبت نشده است. برای شروع روی «افزودن عنصر نقشه» کلیک کن.</p>
                  ) : (
                    <div style={{ display: 'grid', gap: '14px', marginTop: '14px' }}>
                      {activePlanEntities.map((entity, index) => (
                        <article className="saved-project" key={entity.id}>
                          <div className="saved-project-content" style={{ width: '100%' }}>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
                              <h4 style={{ margin: 0 }}>عنصر {index + 1}</h4>
                              <span className="version-tag">{entity.source || 'ثبت دستی'}</span>
                            </div>
                            <div className="project-form" style={{ marginTop: '12px' }}>
                              <label>
                                نوع عنصر
                                <select value={entity.type || 'دیوار'} onChange={(event) => updatePlanEntity(entity.id, 'type', event.target.value)}>
                                  <option>دیوار</option>
                                  <option>ستون</option>
                                  <option>بازشو (در یا پنجره)</option>
                                  <option>اندازه یا خط اندازه</option>
                                  <option>فضای داخلی</option>
                                  <option>سایر</option>
                                </select>
                              </label>
                              <label>
                                شناسه، محور یا نام
                                <input value={entity.label || ''} onChange={(event) => updatePlanEntity(entity.id, 'label', event.target.value)} placeholder="مثلاً دیوار A-1 یا ستون C3" />
                              </label>
                              <label>
                                ابعاد درج‌شده یا مشاهده‌شده
                                <input value={entity.dimensions || ''} onChange={(event) => updatePlanEntity(entity.id, 'dimensions', event.target.value)} placeholder="مثلاً ۳۲۰ × ۱۵ سانتی‌متر" />
                              </label>
                              <label>
                                وضعیت بررسی
                                <select value={entity.status || 'نیازمند بررسی'} onChange={(event) => updatePlanEntity(entity.id, 'status', event.target.value)}>
                                  <option>نیازمند بررسی</option>
                                  <option>تأییدشده توسط مهندس</option>
                                  <option>نیازمند اصلاح</option>
                                </select>
                              </label>
                              <label className="full-field">
                                توضیح یا دلیل ابهام
                                <textarea rows="2" value={entity.notes || ''} onChange={(event) => updatePlanEntity(entity.id, 'notes', event.target.value)} placeholder="مثلاً ضخامت از روی تصویر قطعی نیست؛ باید با اندازه‌گذاری تطبیق داده شود." />
                              </label>
                            </div>
                            <div className="form-actions">
                              <button className="delete-button" type="button" onClick={() => removePlanEntity(entity.id)}>
                                حذف این ردیف
                              </button>
                            </div>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                  <p className="form-message" style={{ marginTop: '12px' }}>
                    هشدار: این فهرست جایگزین استخراج خودکار یا بررسی مهندس نیست. خروجی JSON برای نگهداری داده‌ها و استفاده در مراحل بعدی توسعه است.
                  </p>
                </section>

                {currentAnalysisFile && (
                  <div className="form-message" role="status">
                    <strong>وضعیت فعلی:</strong> فایل انتخاب شده و می‌توانی اطلاعات اولیه‌اش را ثبت کنی.
                    <br />
                    <strong>مرحله بعدی توسعه:</strong> تشخیص خودکار دیوارها، ستون‌ها، اندازه‌ها و ابعاد ناقص، همراه با نمایش موارد حدسی برای تأیید مهندس.
                    <br />
                    {activeAnalysisRecord.updatedAt && <span>آخرین ذخیره: {activeAnalysisRecord.updatedAt}</span>}
                  </div>
                )}
              </>
            )}
            {message && <p className="form-message" role="status">{message}</p>}
          </section>
        )}

        {selected === 'محاسبات وال‌پست' && (
          <>
            <button className="close-button" onClick={() => setSelected(null)}>بازگشت به داشبورد ×</button>
            <WallpostEstimate projects={projects} onOpenProjects={() => setSelected('مدیریت پروژه‌ها')} />
          </>
        )}

        {selected === 'کنترل ضوابط' && (
          <section className="work-panel">
            <button className="close-button" onClick={() => setSelected(null)}>بازگشت به داشبورد ×</button>
            <h2>کنترل ضوابط</h2>
            <p>این بخش پس از تکمیل برآورد و جانمایی، برای کنترل ضوابط فنی و ثبت موارد نیازمند تأیید مهندس توسعه داده می‌شود.</p>
          </section>
        )}

        <footer>
          <span>مهندس وال‌پست</span>
          <span>ابزار مهندسی برای طراحی دقیق‌تر ساختمان</span>
        </footer>
      </main>
    </div>
  )
}
