
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import PublicWebsite from './PublicWebsite.jsx'
import './App.css'
import './EliteDesignSystem.css'
import './ThemeRefresh.css'
import { trackSiteEvent } from './config/analytics.js'
import { formatFaNumber } from './utils/formatFaNumber.js'
const EngineeringAssistant = lazy(() => import('./EngineeringAssistant.jsx'))
const QuickWallpostCalculator = lazy(() => import('./QuickWallpostCalculator.jsx'))
const WallpostRegulations = lazy(() => import('./WallpostRegulations.jsx'))
const ProductPricing = lazy(() => import('./ProductPricing.jsx'))
const EngineerRequest = lazy(() => import('./EngineerRequest.jsx'))
const AdminDashboard = lazy(() => import('./AdminDashboard.jsx'))

const LazyFallback = () => <div className="work-panel" role="status" aria-live="polite">در حال بارگذاری بخش درخواستی…</div>

const TURNSTILE_SITE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY || ''
const STORAGE_KEY = 'mohandes-wallpost-projects'
const DB_NAME = 'mohandes-wallpost-files'
const STORE_NAME = 'attachments'
const ANALYSIS_KEY = 'mohandes-wallpost-analysis'

const ROUTE_TO_SECTION = Object.freeze({
  '/admin': 'پنل مدیریت',
  '/services': '__services__',
  '/calculator': 'محاسبات وال‌پست',
  '/assistant': 'دستیار هوشمند مهندسی',
  '/plan-analysis': 'تحلیل هوشمند نقشه',
  '/engineer-request': 'محاسبه توسط مهندس',
  '/products': 'قیمت روز محصولات',
  '/regulations': 'قوانین و ضوابط وال‌پست',
  '/projects': 'مدیریت پروژه‌ها',
})
const SECTION_TO_ROUTE = Object.freeze({
  '__services__': '/services',
  'محاسبات وال‌پست': '/calculator',
  'دستیار هوشمند مهندسی': '/assistant',
  'تحلیل هوشمند نقشه': '/plan-analysis',
  'محاسبه توسط مهندس': '/engineer-request',
  'قیمت روز محصولات': '/products',
  'قوانین و ضوابط وال‌پست': '/regulations',
  'مدیریت پروژه‌ها': '/projects',
  'پنل مدیریت': '/admin',
})
const ROUTE_META = Object.freeze({
  '__services__': ['خدمات وال‌پست | مهندس وال‌پست', 'معرفی خدمات محاسبه، دستیار مهندسی، تحلیل نقشه و بررسی تخصصی وال‌پست.'],
  'محاسبات وال‌پست': ['محاسبه وال‌پست | مهندس وال‌پست', 'محاسبه و برآورد اولیه اجزای وال‌پست با ابزار تخصصی مهندس وال‌پست.'],
  'دستیار هوشمند مهندسی': ['دستیار مهندسی وال‌پست | مهندس وال‌پست', 'پرسش‌های فنی وال‌پست را با دستیار مهندسی مطرح کنید؛ پاسخ‌ها نیازمند بررسی مهندس مسئول هستند.'],
  'تحلیل هوشمند نقشه': ['تحلیل نقشه ساختمان | مهندس وال‌پست', 'ثبت نقشه برای تحلیل مقدماتی و بررسی مهندسی وال‌پست.'],
  'محاسبه توسط مهندس': ['درخواست بررسی مهندس | مهندس وال‌پست', 'ثبت درخواست بررسی نقشه و برآورد وال‌پست توسط مهندس.'],
  'قیمت روز محصولات': ['قیمت محصولات و پیش‌فاکتور | مهندس وال‌پست', 'مشاهده قیمت محصولات وال‌پست، انتخاب اقلام و ساخت پیش‌فاکتور.'],
  'قوانین و ضوابط وال‌پست': ['قوانین و ضوابط وال‌پست | مهندس وال‌پست', 'راهنمای ضوابط فنی و نکات اجرایی وال‌پست.'],
  'مدیریت پروژه‌ها': ['پروژه‌های مشتریان | مهندس وال‌پست', 'مدیریت پروژه‌ها و فایل‌های ثبت‌شده در حساب کاربری.'],
})
function getRouteSection(pathname) {
  const path = pathname.replace(/\/+$/, '') || '/'
  return path === '/' ? null : (ROUTE_TO_SECTION[path] ?? null)
}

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

async function getProjectAttachmentMetadata(projectId) {
  const db = await openFileDatabase()
  return new Promise((resolve, reject) => {
    const request = db.transaction(STORE_NAME, 'readonly')
      .objectStore(STORE_NAME).index('projectId').getAll(projectId)
    request.onsuccess = () => {
      db.close()
      resolve((request.result || []).map((record) => ({
        id: record.id,
        name: record.name,
        type: record.type,
        size: record.blob?.size || 0,
      })))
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
  { number: '01', icon: '✦', title: 'دستیار هوشمند مهندسی', description: 'گفتگوی فارسی، تحلیل تصویر، راهنمای فنی و دسترسی یکپارچه به ابزارها' },
  { number: '02', icon: '▦', title: 'مدیریت پروژه‌ها', description: 'ثبت مشخصات ساختمان و بارگذاری نقشه‌ها' },
  { number: '03', icon: '▤', title: 'محاسبات وال‌پست', description: 'جانمایی اعضا، برآورد مصالح و صدور فاکتور' },
  { number: '04', icon: '✓', title: 'کنترل ضوابط', description: 'بررسی موارد فنی پیش از تأیید نهایی' },
  { number: '05', icon: '§', title: 'قوانین و ضوابط وال‌پست', description: 'کتابخانه استاندارد ۲۸۰۰، منابع PDF و نکات اجرایی' },
  { number: '06', icon: '٪', title: 'قیمت روز محصولات', description: 'میانگین پنج‌روزه ورق، فرمول هزینه‌ها و قیمت فروش محصولات' },
  { number: '07', icon: '✉', title: 'محاسبه توسط مهندس', description: 'ارسال نقشه و دریافت فهرست اقلام و برآورد دستی، بدون هوش مصنوعی پولی' },
]

function AuthScreen({ mode, setMode, form, setForm, message, busy, onSubmit, onCancel, adminMode = false, adminAuthStep = 'password', totpSecret = '' }) {
  const registerMode = mode === 'register' && !adminMode
  const loginMode = mode === 'login'
  const forgotMode = mode === 'forgot'
  const resetMode = mode === 'reset'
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

  const title = adminMode
    ? (resetMode ? 'بازیابی رمز مدیر' : forgotMode ? 'بازیابی رمز مدیر' : 'ورود مدیر')
    : registerMode ? 'ساخت حساب کاربری' : forgotMode ? 'بازیابی رمز عبور' : resetMode ? 'انتخاب رمز جدید' : 'ورود به حساب کاربری'
  const description = registerMode
    ? 'برای استفاده از محیط کاری یک حساب ایجاد کنید.'
    : forgotMode
      ? 'ایمیل حساب خود را وارد کنید تا در صورت ثبت بودن، لینک بازیابی ارسال شود.'
      : resetMode
        ? 'رمز جدید انتخاب کنید. لینک بازیابی پس از ۳۰ دقیقه منقضی و فقط یک‌بار قابل استفاده است.'
        : adminMode
          ? 'با ایمیل و رمز عبور حساب مدیر وارد پنل مدیریت شوید.'
          : 'ایمیل و رمز عبور حساب خود را وارد کنید.'

  return (
    <div dir="rtl" style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: '20px', boxSizing: 'border-box', background: '#f3f5f8', fontFamily: 'Tahoma, Arial, sans-serif' }}>
      <section style={{ width: 'min(440px, 100%)', boxSizing: 'border-box', background: '#fff', border: '1px solid #e1e5eb', borderRadius: '20px', padding: '28px', boxShadow: '0 18px 55px rgba(30,41,59,.09)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '13px', marginBottom: '22px' }}>
          <img src="/images/mohandes-wallpost-logo.svg" alt="لوگوی مهندس وال‌پست" style={{ width: '92px', height: '52px', objectFit: 'contain', flex: '0 0 auto' }} />
          <div>
            <h1 style={{ margin: 0, fontSize: '22px', color: '#171b22' }}>مهندس وال‌پست</h1>
            <p style={{ margin: '5px 0 0', color: '#697386', fontSize: '13px' }}>{adminMode ? 'دسترسی مدیر سامانه' : 'ورود امن به فضای کاری'}</p>
          </div>
        </div>
        <h2 style={{ margin: '0 0 8px', fontSize: '20px', color: '#20242b' }}>{title}</h2>
        <p style={{ margin: '0 0 22px', color: '#5e6878', lineHeight: 1.8, fontSize: '14px' }}>{description}</p>
        {onCancel && <button type="button" onClick={onCancel} style={{ margin: '0 0 16px', border: '1px solid #e1e5eb', borderRadius: '9px', background: '#fff', padding: '9px 12px', color: '#596273', cursor: 'pointer', fontSize: '13px' }}>بازگشت به محاسبه بدون ثبت‌نام</button>}
        <form onSubmit={onSubmit} style={{ display: 'grid', gap: '15px' }}>
          {!resetMode && (!adminMode || adminAuthStep === 'password') && <label style={labelStyle}>
            ایمیل
            <input
              type="email" name="email" value={form.email} onChange={(event) => setForm((old) => ({ ...old, email: event.target.value }))}
              autoComplete="email" required maxLength={254} style={fieldStyle} placeholder="name@example.com"
            />
          </label>}
          {!forgotMode && (!adminMode || adminAuthStep === 'password') && <label style={labelStyle}>
            {resetMode ? 'رمز عبور جدید (حداقل ۱۲ نویسه)' : `رمز عبور ${registerMode ? '(حداقل ۱۲ نویسه)' : ''}`}
            <input
              type="password" name="password" value={form.password} onChange={(event) => setForm((old) => ({ ...old, password: event.target.value }))}
              autoComplete={registerMode || resetMode ? 'new-password' : 'current-password'} required minLength={registerMode || resetMode ? 12 : 1} maxLength={128}
              style={fieldStyle} placeholder={registerMode || resetMode ? 'حداقل ۱۲ نویسه' : 'رمز عبور'}
            />
          </label>}
          {adminMode && adminAuthStep !== 'password' && <>
            {adminAuthStep === 'setup' && <div style={{ padding: '12px', border: '1px solid #e5d5a4', borderRadius: '10px', background: '#fff9e9', color: '#57451a', fontSize: '13px', lineHeight: 1.9 }}>
              برنامه Google Authenticator، Microsoft Authenticator یا برنامه سازگار را باز کنید و کلید زیر را به‌صورت دستی اضافه کنید:
              <strong dir="ltr" style={{ display: 'block', margin: '9px 0', wordBreak: 'break-all', fontSize: '16px' }}>{totpSecret}</strong>
              سپس کد شش‌رقمی فعلی برنامه را وارد کنید. این کلید را در اختیار هیچ‌کس قرار ندهید.
            </div>}
            <label style={labelStyle}>
              کد شش‌رقمی Authenticator
              <input type="text" name="totpCode" inputMode="numeric" autoComplete="one-time-code" maxLength={6}
                value={form.totpCode || ''} onChange={(event) => setForm((old) => ({ ...old, totpCode: event.target.value.replace(/[^0-9۰-۹٠-٩]/g, '').slice(0, 6) }))}
                required style={fieldStyle} placeholder="000000" />
            </label>
          </>}
          {message && <p role="status" style={{ margin: 0, padding: '11px 12px', background: '#fff4e5', border: '1px solid #f2d1a3', borderRadius: '9px', color: '#7a4310', fontSize: '13px', lineHeight: 1.8 }}>{message}</p>}
          <button type="submit" disabled={busy} style={buttonStyle}>
            {busy ? 'لطفاً منتظر بمانید…' : registerMode ? 'ساخت حساب و ورود' : forgotMode ? 'ارسال لینک بازیابی' : resetMode ? 'ثبت رمز جدید' : adminMode && adminAuthStep !== 'password' ? 'تأیید کد و ورود به پنل' : adminMode ? 'ادامه و تأیید دومرحله‌ای' : 'ورود'}
          </button>
          {loginMode && (!adminMode || adminAuthStep === 'password') && <button type="button" onClick={() => setMode('forgot')} style={{ border: 0, background: 'transparent', padding: '7px', color: '#8a6500', fontWeight: 700, cursor: 'pointer' }}>رمز عبور را فراموش کرده‌ام</button>}
        </form>
        {(registerMode || (loginMode && !adminMode)) && <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', marginTop: '18px', color: '#596273', fontSize: '14px' }}>
          <span>{registerMode ? 'قبلاً حساب ساخته‌ای؟' : 'حساب نداری؟'}</span>
          <button type="button" onClick={() => setMode(registerMode ? 'login' : 'register')} style={{ border: 0, background: 'transparent', padding: '5px', color: '#8a6500', fontWeight: 800, cursor: 'pointer' }}>
            {registerMode ? 'ورود' : 'ساخت حساب'}
          </button>
        </div>}
        {(forgotMode || resetMode) && <div style={{ display: 'flex', justifyContent: 'center', marginTop: '18px' }}>
          <button type="button" onClick={() => setMode('login')} style={{ border: 0, background: 'transparent', padding: '5px', color: '#8a6500', fontWeight: 800, cursor: 'pointer' }}>بازگشت به ورود</button>
        </div>}
        {!adminMode && <p style={{ margin: '20px 0 0', paddingTop: '14px', borderTop: '1px solid #eceff3', color: '#737d8e', fontSize: '11px', lineHeight: 1.8 }}>
          رمز عبور باید دست‌کم ۱۲ نویسه داشته باشد. لینک بازیابی فقط ۳۰ دقیقه اعتبار دارد و یک‌بار قابل استفاده است.
        </p>}
        {adminMode && adminAuthStep === 'password' && <p style={{ margin: '20px 0 0', paddingTop: '14px', borderTop: '1px solid #eceff3', color: '#737d8e', fontSize: '11px', lineHeight: 1.8 }}>ورود مدیر پس از رمز عبور، با کد یک‌بارمصرف برنامه Authenticator تکمیل می‌شود.</p>}
      </section>
    </div>
  )
}
export default function App() {
  const authEnabled = import.meta.env.PROD
  const adminLoginMode = window.location.pathname.replace(/\/+$/, '') === '/admin'
  const resetTokenFromUrl = new URLSearchParams(window.location.search).get('resetToken') || ''
  const [authUser, setAuthUser] = useState(null)
  const [analysisTurnstileToken, setAnalysisTurnstileToken] = useState('')
  const [authLoading, setAuthLoading] = useState(authEnabled)
  const [authMode, setAuthMode] = useState(() => resetTokenFromUrl ? 'reset' : adminLoginMode ? 'login' : 'register')
  const [resetToken] = useState(resetTokenFromUrl)
  const [authPanelOpen, setAuthPanelOpen] = useState(() => Boolean(resetTokenFromUrl) || adminLoginMode || ['/plan-analysis', '/projects'].includes(window.location.pathname.replace(/\/+$/, '') || '/'))
  const [authForm, setAuthForm] = useState({ email: '', password: '', totpCode: '' })
  const [adminAuthStep, setAdminAuthStep] = useState('password')
  const [totpSecret, setTotpSecret] = useState('')
  const [authMessage, setAuthMessage] = useState('')
  const [authBusy, setAuthBusy] = useState(false)
  const [userStorageReady, setUserStorageReady] = useState(!authEnabled)
  const [selected, setSelected] = useState(() => adminLoginMode ? 'پنل مدیریت' : getRouteSection(window.location.pathname))
  const navigationInitialized = useRef(false)
  const skipNextHistoryPush = useRef(false)
  const [assistantPrompt, setAssistantPrompt] = useState('')
  // Keep the app's top-level section in browser history so Android/browser Back
  // returns to the previous section instead of leaving the site.
  useEffect(() => {
    const currentState = window.history.state || {}
    if (!navigationInitialized.current) {
      window.history.replaceState({ ...currentState, mwAppNavigation: true, selected }, '', adminLoginMode && selected === 'پنل مدیریت' ? '/admin' : (SECTION_TO_ROUTE[selected] || '/'))
      navigationInitialized.current = true
      return
    }

    if (skipNextHistoryPush.current) {
      skipNextHistoryPush.current = false
      return
    }

    window.history.pushState({ ...currentState, mwAppNavigation: true, selected }, '', adminLoginMode && selected === 'پنل مدیریت' ? '/admin' : (SECTION_TO_ROUTE[selected] || '/'))
  }, [selected, adminLoginMode])

  useEffect(() => {
    function handleAppPopState(event) {
      skipNextHistoryPush.current = true
      setSelected(event.state?.mwAppNavigation && typeof event.state.selected === 'string'
        ? event.state.selected
        : getRouteSection(window.location.pathname))
      setMobileMenuOpen(false)
    }

    window.addEventListener('popstate', handleAppPopState)
    return () => window.removeEventListener('popstate', handleAppPopState)
  }, [])

  useEffect(() => {
    const privatePanel = Boolean(authUser || ['تحلیل هوشمند نقشه', 'مدیریت پروژه‌ها', 'پنل مدیریت'].includes(selected))
    let robots = document.querySelector('meta[name="robots"]')
    if (!robots) {
      robots = document.createElement('meta')
      robots.name = 'robots'
      document.head.appendChild(robots)
    }
    robots.content = privatePanel ? 'noindex,nofollow' : 'index,follow'
  }, [authUser, selected])

  useEffect(() => {
    const meta = ROUTE_META[selected] || ['مهندس وال‌پست | فروش و اجرای تخصصی وال‌پست', 'فروش و اجرای تخصصی وال‌پست؛ محاسبه، برآورد قیمت، خدمات مهندسی و بررسی نقشه‌های ساختمانی.']
    document.title = meta[0]
    let description = document.querySelector('meta[name="description"]')
    if (!description) {
      description = document.createElement('meta')
      description.name = 'description'
      document.head.appendChild(description)
    }
    description.content = meta[1]
    const socialTitle = document.querySelector('meta[property="og:title"]')
    if (socialTitle) socialTitle.content = meta[0]
    const socialDescription = document.querySelector('meta[property="og:description"]')
    if (socialDescription) socialDescription.content = meta[1]
    const twitterTitle = document.querySelector('meta[name="twitter:title"]')
    if (twitterTitle) twitterTitle.content = meta[0]
    const twitterDescription = document.querySelector('meta[name="twitter:description"]')
    if (twitterDescription) twitterDescription.content = meta[1]
    const socialUrl = document.querySelector('meta[property="og:url"]')
    if (socialUrl) socialUrl.content = window.location.origin + (SECTION_TO_ROUTE[selected] || '/')
    let canonical = document.querySelector('link[rel="canonical"]')
    if (canonical) canonical.href = window.location.origin + (SECTION_TO_ROUTE[selected] || '/')
  }, [selected])

  useEffect(() => {
    if (selected !== 'تحلیل هوشمند نقشه' || !authUser || !TURNSTILE_SITE_KEY) return undefined
    let disposed = false
    let widgetId = null
    let script = document.querySelector('script[data-mw-turnstile]')
    const renderWidget = () => {
      if (disposed || !window.turnstile || !document.getElementById('mw-account-turnstile') || widgetId !== null) return
      widgetId = window.turnstile.render('#mw-account-turnstile', {
        sitekey: TURNSTILE_SITE_KEY,
        theme: 'light',
        callback: (token) => setAnalysisTurnstileToken(token),
        'expired-callback': () => setAnalysisTurnstileToken(''),
        'error-callback': () => setAnalysisTurnstileToken(''),
      })
    }
    if (!script) {
      script = document.createElement('script')
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
      script.async = true
      script.defer = true
      script.dataset.mwTurnstile = 'true'
      script.addEventListener('load', renderWidget, { once: true })
      document.head.appendChild(script)
    } else if (window.turnstile) {
      renderWidget()
    } else {
      script.addEventListener('load', renderWidget, { once: true })
    }
    return () => {
      disposed = true
      if (widgetId !== null && window.turnstile) window.turnstile.remove(widgetId)
      setAnalysisTurnstileToken('')
    }
  }, [selected, authUser])

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [projects, setProjects] = useState(() => authEnabled ? [] : loadProjects())
  const [form, setForm] = useState(emptyForm)
  const [files, setFiles] = useState([])
  const [message, setMessage] = useState('')
  const [saving, setSaving] = useState(false)
  const [analyzingPlan, setAnalyzingPlan] = useState(false)
  const [analysisProjectId, setAnalysisProjectId] = useState('')
  const [analysisFileId, setAnalysisFileId] = useState('')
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
    if (!authEnabled) {
      setAuthLoading(false)
      return undefined
    }
    let cancelled = false
    fetch('/api/auth/me', { credentials: 'same-origin', cache: 'no-store' })
      .then(async (response) => {
        const data = await response.json().catch(() => ({}))
        if (!cancelled && response.ok && data.ok && data.user) {
          if (adminLoginMode && data.user.role !== 'admin') {
            fetch('/api/auth/logout', {
              method: 'POST',
              credentials: 'same-origin',
              headers: { 'Content-Type': 'application/json' },
              body: '{}',
            }).catch(() => {})
            setAuthMessage('ایمیل یا رمز عبور نادرست است')
            setAuthPanelOpen(true)
          } else {
            setAuthUser(data.user)
          }
        }
        if (!cancelled && !response.ok && response.status !== 401) {
          setAuthMessage(data.message || 'سرویس حساب کاربری پاسخ مناسبی نداد.')
        }
      })
      .catch(() => {
        if (!cancelled) setAuthMessage('اتصال به سرویس حساب کاربری برقرار نشد. وضعیت انتشار آخرین نسخه را بررسی کنید.')
      })
      .finally(() => {
        if (!cancelled) setAuthLoading(false)
      })
    return () => { cancelled = true }
  }, [authEnabled])

  useEffect(() => {
    if (!adminLoginMode) return
    setSelected('پنل مدیریت')
    if (authUser?.role === 'admin') {
      setAuthPanelOpen(false)
      if (window.location.pathname.replace(/\/+$/, '') !== '/admin') {
        window.history.replaceState({ ...(window.history.state || {}), mwAppNavigation: true, selected: 'پنل مدیریت' }, '', '/admin')
      }
    } else if (!authLoading) {
      setAuthPanelOpen(true)
    }
  }, [adminLoginMode, authUser?.role, authLoading])

  useEffect(() => {
    if (!authEnabled || authLoading || !authUser?.id) return
    let cancelled = false

    async function loadUserData() {
      try {
        const userProjectsKey = STORAGE_KEY + ':user:' + authUser.id
        let savedProjects = localStorage.getItem(userProjectsKey)
        if (savedProjects === null) {
          const legacyProjects = localStorage.getItem(STORAGE_KEY)
          if (legacyProjects !== null) {
            localStorage.setItem(userProjectsKey, legacyProjects)
            localStorage.removeItem(STORAGE_KEY)
            savedProjects = legacyProjects
          }
        }
        const localProjects = savedProjects ? JSON.parse(savedProjects) : []
        if (!cancelled) setProjects(localProjects)

        const userAnalysisKey = ANALYSIS_KEY + ':user:' + authUser.id
        let savedAnalysis = localStorage.getItem(userAnalysisKey)
        if (savedAnalysis === null) {
          const legacyAnalysis = localStorage.getItem(ANALYSIS_KEY)
          if (legacyAnalysis !== null) {
            localStorage.setItem(userAnalysisKey, legacyAnalysis)
            localStorage.removeItem(ANALYSIS_KEY)
            savedAnalysis = legacyAnalysis
          }
        }
        if (!cancelled) setAnalysisRecords(savedAnalysis ? JSON.parse(savedAnalysis) : {})

        // D1 stores project metadata; drawing blobs remain in the existing browser IndexedDB store.
        try {
          const response = await fetch('/api/projects', {
            credentials: 'same-origin',
            cache: 'no-store',
          })
          const data = await response.json().catch(() => ({}))
          if (!response.ok || !data.ok || !Array.isArray(data.projects)) {
            throw new Error(data.message || 'دریافت پروژه‌ها از پایگاه داده ناموفق بود.')
          }

          const localById = new Map(localProjects.map((project) => [project.id, project]))
          const cloudProjects = await Promise.all(data.projects.map(async (project) => {
            const localProject = localById.get(project.id)
            let attachments = []
            try {
              attachments = await getProjectAttachmentMetadata(project.id)
            } catch (error) {
              attachments = Array.isArray(localProject?.attachments) ? localProject.attachments : []
            }
            return {
              ...project,
              createdAt: localProject?.createdAt || project.createdAt || '',
              attachments,
            }
          }))

          const cloudIds = new Set(cloudProjects.map((project) => project.id))
          const localOnlyProjects = localProjects.filter((project) => !cloudIds.has(project.id))
          const notMigrated = []

          // Preserve and migrate existing local projects without deleting their browser copies.
          for (const project of localOnlyProjects) {
            try {
              const saveResponse = await fetch('/api/projects', {
                method: 'POST',
                credentials: 'same-origin',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  id: project.id,
                  name: project.name,
                  city: project.city,
                  buildingType: project.buildingType,
                  floors: project.floors,
                  notes: project.notes || '',
                }),
              })
              const saveData = await saveResponse.json().catch(() => ({}))
              if (!saveResponse.ok || !saveData.ok) throw new Error(saveData.message || 'همگام‌سازی پروژه انجام نشد.')
              cloudProjects.push(project)
            } catch (error) {
              notMigrated.push(project)
            }
          }

          if (!cancelled) setProjects([...cloudProjects, ...notMigrated])
        } catch (error) {
          if (!cancelled) setMessage('مشخصات پروژه‌ها از حافظه همین مرورگر بارگذاری شد؛ اتصال همگام‌سازی D1 در دسترس نیست.')
        }
      } catch (error) {
        if (!cancelled) {
          setProjects([])
          setAnalysisRecords({})
          setMessage('اطلاعات محلی قبلی بارگذاری نشد؛ نسخهٔ پشتیبان آن را نگه دار.')
        }
      } finally {
        if (!cancelled) setUserStorageReady(true)
      }
    }

    loadUserData()
    return () => { cancelled = true }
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
      setMessage('ذخیره اطلاعات بررسی نقشه ناموفق بود. فضای ذخیره مرورگر را بررسی کنید.')
    }
  }, [analysisRecords, authEnabled, authUser?.id, authLoading, userStorageReady])

  async function submitAuth(event) {
    event.preventDefault()
    if (authBusy) return
    const email = authForm.email.trim().toLowerCase()
    if ((authMode === 'register' || authMode === 'reset') && authForm.password.length < 12) {
      setAuthMessage('رمز عبور باید دست‌کم ۱۲ نویسه باشد.')
      return
    }

    setAuthBusy(true)
    setAuthMessage('')
    try {
      if (adminLoginMode && adminAuthStep !== 'password') {
        const response = await fetch('/api/auth/admin-totp/verify', {
          method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code: authForm.totpCode || '' }),
        })
        const data = await response.json().catch(() => ({}))
        if (!response.ok || !data.ok || !data.user || data.user.role !== 'admin') {
          if (String(data.message || '').includes('مهلت') || String(data.message || '').includes('کامل نیست')) {
            setAdminAuthStep('password')
            setTotpSecret('')
            setAuthForm((old) => ({ ...old, password: '', totpCode: '' }))
          }
          setAuthMessage(data.message || 'کد Authenticator تأیید نشد.')
          return
        }
        setUserStorageReady(false)
        setAuthUser(data.user)
        setAuthForm({ email: data.user.email, password: '', totpCode: '' })
        setAdminAuthStep('password')
        setTotpSecret('')
        setAuthPanelOpen(false)
        setSelected('پنل مدیریت')
        window.history.replaceState({ ...(window.history.state || {}), mwAppNavigation: true, selected: 'پنل مدیریت' }, '', '/admin')
        return
      }

      if (authMode === 'forgot') {
        const response = await fetch('/api/auth/password-reset/request', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email }),
        })
        const data = await response.json().catch(() => ({}))
        if (!response.ok || !data.ok) {
          setAuthMessage(data.message || 'ارسال درخواست بازیابی انجام نشد؛ دوباره تلاش کنید.')
          return
        }
        setAuthMessage(data.message || 'اگر این ایمیل در سایت حساب داشته باشد، لینک بازیابی ارسال می‌شود.')
        return
      }

      if (authMode === 'reset') {
        const response = await fetch('/api/auth/password-reset/confirm', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token: resetToken, password: authForm.password }),
        })
        const data = await response.json().catch(() => ({}))
        if (!response.ok || !data.ok) {
          setAuthMessage(data.message || 'تغییر رمز انجام نشد؛ لینک را دوباره بررسی کنید.')
          return
        }
        window.history.replaceState({}, '', adminLoginMode ? '/admin' : '/')
        setAuthMode('login')
        setAuthForm({ email, password: '', totpCode: '' })
        setAuthMessage(data.message || 'رمز عبور تغییر کرد. حالا با رمز جدید وارد شوید.')
        return
      }

      const response = await fetch(`/api/auth/${authMode === 'register' ? 'register' : 'login'}`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password: authForm.password, ...(adminLoginMode ? { adminOnly: true } : {}) }),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok || !data.ok) {
        setAuthMessage(data.message || 'درخواست انجام نشد؛ دوباره تلاش کنید.')
        return
      }
      if (adminLoginMode && (data.requiresTotp || data.requiresTotpSetup)) {
        setAdminAuthStep(data.requiresTotpSetup ? 'setup' : 'verify')
        setTotpSecret(data.totpSecret || '')
        setAuthForm((old) => ({ ...old, password: '', totpCode: '' }))
        setAuthMessage(data.message || 'کد برنامه Authenticator را وارد کنید.')
        return
      }
      if (!data.user) {
        setAuthMessage('ایمیل یا رمز عبور نادرست است')
        return
      }

      if (adminLoginMode && data.user.role !== 'admin') {
        await fetch('/api/auth/logout', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: '{}',
        }).catch(() => {})
        setAuthMessage('این حساب دسترسی مدیر ندارد. با حساب مدیر وارد شوید.')
        return
      }

      setUserStorageReady(false)
      setAuthUser(data.user)
      setAuthForm({ email, password: '', totpCode: '' })
      setAuthMessage('')
      setAuthPanelOpen(false)
      if (adminLoginMode && data.user.role === 'admin') {
        setSelected('پنل مدیریت')
        window.history.replaceState({ ...(window.history.state || {}), mwAppNavigation: true, selected: 'پنل مدیریت' }, '', '/admin')
      } else if (data.user.role === 'admin') setSelected('پنل مدیریت')
    } catch (error) {
      console.error('Authentication request failed:', error)
      setAuthMessage('ارتباط با سرور برقرار نشد. اتصال اینترنت و انتشار Cloudflare را بررسی کنید.')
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
    } catch {
      // Local logout continues even if the remote request is unavailable.
    }
    setAuthUser(null)
    setAuthForm({ email: '', password: '', totpCode: '' })
    setAuthMode('login')
    setAuthMessage('')
    setAdminAuthStep('password')
    setTotpSecret('')
    setAuthPanelOpen(Boolean(adminLoginMode || selected === 'پنل مدیریت'))
    setProjects([])
    setAnalysisRecords({})
    setUserStorageReady(false)
  }

  useEffect(() => {
    if (!authEnabled || authUser?.role !== 'admin' || authLoading) return undefined
    let lastActivity = Date.now()
    let lastPing = 0
    let expired = false
    const activityEvents = ['pointerdown', 'pointermove', 'mousemove', 'keydown', 'touchstart', 'scroll']
    const markActivity = () => { lastActivity = Date.now() }
    activityEvents.forEach((name) => window.addEventListener(name, markActivity, { passive: true }))
    const timer = window.setInterval(async () => {
      if (expired) return
      if (Date.now() - lastActivity >= 30 * 60 * 1000) {
        expired = true
        await fetch('/api/auth/logout', {
          method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: '{}',
        }).catch(() => {})
        window.location.replace('/admin')
        return
      }
      if (Date.now() - lastActivity < 90 * 1000 && Date.now() - lastPing >= 60 * 1000) {
        lastPing = Date.now()
        try {
          const response = await fetch('/api/auth/admin-activity', {
            method: 'POST', credentials: 'same-origin', cache: 'no-store',
            headers: { 'Content-Type': 'application/json' }, body: '{}',
          })
          if (!response.ok) {
            expired = true
            setAuthUser(null)
            setAuthPanelOpen(true)
            setAuthMessage('نشست مدیر به پایان رسیده است؛ دوباره وارد شوید.')
            window.location.replace('/admin')
          }
        } catch {
          // The server remains authoritative; a later request will revalidate the session.
        }
      }
    }, 15000)
    return () => {
      window.clearInterval(timer)
      activityEvents.forEach((name) => window.removeEventListener(name, markActivity))
    }
  }, [authEnabled, authUser?.role, authLoading])

  function updateField(event) {
    setForm({ ...form, [event.target.name]: event.target.value })
    setMessage('')
  }

  function navigateTo(section = null, options = {}) {
    if (section === 'دستیار هوشمند مهندسی' && typeof options.prompt === 'string') setAssistantPrompt(options.prompt)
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
        setMessage(`فرمت «${file.name}» پشتیبانی نمی‌شود. PDF، JPG، PNG یا WebP انتخاب کنید.`)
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
        setMessage('برای هر پروژه حداکثر ۱۰ فایل انتخاب کنید.')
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
      setMessage('نام پروژه و شهر را وارد کنید.')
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

      let projectSyncMessage = 'پروژه و فایل‌های انتخاب‌شده در همین مرورگر ذخیره شدند.'
      if (authEnabled && authUser?.id) {
        try {
          const response = await fetch('/api/projects', {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              id: project.id,
              name: project.name,
              city: project.city,
              buildingType: project.buildingType,
              floors: project.floors,
              notes: project.notes,
            }),
          })
          const data = await response.json().catch(() => ({}))
          if (!response.ok || !data.ok) throw new Error(data.message || 'ذخیره مشخصات پروژه ناموفق بود.')
          projectSyncMessage = 'مشخصات پروژه در فضای ابری حساب ذخیره شد؛ فایل‌های نقشه فعلاً فقط در حافظه همین مرورگر نگهداری می‌شوند.'
        } catch (error) {
          projectSyncMessage = 'نسخه محلی پروژه حفظ شد، اما همگام‌سازی فضای ابری در حال حاضر انجام نشد. لطفاً کمی بعد دوباره تلاش کنید.'
        }
      }

      setProjects((current) => [project, ...current])
      setForm(emptyForm)
      setFiles([])
      setMessage(projectSyncMessage)
    } catch (error) {
      setMessage('ذخیره فایل ناموفق بود. فضای مرورگر را بررسی کنید و دوباره تلاش کنید.')
    } finally {
      setSaving(false)
    }
  }



  async function deleteProject(project) {
    if (!window.confirm(`پروژه «${project.name}» و فایل‌های پیوست آن حذف شوند؟`)) return

    try {
      if (authEnabled && authUser?.id) {
        const response = await fetch('/api/projects?id=' + encodeURIComponent(project.id), {
          method: 'DELETE',
          credentials: 'same-origin',
        })
        const data = await response.json().catch(() => ({}))
        if (!response.ok || !data.ok) {
          throw new Error(data.message || 'حذف پروژه از پایگاه داده ابری انجام نشد.')
        }
      }
      await deleteProjectAttachments(project.id)
      setProjects((current) => current.filter((item) => item.id !== project.id))
      setMessage('پروژه و مشخصات ذخیره‌شده آن حذف شدند.')
    } catch (error) {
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
      setMessage('ابتدا یک فایل نقشه انتخاب کنید.')
      return
    }

    const worksheet = activeDimensionWorksheet
    const total = parseDimensionNumber(worksheet.total)
    const missingIndexes = worksheet.segments
      .map((segment, index) => segment.value.trim() === '' ? index : -1)
      .filter((index) => index !== -1)

    if (!Number.isFinite(total) || total <= 0) {
      setMessage('طول کلی را با عددی بزرگ‌تر از صفر وارد کنید.')
      return
    }

    if (missingIndexes.length !== 1) {
      setMessage('برای محاسبه، دقیقاً مقدار یکی از سه بخش را خالی بگذارید و دو مقدار دیگر را وارد کنید.')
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
          message: `تناقض: مجموع بخش‌های معلوم (${formatFaNumber(knownSum)}) با طول کلی (${formatFaNumber(total)}) سازگار نیست.`,
          updatedAt: stamp,
        },
      })
      setMessage('تناقض ابعادی ثبت شد؛ اعداد ورودی را بررسی کنید.')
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
        message: `مقدار محاسبه‌شده برای «${missingLabel}»: ${formatFaNumber(rounded)} سانتی‌متر.`,
        updatedAt: stamp,
      },
    })
    setMessage('بعد نامعلوم محاسبه و ذخیره شد؛ پیش از استفاده اجرایی آن را تأیید کن.')
  }

  async function analyzeSelectedPlan() {
    if (!currentAnalysisProject || !currentAnalysisFile || analyzingPlan) return
    if (!TURNSTILE_SITE_KEY || !analysisTurnstileToken) {
      setMessage('برای تحلیل خودکار، تأیید امنیتی لازم است. لطفاً تأیید را انجام دهید یا درخواست بررسی توسط مهندس را ثبت کنید.')
      return
    }

    trackSiteEvent('plan_submit')
    setAnalyzingPlan(true)
    setMessage('در حال ارسال نقشه برای تحلیل هوشمند؛ ممکن است کمی زمان ببرد...')
    try {
      const attachment = await getAttachment(currentAnalysisFile.id)
      if (!attachment?.blob) {
        setMessage('فایل نقشه در حافظه مرورگر پیدا نشد. دوباره آن را از بخش مدیریت پروژه‌ها بارگذاری کنید.')
        return
      }

      const bytes = new Uint8Array(await attachment.blob.arrayBuffer())
      let binary = ''
      const chunkSize = 0x8000
      for (let offset = 0; offset < bytes.length; offset += chunkSize) {
        binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize))
      }
      const base64 = btoa(binary)

      const response = await fetch('/api/analyze-plan', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(60000),
        body: JSON.stringify({
          turnstileToken: analysisTurnstileToken,
          fileName: currentAnalysisFile.name,
          fileType: currentAnalysisFile.type,
          base64,
          drawingType: activeAnalysisRecord.drawingType || 'نامشخص',
          notes: activeAnalysisRecord.notes || '',
          project: {
            name: currentAnalysisProject.name,
            city: currentAnalysisProject.city,
            buildingType: currentAnalysisProject.buildingType,
            floors: currentAnalysisProject.floors,
          },
        }),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok || !data.ok || !data.analysis) {
        setMessage(data.message || 'در حال حاضر تحلیل نقشه انجام نشد. لطفاً کمی بعد تلاش کنید.')
        return
      }

      const analysis = data.analysis
      const detectedEntities = (Array.isArray(analysis.entities) ? analysis.entities : []).map((entity, index) => ({
        id: `ai-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 6)}`,
        type: ['دیوار', 'ستون', 'بازشو (در یا پنجره)', 'اندازه یا خط اندازه', 'محور', 'فضای داخلی', 'سایر'].includes(entity.type) ? entity.type : 'سایر',
        label: String(entity.label || `عنصر ${index + 1}`).slice(0, 200),
        dimensions: String(entity.dimensions || '').slice(0, 300),
        status: 'نیازمند بررسی',
        notes: String(entity.notes || '').slice(0, 1000),
        source: 'تحلیل هوش مصنوعی',
      }))

      setAnalysisRecords((current) => ({
        ...current,
        [currentAnalysisFile.id]: {
          ...(current[currentAnalysisFile.id] || {}),
          projectId: currentAnalysisProject.id,
          fileName: currentAnalysisFile.name,
          drawingType: String(analysis.drawingType || currentAnalysisFile.drawingType || 'نامشخص').slice(0, 100),
          notes: current[currentAnalysisFile.id]?.notes ?? activeAnalysisRecord.notes ?? '',
          aiAnalysis: {
            summary: String(analysis.summary || '').slice(0, 5000),
            uncertainties: Array.isArray(analysis.uncertainties) ? analysis.uncertainties.map((item) => String(item).slice(0, 500)).slice(0, 30) : [],
            scaleOrUnits: String(analysis.scaleOrUnits || 'از روی فایل قطعی نیست').slice(0, 200),
            analyzedAt: new Date().toLocaleString('fa-IR'),
            model: data.model || 'مدل ارائه‌دهنده',
            wallpostRecommendations: Array.isArray(analysis.wallpostRecommendations)
              ? analysis.wallpostRecommendations.slice(0, 30).map((item) => ({
                  wallLabel: String(item.wallLabel || '').slice(0, 200),
                  lengthMeters: String(item.lengthMeters || '').slice(0, 40),
                  action: String(item.action || 'نیازمند بررسی مهندس').slice(0, 500),
                  reason: String(item.reason || '').slice(0, 1000),
                }))
              : [],
          },
          entities: [...(Array.isArray(current[currentAnalysisFile.id]?.entities) ? current[currentAnalysisFile.id].entities : []), ...detectedEntities],
          updatedAt: new Date().toLocaleString('fa-IR'),
        },
      }))
      setMessage(`تحلیل اولیه تمام شد: ${formatFaNumber(detectedEntities.length)} عنصر شناسایی‌شده به فهرست اضافه شد. همه موارد نیازمند بررسی مهندس هستند.`)
    } catch {
      setMessage('در حال حاضر ارتباط با سرویس تحلیل برقرار نشد. لطفاً کمی بعد دوباره تلاش کنید یا درخواست بررسی توسط مهندس را ثبت کنید.')
    } finally {
      setAnalyzingPlan(false)
    }
  }

  function saveAnalysisRecord() {
    if (!currentAnalysisProject) {
      setMessage('ابتدا یک پروژه انتخاب کنید.')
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
    setMessage('یک ردیف جدید اضافه شد. اطلاعات را از روی نقشه وارد و بررسی کنید.')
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
      setMessage('ابتدا پروژه و فایل نقشه را انتخاب کنید.')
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
  if (authEnabled && !authUser && authPanelOpen) {
    return <AuthScreen mode={authMode} setMode={(mode) => { setAuthMode(mode); setAuthMessage('') }} form={authForm} setForm={setAuthForm} message={authMessage} busy={authBusy} onSubmit={submitAuth} adminMode={adminLoginMode} adminAuthStep={adminAuthStep} totpSecret={totpSecret} onCancel={adminLoginMode ? null : () => { setAuthPanelOpen(false); if (selected === 'تحلیل هوشمند نقشه' || selected === 'مدیریت پروژه‌ها') navigateTo(null) }} />
  }

  if (!selected || selected === '__services__') {
    const openAccount = (nextSection) => {
      if (authEnabled && !authUser) {
        if (nextSection) navigateTo(nextSection)
        setAuthMode('login')
        setAuthPanelOpen(true)
        return
      }
      navigateTo(nextSection || 'مدیریت پروژه‌ها')
    }

    return (
      <Suspense fallback={<LazyFallback />}>
        <PublicWebsite
          onNavigate={navigateTo}
          onAccount={openAccount}
          userEmail={authUser?.email || ''}
        />
      </Suspense>
    )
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
            <span aria-hidden="true">▦</span> صفحه اصلی
          </button>
          <button type="button" className={`menu-item ${selected === 'دستیار هوشمند مهندسی' ? 'active' : ''}`} aria-current={selected === 'دستیار هوشمند مهندسی' ? 'page' : undefined} onClick={() => navigateTo('دستیار هوشمند مهندسی')}>
            <span aria-hidden="true">✦</span> دستیار هوشمند مهندسی
          </button>
          <button type="button" className={`menu-item ${selected === 'مدیریت پروژه‌ها' ? 'active' : ''}`} aria-current={selected === 'مدیریت پروژه‌ها' ? 'page' : undefined} onClick={() => navigateTo('مدیریت پروژه‌ها')}>
            <span aria-hidden="true">▤</span> پروژه‌های من
          </button>
          {authUser && (
            <button type="button" className={`menu-item ${selected === 'تحلیل هوشمند نقشه' ? 'active' : ''}`} aria-current={selected === 'تحلیل هوشمند نقشه' ? 'page' : undefined} onClick={() => navigateTo('تحلیل هوشمند نقشه')}>
              <span aria-hidden="true">⌕</span> تحلیل هوشمند نقشه
            </button>
          )}
          <button type="button" className={`menu-item ${selected === 'محاسبات وال‌پست' ? 'active' : ''}`} aria-current={selected === 'محاسبات وال‌پست' ? 'page' : undefined} onClick={() => navigateTo('محاسبات وال‌پست')}>
            <span aria-hidden="true">⌗</span> محاسبات وال‌پست
          </button>
          <button type="button" className={`menu-item ${selected === 'قوانین و ضوابط وال‌پست' ? 'active' : ''}`} aria-current={selected === 'قوانین و ضوابط وال‌پست' ? 'page' : undefined} onClick={() => navigateTo('قوانین و ضوابط وال‌پست')}>
            <span aria-hidden="true">§</span> قوانین و ضوابط وال‌پست
          </button>
          <button type="button" className={`menu-item ${selected === 'قیمت روز محصولات' ? 'active' : ''}`} aria-current={selected === 'قیمت روز محصولات' ? 'page' : undefined} onClick={() => navigateTo('قیمت روز محصولات')}>
            <span aria-hidden="true">٪</span> قیمت روز محصولات
          </button>
          <button type="button" className={`menu-item ${selected === 'محاسبه توسط مهندس' ? 'active' : ''}`} aria-current={selected === 'محاسبه توسط مهندس' ? 'page' : undefined} onClick={() => navigateTo('محاسبه توسط مهندس')}>
            <span aria-hidden="true">✉</span> محاسبه توسط مهندس
          </button>
          {authUser?.role === 'admin' && (
            <button type="button" className={`menu-item ${selected === 'پنل مدیریت' ? 'active' : ''}`} aria-current={selected === 'پنل مدیریت' ? 'page' : undefined} onClick={() => navigateTo('پنل مدیریت')}>
              <span aria-hidden="true">⌘</span> پنل مدیریت
            </button>
          )}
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
              <span>{authEnabled && authUser ? (authUser.role === 'admin' ? 'مدیر سامانه' : 'حساب کاربری مشتری دائمی') : 'محاسبه سریع بدون ثبت‌نام'}</span>
              {authEnabled && !authUser && <button type="button" onClick={() => { setAuthMode('register'); setAuthPanelOpen(true) }} style={{ marginTop: '5px', border: 0, background: 'transparent', padding: 0, color: '#7b5b00', cursor: 'pointer', fontSize: '12px' }}>ورود / ثبت‌نام مشتریان ثابت</button>}
              {authEnabled && authUser && <button type="button" onClick={logout} style={{ marginTop: '5px', border: 0, background: 'transparent', padding: 0, color: '#7b5b00', cursor: 'pointer', fontSize: '12px' }}>خروج از حساب</button>}
            </div>
          </div>
        </header>

        {selected === 'دستیار هوشمند مهندسی' && (
          <Suspense fallback={<LazyFallback />}><EngineeringAssistant onNavigate={navigateTo} initialPrompt={assistantPrompt} onPromptConsumed={() => setAssistantPrompt('')} /></Suspense>
        )}

        {selected === 'پنل مدیریت' && (
          authUser?.role === 'admin'
            ? <Suspense fallback={<LazyFallback />}><AdminDashboard /></Suspense>
            : <section className="work-panel"><h2>دسترسی مدیر لازم است</h2><p>این بخش فقط برای حسابی که نقش مدیر آن در D1 تأیید شده باشد قابل دسترسی است.</p></section>
        )}

        {!selected && (
          <>
            <section className="welcome">
              <div className="welcome-content">
                <span className="eyebrow">دستیار تخصصی ساختمان</span>
                <h2>به مهندس وال‌پست خوش آمدید</h2>
                <p>محاسبات وال‌پست، کاتالوگ محصولات، برآورد قیمت و ضوابط فنی را در یک محیط یکپارچه ببین.</p>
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

            <section className="homepage-pricing-block" aria-label="کاتالوگ و قیمت محصولات وال‌پست">
              <div className="homepage-pricing-intro">
                <span className="pricing-eyebrow">کاتالوگ فروش</span>
                <h2>محصولات وال‌پست و محاسبهٔ قیمت</h2>
                <p>ابعاد و وزن نظری محصولات را ببین و پس از تکمیل اتصال نرخ بازار، قیمت به‌روز هر محصول را دریافت کن.</p>
              </div>
              <Suspense fallback={<LazyFallback />}><ProductPricing /></Suspense>
            </section>

            <div className="section-heading">
              <div>
                <h2>ابزارهای نرم‌افزار</h2>
                <p>بخش موردنظر خود را انتخاب کنید.</p>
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

        {selected === 'مدیریت پروژه‌ها' && authEnabled && !authUser && (
          <section className="work-panel">
            <h2>بخش مشتریان دائمی</h2>
            <p>برای نگهداری پروژه‌ها و نقشه‌ها در بخش شخصی، وارد حساب شو یا ثبت‌نام کن. برای یک محاسبه معمولی نیازی به حساب نیست.</p>
            <button className="primary-button" type="button" onClick={() => { setAuthMode('register'); setAuthPanelOpen(true) }}>ورود / ثبت‌نام</button>
          </section>
        )}
        {selected === 'مدیریت پروژه‌ها' && authUser && (
          <section className="work-panel">
            <h2>ثبت پروژه و بارگذاری نقشه</h2>
            <p>اطلاعات ساختمان را وارد کنید و نقشه‌های PDF یا عکس را به پروژه پیوست کنید.</p>
            {authEnabled && <p className="form-message" role="note">مشخصات پروژه‌ها با حساب کاربری در D1 همگام می‌شود؛ فایل‌های نقشه فعلاً در حافظه مرورگر همین دستگاه (IndexedDB) نگهداری می‌شوند و هنوز فضای فایل ابری ندارند.</p>}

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

        {selected === 'تحلیل هوشمند نقشه' && authUser && (
          <section className="work-panel">
            <button className="close-button" onClick={() => setSelected(null)}>بازگشت به داشبورد ×</button>
            <h2>آماده‌سازی نقشه برای بررسی</h2>
            <p>
              پروژه و فایل نقشه را انتخاب کنید و نوع نقشه و یادداشت‌های مهندسی را ثبت کنید.
              اطلاعات این بخش در همین مرورگر ذخیره می‌شود.
            </p>

            {projects.length === 0 ? (
              <div>
                <p>هنوز پروژه‌ای ثبت نشده است. ابتدا یک پروژه بساز و نقشه را به آن پیوست کنید.</p>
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

                <div className="form-actions">
                  <button
                    className="secondary-button"
                    type="button"
                    disabled={!currentAnalysisFile}
                    onClick={() => openSavedFile(currentAnalysisFile)}
                  >
                    بازکردن نقشه انتخاب‌شده
                  </button>
                  {TURNSTILE_SITE_KEY ? (
                    <div id="mw-account-turnstile" aria-label="تأیید امنیتی" />
                  ) : (
                    <p className="form-message" role="note">تحلیل خودکار پس از تنظیم تأیید امنیتی فعال می‌شود؛ می‌توانید درخواست بررسی توسط مهندس را ثبت کنید.</p>
                  )}
                  <button
                    className="primary-button"
                    type="button"
                    disabled={!currentAnalysisFile || analyzingPlan || !analysisTurnstileToken}
                    onClick={analyzeSelectedPlan}
                  >
                    {analyzingPlan ? 'در حال تحلیل نقشه…' : 'تحلیل هوشمند نقشه'}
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

                <section className="dimension-tool" aria-labelledby="dimension-tool-title">
                  <h3 id="dimension-tool-title">محاسبهٔ یک بُعد نامعلوم از ابعاد معلوم</h3>
                  <p>
                    این ابزار طولِ باقی‌مانده را از رابطهٔ طول کلی = مجموع سه بخش محاسبه می‌کند.
                    دو بخش را وارد کنید و مقدار بخش سوم را خالی بگذارید. واحد همهٔ مقادیر سانتی‌متر است.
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
                            placeholder={index === 2 ? 'اگر نامعلوم است خالی بگذارید' : 'مثلاً ۱۸۰'}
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
                    این فهرست فعلاً برای ثبت دستی اطلاعات قابل مشاهده روی نقشه است. هر عنصر به‌صورت مستقل ذخیره می‌شود و می‌توانید وضعیت تأیید آن را مشخص کنید.
                    برای استخراج اولیه عناصر از دکمه «تحلیل هوشمند نقشه» استفاده کن؛ نتایج خودکار قطعی نیستند و باید بررسی شوند.
                  </p>

                  {activeAnalysisRecord.aiAnalysis && (
                    <aside className="saved-project" style={{ marginTop: '14px', borderRight: '4px solid #e6b422' }}>
                      <div className="saved-project-content" style={{ width: '100%' }}>
                        <h4 style={{ marginTop: 0 }}>خلاصه تحلیل هوشمند</h4>
                        <p style={{ lineHeight: 1.9 }}>{activeAnalysisRecord.aiAnalysis.summary || 'خلاصه‌ای ارائه نشده است.'}</p>
                        {Array.isArray(activeAnalysisRecord.aiAnalysis.wallpostRecommendations) && activeAnalysisRecord.aiAnalysis.wallpostRecommendations.length > 0 && (
                          <div style={{ marginTop: '14px' }}>
                            <h5 style={{ margin: '0 0 8px' }}>پیشنهادهای اولیه وال‌پست (نیازمند تأیید مهندس)</h5>
                            <div style={{ display: 'grid', gap: '8px' }}>
                              {activeAnalysisRecord.aiAnalysis.wallpostRecommendations.map((item, index) => (
                                <article key={index} style={{ padding: '10px 12px', border: '1px solid #e4e7ec', borderRadius: '10px', background: '#fff' }}>
                                  <strong>{item.wallLabel || `ناحیه ${index + 1}`}</strong>
                                  {item.lengthMeters && <span> — طول گزارش‌شده: {item.lengthMeters} متر</span>}
                                  <p style={{ margin: '6px 0', lineHeight: 1.8 }}>{item.action}</p>
                                  {item.reason && <small style={{ lineHeight: 1.8, color: '#687386' }}>{item.reason}</small>}
                                </article>
                              ))}
                            </div>
                          </div>
                        )}
                        <p style={{ marginBottom: '6px' }}>
                          <strong>مقیاس/واحد:</strong> {activeAnalysisRecord.aiAnalysis.scaleOrUnits || 'نامشخص'}
                        </p>
                        {activeAnalysisRecord.aiAnalysis.uncertainties?.length > 0 && (
                          <div>
                            <strong>موارد نیازمند بررسی:</strong>
                            <ul style={{ lineHeight: 1.9, paddingRight: '22px' }}>
                              {activeAnalysisRecord.aiAnalysis.uncertainties.map((item, index) => <li key={index}>{item}</li>)}
                            </ul>
                          </div>
                        )}
                        <small>زمان تحلیل: {activeAnalysisRecord.aiAnalysis.analyzedAt || 'نامشخص'} — نتایج اولیه‌اند و تأیید مهندس لازم است.</small>
                      </div>
                    </aside>
                  )}

                  <div className="form-actions">
                    <button className="primary-button" type="button" onClick={addPlanEntity} disabled={!currentAnalysisFile}>
                      + افزودن عنصر نقشه
                    </button>
                    <button className="secondary-button" type="button" onClick={exportAnalysisFileRecord} disabled={!currentAnalysisFile}>
                      خروجی پرونده تحلیل (JSON)
                    </button>
                  </div>

                  {activePlanEntities.length === 0 ? (
                    <p className="form-message">هنوز عنصری ثبت نشده است. برای شروع روی «افزودن عنصر نقشه» کلیک کنید.</p>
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
                    <strong>وضعیت فعلی:</strong> فایل انتخاب شده و می‌توانید اطلاعات اولیه‌اش را ثبت کنید.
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
            <Suspense fallback={<LazyFallback />}><QuickWallpostCalculator onOpenAccount={() => { setAuthMode('register'); setAuthPanelOpen(true) }} onEngineerRequest={() => navigateTo('محاسبه توسط مهندس')} onOpenProducts={() => navigateTo('قیمت روز محصولات')} /></Suspense>
          </>
        )}

        {selected === 'کنترل ضوابط' && (
          <section className="work-panel">
            <button className="close-button" onClick={() => setSelected(null)}>بازگشت به داشبورد ×</button>
            <h2>کنترل ضوابط</h2>
            <p>این بخش پس از تکمیل برآورد و جانمایی، برای کنترل ضوابط فنی و ثبت موارد نیازمند تأیید مهندس توسعه داده می‌شود.</p>
          </section>
        )}

        {selected === 'قوانین و ضوابط وال‌پست' && (
          <>
            <button className="close-button" onClick={() => setSelected(null)}>بازگشت به داشبورد ×</button>
            <Suspense fallback={<LazyFallback />}><WallpostRegulations /></Suspense>
          </>
        )}

        {selected === 'قیمت روز محصولات' && (
          <>
            <button className="close-button" onClick={() => setSelected(null)}>بازگشت به داشبورد ×</button>
            <ProductPricing />
          </>
        )}

        {selected === 'محاسبه توسط مهندس' && (
          <>
            <button className="close-button" onClick={() => setSelected(null)}>بازگشت به داشبورد ×</button>
            <Suspense fallback={<LazyFallback />}><EngineerRequest /></Suspense>
          </>
        )}

        <button type="button" className="mw-floating-assistant mw-app-floating-assistant" onClick={() => navigateTo('دستیار هوشمند مهندسی')} aria-label="بازکردن دستیار هوشمند">
          <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M20 11.5a7.5 7.5 0 0 1-8 7.5 8.5 8.5 0 0 1-3.5-.8L4 20l1.4-3.6A7.1 7.1 0 0 1 4 11.5 7.5 7.5 0 0 1 12 4a7.5 7.5 0 0 1 8 7.5Z"/><path d="M8 11h8M8 14h5"/></svg>
          <span>دستیار مهندسی</span>
        </button>
        <footer>
          <span>مهندس وال‌پست</span>
          <span>ابزار مهندسی برای طراحی دقیق‌تر ساختمان</span>
        </footer>
      </main>
    </div>
  )
}
