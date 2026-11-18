import { useEffect, useState } from 'react'
import { formatFaNumber, formatFaMoney } from './utils/formatFaNumber.js'
import './PublicWebsite.css'

const faDigits = formatFaNumber
const faMoney = formatFaMoney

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
  { icon: 'spark', title: 'دستیار مهندسی', description: 'طرح پرسش‌های فنی و دریافت راهنمایی مرحله‌به‌مرحله.', target: 'دستیار هوشمند مهندسی', action: 'گفت‌وگو با مهندس' },
  { icon: 'plan', title: 'تحلیل نقشه با هوش مصنوعی', description: 'ثبت نقشه برای تحلیل مقدماتی و بررسی موارد نیازمند کنترل.', target: 'تحلیل هوشمند نقشه', action: 'تحلیل نقشه' },
  { icon: 'engineer', title: 'درخواست بررسی مهندس', description: 'ارسال اطلاعات پروژه برای بررسی و برآورد توسط مهندس.', target: 'محاسبه توسط مهندس', action: 'ثبت درخواست' },
]

const faqs = [
  ['برای محاسبهٔ وال‌پست چه اطلاعاتی لازم است؟', 'ابعاد و طول دیوارها، ارتفاع طبقه، ضخامت دیوار و محل ستون‌ها یا بازشوها به برآورد دقیق‌تر کمک می‌کند. هرجا اطلاعات کافی نباشد، نتیجه باید توسط مهندس بررسی شود.'],
  ['آیا برای یک محاسبه باید ثبت‌نام کنم؟', 'خیر؛ برای استفاده از محاسبهٔ سریع می‌توانید بدون ساخت حساب شروع کنید. حساب کاربری برای نگهداری پروژه‌ها و استفادهٔ مکرر در نظر گرفته شده است.'],
  ['آیا می‌توانم نقشهٔ PDF یا تصویر ارسال کنم؟', 'بله؛ می‌توانید نقشهٔ PDF یا تصویر را در بخش تحلیل نقشه یا فرم درخواست بررسی مهندس بارگذاری کنید.'],
  ['قیمت محصولات هر چند وقت به‌روزرسانی می‌شود؟', 'تاریخ آخرین به‌روزرسانی کنار جدول قیمت نمایش داده می‌شود. قیمت‌ها بر اساس دادهٔ موجود سامانه‌اند و پیش از سفارش باید تأیید شوند.'],
  ['آیا نتیجهٔ دستیار هوش مصنوعی تأیید نهایی مهندسی است؟', 'خیر؛ پاسخ‌ها و تحلیل‌های هوش مصنوعی راهنمای اولیه‌اند و جایگزین کنترل نقشه، ضوابط و تأیید مهندس مسئول نیستند.'],
  ['چطور درخواست بررسی توسط مهندس ثبت کنم؟', 'از بخش «درخواست بررسی مهندس» وارد فرم شوید و اطلاعات تماس، توضیحات و فایل‌های موردنیاز پروژه را ثبت کنید.'],
]

export default function PublicWebsite({ onNavigate, onAccount, userEmail }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [floatingOpen, setFloatingOpen] = useState(false)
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
    if (!userEmail) onAccount('تحلیل هوشمند نقشه')
    else goTo('تحلیل هوشمند نقشه')
  }

  return (
    <div className="mw-public-site mw-home-redesign" dir="rtl" lang="fa">
      <a className="mw-skip-link" href="#mw-main">رفتن به محتوای اصلی</a>

      <header className="mw-site-header mw-home-header">
        <a className="mw-brand mw-home-logo" href="#mw-main" aria-label="صفحه نخست مهندس وال‌پست">
          <img src="/images/mohandes-wallpost-logo.svg" alt="مهندس وال‌پست" width="600" height="248" decoding="async" />
        </a>
        <a className="mw-mobile-call" href="tel:09149458870" aria-label="تماس با مهندس"><LineIcon name="phone" /></a>
        <button className="mw-mobile-menu" type="button" aria-label={menuOpen ? 'بستن منو' : 'بازکردن منو'} aria-expanded={menuOpen} aria-controls="mw-primary-nav" onClick={() => setMenuOpen((value) => !value)}>
          <LineIcon name={menuOpen ? 'close' : 'menu'} />
        </button>
        <nav id="mw-primary-nav" className={menuOpen ? 'mw-home-nav is-open' : 'mw-home-nav'} aria-label="منوی اصلی">
          <button type="button" onClick={() => goTo('محاسبات وال‌پست')}>محاسبه</button>
          <button type="button" onClick={() => goTo('قیمت روز محصولات')}>قیمت‌ها</button>
          <button type="button" onClick={() => goTo('دستیار هوشمند مهندسی')}>دستیار هوشمند</button>
          <button type="button" onClick={openAnalysis}>تحلیل نقشه</button>
          <button type="button" onClick={() => goTo('قوانین و ضوابط وال‌پست')}>ضوابط</button>
          <button type="button" onClick={() => goToAnchor('mw-about')}>درباره مجموعه</button>
          <button type="button" onClick={() => goToAnchor('mw-contact')}>تماس</button>
          <a className="mw-header-whatsapp" href="https://wa.me/989149458870" target="_blank" rel="noopener noreferrer">واتساپ</a>
          <button type="button" className="mw-home-account" onClick={onAccount}>{userEmail ? 'حساب من' : 'ورود مشتریان'}</button>
        </nav>
      </header>

      <main id="mw-main" className="mw-home-main">
        <section className="mw-home-hero" aria-labelledby="mw-home-title">
          <div className="mw-home-hero-copy">
            <span className="mw-home-kicker">سامانهٔ تخصصی وال‌پست</span>
            <h1 id="mw-home-title">مهندس وال‌پست</h1>
            <p>محاسبه، قیمت روز و مشاورهٔ مهندسی وال‌پست در چند دقیقه</p>
            <div className="mw-home-actions">
              <button type="button" className="mw-home-primary" onClick={() => goTo('محاسبات وال‌پست')}>شروع محاسبه</button>
              <button type="button" className="mw-home-secondary" onClick={openAnalysis}>تحلیل نقشه با هوش مصنوعی</button>
            </div>
            <div className="mw-home-hero-note"><span aria-hidden="true">✓</span> شروع محاسبهٔ سریع بدون نیاز به ثبت‌نام</div>
          </div>
          <figure className="mw-home-hero-photo">
            <img
              src="/images/IMG_20261112_125117-hero-768.webp"
              srcSet="/images/IMG_20261112_125117-hero-768.webp 768w, /images/IMG_20261112_125117-hero-1440.webp 1440w"
              sizes="(max-width: 767px) 100vw, 54vw"
              alt="تصویر ارسالی از پروژه ساختمانی؛ شرح و محل پروژه پس از تأیید تکمیل می‌شود"
              width="1440"
              height="810"
              fetchPriority="high"
              decoding="async"
            />
          </figure>
        </section>

        <section className="mw-home-section mw-home-process mw-home-workflow" aria-labelledby="mw-workflow-title">
          <div className="mw-home-section-heading">
            <span>فرایند یکپارچه پروژه</span>
            <h2 id="mw-workflow-title">از بارگذاری نقشه تا پیش‌فاکتور</h2>
            <p>یک مسیر روشن برای ثبت نقشه، کنترل برآورد، انتخاب اقلام و ارسال درخواست سفارش.</p>
          </div>
          <ol className="mw-home-steps mw-home-workflow-steps">
            <li><b>۱</b><h3>ثبت پروژه و نقشه</h3><p>فایل PDF یا تصویر نقشه را بارگذاری کنید و ارتفاع و ضخامت‌های مبنا را وارد کنید.</p></li>
            <li><b>۲</b><h3>تحلیل و کنترل</h3><p>تحلیل هوشمند به‌صورت مقدماتی انجام می‌شود؛ ابهام‌ها و اندازه‌های نامطمئن برای کنترل مشخص می‌شوند.</p></li>
            <li><b>۳</b><h3>تکمیل اقلام</h3><p>تعداد، ابعاد، مشخصات قطعات و قیمت‌های کاتالوگ را بازبینی و در صورت نیاز اصلاح کنید.</p></li>
            <li><b>۴</b><h3>محاسبه مبلغ نهایی</h3><p>ضدزنگ به‌صورت ردیف مستقل، تخفیف و مالیات در جمع پیش‌فاکتور نمایش داده می‌شود.</p></li>
            <li><b>۵</b><h3>ارسال و تأیید سفارش</h3><p>پیش‌فاکتور را چاپ یا از طریق واتساپ ارسال کنید؛ مبلغ و اقلام پیش از سفارش قطعی تأیید می‌شوند.</p></li>
          </ol>
          <div className="mw-home-workflow-actions">
            <button type="button" className="mw-home-primary" onClick={() => goTo('محاسبات وال‌پست')}>شروع با بارگذاری نقشه</button>
            <button type="button" className="mw-home-secondary" onClick={() => goTo('محاسبه توسط مهندس')}>درخواست بررسی توسط مهندس</button>
          </div>
          <p className="mw-home-workflow-disclaimer">تحلیل هوش مصنوعی و تعدادهای پیشنهادی، برآورد مقدماتی‌اند و پیش از سفارش یا اجرا باید توسط مهندس مسئول کنترل شوند.</p>
        </section>

        <section className="mw-home-section mw-home-services" aria-labelledby="mw-services-title">
          <div className="mw-home-section-heading"><span>خدمات سامانه</span><h2 id="mw-services-title">همهٔ امکانات، یک‌جا و در دسترس</h2><p>هر ابزار را از همین صفحه انتخاب کنید.</p></div>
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


        <section className="mw-home-section mw-home-prices" aria-labelledby="mw-prices-title">
          <div className="mw-home-section-heading mw-home-row-heading">
            <div><span>کاتالوگ فروش</span><h2 id="mw-prices-title">قیمت روز محصولات</h2><p>قیمت پایه و قیمت با ضدزنگ بدون مالیات بر ارزش افزوده نمایش داده می‌شود؛ مالیات فقط در پیش‌فاکتور و با انتخاب گزینهٔ مستقل اضافه خواهد شد.</p></div>
          </div>
          {priceState === 'loading' && <p className="mw-home-price-message" role="status">در حال دریافت قیمت‌های ثبت‌شده…</p>}
          {priceState === 'error' && <p className="mw-home-price-message" role="alert">دریافت قیمت‌ها در حال حاضر ممکن نیست. لطفاً صفحهٔ قیمت محصولات را بررسی کنید.</p>}
          {priceState === 'empty' && <p className="mw-home-price-message">در حال حاضر قیمت تأییدشده‌ای برای نمایش وجود ندارد.</p>}
          {priceState === 'ready' && <>
            <div className="mw-home-price-table-wrap"><table className="mw-home-price-table"><thead><tr><th>محصول</th><th>ابعاد</th><th>قیمت پایه</th><th>قیمت با ضدزنگ</th><th>واحد</th></tr></thead><tbody>{products.map((product) => <tr key={product.id}><td>{product.name}</td><td>{faDigits(product.dimensions)}</td><td>{faMoney(product.priceToman)}</td><td>{faMoney(product.priceTomanWithAntiRust)}</td><td>{product.unit}</td></tr>)}</tbody></table></div>
            <p className="mw-home-price-updated">آخرین به‌روزرسانی منبع قیمت: <strong>{updatedAt || 'در منبع ثبت نشده'}</strong> · قیمت نهایی پیش از سفارش تأیید می‌شود.</p>
          </>}
          <button type="button" className="mw-home-outline-link" onClick={() => goTo('قیمت روز محصولات')}>مشاهدهٔ همه و ساخت پیش‌فاکتور<LineIcon name="arrow" /></button>
        </section>
        <section className="mw-home-section mw-home-gallery" aria-labelledby="mw-gallery-title">
          <div className="mw-home-section-heading">
            <span>گالری تصاویر</span>
            <h2 id="mw-gallery-title">تصاویر و جزئیات پروژه‌ها</h2>
            <p>عنوان، محل و مشخصات هر تصویر پس از تأیید اطلاعات پروژه تکمیل می‌شود.</p>
          </div>
          <div className="mw-home-gallery-grid">
            <figure className="mw-home-gallery-card">
              <img src="/images/IMG_20261112_125117-gallery.webp" alt="تصویر ارسالی ۱ از نمای ساختمان؛ مشخصات پروژه در انتظار تکمیل" width="640" height="420" loading="lazy" decoding="async" />
              <figcaption><strong>تصویر ارسالی ۱</strong><span>شرح پروژه پس از تأیید تکمیل می‌شود</span></figcaption>
            </figure>
            <figure className="mw-home-gallery-card">
              <img src="/images/IMG_20261112_125122-gallery.webp" alt="تصویر ارسالی ۲ از جزئیات ساختمان؛ شرح فنی در انتظار تأیید" width="640" height="420" loading="lazy" decoding="async" />
              <figcaption><strong>تصویر ارسالی ۲</strong><span>شرح فنی پس از تأیید تکمیل می‌شود</span></figcaption>
            </figure>
            <figure className="mw-home-gallery-card">
              <img src="/images/IMG_20261112_125106-gallery.webp" alt="تصویر ارسالی ۳ از نمای روبه‌روی ساختمان" width="640" height="420" loading="lazy" decoding="async" />
              <figcaption><strong>تصویر ارسالی ۳</strong><span>محل و تاریخ پروژه درج نشده است</span></figcaption>
            </figure>
            <figure className="mw-home-gallery-card">
              <img src="/images/IMG_20261112_125115-gallery.webp" alt="تصویر ارسالی ۴ از نمای جانبی ساختمان" width="640" height="420" loading="lazy" decoding="async" />
              <figcaption><strong>تصویر ارسالی ۴</strong><span>اطلاعات پروژه در انتظار تکمیل است</span></figcaption>
            </figure>
          </div>
        </section>
        <section className="mw-home-section mw-home-about" id="mw-about" aria-labelledby="mw-about-title">
          <div className="mw-home-section-heading">
            <span>معرفی مجموعه</span>
            <h2 id="mw-about-title">مهندس وال‌پست؛ مسیر تخصصی از بررسی تا تأمین</h2>
            <p>این بخش با ساختار نهایی آماده شده است. اطلاعات تاریخچه، سوابق، مجوزها و موقعیت کارگاه پس از تأیید مدیریت جایگزین می‌شوند.</p>
          </div>
          <div className="mw-home-profile-grid">
            <article>
              <span className="mw-profile-kicker">معرفی و رویکرد</span>
              <h3>خدمات مهندسی و تأمین وال‌پست</h3>
              <p>مسیر سامانه برای ثبت نقشه، برآورد اولیه، کنترل مهندسی، انتخاب اقلام و تهیه پیش‌فاکتور طراحی شده است.</p>
              <small className="mw-profile-placeholder">متن معرفی نهایی مجموعه: در انتظار تأیید مدیریت</small>
            </article>
            <article>
              <span className="mw-profile-kicker">تاریخچه و سوابق</span>
              <h3>شناسنامه فعالیت مجموعه</h3>
              <ul>
                <li><strong>سال آغاز فعالیت:</strong> [سال تأییدشده درج شود]</li>
                <li><strong>سوابق اجرایی:</strong> [شرح پروژه‌های قابل استناد]</li>
                <li><strong>تعداد پروژه‌ها:</strong> [آمار تأییدشده]</li>
              </ul>
              <small className="mw-profile-placeholder">مقادیر داخل کروشه جای‌نگهدار هستند و ادعای واقعی محسوب نمی‌شوند.</small>
            </article>
            <article>
              <span className="mw-profile-kicker">دفتر و کارگاه</span>
              <h3>اطلاعات تماس و موقعیت</h3>
              <ul>
                <li><strong>نشانی دفتر:</strong> [پس از تأیید برای انتشار درج شود]</li>
                <li><strong>نشانی کارگاه:</strong> [پس از تأیید برای انتشار درج شود]</li>
                <li><strong>ساعات پاسخ‌گویی:</strong> [بازه زمانی تأییدشده]</li>
              </ul>
              <small className="mw-profile-placeholder">تا زمان تکمیل، نشانی یا موقعیت فرضی نمایش داده نمی‌شود.</small>
            </article>
            <article>
              <span className="mw-profile-kicker">گالری و مدارک</span>
              <h3>تصاویر و مستندات قابل ارائه</h3>
              <p>جای تصویر کارگاه، نمونه محصول، جزئیات اتصال، مدارک و تصاویر پروژه‌های تأییدشده در این قسمت آماده است.</p>
              <small className="mw-profile-placeholder">تصاویر و مدارک پس از انتخاب و تأیید مدیریت بارگذاری می‌شوند.</small>
            </article>
          </div>
        </section>

        <section className="mw-home-section mw-home-faq" aria-labelledby="mw-faq-title">
          <div className="mw-home-section-heading"><span>پاسخ پرسش‌های رایج</span><h2 id="mw-faq-title">سؤالات متداول</h2></div>
          <div className="mw-home-faq-list">{faqs.map(([question, answer], index) => <details key={question} className="mw-home-faq-item" open={openFaq === index} onToggle={(event) => { if (event.currentTarget.open) setOpenFaq(index); else if (openFaq === index) setOpenFaq(-1) }}><summary>{question}<span aria-hidden="true">＋</span></summary><p>{answer}</p></details>)}</div>
        </section>
      </main>

      <footer className="mw-home-footer" id="mw-contact">
        <section className="mw-home-inquiry-contact" aria-label="استعلام و ارتباط">
          <strong>استعلام و سفارش</strong>
          <a href="https://wa.me/989149458870" target="_blank" rel="noopener noreferrer">استعلام از طریق واتس‌اپ</a>
          <a href="mailto:shahoob13@gmail.com">ارسال ایمیل: shahoob13@gmail.com</a>
        </section>

        <div className="mw-home-footer-main">
          <div className="mw-home-footer-about"><h3>درباره ما</h3><a className="mw-brand mw-home-logo mw-footer-logo" href="#mw-main" aria-label="صفحه نخست مهندس وال‌پست"><img src="/images/mohandes-wallpost-logo.svg" alt="مهندس وال‌پست" width="600" height="248" decoding="async" /></a><p>سامانه‌ای برای محاسبه، برآورد، دسترسی به قیمت محصولات و راهنمایی مهندسی وال‌پست.</p></div>
          <div><h3>دسترسی سریع</h3><button onClick={() => goTo('محاسبات وال‌پست')}>محاسبهٔ وال‌پست</button><button onClick={() => goTo('دستیار هوشمند مهندسی')}>دستیار هوشمند</button><button onClick={openAnalysis}>تحلیل نقشه</button><button onClick={() => goTo('قیمت روز محصولات')}>قیمت روز محصولات</button><button onClick={onAccount}>پروژه‌ها و حساب کاربری</button></div>
          <div><h3>خدمات و راهنما</h3><button onClick={() => goTo('محاسبه توسط مهندس')}>درخواست بررسی مهندس</button><button onClick={() => goTo('قوانین و ضوابط وال‌پست')}>قوانین و ضوابط</button><button onClick={() => goToAnchor('mw-about')}>درباره مجموعه</button><a href="/terms.html">شرایط استفاده</a><a href="/privacy.html">حریم خصوصی</a></div>
          <div className="mw-home-footer-contact"><h3>تماس با ما</h3>
            <p><LineIcon name="phone" /> تلفن ثابت: <a href="tel:04437567233" dir="ltr">۰۴۴۳۷۵۶۷۲۳۳</a></p>
            <p><LineIcon name="phone" /> موبایل فروش: <a href="tel:09149458870" dir="ltr">۰۹۱۴۹۴۵۸۸۷۰</a></p>
            <p><LineIcon name="phone" /> موبایل دوم: <a href="tel:09361941975" dir="ltr">۰۹۳۶۱۹۴۱۹۷۵</a></p>
            <p><LineIcon name="chat" /> واتس‌اپ: <a href="https://wa.me/989149458870" target="_blank" rel="noopener noreferrer" dir="ltr">۰۹۱۴۹۴۵۸۸۷۰</a></p>
            <p>ایمیل: <a href="mailto:shahoob13@gmail.com" dir="ltr">shahoob13@gmail.com</a></p>
            <p><LineIcon name="location" /> نشانی دفتر و کارگاه: <span>پس از تأیید اطلاعات، در این بخش درج می‌شود.</span></p>
          </div>
        </div>
        <div className="mw-home-footer-bottom"><span>© مهندس وال‌پست</span><span>کلیهٔ حقوق محفوظ است.</span><a href="/privacy.html">حریم خصوصی</a><a href="/terms.html">شرایط استفاده</a></div>
      </footer>

      <div className="mw-floating-contact">
        {floatingOpen && <div className="mw-floating-contact-menu">
          <button type="button" onClick={() => { setFloatingOpen(false); goTo('دستیار هوشمند مهندسی') }}><LineIcon name="chat" /> گفت‌وگو با مهندس</button>
          <a href="https://wa.me/989149458870" target="_blank" rel="noopener noreferrer"><LineIcon name="phone" /> واتساپ</a>
        </div>}
        <button type="button" className="mw-floating-contact-toggle" aria-expanded={floatingOpen} onClick={() => setFloatingOpen((value) => !value)}><LineIcon name={floatingOpen ? 'close' : 'chat'} /><span>{floatingOpen ? 'بستن' : 'ارتباط با مهندس'}</span></button>
      </div>
    </div>
  )
}
