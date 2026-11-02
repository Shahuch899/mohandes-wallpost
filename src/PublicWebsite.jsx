import './PublicWebsite.css'

export default function PublicWebsite({ onNavigate, onAccount, userEmail }) {
  function goTo(target) {
    onNavigate(target)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <div className="mw-public-site mw-home-simple" dir="rtl" lang="fa">
      <a className="mw-skip-link" href="#mw-main">رفتن به محتوای اصلی</a>

      <header className="mw-site-header">
        <a className="mw-brand" href="#mw-main" aria-label="مهندس وال‌پست، صفحه اصلی">
          <span className="mw-brand-mark" aria-hidden="true">و</span>
          <span className="mw-brand-name">
            <strong>مهندس وال‌پست</strong>
            <small>فروش و اجرای تخصصی وال‌پست</small>
          </span>
        </a>
        <button type="button" className="mw-home-account" onClick={onAccount}>
          {userEmail ? 'حساب من' : 'ورود مشتریان'}
        </button>
      </header>

      <main id="mw-main" className="mw-home-main">
        <section className="mw-home-content" aria-labelledby="mw-home-title">
          <span className="mw-home-kicker">خدمات تخصصی وال‌پست</span>
          <h1 id="mw-home-title">مهندس وال‌پست</h1>
          <p>محاسبه، برآورد و راهنمای مهندسی وال‌پست؛ در یک محیط ساده و روشن.</p>

          <div className="mw-home-actions">
            <button type="button" className="mw-home-primary" onClick={() => goTo('محاسبات وال‌پست')}>
              شروع محاسبه وال‌پست
            </button>
            <button type="button" className="mw-home-secondary" onClick={() => goTo('دستیار هوشمند مهندسی')}>
              گفتگو با دستیار مهندسی
            </button>
          </div>

          <details className="mw-home-options">
            <summary>گزینه‌های بیشتر</summary>
            <div className="mw-home-options-list">
              <button type="button" onClick={() => goTo('قیمت روز محصولات')}>قیمت روز محصولات</button>
              <button type="button" onClick={() => goTo('قوانین و ضوابط وال‌پست')}>قوانین و ضوابط وال‌پست</button>
              <button type="button" onClick={() => goTo('محاسبه توسط مهندس')}>درخواست بررسی توسط مهندس</button>
              <button type="button" onClick={() => userEmail ? goTo('تحلیل هوشمند نقشه') : onAccount()}>تحلیل هوشمند نقشه</button>
              <button type="button" onClick={onAccount}>پروژه‌ها و حساب کاربری</button>
            </div>
          </details>
        </section>
      </main>

      <footer className="mw-site-footer mw-home-footer">
        <span>مهندس وال‌پست</span>
        <nav className="mw-footer-links" aria-label="پیوندهای قانونی">
          <a href="/terms.html">شرایط استفاده</a>
          <a href="/privacy.html">حریم خصوصی</a>
        </nav>
      </footer>
    </div>
  )
}
