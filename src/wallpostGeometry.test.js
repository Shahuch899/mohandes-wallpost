import test from 'node:test'
import assert from 'node:assert/strict'
import { getSuggestedPostPoints } from './wallpostGeometry.js'

test('wall at or below 4.5 m has no intermediate post suggestion', () => {
  const wall = { lengthM: 4.5, startX: 0.1, startY: 0.2, endX: 0.9, endY: 0.2 }
  assert.deepEqual(getSuggestedPostPoints(wall), [])
})

test('wall longer than 4.5 m gets interior points spaced across equal spans', () => {
  const points = getSuggestedPostPoints({ lengthM: 6, startX: 0.1, startY: 0.2, endX: 0.9, endY: 0.2 })
  assert.equal(points.length, 1)
  assert.equal(points[0].index, 1)
  assert.equal(points[0].total, 1)
  assert.equal(points[0].x, 0.5)
  assert.equal(points[0].y, 0.2)
  assert.equal(points[0].distanceM, 3)
})

test('long wall gets enough evenly distributed intermediate points', () => {
  const points = getSuggestedPostPoints({ lengthM: 10, startX: 0.1, startY: 0.1, endX: 0.9, endY: 0.9 })
  assert.equal(points.length, 2)
  assert.equal(points[0].distanceM, 3.33)
  assert.equal(points[1].distanceM, 6.67)
  assert.ok(points.every((point) => point.x >= 0 && point.x <= 1 && point.y >= 0 && point.y <= 1))
})

test('missing or invalid endpoint coordinates return no map placements', () => {
  assert.deepEqual(getSuggestedPostPoints({ lengthM: 8, startX: 0.1, startY: null, endX: 0.9, endY: 0.9 }), [])
  assert.deepEqual(getSuggestedPostPoints({ lengthM: 8, startX: 2, startY: 0.2, endX: 0.9, endY: 0.9 }), [])
})
