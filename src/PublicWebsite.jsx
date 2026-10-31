import { lazy, Suspense } from 'react'
import { SITE_CONFIG, hasSiteValue } from './config/site.ts'
import { trackSiteEvent } from './config/analytics.js'
import './PublicWebsite.css'

const ProductPricing = lazy(() => import('./ProductPricing.jsx'))

const services = [
  {
    number: '01',
    title: 'برآورد و محاسبات وال‌پست',
    description: 'محاسبه اولیه، بررسی اجزای موردنیاز و مشاهده ابزارهای برآورد در محیط مهندسی.',
    action: 'شروع محاسبه',
    target: 'محاسبات وال‌پست',
    icon: '⌗',
  },
  {
    number: '02',
    title: 'فروش و اجرای تخصصی',
    description: 'معرفی اجزای وال‌پست، محصولات فولادی و امکان تهیه پیش‌فاکتور اولیه.',
    action: 'مشاهده محصولات',
    target: 'قیمت روز محصولات',
    icon: '▥',
  },
  {
    number: '03',
    title: 'محاسبه توسط مهندس',
    description: 'ارسال فایل نقشه و اطلاعات پروژه برای بررسی و تهیه برآورد توسط کارشناس.',
    action: 'ثبت درخواست بررسی',
    target: 'محاسبه توسط مهندس',
    icon: '◫',
  },
]

const productTypes = [
  ['U', 'وادار انتهایی U', 'مهار انتهای دیوار و اتصال به جزئیات پیرامونی'],
  ['H', 'وادار میانی H', 'عضو میانی برای شرایطی که طراحی پروژه نیاز داشته باشد'],
  ['C', 'ناودانی منقطع', 'اتصال و مهار دیوار با امکان حرکت نسبی مطابق جزئیات طراحی'],
  ['↔', 'اتصالات و صفحات', 'صفحات پایه، اتصالات کشویی و قطعات سفارشی'],
]

const faqs = [
  {
    question: 'برای یک محاسبه اولیه باید ثبت‌نام کنم؟',
    answer: 'برای استفاده از ابزار محاسبات سریع و ارسال درخواست بررسی توسط مهندس، ثبت‌نام اجباری نیست. ساخت حساب برای نگهداری سوابق پروژه‌ها و استفاده از فضای شخصی در نظر گرفته شده است.',
  },
  {
    question: 'چه فایل‌هایی برای بررسی نقشه پذیرفته می‌شوند؟',
    answer: 'فایل‌های PDF، JPG، JPEG، PNG و WebP تا سقف ۱۵ مگابایت برای هر فایل پذیرفته می‌شوند.',
  },
  {
    question: 'آیا خروجی محاسبات جایگزین طراحی و تأیید مهندس است؟',
    answer: 'خیر. برآوردها و پیشنهادهای اولیه باید با نقشه‌های مصوب، ضوابط مربوط و شرایط واقعی پروژه تطبیق داده شوند و تأیید نهایی با مهندس مسئول است.',
  },
  {
    question: 'چطور قیمت محصولات را بررسی کنم؟',
    answer: 'در بخش محصولات، قیمت‌های منتشرشده در سرویس فعلی و تاریخ به‌روزرسانی نمایش داده می‌شوند. قیمت‌های فاقد مقدار معتبر به‌صورت «به‌زودی» نشان داده می‌شوند.',
  },
]

function EngineeringIllustration() {
  return (
    <div className="mw-hero-art" aria-label="نمای شماتیک سه‌بعدی قطعات وال‌پست" role="img">
      <div className="mw-art-grid" />
      <div className="mw-art-orbit mw-art-orbit-one" />
      <div className="mw-art-orbit mw-art-orbit-two" />
      <svg className="mw-engineering-svg" viewBox="0 0 620 470" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <linearGradient id="mwSteel" x1="70" y1="70" x2="470" y2="400" gradientUnits="userSpaceOnUse">
            <stop stopColor="#F6F8FC" />
            <stop offset=".24" stopColor="#AEBBC9" />
            <stop offset=".52" stopColor="#596979" />
            <stop offset=".78" stopColor="#D6DEE7" />
            <stop offset="1" stopColor="#68798B" />
          </linearGradient>
          <linearGradient id="mwAmber" x1="120" y1="60" x2="520" y2="350" gradientUnits="userSpaceOnUse">
            <stop stopColor="#FFE4A4" />
            <stop offset=".5" stopColor="#F1B641" />
            <stop offset="1" stopColor="#9E6422" />
          </linearGradient>
          <filter id="mwShadow" x="10" y="10" width="600" height="460" filterUnits="userSpaceOnUse">
            <feGaussianBlur stdDeviation="13" />
          </filter>
        </defs>
        <ellipse cx="317" cy="384" rx="206" ry="35" fill="#000" opacity=".34" filter="url(#mwShadow)" />
        <g opacity=".9" stroke="#8EA1B5" strokeOpacity=".52" strokeWidth="1.3">
          <path d="M76 356H548M111 326H513M146 296H478" />
          <path d="M130 390L290 298M210 410L370 318M290 425L450 333" />
        </g>
        <g transform="translate(96 52)">
          <path d="M90 44L276 0L276 278L90 326V44Z" fill="url(#mwSteel)" fillOpacity=".22" stroke="#D7E0EA" strokeWidth="2" />
          <path d="M90 44L125 62V294L90 326V44Z" fill="#657789" stroke="#C9D4DF" strokeWidth="2" />
          <path d="M276 0L311 18V294L276 278V0Z" fill="#718295" stroke="#DCE4EC" strokeWidth="2" />
          <path d="M125 62L311 18V294L125 338V62Z" fill="url(#mwSteel)" fillOpacity=".32" stroke="#E0E7EE" strokeWidth="2" />
          <path d="M155 91L280 61V105L155 135V91Z" fill="#16222E" stroke="#C8D4DF" strokeWidth="2" />
          <path d="M155 91L280 61L280 82L155 112V91Z" fill="#D8E0E8" fillOpacity=".34" />
          <path d="M155 218L280 188V232L155 262V218Z" fill="#16222E" stroke="#C8D4DF" strokeWidth="2" />
          <g fill="#253441" stroke="#E7EDF3" strokeWidth="1.4">
            <circle cx="105" cy="83" r="7" /><circle cx="105" cy="145" r="7" /><circle cx="105" cy="207" r="7" /><circle cx="105" cy="269" r="7" />
            <circle cx="294" cy="60" r="7" /><circle cx="294" cy="120" r="7" /><circle cx="294" cy="180" r="7" /><circle cx="294" cy="240" r="7" />
          </g>
        </g>
        <g transform="translate(345 115)">
          <path d="M0 30L116 2V216L0 244V30Z" fill="url(#mwAmber)" fillOpacity=".22" stroke="#F5C66F" strokeWidth="2" />
          <path d="M0 30L28 44V228L0 244V30Z" fill="#A66D2B" fillOpacity=".75" stroke="#FFE1A0" strokeWidth="2" />
          <path d="M116 2L144 16V230L116 216V2Z" fill="#B88237" stroke="#FFE6B5" strokeWidth="2" />
          <path d="M28 44L144 16V230L28 258V44Z" fill="url(#mwAmber)" fillOpacity=".65" stroke="#FFE1A0" strokeWidth="2" />
          <g fill="#3A2C18" stroke="#FFE8BB" strokeWidth="1.2">
            <circle cx="14" cy="82" r="5" /><circle cx="14" cy="136" r="5" /><circle cx="14" cy="190" r="5" />
            <circle cx="130" cy="58" r="5" /><circle cx="130" cy="112" r="5" /><circle cx="130" cy="166" r="5" />
          </g>
        </g>
        <g stroke="url(#mwAmber)" strokeWidth="3" strokeLinecap="round">
          <path d="M120 402L181 388" /><path d="M439 338L502 323" />
        </g>
        <g fill="#F7D28B" fontFamily="Arial, sans-serif" fontSize="15" fontWeight="700">
          <text x="72" y="96">H</text><text x="515" y="150">U</text>
        </g>
      </svg>
      <div className="mw-art-caption"><span className="mw-art-dot" /> مدل شماتیک قطعات و اتصالات</div>
    </div>
  )
}

function FeatureIcon({ children }) {
  const paths = {
    '⌗': <><path d="M8 3 6 21M18 3l-2 18M3 9h18M2 15h18" /></>,
    '▥': <><rect x="4" y="4" width="16" height="16" rx="2" /><path d="M9 4v16M15 4v16" /></>,
    '◫': <><rect x="4" y="3" width="16" height="18" rx="2" /><path d="M12 3v18" /></>,
    '§': <><path d="M16 5a4 4 0 0 0-4-2H9a4 4 0 0 0 0 8h6a4 4 0 0 1 0 8h-3a4 4 0 0 1-4-2M12 1v22" /></>,
    '⌁': <><path d="M3 8h18M3 16h18M7 4v16M17 4v16" /></>,
    '▤': <><path d="M5 4h14v16H5zM8 8h8M8 12h8M8 16h5" /></>,
    '↔': <><path d="M3 12h18M7 8l-4 4 4 4M17 8l4 4-4 4" /></>,
    '＋': <><path d="M12 5v14M5 12h14" /></>,
    '←': <><path d="M19 12H5M12 5l-7 7 7 7" /></>,
    '↙': <><path d="M19 5 5 19M5 9v10h10" /></>,
  }
  return <span className="mw-feature-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" focusable="false">{paths[children] || <><circle cx="12" cy="12" r="8" /><path d="M12 8v8M8 12h8" /></>}</svg></span>
}

export default function PublicWebsite({ onNavigate, onAccount, userEmail }) {
  function goTo(target) {
    onNavigate(target)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <div className="mw-public-site" dir="rtl">
      <a className="mw-skip-link" href="#mw-main">رفتن به محتوای اصلی</a>
      <header className="mw-site-header">
        <a className="mw-brand" href="#mw-home" aria-label="مهندس وال‌پست، صفحه اصلی">
          <span className="mw-brand-mark" aria-hidden="true">و</span>
          <span className="mw-brand-name">
            <strong>مهندس وال‌پست</strong>
            <small>دستیار تخصصی مهندسی وال‌پست</small>
          </span>
        </a>
        <nav className="mw-site-nav" aria-label="ناوبری وب‌سایت">
          <a href="#mw-services">خدمات</a>
          <a href="#mw-products">محصولات</a>
          <a href="#mw-technical">دانش فنی</a>
          <a href="#mw-contact">تماس</a>
        </nav>
        <div className="mw-header-actions">
          <button type="button" className="mw-button mw-button-quiet" onClick={onAccount}>
            {userEmail ? 'فضای مشتری' : 'ورود مشتریان'}
          </button>
          <button type="button" className="mw-button mw-button-primary mw-header-cta" onClick={() => goTo('محاسبات وال‌پست')}>
            شروع محاسبه <span aria-hidden="true">←</span>
          </button>
        </div>
      </header>

      <main id="mw-main">
        <section className="mw-hero" id="mw-home">
          <div className="mw-hero-content">
            <span className="mw-eyebrow"><span /> راهکار تخصصی وال‌پست و اجزای غیرسازه‌ای</span>
            <h1>از نقشه تا برآورد،<br /><em>با نگاه مهندسی</em></h1>
            <p className="mw-hero-lead">
              فروش و اجرای تخصصی وال‌پست، ابزارهای محاسبه و برآورد، معرفی محصولات و منابع فنی در یک فضای کاری یکپارچه.
            </p>
            <div className="mw-hero-actions">
              <button type="button" className="mw-button mw-button-primary mw-button-large" onClick={() => goTo('محاسبات وال‌پست')}>
                محاسبه و برآورد وال‌پست <span aria-hidden="true">↙</span>
              </button>
              <button type="button" className="mw-button mw-button-outline mw-button-large" onClick={() => goTo('محاسبه توسط مهندس')}>
                ارسال نقشه برای بررسی
              </button>
            </div>
            <div className="mw-hero-proof">
              <span><i /> <a href="#mw-technical">طراحی بر اساس ضوابط پیوست ششم آیین‌نامه ۲۸۰۰</a></span>
              <span><i /> بررسی و تأیید نهایی با مهندس مسئول</span>
            </div>
          </div>
          <EngineeringIllustration />
          <div className="mw-hero-bottomline">
            <span>MOHANDES WALLPOST</span>
            <span>ENGINEERING · FABRICATION · ESTIMATION</span>
          </div>
        </section>

        <section className="mw-trust-strip" aria-label="زمینه‌های فعالیت">
          <div><strong>مهندسی</strong><span>برآورد و بررسی فنی</span></div>
          <div><strong>ساخت</strong><span>قطعات و اتصالات وال‌پست</span></div>
          <div><strong>تأمین</strong><span>معرفی محصولات و قیمت</span></div>
          <div><strong>اجرا</strong><span>خدمات تخصصی وال‌پست</span></div>
        </section>

        <section className="mw-section mw-services" id="mw-services">
          <div className="mw-section-heading">
            <div>
              <span className="mw-section-kicker">خدمات ما</span>
              <h2>ابزار و خدمات برای <em>تصمیم مهندسی بهتر</em></h2>
            </div>
            <p>مسیرهای اصلی خدمات و ابزارهای موجود را از همین‌جا باز کنید.</p>
          </div>
          <div className="mw-service-grid">
            {services.map((service) => (
              <button
                type="button"
                className="mw-service-card module-card"
                key={service.number}
                onClick={() => goTo(service.target)}
              >
                <div className="mw-service-card-head">
                  <FeatureIcon>{service.icon}</FeatureIcon>
                  <span>{service.number}</span>
                </div>
                <h3>{service.title}</h3>
                <p>{service.description}</p>
                <span className="mw-text-action">
                  {service.action} <span aria-hidden="true">←</span>
                </span>
              </button>
            ))}
          </div>
        </section>

        <section className="mw-section mw-product-section" id="mw-products">
          <div className="mw-section-heading">
            <div>
              <span className="mw-section-kicker">کاتالوگ و قیمت‌گذاری</span>
              <h2>قطعات وال‌پست، <em>با مشخصات و قیمت</em></h2>
            </div>
            <p>فهرست و قیمت از API موجود محصولات دریافت می‌شود؛ قیمت‌های فاقد داده معتبر نمایش داده نمی‌شوند.</p>
          </div>
          <div className="mw-product-types">
            {productTypes.map(([mark, title, detail]) => (
              <article className="mw-product-type" key={mark}>
                <span>{mark}</span>
                <div><strong>{title}</strong><small>{detail}</small></div>
              </article>
            ))}
          </div>
          <Suspense fallback={<div className="mw-product-loading" role="status">در حال بارگذاری فهرست محصولات…</div>}><ProductPricing /></Suspense>
        </section>

        <section className="mw-engineering-band">
          <div className="mw-band-copy">
            <span className="mw-section-kicker">فضای کار مهندسی</span>
            <h2>نقشه را بررسی کنید؛<br /><em>نتیجه را بازبینی کنید.</em></h2>
            <p>
              می‌توانید اطلاعات پروژه و فایل‌ها را ثبت کنید، از ابزارهای محاسباتی استفاده کنید و موارد مبهم نقشه را برای بررسی مهندس مشخص کنید.
              نتایج تحلیل اولیه، جایگزین بازبینی و تأیید فنی نیستند.
            </p>
            <div className="mw-band-actions">
              <button type="button" className="mw-button mw-button-primary" onClick={() => goTo(userEmail ? 'تحلیل هوشمند نقشه' : 'مدیریت پروژه‌ها')}>
                {userEmail ? 'ورود به تحلیل نقشه' : 'ورود به فضای مشتری'}
              </button>
              <button type="button" className="mw-button mw-button-outline" onClick={() => goTo('محاسبات وال‌پست')}>محاسبه سریع بدون ثبت‌نام</button>
            </div>
          </div>
          <div className="mw-workflow-visual" aria-hidden="true">
            <div className="mw-workflow-line" />
            <div className="mw-workflow-step"><span>01</span><b>نقشه</b><small>PDF / تصویر</small></div>
            <div className="mw-workflow-step"><span>02</span><b>بررسی</b><small>تشخیص و بازبینی</small></div>
            <div className="mw-workflow-step"><span>03</span><b>برآورد</b><small>اقلام و هزینه</small></div>
            <div className="mw-workflow-step"><span>04</span><b>تأیید</b><small>مهندس مسئول</small></div>
          </div>
        </section>

        <section className="mw-section mw-technical" id="mw-technical">
          <div className="mw-section-heading">
            <div>
              <span className="mw-section-kicker">مرجع فنی</span>
              <h2>ضوابط، جزئیات و <em>منابع مهندسی</em></h2>
            </div>
            <p>مطالعه ضوابط و جزئیات باید با نسخه معتبر استاندارد و نقشه مصوب پروژه تطبیق داده شود.</p>
          </div>
          <div className="mw-technical-grid">
            <article>
              <FeatureIcon>§</FeatureIcon>
              <h3>قوانین و ضوابط وال‌پست</h3>
              <p>دسترسی به کتابخانه منابع و نکات فنی موجود در سامانه.</p>
              <button type="button" className="mw-text-action" onClick={() => goTo('قوانین و ضوابط وال‌پست')}>بازکردن کتابخانه <span>←</span></button>
            </article>
            <article>
              <FeatureIcon>⌁</FeatureIcon>
              <h3>بازبینی مهندسی</h3>
              <p>اطلاعات و نتایج اولیه را پیش از استفاده اجرایی با مهندس مسئول کنترل کنید.</p>
              <button type="button" className="mw-text-action" onClick={() => goTo('محاسبه توسط مهندس')}>درخواست بررسی <span>←</span></button>
            </article>
            <article>
              <FeatureIcon>▤</FeatureIcon>
              <h3>سوابق پروژه</h3>
              <p>برای نگهداری پروژه‌ها و فایل‌ها، از فضای مشتریان دائمی استفاده کنید.</p>
              <button type="button" className="mw-text-action" onClick={onAccount}>ورود به حساب <span>←</span></button>
            </article>
          </div>
        </section>

        <section className="mw-section mw-faq" id="mw-faq">
          <div className="mw-section-heading">
            <div>
              <span className="mw-section-kicker">پرسش‌های متداول</span>
              <h2>پیش از شروع، <em>این نکات را بدانید</em></h2>
            </div>
          </div>
          <div className="mw-faq-list">
            {faqs.map((faq) => (
              <details key={faq.question} onToggle={(event) => {
                const summary = event.currentTarget.querySelector('summary')
                if (summary) summary.setAttribute('aria-expanded', String(event.currentTarget.open))
              }}>
                <summary aria-expanded="false">{faq.question}<span aria-hidden="true">＋</span></summary>
                <p>{faq.answer}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="mw-contact" id="mw-contact">
          <div>
            <span className="mw-section-kicker">ارتباط با ما</span>
            <h2>برای فروش، اجرا یا <em>مشاوره وال‌پست</em></h2>
            <p>به مدیریت مهندس شاهو چکاله</p>
          </div>
          <div className="mw-contact-locations">
            {hasSiteValue(SITE_CONFIG.contact.officeAddress) && <article><span>دفتر</span><strong>{SITE_CONFIG.contact.officeAddress}</strong></article>}
            {hasSiteValue(SITE_CONFIG.contact.workshopAddress) && <article><span>کارگاه</span><strong>{SITE_CONFIG.contact.workshopAddress}</strong></article>}
            {hasSiteValue(SITE_CONFIG.contact.phone) && <article><span>تلفن</span><strong><a href={`tel:${SITE_CONFIG.contact.phone.replace(/[^+0-9]/g, '')}`}>{SITE_CONFIG.contact.phone}</a></strong></article>}
            {hasSiteValue(SITE_CONFIG.contact.email) && <article><span>ایمیل</span><strong><a href={`mailto:${SITE_CONFIG.contact.email}`}>{SITE_CONFIG.contact.email}</a></strong></article>}
            {hasSiteValue(SITE_CONFIG.contact.businessHours) && <article><span>ساعات کاری</span><strong>{SITE_CONFIG.contact.businessHours}</strong></article>}
          </div>
          <button type="button" className="mw-button mw-button-primary" onClick={() => { trackSiteEvent('contact_click'); goTo('محاسبه توسط مهندس') }}>ثبت درخواست و ارسال نقشه</button>
        </section>
      </main>

      {(hasSiteValue(SITE_CONFIG.contact.phone) || hasSiteValue(SITE_CONFIG.contact.whatsapp)) && (
        <div className="mw-floating-contact" aria-label="راه‌های ارتباطی سریع">
          {hasSiteValue(SITE_CONFIG.contact.phone) && <a href={`tel:${SITE_CONFIG.contact.phone.replace(/[^+0-9]/g, '')}`} onClick={() => trackSiteEvent('contact_click')}>تماس</a>}
          {hasSiteValue(SITE_CONFIG.contact.whatsapp) && <a href={`https://wa.me/${SITE_CONFIG.contact.whatsapp.replace(/\D/g, '')}`} target="_blank" rel="noopener noreferrer" onClick={() => trackSiteEvent('whatsapp_click')}>واتساپ</a>}
        </div>
      )}

        {(SITE_CONFIG.trust.portfolio.length > 0 ||
          SITE_CONFIG.trust.testimonials.length > 0 ||
          hasSiteValue(SITE_CONFIG.engineer.name) ||
          hasSiteValue(SITE_CONFIG.trust.deliveryCoverage) ||
          hasSiteValue(SITE_CONFIG.trust.warranty) ||
          SITE_CONFIG.trust.paymentMethods.length > 0) && (
          <section className="mw-section mw-trust-details" aria-label="اطلاعات تکمیلی و اعتماد">
            {hasSiteValue(SITE_CONFIG.engineer.name) && (
              <article><h2>مهندس مسئول</h2><p>{SITE_CONFIG.engineer.name}</p>{hasSiteValue(SITE_CONFIG.engineer.registrationNumber) && <p>شماره نظام مهندسی: {SITE_CONFIG.engineer.registrationNumber}</p>}</article>
            )}
            {SITE_CONFIG.trust.portfolio.length > 0 && (
              <article><h2>نمونه‌کارها</h2><div className="mw-portfolio-grid">{SITE_CONFIG.trust.portfolio.map((item) => <figure key={item.image}><img src={item.image} alt={item.alt || 'نمونه‌کار وال‌پست'} /><figcaption>{item.caption}</figcaption></figure>)}</div></article>
            )}
            {SITE_CONFIG.trust.testimonials.length > 0 && (
              <article><h2>دیدگاه مشتریان</h2>{SITE_CONFIG.trust.testimonials.map((item, index) => <blockquote key={index}><p>{item.text}</p><cite>{item.author}</cite></blockquote>)}</article>
            )}
            {hasSiteValue(SITE_CONFIG.trust.deliveryCoverage) && <article><h2>محدوده ارسال</h2><p>{SITE_CONFIG.trust.deliveryCoverage}</p>{hasSiteValue(SITE_CONFIG.trust.deliveryTime) && <p>زمان تحویل: {SITE_CONFIG.trust.deliveryTime}</p>}</article>}
            {hasSiteValue(SITE_CONFIG.trust.warranty) && <article><h2>گارانتی</h2><p>{SITE_CONFIG.trust.warranty}</p></article>}
            {SITE_CONFIG.trust.paymentMethods.length > 0 && <article><h2>روش‌های پرداخت</h2><ul>{SITE_CONFIG.trust.paymentMethods.map((method) => <li key={method}>{method}</li>)}</ul></article>}
          </section>
        )}

      <footer className="mw-site-footer">
        <a className="mw-brand" href="#mw-home">
          <span className="mw-brand-mark" aria-hidden="true">و</span>
          <span className="mw-brand-name"><strong>مهندس وال‌پست</strong><small>فروش و اجرای تخصصی وال‌پست</small></span>
        </a>
        <p>اطلاعات، برآوردها و تصاویر فنی این وب‌سایت باید پیش از استفاده اجرایی با مشخصات پروژه و ضوابط معتبر کنترل شوند.</p>
        <nav className="mw-footer-links" aria-label="پیوندهای تکمیلی">
          <a href="/terms.html">قوانین و شرایط استفاده</a>
          <a href="/privacy.html">حریم خصوصی</a>
          <a href="#mw-technical">منابع فنی</a>
          <a href="#mw-products">محصولات</a>
        </nav>
        <span>© {new Intl.DateTimeFormat('fa-IR-u-ca-persian', { year: 'numeric' }).format(new Date())} Mohandes Wallpost</span>
      </footer>
    </div>
  )
}
