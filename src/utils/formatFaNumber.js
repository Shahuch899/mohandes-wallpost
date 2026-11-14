const persianDigits = '۰۱۲۳۴۵۶۷۸۹'
const arabicDigitMap = {
  '٠': '۰', '١': '۱', '٢': '۲', '٣': '۳', '٤': '۴',
  '٥': '۵', '٦': '۶', '٧': '۷', '٨': '۸', '٩': '۹',
}

export function formatFaNumber(value, options = {}) {
  if (value === null || value === undefined || value === '') return ''
  if (typeof value === 'number' && Number.isFinite(value)) {
    return new Intl.NumberFormat('fa-IR', options).format(value)
  }

  return String(value)
    .replace(/[0-9٠-٩]/g, (digit) => (
      digit >= '0' && digit <= '9'
        ? persianDigits[Number(digit)]
        : arabicDigitMap[digit]
    ))
    .replace(/,/g, '٬')
}

export function formatFaMoney(value) {
  const amount = Number(value)
  return Number.isFinite(amount)
    ? formatFaNumber(Math.round(amount), { maximumFractionDigits: 0 }) + ' تومان'
    : '—'
}
