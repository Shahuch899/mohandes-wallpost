// User-supplied early prototype rules; not a verified interpretation of Standard 2800 or another code.
export const WALLPOST_RULES_VERSION = 'user-rules-draft-2026-10-21'

const positiveNumber = (value) => {
  const number = Number(value)
  return Number.isFinite(number) && number > 0 ? number : null
}

export function evaluateWallpostRules({ lengthM, heightM, hasFreeEnd = false, openingCount = 0 } = {}) {
  const length = positiveNumber(lengthM)
  const height = positiveNumber(heightM)
  const openings = Number.isFinite(Number(openingCount)) ? Math.max(0, Math.floor(Number(openingCount))) : 0
  const result = {
    version: WALLPOST_RULES_VERSION,
    middlePost: length !== null && length > 4.5,
    horizontalPost: height !== null && height > 3.5,
    endPost: Boolean(hasFreeEnd),
    openingEdgePosts: openings > 0,
    lengthM: length,
    heightM: height,
    openingCount: openings,
    notes: [],
  }

  if (result.middlePost) {
    result.notes.push('قاعده اولیه کاربر: طول آزاد دیوار بیشتر از ۴٫۵ متر است؛ وادار میانی لازم است. محل دقیق باید از هندسه و اندازه‌گذاری معتبر نقشه تعیین و توسط مهندس تأیید شود.')
  } else if (length !== null) {
    result.notes.push('طبق قاعده اولیه ثبت‌شده، طول دیوار از آستانه «بیشتر از ۴٫۵ متر» عبور نکرده است.')
  }

  if (result.horizontalPost) {
    result.notes.push('قاعده اولیه کاربر: ارتفاع دیوار بیشتر از ۳٫۵ متر است؛ وادار افقی برای تقسیم ارتفاع بررسی شود. جزئیات نهایی نیازمند تأیید مهندس است.')
  } else if (height !== null) {
    result.notes.push('طبق قاعده اولیه ثبت‌شده، ارتفاع دیوار از آستانه «بیشتر از ۳٫۵ متر» عبور نکرده است.')
  }

  if (result.endPost) {
    result.notes.push('یک انتهای آزاد برای دیوار ثبت شده است؛ وادار انتهایی لغزشی را بررسی کن.')
  }
  if (result.openingEdgePosts) {
    result.notes.push(`تعداد ${openings} بازشو ثبت شده است؛ وادارهای کناری بازشوها و جزئیات بالای نعل‌درگاه/زیر پنجره باید جداگانه روی نقشه بررسی شوند.`)
  }

  result.notes.push('قاعده اتصال ثبت‌شده توسط کاربر: در اتصال دیوار به ستون و زیر تیر، اتصال صلب مستقیم فرض نشود؛ نوع ناودانی، فاصله‌ها و درز لغزشی باید با جزئیات پروژه کنترل شوند.')
  result.notes.push('درزهای پیشنهادی ثبت‌شده توسط کاربر (۱/۱۰۰ ارتفاع ستون در کنار ستون و حداقل ۲ سانتی‌متر زیر تیر) هنوز به اندازه‌گذاری واقعی و بررسی ضابطه معتبر نیاز دارند.')
  return result
}

/**
 * Material-planning estimate only. It is not a final shop drawing or a code-compliant quantity.
 * Column-side pieces: 30 cm; underside-of-beam pieces: 20 cm, per user-supplied draft.
 */
export function estimateAssemblyChannels(wallLengthM, mode = 'column') {
  const length = positiveNumber(wallLengthM)
  if (length === null) return null
  const pieceLengthCm = mode === 'beam' ? 20 : 30
  // One approximate piece per metre. End conditions and actual spacing are not yet modelled.
  const count = Math.max(1, Math.ceil(length))
  return {
    count,
    pieceLengthCm,
    totalLengthM: Number((count * pieceLengthCm / 100).toFixed(2)),
    mode: mode === 'beam' ? 'beam' : 'column',
    note: 'برآورد تقریبی با فرض حدود یک قطعه در هر متر؛ ابتدا/انتها، بازشوها و جزئیات واقعی اتصال هنوز مدل نشده‌اند. برای سفارش یا اجرا، تعداد را قطعی تلقی نکن.',
  }
}
