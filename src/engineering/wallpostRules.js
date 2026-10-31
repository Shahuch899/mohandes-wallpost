export const DEFAULT_WALLPOST_RULES = Object.freeze({
  version: 'mw-user-rules-1.0',
  source: 'پارامترهای اجرایی اعلام‌شده توسط مالک پروژه؛ نیازمند کنترل مهندس مسئول',
  thresholds: {
    intermediateHReviewMeters: 4.5,
    horizontalMemberReviewClearHeightMeters: 3.5,
  },
  columnConnection: {
    interruptedChannelLengthCm: 30,
    webCmFor15CmWall: 15.5,
    flangeCm: 7,
    sheetThicknessMm: 2,
    note: 'نمونه برای دیوار ۱۵ سانتی‌متری و شرایط اتصال مربوط؛ ابعاد بر اساس ضخامت دیوار و فاصله اجرایی کنترل شود.',
  },
  underBeamConnection: {
    interruptedChannelLengthCm: 20,
    webCmFor15CmWall: 15.5,
    flangeCm: 7,
    nominalSpacingMeters: 1,
    note: 'فاصله اسمی حدود ۱ متر است؛ تعداد نهایی به هندسه و جزئیات اتصال وابسته است.',
  },
  verticalProfiles: {
    webCmFor15CmWall: 15.5,
    flangeCm: 5,
    exampleHeightCm: 300,
    note: 'ابعاد نمونه H/U؛ طول واقعی از ارتفاع خالص و جزئیات پروژه تعیین می‌شود.',
  },
  basePlate: {
    widthCm: 10,
    lengthCm: 20,
    thicknessMm: 4,
    slottedHoleCount: 2,
  },
  slidingConnection: {
    suppliedDimensionsText: '۲۰ × ۱۶ × ۶',
    unitsConfirmed: false,
  },
  fastening: {
    screwSize: '#8',
    screwCountPerInterruptedChannel: 2,
    wallPlug: 'مناسب با بستر اتصال و جزئیات مصوب',
  },
})

const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹'
const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩'

export function parseEngineeringNumber(value) {
  if (value === null || value === undefined || String(value).trim() === '') return null
  const normalized = String(value)
    .replace(/[۰-۹]/g, (digit) => String(PERSIAN_DIGITS.indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String(ARABIC_DIGITS.indexOf(digit)))
    .replace(/[٬،,\s]/g, '')
    .replace(/٫/g, '.')
    .trim()
  const parsed = Number(normalized)
  return Number.isFinite(parsed) ? parsed : null
}

/** Evaluates only owner-supplied review thresholds; it does not establish code compliance. */
export function evaluateWallpostReview({
  wallRecommendations = [],
  clearWallHeightMeters = '',
  rules = DEFAULT_WALLPOST_RULES,
} = {}) {
  const walls = (Array.isArray(wallRecommendations) ? wallRecommendations : []).map((wall, index) => {
    const length = parseEngineeringNumber(wall?.lengthMeters)
    let status = 'insufficient-data'
    let action = 'طول آزاد قابل اتکا در نتیجه تحلیل موجود نیست؛ اندازه‌گذاری و بازبینی لازم است.'
    if (length !== null && length > 0) {
      if (length > rules.thresholds.intermediateHReviewMeters) {
        status = 'review-required'
        action = 'طول آزاد از آستانه ورودی مالک بیشتر است؛ نیاز به بررسی وادار میانی H توسط مهندس مسئول دارد.'
      } else {
        status = 'threshold-not-exceeded'
        action = 'این طول از آستانه ورودی مالک عبور نمی‌کند؛ این موضوع به‌تنهایی نبود نیاز به وادار را ثابت نمی‌کند.'
      }
    }
    return {
      id: String(wall?.wallLabel || 'wall-' + (index + 1)),
      label: String(wall?.wallLabel || 'دیوار ' + (index + 1)),
      lengthMeters: length,
      status,
      action,
    }
  })

  const clearHeight = parseEngineeringNumber(clearWallHeightMeters)
  let horizontal = {
    status: 'insufficient-data',
    action: 'ارتفاع خالص دیوار وارد نشده است؛ ارتفاع طبقه جایگزین آن نیست.',
    clearHeightMeters: null,
  }
  if (clearHeight !== null && clearHeight > 0) {
    horizontal = {
      status: clearHeight > rules.thresholds.horizontalMemberReviewClearHeightMeters
        ? 'review-required'
        : 'threshold-not-exceeded',
      clearHeightMeters: clearHeight,
      action: clearHeight > rules.thresholds.horizontalMemberReviewClearHeightMeters
        ? 'ارتفاع خالص اعلام‌شده از آستانه ورودی مالک بیشتر است؛ نیاز به بررسی عضو افقی توسط مهندس مسئول دارد.'
        : 'ارتفاع خالص اعلام‌شده از آستانه ورودی مالک عبور نمی‌کند؛ این موضوع به‌تنهایی تأیید طراحی نیست.',
    }
  }

  const reviewCount = walls.filter((wall) => wall.status === 'review-required').length
    + (horizontal.status === 'review-required' ? 1 : 0)
  const missingCount = walls.filter((wall) => wall.status === 'insufficient-data').length
    + (horizontal.status === 'insufficient-data' ? 1 : 0)

  return {
    ruleSetVersion: rules.version,
    source: rules.source,
    status: reviewCount > 0 ? 'review-required' : missingCount > 0 ? 'needs-input' : 'informational',
    reviewCount,
    missingCount,
    walls,
    horizontal,
  }
}
