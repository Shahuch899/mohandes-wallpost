// Preliminary material takeoff based on user-provided draft rules, not a verified code calculation.
const nonNegativeCount = (value) => {
  const number = Number(value)
  return Number.isFinite(number) && number >= 0 ? Math.floor(number) : 0
}

/**
 * Produces a transparent preliminary hardware list.
 * Each sliding vertical post: one 10x20 plate, two SSA 10x90 expansion bolts, one sliding channel.
 * Each listed assembly channel: two fasteners of ONE selected type (screws+plugs OR anchor bolts).
 */
export function estimateWallpostHardware({
  slidingPostCount = 0,
  columnChannelCount = 0,
  beamChannelCount = 0,
  fastenerType = 'screwPlug',
} = {}) {
  const slidingPosts = nonNegativeCount(slidingPostCount)
  const columnChannels = nonNegativeCount(columnChannelCount)
  const beamChannels = nonNegativeCount(beamChannelCount)
  const channelCount = columnChannels + beamChannels
  const useAnchors = fastenerType === 'anchorBolt'

  return {
    source: 'user-rules-draft-2026-10-21',
    inputs: { slidingPostCount: slidingPosts, columnChannelCount: columnChannels, beamChannelCount: beamChannels, fastenerType: useAnchors ? 'anchorBolt' : 'screwPlug' },
    items: [
      { key: 'plate_10x20', name: 'صفحه ۱۰×۲۰', unit: 'عدد', quantity: slidingPosts },
      { key: 'ssa_10x90', name: 'رول‌بولت انبساطی SSA ۱۰×۹۰', unit: 'عدد', quantity: slidingPosts * 2 },
      { key: 'sliding_channel', name: 'ناودانی کشویی', unit: 'عدد', quantity: slidingPosts },
      { key: 'assembly_channel_30cm', name: 'ناودانی مونتاژی ۳۰ سانتی‌متری کنار ستون', unit: 'عدد', quantity: columnChannels },
      { key: 'assembly_channel_20cm', name: 'ناودانی مونتاژی ۲۰ سانتی‌متری زیر تیر', unit: 'عدد', quantity: beamChannels },
      { key: 'screw_10x80', name: 'پیچ ۱۰×۸۰', unit: 'عدد', quantity: useAnchors ? 0 : channelCount * 2 },
      { key: 'wall_plug', name: 'رول‌پلاک مناسب پیچ ۱۰×۸۰', unit: 'عدد', quantity: useAnchors ? 0 : channelCount * 2 },
      { key: 'anchor_bolt_10x80', name: 'انکربولت ۱۰×۸۰', unit: 'عدد', quantity: useAnchors ? channelCount * 2 : 0 },
    ],
    warnings: [
      'این فهرست فقط بر اساس قواعد اولیه ثبت‌شده توسط کاربر ساخته شده و تأیید آیین‌نامه‌ای یا نقشه اجرایی نیست.',
      'تعداد ناودانی‌های اتصال باید از هندسه واقعی دیوار، ابتدا/انتها، بازشوها و جزئیات پروژه تعیین شود.',
      'برای هر ناودانی مونتاژی فقط یکی از دو گزینه اتصال محاسبه شده است؛ پیچ و رول‌پلاک و انکربولت هم‌زمان شمرده نشده‌اند.',
      'ابعاد صفحه و مشخصات پیچ/رول‌بولت باید پیش از خرید با جزئیات اجرایی و بستر اتصال کنترل شوند.',
    ],
  }
}
