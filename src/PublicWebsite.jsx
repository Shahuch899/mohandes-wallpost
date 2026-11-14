import { useEffect, useState } from 'react'
import './PublicWebsite.css'
import ProductPricing from './ProductPricing.jsx'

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
  { icon: 'book', title: 'قوانین و ضوابط', description: 'دسترسی به منابع و نکات فنی مرتبط با وال‌پست.', target: 'قوانین و ضوابط وال‌پست', action: 'مطالعهٔ ضوابط' },
]

const faqs = [
  ['برای محاسبهٔ وال‌پست چه اطلاعاتی لازم است؟', 'ابعاد و طول دیوارها، ارتفاع طبقه، ضخامت دیوار و محل ستون‌ها یا بازشوها به برآورد دقیق‌تر کمک می‌کند. هرجا اطلاعات کافی نباشد، نتیجه باید توسط مهندس بررسی شود.'],
  ['آیا برای یک محاسبه باید ثبت‌نام کنم؟', 'خیر؛ برای استفاده از محاسبهٔ سریع می‌توانی بدون ساخت حساب شروع کنی. حساب کاربری برای نگهداری پروژه‌ها و استفادهٔ مکرر در نظر گرفته شده است.'],
  ['آیا می‌توانم نقشهٔ PDF یا تصویر ارسال کنم؟', 'بله؛ در بخش مدیریت پروژه‌ها می‌توانی نقشه را بارگذاری کنی. برای بررسی نقشه، فایل خود را در بخش مدیریت پروژه‌ها بارگذاری کنید.'],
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
        <a className="mw-brand mw-home-logo" href="#mw-main" aria-label="صفحه نخست مهندس وال‌پست">
          <img src="/images/mohandes-wallpost-logo.svg" alt="مهندس وال‌پست" />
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
        <div className="mw-header-contact">
          <a className="mw-header-phone" href="tel:09149458870" dir="ltr" aria-label="تماس با موبایل فروش"><LineIcon name="phone" />۰۹۱۴۹۴۵۸۸۷۰</a>
          <a className="mw-header-whatsapp" href="https://wa.me/989149458870" target="_blank" rel="noopener noreferrer">واتس‌اپ</a>
        </div>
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
            </div>
            <div className="mw-home-hero-note"><span aria-hidden="true">✓</span> شروع محاسبهٔ سریع بدون نیاز به ثبت‌نام</div>
          </div>
          <figure className="mw-home-hero-photo">
            <img src="/images/Duck-ai-image-2026-11-12-17-35.jpeg" alt="پوستر افقی معرفی خدمات مهندس وال‌پست" fetchPriority="high" />
          </figure>
        </section>

        <section className="mw-home-section mw-home-cart-section" aria-labelledby="mw-home-cart-title">
          <div className="mw-home-section-heading mw-home-row-heading"><div><span>سبد خرید و پیش‌فاکتور</span><h2 id="mw-home-cart-title">انتخاب محصولات و مشاهده قیمت نهایی</h2><p>محصولات را انتخاب کن؛ ضدزنگ و مالیات در مبلغ نهایی محاسبه می‌شوند و امکان چاپ پیش‌فاکتور وجود دارد.</p></div></div>
          <details className="mw-home-cart-accordion" open>
            <summary><span>نمایش فهرست قیمت‌ها و انتخاب کالا</span><span className="mw-cart-chevron" aria-hidden="true">⌄</span></summary>
            <ProductPricing />
          </details>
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

        <div className="mw-home-catalog-layout">
        <section id="mw-prices" className="mw-home-section mw-home-prices" aria-labelledby="mw-prices-title">
          <div className="mw-home-section-heading mw-home-row-heading"><div><span>کاتالوگ فروش</span><h2 id="mw-prices-title">قیمت روز محصولات</h2><p>قیمت‌های ثبت‌شدهٔ محصولات را همراه با زمان آخرین به‌روزرسانی مشاهده کنید.</p></div><button type="button" className="mw-home-outline-link" onClick={() => goTo('قیمت روز محصولات')}>مشاهدهٔ همهٔ قیمت‌ها<LineIcon name="arrow" /></button></div>
          {priceState === 'loading' && <p className="mw-home-price-message" role="status">در حال دریافت قیمت‌های ثبت‌شده…</p>}
          {priceState === 'error' && <p className="mw-home-price-message" role="alert">دریافت قیمت‌ها در حال حاضر ممکن نیست؛ برای تلاش دوباره وارد صفحهٔ قیمت‌ها شو.</p>}
          {priceState === 'empty' && <p className="mw-home-price-message">فعلاً قیمت تأییدشده‌ای برای نمایش در صفحهٔ اول وجود ندارد.</p>}
          {priceState === 'ready' && <>
            <div className="mw-home-price-table-wrap"><table className="mw-home-price-table"><thead><tr><th>محصول</th><th>ابعاد</th><th>قیمت ساده</th><th>قیمت با ضدزنگ</th><th>واحد</th></tr></thead><tbody>{products.map((product) => <tr key={product.id}><td>{product.name}</td><td>{faDigits(product.dimensions)}</td><td>{faMoney(product.priceToman)}</td><td>{faMoney(product.priceTomanWithAntiRust)}</td><td>{product.unit}</td></tr>)}</tbody></table></div>
            <p className="mw-home-price-updated">آخرین به‌روزرسانی منبع قیمت: <strong>{updatedAt || 'در منبع ثبت نشده'}</strong> <span>·</span> قیمت نهایی پیش از سفارش تأیید می‌شود.</p>
          </>}
        </section>
        <section className="mw-home-section mw-home-gallery" aria-labelledby="mw-gallery-title">
          <div className="mw-home-section-heading">
            <span>گالری پروژه‌ها</span>
            <h2 id="mw-gallery-title">نمونه پروژه‌های اجرایی</h2>
            <p>چند تصویر منتخب از اجرا و جزئیات وال‌پست.</p>
          </div>
          <div className="mw-home-gallery-grid">
            <figure className="mw-home-gallery-card">
              <img src="/images/IMG_20261112_125117.jpg" alt="نمای کلی ساختمان و اجرای وال‌پست‌های فلزی" loading="lazy" />
              <figcaption><strong>نمای کلی پروژه</strong><span>اجرای وال‌پست در ساختمان</span></figcaption>
            </figure>
            <figure className="mw-home-gallery-card">
              <img src="/images/IMG_20261112_125122.jpg" alt="جزئیات وال‌پست‌های فلزی در طبقات ساختمان" loading="lazy" />
              <figcaption><strong>جزئیات اجرا</strong><span>اتصالات و اعضای قائم</span></figcaption>
            </figure>
            <figure className="mw-home-gallery-card">
              <img src="/images/IMG_20261112_125106.jpg" alt="نمای روبه‌روی پروژه ساختمانی در حال اجرا" loading="lazy" />
              <figcaption><strong>نمای روبه‌رو</strong><span>تصویر واقعی از کارگاه</span></figcaption>
            </figure>
            <figure className="mw-home-gallery-card">
              <img src="/images/IMG_20261112_125115.jpg" alt="نمای جانبی سازه و وال‌پست‌های نصب‌شده" loading="lazy" />
              <figcaption><strong>نمای جانبی</strong><span>وال‌پست پیرامون ساختمان</span></figcaption>
            </figure>
          </div>
        </section>
        </div>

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
          <div className="mw-home-footer-about"><h3>درباره ما</h3><a className="mw-brand mw-home-logo mw-footer-logo" href="#mw-main" aria-label="صفحه نخست مهندس وال‌پست"><img src="/images/mohandes-wallpost-logo.svg" alt="مهندس وال‌پست" /></a><p>سامانه‌ای برای محاسبه، برآورد، دسترسی به قیمت محصولات و راهنمایی مهندسی وال‌پست.</p><div className="mw-home-footer-enamad" aria-label="جایگاه اطلاع‌رسانی نماد اعتماد الکترونیکی؛ نماد رسمی هنوز دریافت نشده است">
              <strong>نماد اعتماد الکترونیکی</strong><span>در حال دریافت؛ نشان رسمی پس از اخذ درج می‌شود.</span>
            </div></div>
          <div><h3>دسترسی سریع</h3><button onClick={() => goTo('محاسبات وال‌پست')}>محاسبهٔ وال‌پست</button><button onClick={() => goTo('دستیار هوشمند مهندسی')}>دستیار هوشمند</button><button onClick={openAnalysis}>تحلیل نقشه</button><button onClick={() => goTo('قیمت روز محصولات')}>قیمت روز محصولات</button><button onClick={onAccount}>پروژه‌ها و حساب کاربری</button></div>
          <div><h3>خدمات و راهنما</h3><button onClick={() => goTo('محاسبه توسط مهندس')}>درخواست بررسی مهندس</button><button onClick={() => goTo('قوانین و ضوابط وال‌پست')}>قوانین و ضوابط</button><a href="/terms.html">شرایط استفاده</a><a href="/privacy.html">حریم خصوصی</a></div>
          <div className="mw-home-footer-contact"><h3>تماس با ما</h3>
            <p><LineIcon name="phone" /> تلفن ثابت: <a href="tel:04437567233" dir="ltr">۰۴۴۳۷۵۶۷۲۳۳</a></p>
            <p><LineIcon name="phone" /> موبایل فروش: <a href="tel:09149458870" dir="ltr">۰۹۱۴۹۴۵۸۸۷۰</a></p>
            <p><LineIcon name="phone" /> موبایل دوم: <a href="tel:09361941975" dir="ltr">۰۹۳۶۱۹۴۱۹۷۵</a></p>
            <p><LineIcon name="chat" /> واتس‌اپ: <a href="https://wa.me/989149458870" target="_blank" rel="noopener noreferrer" dir="ltr">۰۹۱۴۹۴۵۸۸۷۰</a></p>
            <p>ایمیل: <a href="mailto:shahoob13@gmail.com" dir="ltr">shahoob13@gmail.com</a></p>
            <p><LineIcon name="location" /> دفتر: <span>خیابان قدس، ساختمان ریزدنس</span></p>
            <p><LineIcon name="location" /> کارگاه: <span>چهارراه نیروگاه، خیابان توانیر</span></p>
          </div>
        </div>
        <div className="mw-home-footer-bottom"><span>© مهندس وال‌پست</span><span>کلیهٔ حقوق محفوظ است.</span><a href="/privacy.html">حریم خصوصی</a><a href="/terms.html">شرایط استفاده</a></div>
      </footer>

      <a className="mw-floating-whatsapp" href="https://wa.me/989149458870" target="_blank" rel="noopener noreferrer" aria-label="ارتباط در واتساپ">واتساپ</a>
      <button type="button" className="mw-floating-assistant" onClick={() => goTo('دستیار هوشمند مهندسی')} aria-label="بازکردن دستیار هوشمند"><LineIcon name="chat" /><span>گفت‌وگو با مهندس</span></button>
    </div>
  )
}
