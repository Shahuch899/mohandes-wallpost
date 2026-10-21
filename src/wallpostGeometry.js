// Geometry helpers for approximate overlay points. Coordinates are normalized to the source image.
// These are review aids only; AI-derived endpoints are not survey-grade or construction coordinates.
export function getSuggestedPostPoints(wall, maxSpanM = 4.5) {
  const length = Number(wall?.lengthM)
  const coordinates = [wall?.startX, wall?.startY, wall?.endX, wall?.endY]
  if (!Number.isFinite(length) || length <= maxSpanM || !Number.isFinite(maxSpanM) || maxSpanM <= 0) return []
  if (!coordinates.every((value) => Number.isFinite(value) && value >= 0 && value <= 1)) return []
  const spans = Math.ceil(length / maxSpanM)
  const points = []
  for (let index = 1; index < spans; index += 1) {
    const t = index / spans
    points.push({
      x: wall.startX + (wall.endX - wall.startX) * t,
      y: wall.startY + (wall.endY - wall.startY) * t,
      distanceM: Number((length * t).toFixed(2)),
      index,
      total: spans - 1,
    })
  }
  return points
}
