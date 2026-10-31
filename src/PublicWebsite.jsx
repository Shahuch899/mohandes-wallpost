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

  const portfolio = Array.isArray(SITE_CONFIG.trust.portfolio) ? SITE_CONFIG.trust.portfolio : []

  return (
    <div className="mw-public-site mw-home-simple" dir="rtl">
      <a className="mw-skip-link" href="#mw-main">رفتن به محتوای اصلی</a>
      <header className="mw-site-header">
        <a className="mw-brand" href="#mw-home" aria-label="مهندس وال‌پست، صفحه اصلی">
          <span className="mw-brand-mark" aria-hidden="true">و</span>
          <span className="mw-brand-name">
            <strong>مهندس وال‌پست</strong>
            <small>فروش و اجرای تخصصی وال‌پست</small>
          </span>
        </a>
        <nav className="mw-site-nav" aria-label="ناوبری وب‌سایت">
          <a href="#mw-portfolio">نمونه‌کارها و پوسترها</a>
          <a href="#mw-prices">قیمت مصالح</a>
          <a href="#mw-about">درباره ما</a>
          <button type="button" onClick={() => goTo('قوانین و ضوابط وال‌پست')}>ضوابط و مقررات</button>
          <button type="button" onClick={() => goTo('دستیار هوشمند مهندسی')}>دستیار هوشمند AI</button>
        </nav>
        <div className="mw-header-actions">
          <button type="button" className="mw-button mw-button-quiet" onClick={onAccount}>
            {userEmail ? 'حساب من' : 'ورود مشتریان'}
          </button>
        </div>
      </header>

      <main id="mw-main" className="mw-home-main">
        <section className="mw-home-banner" id="mw-home">
          <div className="mw-home-banner-copy">
            <span className="mw-eyebrow"><span /> مهندس وال‌پست</span>
            <h1>فروش و اجرای تخصصی وال‌پست</h1>
            <p>محصولات، قیمت مصالح و ابزار محاسبه وال‌پست؛ ساده و در دسترس.</p>
            <div className="mw-home-banner-actions">
              <button type="button" className="mw-button mw-button-primary" onClick={() => goTo('قیمت روز محصولات')}>مشاهده قیمت مصالح</button>
              <button type="button" className="mw-button mw-button-outline" onClick={() => goTo('محاسبات وال‌پست')}>محاسبه وال‌پست</button>
              <button type="button" className="mw-button mw-button-outline" onClick={() => goTo('دستیار هوشمند مهندسی')}>گفتگو با دستیار AI</button>
            </div>
          </div>
          <div className="mw-home-banner-art" aria-hidden="true">
            <span className="mw-home-banner-line line-one" />
            <span className="mw-home-banner-line line-two" />
            <strong>WALLPOST</strong>
            <small>ENGINEERING · STEEL · CONSTRUCTION</small>
          </div>
        </section>

        <section className="mw-home-shortcuts" aria-label="دسترسی سریع">
          <button type="button" className="mw-home-shortcut" onClick={() => goTo('محاسبات وال‌پست')}>
            <span className="mw-home-shortcut-icon">⌗</span>
            <strong>محاسبه وال‌پست</strong>
            <small>محاسبه دستی و برآورد مصالح</small>
            <b>ورود به محاسبه ←</b>
          </button>
          <button type="button" className="mw-home-shortcut" onClick={() => userEmail ? goTo('تحلیل هوشمند نقشه') : onAccount()}>
            <span className="mw-home-shortcut-icon">⌕</span>
            <strong>تحلیل هوشمند نقشه</strong>
            <small>ارسال نقشه برای تحلیل با هوش مصنوعی</small>
            <b>شروع تحلیل ←</b>
          </button>
          <button type="button" className="mw-home-shortcut" onClick={() => goTo('قیمت روز محصولات')}>
            <span className="mw-home-shortcut-icon">▤</span>
            <strong>قیمت مصالح و سبد خرید</strong>
            <small>انتخاب محصول و تعیین تعداد دلخواه</small>
            <b>مشاهده محصولات ←</b>
          </button>
          <button type="button" className="mw-home-shortcut" onClick={() => goTo('دستیار هوشمند مهندسی')}>
            <span className="mw-home-shortcut-icon">✦</span>
            <strong>دستیار هوشمند مهندسی</strong>
            <small>پرسش فنی، بررسی تصویر و راهنمای ابزارها</small>
            <b>شروع گفتگو ←</b>
          </button>
        </section>

        <section className="mw-home-portfolio" id="mw-portfolio">
          <div className="mw-home-section-heading">
            <div><span className="mw-section-kicker">ویترین مهندس وال‌پست</span><h2>نمونه‌کارها و پوسترهای تبلیغاتی</h2></div>
            <span>گالری تصاویر</span>
          </div>
          {portfolio.length > 0 ? (
            <div className="mw-home-portfolio-grid">
              {portfolio.map((item) => (
                <figure key={item.image}>
                  <img src={item.image} alt={item.alt || item.caption || 'تصویر وال‌پست'} loading="lazy" />
                  {item.caption && <figcaption>{item.caption}</figcaption>}
                </figure>
              ))}
            </div>
          ) : (
            <div className="mw-home-portfolio-empty">
              <span>گالری تصاویر مهندس وال‌پست</span>
              <strong>نمونه‌کارها و پوسترهای تبلیغاتی</strong>
              <p>تصاویر واقعی پروژه‌ها و طرح‌های تبلیغاتی از بخش مدیریت قابل اضافه‌شدن هستند.</p>
            </div>
          )}
        </section>

        <section className="mw-home-prices" id="mw-prices">
          <div className="mw-home-section-heading">
            <div><span className="mw-section-kicker">فروش محصولات</span><h2>قیمت مصالح و محصولات وال‌پست</h2></div>
            <p>تعداد هر کالا را وارد کنید و اقلام موردنیاز را به پیش‌فاکتور اضافه کنید.</p>
          </div>
          <Suspense fallback={<div className="mw-product-loading" role="status">در حال بارگذاری قیمت‌ها…</div>}>
            <ProductPricing />
          </Suspense>
        </section>

        <section className="mw-home-about" id="mw-about">
          <div><span className="mw-section-kicker">درباره مجموعه</span><h2>مهندس وال‌پست</h2><p>فروش و اجرای تخصصی وال‌پست، تأمین مقاطع و اتصالات و ارائه ابزارهای محاسبه و برآورد.</p></div>
          <button type="button" className="mw-button mw-button-outline" onClick={() => goTo('محاسبه توسط مهندس')}>درخواست مشاوره و بررسی نقشه</button>
        </section>
      </main>

      <footer className="mw-site-footer mw-home-footer">
        <a className="mw-brand" href="#mw-home"><span className="mw-brand-mark" aria-hidden="true">و</span><span className="mw-brand-name"><strong>مهندس وال‌پست</strong><small>فروش و اجرای تخصصی وال‌پست</small></span></a>
        <nav className="mw-footer-links" aria-label="پیوندهای تکمیلی">
          <button type="button" onClick={() => goTo('قوانین و ضوابط وال‌پست')}>ضوابط و مقررات</button>
          <a href="/terms.html">شرایط استفاده</a>
          <a href="/privacy.html">حریم خصوصی</a>
          <a href="#mw-about">درباره ما</a>
        </nav>
        <span>© {new Intl.DateTimeFormat('fa-IR-u-ca-persian', { year: 'numeric' }).format(new Date())} مهندس وال‌پست</span>
      </footer>
    </div>
  )
}
