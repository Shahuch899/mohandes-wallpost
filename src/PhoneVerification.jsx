import { useEffect, useState } from 'react'

const roles = ['مهندس', 'استادکار جوشکار', 'کارفرما', 'سایر']

async function postJson(url, body) {
  const response = await fetch(url, {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    cache: 'no-store',
    body: JSON.stringify(body),
  })
  const data = await response.json().catch(() => ({}))
  return { response, data }
}

export default function PhoneVerification({ onVerifiedChange }) {
  const [phone, setPhone] = useState('')
  const [role, setRole] = useState(roles[0])
  const [code, setCode] = useState('')
  const [sent, setSent] = useState(false)
  const [verified, setVerified] = useState(false)
  const [verifiedPhone, setVerifiedPhone] = useState('')
  const [verifiedRole, setVerifiedRole] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  useEffect(() => {
    let cancelled = false
    fetch('/api/auth/phone-status', { credentials: 'same-origin', cache: 'no-store' })
      .then(async (response) => {
        const data = await response.json().catch(() => ({}))
        if (cancelled) return
        const isVerified = Boolean(response.ok && data.ok && data.verified)
        setVerified(isVerified)
        if (isVerified) {
          setVerifiedPhone(data.phone || '')
          setVerifiedRole(data.role || '')
          setMessage('')
        }
        onVerifiedChange?.(isVerified)
      })
      .catch(() => {
        if (!cancelled) onVerifiedChange?.(false)
      })
    return () => { cancelled = true }
  }, [onVerifiedChange])

  async function sendCode(event) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setMessage('')
    try {
      const { response, data } = await postJson('/api/auth/phone-send', { phone, role })
      if (!response.ok || !data.ok) {
        setMessage(data.message || 'ارسال کد تأیید انجام نشد.')
        return
      }
      if (data.alreadyVerified) {
        setMessage('شماره در یک نشست دیگر تأیید شده است. وضعیت این مرورگر را تازه‌سازی کن یا دوباره کد بگیر.')
        return
      }
      setSent(true)
      setCode('')
      setMessage(data.message || 'کد تأیید ارسال شد.')
    } catch {
      setMessage('اتصال به سرویس ارسال پیامک برقرار نشد.')
    } finally {
      setBusy(false)
    }
  }

  async function verifyCode(event) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setMessage('')
    try {
      const { response, data } = await postJson('/api/auth/phone-verify', { phone, code })
      if (!response.ok || !data.ok || !data.verified) {
        setMessage(data.message || 'کد تأیید بررسی نشد.')
        return
      }
      setVerified(true)
      setVerifiedPhone(data.phone || phone)
      setVerifiedRole(data.role || role)
      setSent(false)
      setCode('')
      setMessage('شماره موبایل تأیید شد. حالا می‌توانی تحلیل نقشه را انجام بدهی.')
      onVerifiedChange?.(true)
    } catch {
      setMessage('ارتباط با سرویس بررسی کد برقرار نشد.')
    } finally {
      setBusy(false)
    }
  }

  const panelStyle = {
    border: '1px solid #e2e7ee',
    borderRadius: '14px',
    padding: '16px',
    margin: '0 0 18px',
    background: '#fff',
    display: 'grid',
    gap: '12px',
  }
  const inputStyle = {
    width: '100%',
    boxSizing: 'border-box',
    border: '1px solid #d6dce5',
    borderRadius: '9px',
    padding: '11px 12px',
    fontSize: '15px',
    background: '#fff',
    color: '#1e293b',
  }
  const labelStyle = { display: 'grid', gap: '7px', fontSize: '13px', fontWeight: 700, color: '#303846' }
  const buttonStyle = {
    border: 0,
    borderRadius: '9px',
    padding: '12px 14px',
    background: '#f2bd27',
    color: '#171717',
    fontWeight: 800,
    fontSize: '14px',
    cursor: busy ? 'wait' : 'pointer',
    opacity: busy ? 0.7 : 1,
  }

  return (
    <section className="phone-verification-panel" dir="rtl" style={panelStyle} aria-labelledby="phone-verification-title">
      <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
        <span aria-hidden="true" style={{ display: 'grid', placeItems: 'center', width: '42px', height: '42px', flexShrink: 0, borderRadius: '12px', background: '#fff3c4', fontSize: '22px' }}>☎</span>
        <div>
          <h3 id="phone-verification-title" style={{ margin: '0 0 4px', fontSize: '16px', color: '#20242b' }}>تأیید شماره موبایل</h3>
          <p style={{ margin: 0, fontSize: '12px', lineHeight: 1.8, color: '#667085' }}>برای جلوگیری از درخواست‌های ناشناس، پیش از تحلیل نقشه شماره را تأیید کن.</p>
        </div>
      </div>

      {verified ? (
        <div role="status" style={{ borderRadius: '10px', padding: '12px', background: '#f0fdf4', color: '#166534', lineHeight: 1.9, fontSize: '13px' }}>
          <strong>شماره تأیید شده است ✓</strong>
          <div>موبایل: {verifiedPhone}</div>
          {verifiedRole && <div>عنوان: {verifiedRole}</div>}
        </div>
      ) : (
        <form onSubmit={sent ? verifyCode : sendCode} style={{ display: 'grid', gap: '12px' }}>
          <label style={labelStyle}>
            شماره موبایل ایران
            <input
              style={{ ...inputStyle, direction: 'ltr', textAlign: 'left' }}
              type="tel"
              inputMode="tel"
              autoComplete="tel-national"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              placeholder="09123456789"
              maxLength={20}
              required
              disabled={busy || sent}
            />
          </label>
          <label style={labelStyle}>
            عنوان شما
            <select style={inputStyle} value={role} onChange={(event) => setRole(event.target.value)} disabled={busy || sent}>
              {roles.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>

          {sent && (
            <label style={labelStyle}>
              کد ۶ رقمی پیامک‌شده
              <input
                style={{ ...inputStyle, direction: 'ltr', textAlign: 'left', letterSpacing: '5px' }}
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                value={code}
                onChange={(event) => setCode(event.target.value)}
                placeholder="••••••"
                maxLength={8}
                required
                disabled={busy}
              />
            </label>
          )}

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            <button type="submit" style={buttonStyle} disabled={busy}>
              {busy ? 'لطفاً صبر کن…' : sent ? 'تأیید کد و ادامه' : 'ارسال کد پیامکی'}
            </button>
            {sent && <button type="button" style={{ ...buttonStyle, background: '#eef1f5' }} disabled={busy} onClick={() => { setSent(false); setCode(''); setMessage('') }}>تغییر شماره</button>}
          </div>
        </form>
      )}

      {message && <p role="status" style={{ margin: 0, padding: '10px 11px', borderRadius: '9px', background: '#fff7e6', color: '#7a4310', fontSize: '13px', lineHeight: 1.8 }}>{message}</p>}
      <small style={{ color: '#7b8494', lineHeight: 1.8 }}>کد تا ۱۰ دقیقه اعتبار دارد. برای امنیت، کد را با کسی به اشتراک نگذار.</small>
    </section>
  )
}
