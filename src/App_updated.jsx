
import { useEffect, useState } from 'react'
import './App.css'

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

const modules = [
  { number: '01', icon: '▦', title: 'مدیریت پروژه‌ها', description: 'ثبت مشخصات و نگهداری نقشه‌های ساختمان' },
  { number: '02', icon: '⌘', title: 'تحلیل هوشمند نقشه', description: 'بررسی نقشه و شناسایی ابعاد ناقص' },
  { number: '03', icon: '▤', title: 'محاسبات وال‌پست', description: 'بررسی دیوارها و اجزای موردنیاز' },
  { number: '04', icon: '✓', title: 'کنترل ضوابط', description: 'بررسی اطلاعات و ضوابط فنی' },
]

export default function App() {
  const [selected, setSelected] = useState(null)
  const [projects, setProjects] = useState(loadProjects)
  const [form, setForm] = useState(emptyForm)
  const [files, setFiles] = useState([])
  const [message, setMessage] = useState('')
  const [saving, setSaving] = useState(false)
  const [analysisProjectId, setAnalysisProjectId] = useState('')
  const [analysisFileId, setAnalysisFileId] = useState('')
  const [analysisRecords, setAnalysisRecords] = useState(() => {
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

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(projects))
    } catch {
      setMessage('ذخیره اطلاعات پروژه ناموفق بود. فضای ذخیره مرورگر را بررسی کنید.')
    }
  }, [projects])

  useEffect(() => {
    try {
      localStorage.setItem(ANALYSIS_KEY, JSON.stringify(analysisRecords))
    } catch {
      setMessage('ذخیره اطلاعات بررسی نقشه ناموفق بود. فضای ذخیره مرورگر را بررسی کن.')
    }
  }, [analysisRecords])

  function updateField(event) {
    setForm({ ...form, [event.target.name]: event.target.value })
    setMessage('')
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

  return (
    <div className="app" dir="rtl">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-logo">و</div>
          <div>
            <h2>مهندس وال‌پست</h2>
            <span>دستیار هوشمند مهندسی</span>
          </div>
        </div>

        <div className="menu-label">منوی اصلی</div>
        <button className={`menu-item ${!selected ? 'active' : ''}`} onClick={() => setSelected(null)}>
          <span>▦</span> داشبورد
        </button>
        <button className="menu-item" onClick={() => setSelected('مدیریت پروژه‌ها')}>
          <span>▤</span> پروژه‌های من
        </button>
        <button className="menu-item" onClick={() => setSelected('تحلیل هوشمند نقشه')}>
          <span>⌘</span> تحلیل نقشه
        </button>
        <button className="menu-item" onClick={() => setSelected('محاسبات وال‌پست')}>
          <span>⌗</span> محاسبات وال‌پست
        </button>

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
              <strong>مهندس وال‌پست</strong>
              <span>مدیریت پروژه</span>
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

        {selected && selected !== 'مدیریت پروژه‌ها' && selected !== 'تحلیل هوشمند نقشه' && (
          <section className="work-panel">
            <button className="close-button" onClick={() => setSelected(null)}>بازگشت به داشبورد ×</button>
            <h2>{selected}</h2>
            <p>این بخش هنوز فعال نشده است. ابتدا زیرساخت پروژه‌ها و نگهداری نقشه‌ها را آماده می‌کنیم.</p>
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
