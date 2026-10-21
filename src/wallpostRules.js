// Rules supplied by the user for an early prototype. These are not a verified code interpretation.
export const WALLPOST_RULES_VERSION = 'user-rules-draft-2026-10-21'

export function evaluateWallpostRules({ lengthM, heightM } = {}) {
  const length = Number(lengthM)
  const height = Number(heightM)
  const result = {
    version: WALLPOST_RULES_VERSION,
    middlePost: Number.isFinite(length) && length > 4.5,
    horizontalPost: Number.isFinite(height) && height > 3.5,
    lengthM: Number.isFinite(length) && length > 0 ? length : null,
    heightM: Number.isFinite(height) && height > 0 ? height : null,
    notes: [],
  }
  if (result.middlePost) {
    result.notes.push('طول دیوار بیشتر از ۴٫۵ متر است: وادار میانی پیشنهاد می‌شود؛ محل دقیق باید از هندسه و اندازه‌گذاری معتبر نقشه تعیین و توسط مهندس تأیید شود.')
  }
  if (result.horizontalPost) {
    result.notes.push('ارتفاع دیوار بیشتر از ۳٫۵ متر است: وادار افقی برای تقسیم ارتفاع پیشنهاد می‌شود؛ جزئیات و محل دقیق نیازمند بررسی مهندس است.')
  }
  if (!result.middlePost && result.lengthM !== null) {
    result.notes.push('بر اساس قاعده اولیه کاربر، طول دیوار از حد «بیشتر از ۴٫۵ متر» عبور نکرده است.')
  }
  if (!result.horizontalPost && result.heightM !== null) {
    result.notes.push('بر اساس قاعده اولیه کاربر، ارتفاع دیوار از حد «بیشتر از ۳٫۵ متر» عبور نکرده است.')
  }
  return result
}

export function estimateAssemblyChannels(wallLengthM, mode = 'column') {
  const length = Number(wallLengthM)
  if (!Number.isFinite(length) || length <= 0) return null
  // Rough material-planning estimate only; exact end spacing and edge conditions are not yet defined.
  const count = Math.max(1, Math.ceil(length))
  const pieceLengthCm = mode === 'beam' ? 20 : 30
  return {
    count,
    pieceLengthCm,
    totalLengthM: Number((count * pieceLengthCm / 100).toFixed(2)),
    note: 'برآورد تقریبی با فاصله حدود یک متر؛ تعداد قطعی باید با محل ابتدا/انتها و جزئیات اتصال کنترل شود.',
  }
}
