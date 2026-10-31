import assert from 'node:assert/strict'
import {
  DEFAULT_WALLPOST_RULES,
  evaluateWallpostReview,
  parseEngineeringNumber,
} from '../src/engineering/wallpostRules.js'

assert.equal(parseEngineeringNumber('۴٫۵'), 4.5)
assert.equal(parseEngineeringNumber('٤٬٥٠٠'), 4500)
assert.equal(parseEngineeringNumber(''), null)
assert.equal(parseEngineeringNumber('نامشخص'), null)

const longWall = evaluateWallpostReview({
  wallRecommendations: [{ wallLabel: 'W-01', lengthMeters: '۴٫۷' }],
})
assert.equal(longWall.walls[0].status, 'review-required')
assert.equal(longWall.reviewCount, 1)
assert.equal(longWall.horizontal.status, 'insufficient-data')

const thresholdWall = evaluateWallpostReview({
  wallRecommendations: [{ wallLabel: 'W-02', lengthMeters: 4.5 }],
  clearWallHeightMeters: '۳٫۶',
})
assert.equal(thresholdWall.walls[0].status, 'threshold-not-exceeded')
assert.equal(thresholdWall.horizontal.status, 'review-required')
assert.equal(thresholdWall.reviewCount, 1)

const unknownWall = evaluateWallpostReview({
  wallRecommendations: [{ wallLabel: 'W-03', lengthMeters: '' }],
})
assert.equal(unknownWall.walls[0].status, 'insufficient-data')
assert.equal(unknownWall.status, 'needs-input')

assert.equal(DEFAULT_WALLPOST_RULES.columnConnection.flangeCm, 7)
assert.equal(DEFAULT_WALLPOST_RULES.verticalProfiles.flangeCm, 5)
assert.equal(DEFAULT_WALLPOST_RULES.fastening.screwCountPerInterruptedChannel, 2)

console.log('Engineering rules tests passed.')
