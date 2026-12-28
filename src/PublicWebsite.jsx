import ProductPricing from './ProductPricing.jsx'
import IndustrialCatalog from './IndustrialCatalog.jsx'
import './PublicWebsite.css'

export default function PublicWebsite({ onNavigate, onAccount, userEmail }) {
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
        <a className="mw-brand mw-home-logo" href="#mw-main" aria-label="صفحه نخست مهندس وال‌پست">
          <img src="/images/mohandes-wallpost-logo.svg" alt="مهندس وال‌پست" width="600" height="248" decoding="async" />
        </a>
        <a className="mw-industrial-nav" href="#mw-industrial">محصولات و خدمات صنعتی</a>
        <a
          href="/admin/"
          aria-label="ورود مدیر سامانه"
          style={{ marginInlineStart: 'auto', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', padding: '7px 11px', border: '1px solid #e2bf43', borderRadius: '8px', color: '#775a04', background: '#fff9df', textDecoration: 'none', fontSize: '12px', fontWeight: 800, whiteSpace: 'nowrap' }}
        >
          ورود مدیر
        </a>
      </header>

      <main id="mw-main" className="mw-home-minimal-main">
        <div className="mw-home-minimal-title">
          <h1>مهندس وال‌پست</h1>
          <p>فروش و اجرای تخصصی وال‌پست</p>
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

        <IndustrialCatalog />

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
      </main>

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
          <span>© مهندس وال‌پست</span>
          <a href="/privacy.html">حریم خصوصی</a>
          <a href="/terms.html">شرایط استفاده</a>
        </div>
      </footer>
    </div>
  )
}
