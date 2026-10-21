import test from 'node:test'
import assert from 'node:assert/strict'
import { estimateConfirmedPlanTakeoff } from './wallpostTakeoff.js'

test('only user-confirmed walls and openings contribute to the plan takeoff', () => {
  const result = estimateConfirmedPlanTakeoff({
    walls: [
      { id: 'W1', lengthM: 6, startX: 0.1, startY: 0.2, endX: 0.9, endY: 0.2 },
      { id: 'W2', lengthM: 5, startX: 0.1, startY: 0.3, endX: 0.9, endY: 0.3 },
    ],
    openings: [{ id: 'O1' }, { id: 'O2' }],
    confirmedEntities: ['W1', 'O1'],
  })
  assert.equal(result.confirmedWallCount, 1)
  assert.equal(result.measuredWallCount, 1)
  assert.equal(result.confirmedOpeningCount, 1)
  assert.equal(result.intermediatePostCount, 1)
  const items = Object.fromEntries(result.hardware.items.map((item) => [item.key, item.quantity]))
  assert.equal(items.sliding_channel, 2)
  assert.equal(items.assembly_channel_30cm, 6)
  assert.equal(items.assembly_channel_20cm, 6)
})

test('unmeasured or unconfirmed geometry does not fabricate post locations', () => {
  const result = estimateConfirmedPlanTakeoff({
    walls: [{ id: 'W1', lengthM: 8, x: 0.5, y: 0.5 }],
    confirmedEntities: ['W1'],
  })
  assert.equal(result.intermediatePostCount, 0)
  assert.equal(result.unplacedLongWallCount, 1)
  assert.equal(result.measuredWallCount, 1)
})

test('unknown and unchecked entities do not count toward quantities', () => {
  const result = estimateConfirmedPlanTakeoff({
    walls: [{ id: 'W1', lengthM: 6, startX: 0.1, startY: 0.2, endX: 0.9, endY: 0.2 }],
    openings: [{ id: 'O1' }],
    confirmedEntities: [],
  })
  assert.equal(result.confirmedWallCount, 0)
  assert.equal(result.confirmedOpeningCount, 0)
  assert.equal(result.hardware.items.reduce((sum, item) => sum + item.quantity, 0), 0)
})
