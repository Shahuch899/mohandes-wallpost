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
    navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).catch((error) => {
    })
  })
}

class AppErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, errorMessage: '', componentStack: '' }
  }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  componentDidCatch(error, info) {
    this.setState({
      errorMessage: String(error?.message || error || 'خطای نامشخص').slice(0, 1200),
      componentStack: String(info?.componentStack || '').slice(0, 2400),
    })
  }

  render() {
    if (this.state.hasError) {
      return (
        <main dir="rtl" lang="fa" role="alert" style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24, background: '#ffffff', color: '#263442', textAlign: 'center', fontFamily: 'Tahoma, Arial, sans-serif' }}>
          <section>
            <h1>نمایش این بخش با مشکل روبه‌رو شد</h1>
            <p>لطفاً صفحه را دوباره بارگذاری کنید. اطلاعات ذخیره‌شدهٔ شما حذف نشده است.</p>
            {this.state.errorMessage && <details open style={{ maxWidth: 720, margin: '16px auto', padding: 12, textAlign: 'left', direction: 'ltr', background: '#f4f6f8', borderRadius: 8, overflowWrap: 'anywhere' }}><summary style={{ cursor: 'pointer' }}>جزئیات خطا برای عیب‌یابی</summary><pre style={{ whiteSpace: 'pre-wrap', fontSize: 12 }}>{this.state.errorMessage}{this.state.componentStack ? `\\n\\n${this.state.componentStack}` : ''}</pre></details>}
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
