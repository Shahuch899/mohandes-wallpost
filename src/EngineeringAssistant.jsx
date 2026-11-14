import { useEffect, useRef, useState } from 'react'
import './EngineeringAssistant.css'

const QUICK_PROMPTS = [
  'برای محاسبه وال‌پست از روی نقشه، چه ورودی‌هایی لازم است و چه چیزهایی باید دستی کنترل شوند؟',
  'تفاوت وادار H، وادار U و ناودانی منقطع را همراه با کاربرد و محدودیت توضیح دهید.',
  'یک پیش‌فاکتور وال‌پست را با ردیف جداگانه ضدزنگ و مالیات چگونه کنترل کنم؟',
  'برای این مسئله فنی، بند معتبر استاندارد و ویرایش آن را فقط در صورت اطمینان مشخص کنید.',
]

const MODULES = [
  { label: 'محاسبه وال‌پست', section: 'محاسبات وال‌پست' },
  { label: 'قیمت محصولات', section: 'قیمت روز محصولات' },
  { label: 'ضوابط و مقررات', section: 'قوانین و ضوابط وال‌پست' },
  { label: 'درخواست بررسی مهندس', section: 'محاسبه توسط مهندس' },
]

function makeMessage(role, content, extra = {}) {
  return { id: `${Date.now()}-${Math.random().toString(36).slice(2)}`, role, content, ...extra }
}

function browserSpeechRecognition() {
  if (typeof window === 'undefined') return null
  return window.SpeechRecognition || window.webkitSpeechRecognition || null
}

export default function EngineeringAssistant({ onNavigate, initialPrompt = '', onPromptConsumed }) {
  const [messages, setMessages] = useState([
    makeMessage('assistant', 'سلام! من دستیار هوشمند مهندس وال‌پست هستم. می‌توانید پرسش فنی مطرح کنید، تصویر نقشه ارسال کنید، قیمت محصولات را بررسی کنید یا از من بخواهید به بخش مناسب سایت راهنمایی کنم.\n\nپاسخ‌های فنی و تحلیل تصویر مقدماتی‌اند و جایگزین بررسی نقشه و تأیید مهندس مسئول نیستند.'),
  ])
  const [input, setInput] = useState('')
  const [pendingImage, setPendingImage] = useState(null)
  const [busy, setBusy] = useState(false)
  const [listening, setListening] = useState(false)
  const [notice, setNotice] = useState('')
  const [noticeType, setNoticeType] = useState('info')
  const recognitionRef = useRef(null)
  const fileInputRef = useRef(null)
  const messagesEndRef = useRef(null)
  const inputRef = useRef(null)
  const lastInitialPromptRef = useRef('')

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages, busy])

  useEffect(() => () => {
    try { recognitionRef.current?.stop() } catch { /* Ignore browser cleanup errors. */ }
  }, [])

  function showNotice(message, type = 'info') {
    setNotice(message)
    setNoticeType(type)
  }

  function handleImageSelection(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (!['image/jpeg', 'image/png', 'application/pdf'].includes(file.type)) {
      showNotice('فقط فایل JPG، PNG یا PDF پذیرفته می‌شود.', 'error')
      return
    }
    if (file.size > 10 * 1024 * 1024) {
      showNotice('حجم فایل باید حداکثر ۱۰ مگابایت باشد.', 'error')
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        showNotice('خواندن تصویر ناموفق بود؛ دوباره تلاش کنید.', 'error')
        return
      }
      setPendingImage({ name: file.name, mimeType: file.type, dataUrl: reader.result })
      showNotice('فایل آماده ارسال است. پرسش خود را بنویسید یا مستقیم ارسال کنید.', 'success')
    }
    reader.onerror = () => showNotice('خواندن تصویر ناموفق بود؛ دوباره تلاش کنید.', 'error')
    reader.readAsDataURL(file)
  }

  async function sendMessage(event, promptOverride = '') {
    event?.preventDefault?.()
    const content = String(promptOverride || input).trim()
    if ((!content && !pendingImage) || busy) return
    const userMessage = makeMessage('user', content || 'لطفاً این تصویر را از دید مهندسی ساختمان و وال‌پست بررسی مقدماتی کن.', {
      imagePreview: pendingImage?.mimeType?.startsWith('image/') ? pendingImage.dataUrl : '',
      imageName: pendingImage?.name || '',
    })
    const nextMessages = [...messages, userMessage]
    setMessages(nextMessages)
    setInput('')
    const image = pendingImage
    setPendingImage(null)
    setBusy(true)
    showNotice('در حال پاسخ…', 'info')

    try {
      const response = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          messages: nextMessages
            .filter((message) => message.role === 'user' || message.role === 'assistant')
            .slice(-10)
            .map(({ role, content: text }) => ({ role, content: text })),
          file: image ? { mimeType: image.mimeType, dataBase64: image.dataUrl.slice(image.dataUrl.indexOf(',') + 1) } : null,
        }),
      })
      let data
      try { data = await response.json() } catch { data = null }
      if (!response.ok || data?.ok !== true || typeof data.answer !== 'string') {
        throw new Error(data?.message || 'سرویس دستیار پاسخ مناسبی نداد. کمی بعد دوباره تلاش کنید.')
      }
      setMessages((current) => [...current, makeMessage('assistant', data.answer, {
        suggestedAction: data.suggestedAction || null,
      })])
      showNotice('پاسخ آماده شد. برای محاسبه نهایی، اطلاعات نقشه را با مهندس مسئول کنترل کنید.', 'success')
    } catch (error) {
      const message = error?.message || 'ارتباط با دستیار برقرار نشد.'
      setMessages((current) => [...current, makeMessage('assistant', `متأسفانه پاسخ دریافت نشد: ${message}\n\nمی‌توانید دوباره تلاش کنید یا از یکی از بخش‌های موجود سایت استفاده کنید.`)])
      showNotice(message, 'error')
    } finally {
      setBusy(false)
      inputRef.current?.focus()
    }
  }

  useEffect(() => {
    if (!initialPrompt) {
      lastInitialPromptRef.current = ''
      return
    }
    if (initialPrompt !== lastInitialPromptRef.current) {
      lastInitialPromptRef.current = initialPrompt
      sendMessage(null, initialPrompt)
      onPromptConsumed?.()
    }
  }, [initialPrompt])

  function toggleVoiceInput() {
    if (listening) {
      try { recognitionRef.current?.stop() } catch { /* Ignore stop errors. */ }
      setListening(false)
      return
    }
    const Recognition = browserSpeechRecognition()
    if (!Recognition) {
      showNotice('تشخیص گفتار در این مرورگر پشتیبانی نمی‌شود. از تایپ پیام استفاده کن.', 'error')
      return
    }
    try {
      const recognition = new Recognition()
      recognition.lang = 'fa-IR'
      recognition.interimResults = true
      recognition.continuous = false
      recognition.onresult = (event) => {
        let transcript = ''
        for (let index = event.resultIndex; index < event.results.length; index += 1) {
          transcript += event.results[index][0]?.transcript || ''
        }
        if (transcript) setInput((current) => current ? `${current} ${transcript}` : transcript)
      }
      recognition.onerror = () => {
        setListening(false)
        showNotice('دریافت صدا انجام نشد. اجازه میکروفون را بررسی کنید یا پیام را تایپ کنید.', 'error')
      }
      recognition.onend = () => setListening(false)
      recognitionRef.current = recognition
      recognition.start()
      setListening(true)
      showNotice('در حال شنیدن صدای تو…', 'info')
    } catch {
      setListening(false)
      showNotice('شروع میکروفون ممکن نشد. از تایپ پیام استفاده کن.', 'error')
    }
  }

  function speakMessage(text) {
    if (typeof window === 'undefined' || !window.speechSynthesis || typeof window.SpeechSynthesisUtterance !== 'function') {
      showNotice('پخش صوتی در این مرورگر پشتیبانی نمی‌شود.', 'error')
      return
    }
    window.speechSynthesis.cancel()
    const utterance = new window.SpeechSynthesisUtterance(text)
    utterance.lang = 'fa-IR'
    utterance.rate = 0.95
    window.speechSynthesis.speak(utterance)
  }

  function clearConversation() {
    if (busy) return
    setMessages([makeMessage('assistant', 'گفتگوی تازه شروع شد. چه کمکی از دستم برمی‌آید؟')])
    setInput('')
    setPendingImage(null)
    showNotice('این گفتگو فقط در حافظه همین صفحه بود و پاک شد.', 'info')
  }

  return (
    <section className="mw-assistant-page" dir="rtl" aria-label="دستیار هوشمند مهندسی">
      <header className="mw-assistant-header">
        <div className="mw-assistant-heading">
          <span className="mw-assistant-mark" aria-hidden="true">و</span>
          <div>
            <span className="mw-assistant-eyebrow">ENGINEERING AI · WALLPOST</span>
            <h2>دستیار هوشمند مهندسی وال‌پست</h2>
            <p>گفتگو، تحلیل مقدماتی تصویر، راهنمای فنی و دسترسی یکپارچه به ابزارهای سایت</p>
          </div>
        </div>
        <button type="button" className="mw-assistant-clear" onClick={clearConversation} disabled={busy}>گفتگوی تازه</button>
      </header>

      <div className="mw-assistant-layout">
        <main className="mw-assistant-chat">
          <div className="mw-assistant-message-list" aria-live="polite" aria-label="پیام‌های گفتگو">
            {messages.map((message) => (
              <article className={`mw-chat-message ${message.role === 'user' ? 'is-user' : 'is-assistant'}`} key={message.id}>
                <div className="mw-chat-avatar" aria-hidden="true">{message.role === 'user' ? 'شما' : 'AI'}</div>
                <div className="mw-chat-bubble">
                  <div className="mw-chat-speaker">{message.role === 'user' ? 'پیام شما' : 'دستیار مهندسی'}</div>
                  {message.imagePreview && <img className="mw-chat-image" src={message.imagePreview} alt={message.imageName || 'تصویر پیوست‌شده'} />}
                  {message.imageName && !message.imagePreview && <div className="mw-chat-file-attachment">📄 {message.imageName}</div>}
                  <p>{message.content}</p>
                  {message.suggestedAction?.section && (
                    <div className="mw-chat-suggested-action">
                      <span>{message.suggestedAction.reason || 'برای ادامه از این بخش استفاده کن.'}</span>
                      <button type="button" onClick={() => onNavigate?.(message.suggestedAction.section)}>
                        رفتن به {message.suggestedAction.section} ←
                      </button>
                    </div>
                  )}
                  {message.role === 'assistant' && (
                    <button type="button" className="mw-chat-speak" onClick={() => speakMessage(message.content)} aria-label="خواندن پاسخ با صدا">🔊 خواندن پاسخ</button>
                  )}
                </div>
              </article>
            ))}
            {busy && <div className="mw-assistant-thinking" role="status"><span /> دستیار در حال فکر کردن است…</div>}
            <div ref={messagesEndRef} />
          </div>

          {notice && <p className={`mw-assistant-notice is-${noticeType}`} role="status">{notice}</p>}

          {pendingImage && (
            <div className="mw-assistant-pending-image">
              {pendingImage.mimeType.startsWith('image/') ? <img src={pendingImage.dataUrl} alt="پیش‌نمایش تصویر انتخاب‌شده" /> : <span>📄 PDF</span>}
              <span>{pendingImage.name}</span>
              <button type="button" onClick={() => setPendingImage(null)} aria-label="حذف تصویر">×</button>
            </div>
          )}

          <form className="mw-assistant-composer" onSubmit={sendMessage}>
            <textarea
              ref={inputRef}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault()
                  sendMessage()
                }
              }}
              rows={3}
              maxLength={3500}
              placeholder="پرسش خود را بنویس… مثلاً برای دیوار ۱۵ سانتی‌متری چه اطلاعاتی لازم است؟"
              aria-label="متن پیام"
              disabled={busy}
            />
            <div className="mw-assistant-composer-actions">
              <div>
                <input ref={fileInputRef} className="mw-assistant-file-input" type="file" accept="image/png,image/jpeg,application/pdf,.pdf" onChange={handleImageSelection} />
                <button type="button" className="mw-assistant-tool-button" onClick={() => fileInputRef.current?.click()} disabled={busy}>＋ تصویر نقشه</button>
                <button type="button" className={`mw-assistant-tool-button ${listening ? 'is-listening' : ''}`} onClick={toggleVoiceInput} disabled={busy}>{listening ? '■ توقف شنیدن' : '🎙 گفتار فارسی'}</button>
              </div>
              <button type="submit" className="mw-assistant-send" disabled={busy || (!input.trim() && !pendingImage)}>{busy ? 'در حال ارسال…' : 'ارسال پیام ←'}</button>
            </div>
          </form>
          <p className="mw-assistant-privacy">گفتگو و تصاویر در این نسخه در پایگاه داده ذخیره نمی‌شوند؛ برای ارسال تصویر فقط از فایل‌های غیرمحرمانه استفاده کن.</p>
        </main>

        <aside className="mw-assistant-sidebar">
          <section className="mw-assistant-side-card">
            <h3>شروع سریع</h3>
            <p>یکی از موضوعات زیر را انتخاب کنید تا گفتگو شروع شود.</p>
            {QUICK_PROMPTS.map((prompt) => (
              <button type="button" className="mw-assistant-prompt" key={prompt} onClick={() => sendMessage(null, prompt)}>{prompt}</button>
            ))}
          </section>
          <section className="mw-assistant-side-card">
            <h3>ابزارهای مهندسی سایت</h3>
            <p>دستیار می‌تواند شما را به ابزارهای واقعی سایت هدایت کند.</p>
            <div className="mw-assistant-module-list">
              {MODULES.map((module) => (
                <button type="button" key={module.section} onClick={() => onNavigate?.(module.section)}>
                  <span>↗</span>{module.label}
                </button>
              ))}
            </div>
          </section>
          <section className="mw-assistant-warning">
            <strong>یادآوری مهندسی</strong>
            <p>پیشنهادهای هوش مصنوعی، تشخیص تصویر و قواعد مالک، تأیید نهایی نقشه یا انطباق با استاندارد ۲۸۰۰ نیستند. تصمیم نهایی باید توسط مهندس مسئول انجام شود.</p>
          </section>
        </aside>
      </div>
    </section>
  )
}
