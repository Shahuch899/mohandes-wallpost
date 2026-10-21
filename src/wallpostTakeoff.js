import { estimateAssemblyChannels } from './wallpostRules.js'
import { getSuggestedPostPoints } from './wallpostGeometry.js'
import { estimateWallpostHardware } from './wallpostHardware.js'

// Preliminary takeoff only from entities explicitly confirmed by the user.
// Openings are counted as two side-post locations per confirmed opening, per the user's draft rule.
export function estimateConfirmedPlanTakeoff({ walls = [], openings = [], confirmedEntities = [], fastenerType = 'screwPlug' } = {}) {
  const confirmed = new Set(confirmedEntities)
  const confirmedWalls = walls.filter((wall) => confirmed.has(wall?.id))
  const confirmedOpenings = openings.filter((opening) => confirmed.has(opening?.id))
  const measuredWalls = confirmedWalls.filter((wall) => Number.isFinite(wall?.lengthM) && wall.lengthM > 0)
  const columnChannelCount = measuredWalls.reduce((sum, wall) => sum + (estimateAssemblyChannels(wall.lengthM, 'column')?.count || 0), 0)
  const beamChannelCount = measuredWalls.reduce((sum, wall) => sum + (estimateAssemblyChannels(wall.lengthM, 'beam')?.count || 0), 0)
  const intermediatePostCount = measuredWalls.reduce((sum, wall) => sum + getSuggestedPostPoints(wall).length, 0)
  const unplacedLongWalls = measuredWalls.filter((wall) => wall.lengthM > 4.5 && getSuggestedPostPoints(wall).length === 0).length
  const hardware = estimateWallpostHardware({
    slidingPostCount: confirmedOpenings.length * 2,
    columnChannelCount,
    beamChannelCount,
    fastenerType,
  })
  return {
    confirmedWallCount: confirmedWalls.length,
    confirmedOpeningCount: confirmedOpenings.length,
    measuredWallCount: measuredWalls.length,
    intermediatePostCount,
    unplacedLongWallCount: unplacedLongWalls,
    hardware,
    warnings: [
      'این برآورد فقط از مواردی ساخته شده که کاربر صریحاً در نتیجه تحلیل تأیید کرده است.',
      'برای هر بازشوی تأییدشده دو محل وادار کناری فرض شده؛ جزئیات بالای نعل‌درگاه و زیر پنجره جداگانه بررسی شود.',
      'تعداد ناودانی‌های کنار ستون و زیر تیر فعلاً برآورد تقریبی یک قطعه در هر متر است؛ این مقدار، شمارش دقیق اتصالات واقعی نیست.',
      'وادارهای میانی فقط وقتی شمرده می‌شوند که طول دیوار و مختصات معتبر دو انتهای آن موجود باشد.',
      'این خروجی پیش‌فهرست مصالح است، نه نقشه اجرایی تأییدشده یا محاسبه آیین‌نامه‌ای.',
    ],
  }
}
