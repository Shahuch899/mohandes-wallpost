export function collectPlacementPoints(recommendations) {
  if (!Array.isArray(recommendations)) return []

  const points = recommendations.flatMap((item, recommendationIndex) => {
    const placementPoints = Array.isArray(item?.placementPoints) ? item.placementPoints : []
    return placementPoints
      .filter((point) =>
        Number.isFinite(point?.x) &&
        Number.isFinite(point?.y) &&
        point.x >= 0 && point.x <= 1000 &&
        point.y >= 0 && point.y <= 1000
      )
      .map((point, pointIndex) => ({
        ...point,
        id: recommendationIndex + '-' + pointIndex,
        wallLabel: typeof item?.wallLabel === 'string' ? item.wallLabel : '',
      }))
  })

  return points.map((point, index) => ({ ...point, number: index + 1 }))
}
