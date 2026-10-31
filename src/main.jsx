import { Component, StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

const analyticsToken = import.meta.env.VITE_CF_ANALYTICS_TOKEN
if (analyticsToken && !document.querySelector('script[data-mw-cf-analytics]')) {
  const analyticsScript = document.createElement('script')
  analyticsScript.src = 'https://static.cloudflareinsights.com/beacon.min.js'
  analyticsScript.defer = true
  analyticsScript.dataset.mwCfAnalytics = 'true'
  analyticsScript.setAttribute('data-cf-beacon', JSON.stringify({ token: analyticsToken, spa: true }))
  document.head.appendChild(analyticsScript)
}


if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((error) => {
    })
  })
}

class AppErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false }
  }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  render() {
    if (this.state.hasError) {
      return (
        <main dir="rtl" lang="fa" role="alert" style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24, background: '#0b1119', color: '#eef3f8', textAlign: 'center', fontFamily: 'Tahoma, Arial, sans-serif' }}>
          <section>
            <h1>نمایش این بخش با مشکل روبه‌رو شد</h1>
            <p>لطفاً صفحه را دوباره بارگذاری کنید. اطلاعات ذخیره‌شدهٔ شما حذف نشده است.</p>
            <button type="button" onClick={() => window.location.reload()} style={{ minHeight: 48, marginTop: 20, padding: '0 24px', border: 0, borderRadius: 12, background: '#efb84c', color: '#171b21', fontWeight: 700 }}>بارگذاری دوباره</button>
          </section>
        </main>
      )
    }
    return this.props.children
  }
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AppErrorBoundary>
      <App />
    </AppErrorBoundary>
  </StrictMode>,
)
