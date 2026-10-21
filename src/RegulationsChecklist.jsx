import { useEffect, useState } from 'react'

const STORAGE_KEY = 'mohandes-wallpost-regulations-checklist-v1'

function storageKeyForUser(userId) {
  return userId ? `${STORAGE_KEY}:user:${userId}` : STORAGE_KEY
}

const groups = [
  {
    title: 'مدارک و اطلاعات نقشه',
    items: [
      'آخرین نسخه نقشه معماری و سازه بررسی شده است.',
      'شماره طبقه، محورهای سازه و محل دیوار مشخص است.',
      'ابعاد کلی با اندازه‌های جزئی و مقیاس نقشه تطبیق داده شده است.',
      'ابعاد نامعلوم و موارد متناقض جداگانه علامت‌گذاری شده‌اند.',
    ],
  },
  {
    title: 'بررسی دیوار و بازشوها',
    items: [
      'طول، ارتفاع و ضخامت دیوار از روی مدارک معتبر ثبت شده است.',
      'محل و اندازه بازشوهای در و پنجره مشخص شده است.',
      'گوشه‌ها، تقاطع دیوارها و انتهای آزاد بررسی شده‌اند.',
      'نوع دیوار و شرایط تکیه‌گاهی آن مشخص شده است.',
    ],
  },
  {
    title: 'جزئیات اجرایی و ضوابط',
    items: [
      'جزئیات اتصال وادارها و اجزای وال‌پست به مرجع طراحی مربوطه ارجاع داده شده است.',
      'سازگاری جزئیات با شرایط واقعی پروژه و اجزای سازه بررسی شده است.',
      'ویرایش معتبر استاندارد ۲۸۰۰ و سایر ضوابط لازم برای پروژه توسط مهندس مسئول کنترل شده است.',
      'محاسبات و نقشه‌های اجرایی نهایی به تأیید فرد مسئول رسیده‌اند.',
    ],
  },
]

const initialState = () => ({ checks: {}, project: '', notes: '', updatedAt: '' })

function loadSaved(storageKey) {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || 'null')
    return saved && typeof saved === 'object' ? { ...initialState(), ...saved } : initialState()
  } catch {
    return initialState()
  }
}

export default function RegulationsChecklist({ userId = null }) {
  const storageKey = storageKeyForUser(userId)
  const [data, setData] = useState(() => loadSaved(storageKey))
  const [message, setMessage] = useState('')

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(data))
    } catch {
      setMessage('ذخیره خودکار در این مرورگر ممکن نشد؛ متن یادداشت‌ها را جداگانه نگه دار.')
    }
  }, [data, storageKey])

  const allItems = groups.flatMap((group) => group.items)
  const completed = allItems.filter((item) => data.checks[item]).length

  function toggle(item, checked) {
    setData((current) => ({
      ...current,
      checks: { ...current.checks, [item]: checked },
      updatedAt: new Date().toLocaleString('fa-IR'),
    }))
    setMessage('')
  }

  function downloadSummary() {
    const lines = [
      'چک‌لیست بررسی اولیه وال‌پست — مهندس وال‌پست',
      'پروژه: ' + (data.project.trim() || 'ثبت نشده'),
      'موارد علامت‌خورده: ' + completed + ' از ' + allItems.length,
      '',
    ]
    groups.forEach((group) => {
      lines.push(group.title)
      group.items.forEach((item) => lines.push((data.checks[item] ? '[x] ' : '[ ] ') + item))
      lines.push('')
    })
    lines.push('یادداشت مهندس:')
    lines.push(data.notes.trim() || 'یادداشتی ثبت نشده است.')
    lines.push('')
    lines.push('این چک‌لیست یادآور عمومی است؛ جایگزین متن رسمی ضوابط، محاسبات، نقشه اجرایی یا تأیید مهندس مسئول نیست.')
    const url = URL.createObjectURL(new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/plain;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'چک-لیست-بررسی-والپست.txt'
    link.click()
    URL.revokeObjectURL(url)
  }

  function clearChecklist() {
    setData(initialState())
    setMessage('چک‌لیست پاک شد.')
  }

  return (
    <section className="work-panel" aria-labelledby="regulations-title">
      <h2 id="regulations-title">کنترل ضوابط و چک‌لیست مهندسی</h2>
      <p style={{ margin: '10px 0 18px', color: 'var(--muted)', fontSize: 12, lineHeight: 2 }}>
        برای جلوگیری از فراموش شدن بررسی‌های مهم، موارد زیر را علامت بزن. این فهرست خلاصه آموزشی است و متن رسمی آیین‌نامه یا تأیید طراحی محسوب نمی‌شود.
      </p>

      <div className="scan-card">
        <label style={{ display: 'grid', gap: 7, fontSize: 12 }}>
          نام پروژه (اختیاری)
          <input value={data.project} onChange={(event) => setData((current) => ({ ...current, project: event.target.value }))} placeholder="مثلاً ساختمان مسکونی — طبقه دوم" />
        </label>
        <div style={{ marginTop: 16, display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', fontSize: 12 }}>
          <strong>پیشرفت بررسی: {completed} از {allItems.length}</strong>
          <span style={{ color: 'var(--muted)' }}>{Math.round((completed / allItems.length) * 100)}٪</span>
        </div>
        <div style={{ height: 8, background: '#e9ebef', borderRadius: 99, overflow: 'hidden', marginTop: 8 }}>
          <div style={{ width: ((completed / allItems.length) * 100) + '%', height: '100%', background: 'var(--yellow)', transition: 'width .2s' }} />
        </div>
      </div>

      {groups.map((group) => (
        <section className="dimension-tool" key={group.title} style={{ marginTop: 18 }}>
          <h3>{group.title}</h3>
          <div style={{ display: 'grid', gap: 12, marginTop: 14 }}>
            {group.items.map((item) => (
              <label key={item} style={{ display: 'flex', alignItems: 'flex-start', gap: 10, fontSize: 12, lineHeight: 1.9, cursor: 'pointer' }}>
                <input type="checkbox" checked={Boolean(data.checks[item])} onChange={(event) => toggle(item, event.target.checked)} style={{ marginTop: 5, accentColor: 'var(--yellow)', flexShrink: 0 }} />
                <span>{item}</span>
              </label>
            ))}
          </div>
        </section>
      ))}

      <label style={{ display: 'grid', gap: 8, marginTop: 20, fontSize: 12 }}>
        یادداشت‌ها، موارد مبهم یا ارجاع به نقشه
        <textarea rows="5" value={data.notes} onChange={(event) => setData((current) => ({ ...current, notes: event.target.value, updatedAt: new Date().toLocaleString('fa-IR') }))} placeholder="شماره نقشه، بند ضابطه‌ای که باید بررسی شود، اختلاف اندازه‌ها یا پرسش برای مهندس مسئول..." />
      </label>

      <div className="form-actions" style={{ marginTop: 16 }}>
        <button className="primary-button" type="button" onClick={downloadSummary}>دانلود چک‌لیست</button>
        <button className="secondary-button" type="button" onClick={clearChecklist}>پاک کردن چک‌لیست</button>
      </div>
      {data.updatedAt && <p className="form-message" role="status">آخرین تغییر: {data.updatedAt}. اطلاعات در همین مرورگر ذخیره می‌شود.</p>}
      {message && <p className="form-message" role="status">{message}</p>}
      <p className="form-message" role="note" style={{ marginTop: 14 }}>
        مهم: تیک زدن موارد فقط وضعیت پیگیری شما را ثبت می‌کند و به معنی رعایت قطعی ضوابط یا تأیید فنی نیست. نسخه معتبر استاندارد ۲۸۰۰، نقشه‌های پروژه و نظر مهندس مسئول ملاک نهایی‌اند.
      </p>
    </section>
  )
}
