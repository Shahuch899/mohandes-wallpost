import { useEffect, useState } from 'react'
import ProductPricing from './ProductPricing.jsx'
import IndustrialCatalog from './IndustrialCatalog.jsx'
import TrustSections from './TrustSections.jsx'
import QuoteForm from './QuoteForm.jsx'
import { SITE_CONFIG } from './config/site.ts'
import './PublicWebsite.css'
import './Modern.css'

export default function PublicWebsite({ onNavigate, onAccount, userEmail }) {
  const [hash, setHash] = useState(() => window.location.hash)
  useEffect(() => {
    const update = () => { setHash(window.location.hash); if (window.location.hash === '#wallpost') window.scrollTo(0, 0) }
    window.addEventListener('hashchange', update)
    return () => window.removeEventListener('hashchange', update)
  }, [])
  const wallpost = hash === '#wallpost'

  // پس از برگشت از صفحهٔ وال‌پست، به بخش انتخاب‌شده در منو برو
  useEffect(() => {
    if (wallpost || !hash.startsWith('#mw-')) return
    document.getElementById(hash.slice(1))?.scrollIntoView()
  }, [hash, wallpost])

  function goTo(target) {
    onNavigate(target)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function openSmartAnalysis() {
    if (!userEmail) onAccount('تحلیل هوشمند نقشه')
    else goTo('تحلیل هوشمند نقشه')
  }

  return (
    <div className="mw-public-site mw-home-redesign mw-home-minimal" dir="rtl" lang="fa">
      <a className="mw-skip-link" href="#mw-main">رفتن به محتوای اصلی</a>

      <header className="mw-home-minimal-header">
        <a className="mw-brand mw-home-logo" href="#mw-main" aria-label={wallpost ? 'مهندس وال‌پست' : 'صفحه نخست ShahoCo'}>
          {wallpost
            ? <img src="/images/mohandes-wallpost-logo.svg" alt="مهندس وال‌پست" width="600" height="248" decoding="async" />
            : <bdi dir="ltr" style={{ fontSize: 26, fontWeight: 900, color: '#102a43', whiteSpace: 'nowrap' }}>Shaho<span style={{ color: '#b8860b' }}>Co</span></bdi>}
        </a>
        <nav aria-label="تغییر زبان" style={{ marginInlineStart: 'auto', display: 'flex', gap: 10, fontSize: 13, fontWeight: 700 }}>
          <a href="/ar/" lang="ar">العربية</a>
          <a href="/ku/" lang="ckb">کوردی</a>
        </nav>
        <nav className="mw-top-links">
          <a href="#mw-main">خانه</a>
          <a href="#mw-industrial">محصولات</a>
          <a href="#mw-samples">نمونه کارها</a>
          <a href="#wallpost">وال‌پست و قیمت</a>
          <a href="#mw-about">درباره من</a>
          <a href="#mw-quote">استعلام قیمت</a>
          <a href="#mw-contact">تماس</a>
        </nav>
        <a
          href="/admin/"
          aria-label="ورود مدیر سامانه"
          style={{ marginInlineStart: 'auto', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', padding: '7px 11px', border: '1px solid #e2bf43', borderRadius: '8px', color: '#775a04', background: '#fff9df', textDecoration: 'none', fontSize: '12px', fontWeight: 800, whiteSpace: 'nowrap' }}
        >
          ورود مدیر
        </a>
      </header>

      <main id="mw-main" className="mw-home-minimal-main">
        {wallpost ? <>
        <div className="mw-home-minimal-title">
          <h1>وال‌پست</h1>
          <p>فروش و اجرای تخصصی، محاسبه و استعلام قیمت</p>
        </div>
        <section className="mw-home-gallery mw-home-minimal-gallery" aria-labelledby="mw-gallery-title">
          <div className="mw-home-minimal-section-heading">
            <h2 id="mw-gallery-title">نمونه پروژه‌ها</h2>
          </div>
          <div className="mw-home-gallery-grid">
            <figure className="mw-home-gallery-card">
              <img src="/images/IMG_20261112_125117-gallery.webp" alt="نمونه پروژه وال‌پست شماره ۱" width="640" height="420" loading="lazy" decoding="async" />
              <figcaption><strong>نمونه پروژه ۱</strong></figcaption>
            </figure>
            <figure className="mw-home-gallery-card">
              <img src="/images/IMG_20261112_125122-gallery.webp" alt="نمونه پروژه وال‌پست شماره ۲" width="640" height="420" loading="lazy" decoding="async" />
              <figcaption><strong>نمونه پروژه ۲</strong></figcaption>
            </figure>
            <figure className="mw-home-gallery-card">
              <img src="/images/IMG_20261112_125106-gallery.webp" alt="نمونه پروژه وال‌پست شماره ۳" width="640" height="420" loading="lazy" decoding="async" />
              <figcaption><strong>نمونه پروژه ۳</strong></figcaption>
            </figure>
            <figure className="mw-home-gallery-card">
              <img src="/images/IMG_20261112_125115-gallery.webp" alt="نمونه پروژه وال‌پست شماره ۴" width="640" height="420" loading="lazy" decoding="async" />
              <figcaption><strong>نمونه پروژه ۴</strong></figcaption>
            </figure>
          </div>
        </section>

        <section className="mw-home-minimal-workspace" aria-label="سفارش محصولات و بررسی نقشه">
          <aside className="mw-home-minimal-tools">
            <h2>بررسی نقشه</h2>
            <button type="button" className="mw-home-minimal-smart" onClick={openSmartAnalysis}>
              تحلیل هوشمند نقشه
            </button>
            <button type="button" className="mw-home-minimal-engineer" onClick={() => goTo('محاسبه توسط مهندس')}>
              درخواست تحلیل توسط مهندس
            </button>
          </aside>

          <section className="mw-home-minimal-shopping" aria-label="قیمت محصولات و سبد خرید">
            <ProductPricing />
          </section>
        </section>
        </> : <>
        <div className="mw-hero">
          <h1>مهندس معمار، سازنده سازه‌ها و محصولات فلزی</h1>
          <p>تولید و تأمین محصولات فلزی برای مهندسان و پیمانکاران، به‌ویژه در عراق: گاردریل، پایه چراغ و دوربین، سازه پنل خورشیدی و گلخانه، مخزن مدولار، سوله و اسکلت فلزی، و خدمات گالوانیزه.</p>
          <a href="#mw-industrial">مشاهده محصولات</a>
          <a href="#mw-quote">استعلام هوشمند قیمت</a>
        </div>

        <IndustrialCatalog />

        <TrustSections />

        <QuoteForm />

        <section className="mw-hero" id="mw-contact">
          <h2>تماس مستقیم</h2>
          <p>برای ارسال نقشه و عکس یا مشاوره فنی با ما در ارتباط باشید.</p>
          <a href="https://wa.me/989149458870" target="_blank" rel="noopener noreferrer">واتساپ</a>
          <a href="tel:+989149458870">تماس ایران: <bdi dir="ltr">0914-945-8870</bdi></a>
          <a href="tel:+9647501005844">تماس عراق: <bdi dir="ltr">0750-100-5844</bdi></a>
          <address style={{ fontStyle: 'normal', marginTop: 16, lineHeight: 2 }}>
            <p><strong>دفتر، کارگاه و شعبهٔ ۱:</strong> {SITE_CONFIG.contact.workshopAddress}</p>
            <p><strong>شعبهٔ ۲:</strong> {SITE_CONFIG.contact.branch2Address}</p>
          </address>
        </section>
        </>}
      </main>

      <a className="mw-float-wa" href="https://wa.me/989149458870" target="_blank" rel="noopener noreferrer">واتساپ</a>

      <footer className="mw-home-minimal-footer">
        <div className="mw-home-minimal-footer-links" aria-label="راه‌های ارتباطی">
          <button type="button" onClick={() => goTo('دستیار هوشمند مهندسی')}>دستیار مهندسی</button>
          <a href="https://wa.me/989149458870" target="_blank" rel="noopener noreferrer">واتساپ</a>
          <a href="https://t.me/Shahuch89" target="_blank" rel="noopener noreferrer">تلگرام</a>
          <a href="tel:09149458870">تماس</a>
          <a href="mailto:shahoob13@gmail.com">ایمیل</a>
          {userEmail
            ? <button type="button" onClick={() => goTo('مدیریت پروژه‌ها')}>حساب من</button>
            : <button type="button" onClick={() => onAccount()}>ورود مشتریان</button>}
          <a href="/admin/" aria-label="ورود مدیر سامانه">ورود مدیر</a>
        </div>
        <div className="mw-home-minimal-footer-bottom">
          <span>© ShahoCo</span>
          <a href="/privacy.html">حریم خصوصی</a>
          <a href="/terms.html">شرایط استفاده</a>
        </div>
      </footer>
    </div>
  )
}
