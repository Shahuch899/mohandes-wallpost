import { useEffect, useState } from 'react'
import './PublicWebsite.css'

const faNumber = new Intl.NumberFormat('fa-IR')
const faDigits = (value) => String(value ?? '').replace(/[0-9]/g, (digit) => '۰۱۲۳۴۵۶۷۸۹'[Number(digit)])
const faMoney = (value) => Number.isFinite(Number(value)) ? faNumber.format(Math.round(Number(value))) + ' تومان' : '—'

function LineIcon({ name }) {
  const common = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round' }
  const paths = {
    calculator: <><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M8 7h8M8 11h2m4 0h2M8 15h2m4 0h2M8 18h2m4 0h2" /></>,
    spark: <><path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z" /><path d="m19 15 .9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15Z" /></>,
    plan: <><path d="M4 4h16v16H4z" /><path d="M8 4v6h8V4M8 20v-6h8v6M4 10h4m8 4h4" /></>,
    tag: <><path d="M20 13 13 20 3 10V4h6l11 9Z" /><circle cx="7.5" cy="7.5" r="1" /></>,
    engineer: <><circle cx="12" cy="8" r="3.2" /><path d="M5 20c.5-3.5 3-5.5 7-5.5s6.5 2 7 5.5M18 4l1 2 2 .5-2 1-1 2-1-2-2-1 2-.5 1-2Z" /></>,
    book: <><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 1 4 17.5v-12Z" /><path d="M4 16.5A2.5 2.5 0 0 1 6.5 14H20M8 7h8M8 10h6" /></>,
    arrow: <><path d="M5 12h14M13 6l6 6-6 6" /></>,
    chat: <><path d="M20 11.5a7.5 7.5 0 0 1-8 7.5 8.5 8.5 0 0 1-3.5-.8L4 20l1.4-3.6A7.1 7.1 0 0 1 4 11.5 7.5 7.5 0 0 1 12 4a7.5 7.5 0 0 1 8 7.5Z" /><path d="M8 11h8M8 14h5" /></>,
    menu: <><path d="M4 7h16M4 12h16M4 17h16" /></>,
    close: <><path d="m6 6 12 12M18 6 6 18" /></>,
    phone: <><path d="M7 3h3l2 5-2 1.5a14 14 0 0 0 4.5 4.5L16 12l5 2v3c0 1.1-.9 2-2 2C10 19 5 14 5 5c0-1.1.9-2 2-2Z" /></>,
    location: <><path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z" /><circle cx="12" cy="10" r="2.2" /></>,
  }
  return <svg viewBox="0 0 24 24" aria-hidden="true" {...common}>{paths[name] || paths.spark}</svg>
}

const services = [
  { icon: 'calculator', title: 'محاسبهٔ وال‌پست', description: 'محاسبهٔ اجزا، تعداد و برآورد اولیهٔ اقلام موردنیاز.', target: 'محاسبات وال‌پست', action: 'شروع محاسبه' },
  { icon: 'spark', title: 'دستیار هوش مصنوعی', description: 'پرسش فنی، راهنمایی مرحله‌به‌مرحله و گفتگو به زبان فارسی.', target: 'دستیار هوشمند مهندسی', action: 'گفتگو با دستیار' },
  { icon: 'plan', title: 'تحلیل هوشمند نقشه', description: 'ثبت نقشه و آماده‌سازی آن برای تحلیل و بررسی مهندسی.', target: 'تحلیل هوشمند نقشه', action: 'ورود به تحلیل نقشه' },
  { icon: 'tag', title: 'قیمت روز محصولات', description: 'مشاهدهٔ قیمت‌های ثبت‌شده و ساخت پیش‌فاکتور محصولات.', target: 'قیمت روز محصولات', action: 'مشاهدهٔ قیمت‌ها' },
  { icon: 'engineer', title: 'درخواست بررسی توسط مهندس', description: 'ارسال اطلاعات پروژه برای بررسی و برآورد توسط کارشناس.', target: 'محاسبه توسط مهندس', action: 'ثبت درخواست' },
  { icon: 'book', title: 'قوانین و ضوابط', description: 'دسترسی به منابع و نکات فنی مرتبط با وال‌پست.', target: 'قوانین و ضوابط وال‌پست', action: 'مطالعهٔ ضوابط' },
]

const questions = [
  'برای دیوار ۳ متری چند وال‌پست لازم است؟',
  'تفاوت وادار میانی H و انتهایی U چیست؟',
  'برای محاسبهٔ وال‌پست چه اطلاعاتی لازم دارم؟',
]

const faqs = [
  ['برای محاسبهٔ وال‌پست چه اطلاعاتی لازم است؟', 'ابعاد و طول دیوارها، ارتفاع طبقه، ضخامت دیوار و محل ستون‌ها یا بازشوها به برآورد دقیق‌تر کمک می‌کند. هرجا اطلاعات کافی نباشد، نتیجه باید توسط مهندس بررسی شود.'],
  ['آیا برای یک محاسبه باید ثبت‌نام کنم؟', 'خیر؛ برای استفاده از محاسبهٔ سریع می‌توانی بدون ساخت حساب شروع کنی. حساب کاربری برای نگهداری پروژه‌ها و استفادهٔ مکرر در نظر گرفته شده است.'],
  ['آیا می‌توانم نقشهٔ PDF یا تصویر ارسال کنم؟', 'بله؛ در بخش مدیریت پروژه‌ها می‌توانی نقشه را بارگذاری کنی. دسترسی به پرونده‌ها و تحلیل نقشه از مسیرهای فعلی سایت انجام می‌شود.'],
  ['قیمت محصولات هر چند وقت به‌روزرسانی می‌شود؟', 'تاریخ آخرین به‌روزرسانی کنار جدول قیمت نمایش داده می‌شود. قیمت‌ها بر اساس دادهٔ موجود سامانه‌اند و پیش از سفارش باید تأیید شوند.'],
  ['آیا نتیجهٔ دستیار هوش مصنوعی تأیید نهایی مهندسی است؟', 'خیر؛ پاسخ‌ها و تحلیل‌های هوش مصنوعی راهنمای اولیه‌اند و جایگزین کنترل نقشه، ضوابط و تأیید مهندس مسئول نیستند.'],
  ['چطور درخواست بررسی توسط مهندس ثبت کنم؟', 'از کارت «درخواست بررسی توسط مهندس» وارد بخش مربوط شو و اطلاعات و فایل‌های موردنیاز پروژه را ثبت کن.'],
]

export default function PublicWebsite({ onNavigate, onAccount, userEmail }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [openFaq, setOpenFaq] = useState(-1)
  const [products, setProducts] = useState([])
  const [updatedAt, setUpdatedAt] = useState('')
  const [priceState, setPriceState] = useState('loading')

  useEffect(() => {
    let active = true
    fetch('/api/products', { signal: AbortSignal.timeout(10000) })
      .then(async (response) => {
        const data = await response.json().catch(() => ({}))
        if (!response.ok || !data.ok || !Array.isArray(data.products)) throw new Error('قیمت‌ها در دسترس نیستند')
        if (!active) return
        const available = data.products.filter((item) => Number.isFinite(item.priceToman)).slice(0, 6)
        setProducts(available)
        setUpdatedAt(typeof data.updatedAt === 'string' ? data.updatedAt : '')
        setPriceState(available.length ? 'ready' : 'empty')
      })
      .catch(() => { if (active) setPriceState('error') })
    return () => { active = false }
  }, [])

  function goTo(target) {
    setMenuOpen(false)
    onNavigate(target)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function goToAnchor(id) {
    setMenuOpen(false)
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  function openAnalysis() {
    if (!userEmail) onAccount()
    else goTo('تحلیل هوشمند نقشه')
  }

  return (
    <div className="mw-public-site mw-home-redesign" dir="rtl" lang="fa">
      <a className="mw-skip-link" href="#mw-main">رفتن به محتوای اصلی</a>

      <header className="mw-site-header mw-home-header">
        <a className="mw-brand" href="#mw-main" aria-label="مهندس وال‌پست، صفحهٔ اصلی">
          <span className="mw-brand-mark" aria-hidden="true">و</span>
          <span className="mw-brand-name"><strong>مهندس وال‌پست</strong><small>فروش و اجرای تخصصی وال‌پست</small></span>
        </a>
        <button className="mw-mobile-menu" type="button" aria-label={menuOpen ? 'بستن منو' : 'بازکردن منو'} aria-expanded={menuOpen} aria-controls="mw-primary-nav" onClick={() => setMenuOpen((value) => !value)}>
          <LineIcon name={menuOpen ? 'close' : 'menu'} />
        </button>
        <nav id="mw-primary-nav" className={menuOpen ? 'mw-home-nav is-open' : 'mw-home-nav'} aria-label="منوی اصلی">
          <button type="button" onClick={() => goTo('محاسبات وال‌پست')}>محاسبه</button>
          <button type="button" onClick={() => goTo('قیمت روز محصولات')}>قیمت‌ها</button>
          <button type="button" onClick={() => goTo('دستیار هوشمند مهندسی')}>دستیار هوشمند</button>
          <button type="button" onClick={openAnalysis}>تحلیل نقشه</button>
          <button type="button" onClick={() => goTo('قوانین و ضوابط وال‌پست')}>ضوابط</button>
          <button type="button" onClick={() => goToAnchor('mw-contact')}>تماس</button>
        </nav>
        <button type="button" className="mw-home-account" onClick={onAccount}>{userEmail ? 'حساب من' : 'ورود مشتریان'}</button>
      </header>

      <main id="mw-main" className="mw-home-main">
        <section className="mw-home-hero" aria-labelledby="mw-home-title">
          <div className="mw-home-hero-copy">
            <span className="mw-home-kicker">سامانهٔ تخصصی وال‌پست</span>
            <h1 id="mw-home-title">مهندس وال‌پست</h1>
            <p>محاسبه، قیمت روز و مشاورهٔ مهندسی وال‌پست در چند دقیقه</p>
            <div className="mw-home-actions">
              <button type="button" className="mw-home-primary" onClick={() => goTo('محاسبات وال‌پست')}>شروع محاسبه</button>
              <button type="button" className="mw-home-secondary" onClick={() => goTo('دستیار هوشمند مهندسی')}><LineIcon name="chat" /> گفتگو با دستیار</button>
            </div>
            <div className="mw-home-hero-note"><span aria-hidden="true">✓</span> شروع محاسبهٔ سریع بدون نیاز به ثبت‌نام</div>
          </div>
          <div className="mw-home-hero-visual" role="img" aria-label="طرح شماتیک وادار وال‌پست و اتصالات آن">
            <span className="mw-visual-label">جزئیات شماتیک وال‌پست</span>
            <svg viewBox="0 0 520 360" aria-hidden="true">
              <defs><pattern id="mw-wall-grid" width="28" height="28" patternUnits="userSpaceOnUse"><path d="M28 0H0V28" fill="none" stroke="#c9d5df" strokeWidth="1" /></pattern><linearGradient id="mw-steel" x1="0" x2="1"><stop stopColor="#60788d"/><stop offset="1" stopColor="#243b50"/></linearGradient></defs>
              <rect x="28" y="24" width="464" height="312" rx="18" fill="url(#mw-wall-grid)" opacity=".7"/>
              <path d="M100 292V74h30v218M390 292V74h30v218" fill="none" stroke="#a7b5c0" strokeWidth="16" strokeLinecap="square"/>
              <path d="M116 278V82h18v196" fill="none" stroke="url(#mw-steel)" strokeWidth="8"/>
              <path d="M404 278V82h18v196" fill="none" stroke="url(#mw-steel)" strokeWidth="8"/>
              <path d="M134 118H404M134 236H404" stroke="#d0b13c" strokeWidth="8" strokeLinecap="round"/>
              <path d="M134 118l28 18-28 18M404 118l-28 18 28 18M134 236l28 18-28 18M404 236l-28 18 28 18" fill="none" stroke="#7e6a25" strokeWidth="5" strokeLinejoin="round"/>
              <path d="M260 72V292" stroke="#263e52" strokeWidth="13"/>
              <path d="M250 86h20v192h-20z" fill="none" stroke="#d9e2e9" strokeWidth="3"/>
              <g fill="#fff" stroke="#263e52" strokeWidth="3"><circle cx="260" cy="105" r="5"/><circle cx="260" cy="145" r="5"/><circle cx="260" cy="185" r="5"/><circle cx="260" cy="225" r="5"/><circle cx="260" cy="265" r="5"/></g>
              <path d="M72 312H448" stroke="#8a9ba9" strokeWidth="2" strokeDasharray="5 7"/>
              <g fill="#263e52" fontSize="13" fontWeight="700"><text x="260" y="48" textAnchor="middle">وادار میانی H</text><text x="116" y="326" textAnchor="middle">اتصال انتهایی</text><text x="404" y="326" textAnchor="middle">اتصال انتهایی</text></g>
            </svg>
            <span className="mw-visual-caption">نمای مفهومی؛ جزئیات نهایی بر اساس نقشه و ضوابط پروژه تعیین می‌شود.</span>
          </div>
        </section>

        <section className="mw-home-section mw-home-services" aria-labelledby="mw-services-title">
          <div className="mw-home-section-heading"><span>خدمات سامانه</span><h2 id="mw-services-title">همهٔ امکانات، یک‌جا و در دسترس</h2><p>هر ابزار را مستقیم از همین صفحه باز کن.</p></div>
          <div className="mw-home-service-grid">
            {services.map((service) => (
              <article className="mw-home-service-card" key={service.target}>
                <span className="mw-home-service-icon"><LineIcon name={service.icon} /></span>
                <h3>{service.title}</h3>
                <p>{service.description}</p>
                <button type="button" onClick={service.target === 'تحلیل هوشمند نقشه' ? openAnalysis : () => goTo(service.target)}>{service.action}<LineIcon name="arrow" /></button>
              </article>
            ))}
          </div>
        </section>

        <section id="mw-prices" className="mw-home-section mw-home-prices" aria-labelledby="mw-prices-title">
          <div className="mw-home-section-heading mw-home-row-heading"><div><span>کاتالوگ فروش</span><h2 id="mw-prices-title">قیمت روز محصولات</h2><p>قیمت‌ها مستقیماً از همان سرویس قیمت محصولات سایت دریافت می‌شوند.</p></div><button type="button" className="mw-home-outline-link" onClick={() => goTo('قیمت روز محصولات')}>مشاهدهٔ همهٔ قیمت‌ها<LineIcon name="arrow" /></button></div>
          {priceState === 'loading' && <p className="mw-home-price-message" role="status">در حال دریافت قیمت‌های ثبت‌شده…</p>}
          {priceState === 'error' && <p className="mw-home-price-message" role="alert">دریافت قیمت‌ها در حال حاضر ممکن نیست؛ برای تلاش دوباره وارد صفحهٔ قیمت‌ها شو.</p>}
          {priceState === 'empty' && <p className="mw-home-price-message">فعلاً قیمت تأییدشده‌ای برای نمایش در صفحهٔ اول وجود ندارد.</p>}
          {priceState === 'ready' && <>
            <div className="mw-home-price-table-wrap"><table className="mw-home-price-table"><thead><tr><th>محصول</th><th>ابعاد</th><th>قیمت</th><th>واحد</th></tr></thead><tbody>{products.map((product) => <tr key={product.id}><td>{product.name}</td><td>{faDigits(product.dimensions)}</td><td>{faMoney(product.priceToman)}</td><td>{product.unit}</td></tr>)}</tbody></table></div>
            <p className="mw-home-price-updated">آخرین به‌روزرسانی منبع قیمت: <strong>{updatedAt || 'در منبع ثبت نشده'}</strong> <span>·</span> قیمت نهایی پیش از سفارش تأیید می‌شود.</p>
          </>}
        </section>

        <section className="mw-home-section mw-home-assistant" aria-labelledby="mw-assistant-title">
          <div className="mw-home-assistant-copy"><span>پاسخ‌گوی مهندسی</span><h2 id="mw-assistant-title">سؤالت را از دستیار هوشمند بپرس</h2><p>یکی از پرسش‌های زیر را انتخاب کن تا گفتگوی دستیار واقعی سایت باز شود.</p><button type="button" className="mw-home-primary" onClick={() => goTo('دستیار هوشمند مهندسی')}>ورود به گفتگوی دستیار</button></div>
          <div className="mw-home-question-list">{questions.map((question) => <button type="button" key={question} onClick={() => goTo('دستیار هوشمند مهندسی')}><span>{question}</span><LineIcon name="arrow" /></button>)}</div>
        </section>

        <section className="mw-home-section mw-home-process" aria-labelledby="mw-process-title">
          <div className="mw-home-section-heading"><span>مسیر انجام کار</span><h2 id="mw-process-title">چطور کار می‌کند؟</h2><p>از ثبت اطلاعات تا دریافت برآورد و پیگیری مهندسی.</p></div>
          <ol className="mw-home-steps">
            <li><b>۱</b><h3>اطلاعات یا نقشه را وارد کن</h3><p>مشخصات دیوار و پروژه را ثبت کن یا نقشه را بارگذاری کن.</p></li>
            <li><b>۲</b><h3>محاسبه و برآورد قیمت</h3><p>اقلام و برآورد اولیه را ببین و پیش‌فاکتور را آماده کن.</p></li>
            <li><b>۳</b><h3>بررسی مهندس و سفارش</h3><p>نتیجه را برای کنترل نهایی و هماهنگی سفارش پیگیری کن.</p></li>
          </ol>
        </section>

        <section className="mw-home-section mw-home-proof" hidden aria-hidden="true">
          <div className="mw-home-section-heading"><span>تجربهٔ مشتریان</span><h2>نمونه پروژه‌ها و دیدگاه مشتریان</h2></div>
          <div className="mw-home-proof-grid"><article><h3>نمونه پروژه</h3><p>پس از دریافت اطلاعات واقعی پروژه نمایش داده می‌شود.</p></article><article><h3>نظر مشتری</h3><p>پس از دریافت نظر و اجازهٔ انتشار نمایش داده می‌شود.</p></article></div>
        </section>

        <section className="mw-home-section mw-home-faq" aria-labelledby="mw-faq-title">
          <div className="mw-home-section-heading"><span>پاسخ پرسش‌های رایج</span><h2 id="mw-faq-title">سؤالات متداول</h2></div>
          <div className="mw-home-faq-list">{faqs.map(([question, answer], index) => <details key={question} className="mw-home-faq-item" open={openFaq === index} onToggle={(event) => { if (event.currentTarget.open) setOpenFaq(index); else if (openFaq === index) setOpenFaq(-1) }}><summary>{question}<span aria-hidden="true">＋</span></summary><p>{answer}</p></details>)}</div>
        </section>
      </main>

      <footer className="mw-home-footer" id="mw-contact">
        <div className="mw-home-footer-main">
          <div className="mw-home-footer-about"><h3>درباره ما</h3><a className="mw-brand" href="#mw-main"><span className="mw-brand-mark" aria-hidden="true">و</span><span className="mw-brand-name"><strong>مهندس وال‌پست</strong><small>فروش و اجرای تخصصی وال‌پست</small></span></a><p>سامانه‌ای برای محاسبه، برآورد، دسترسی به قیمت محصولات و راهنمایی مهندسی وال‌پست.</p><div className="mw-home-footer-enamad" aria-label="محل درج نماد اعتماد الکترونیکی">محل درج نماد اعتماد الکترونیکی</div></div>
          <div><h3>دسترسی سریع</h3><button onClick={() => goTo('محاسبات وال‌پست')}>محاسبهٔ وال‌پست</button><button onClick={() => goTo('دستیار هوشمند مهندسی')}>دستیار هوشمند</button><button onClick={openAnalysis}>تحلیل نقشه</button><button onClick={() => goTo('قیمت روز محصولات')}>قیمت روز محصولات</button><button onClick={onAccount}>پروژه‌ها و حساب کاربری</button></div>
          <div><h3>خدمات و راهنما</h3><button onClick={() => goTo('محاسبه توسط مهندس')}>درخواست بررسی مهندس</button><button onClick={() => goTo('قوانین و ضوابط وال‌پست')}>قوانین و ضوابط</button><a href="/terms.html">شرایط استفاده</a><a href="/privacy.html">حریم خصوصی</a></div>
          <div className="mw-home-footer-contact"><h3>تماس با ما</h3><p><LineIcon name="phone" /> تلفن: <span>— جای درج شماره تماس —</span></p><p><LineIcon name="location" /> نشانی دفتر: <span>— جای درج نشانی —</span></p><p><LineIcon name="location" /> نشانی کارگاه: <span>— جای درج نشانی —</span></p></div>
        </div>
        <div className="mw-home-footer-bottom"><span>© مهندس وال‌پست</span><span>کلیهٔ حقوق محفوظ است.</span><a href="/privacy.html">حریم خصوصی</a><a href="/terms.html">شرایط استفاده</a></div>
      </footer>

      <button type="button" className="mw-floating-assistant" onClick={() => goTo('دستیار هوشمند مهندسی')} aria-label="بازکردن دستیار هوشمند"><LineIcon name="chat" /><span>دستیار مهندسی</span></button>
    </div>
  )
}
