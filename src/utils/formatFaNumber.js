export function formatFaNumber(value, options = {}) {
  if (value === null || value === undefined || value === '') return ''
  if (typeof value === 'number' && Number.isFinite(value)) {
    return new Intl.NumberFormat('fa-IR', options).format(value)
  }
  return String(value)
    .replace(/[0-9]/g, (digit) => '۰۱۲۳۴۵۶۷۸۹'[Number(digit)])
    .replace(/,/g, '٬')
}

export function formatFaMoney(value) {
  const amount = Number(value)
  return Number.isFinite(amount)
    ? formatFaNumber(Math.round(amount), { maximumFractionDigits: 0 }) + ' تومان'
    : '—'
}
