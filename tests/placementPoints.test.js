import test from 'node:test'
import assert from 'node:assert/strict'
import { collectPlacementPoints } from '../src/placementPoints.js'

test('returns an empty list for missing or invalid recommendations', () => {
  assert.deepEqual(collectPlacementPoints(null), [])
  assert.deepEqual(collectPlacementPoints({}), [])
  assert.deepEqual(collectPlacementPoints([{ placementPoints: 'invalid' }]), [])
})

test('numbers valid points across walls and preserves labels', () => {
  const points = collectPlacementPoints([
    { wallLabel: 'دیوار شمالی', placementPoints: [{ label: 'انتهای چپ', x: 20, y: 100 }, { label: 'انتهای راست', x: 400, y: 100 }] },
    { wallLabel: 'دیوار جنوبی', placementPoints: [{ label: 'کنار بازشو', x: 600, y: 700 }] },
  ])
  assert.deepEqual(points.map((point) => point.number), [1, 2, 3])
  assert.deepEqual(points.map((point) => point.id), ['0-0', '0-1', '1-0'])
  assert.deepEqual(points.map((point) => point.wallLabel), ['دیوار شمالی', 'دیوار شمالی', 'دیوار جنوبی'])
})

test('rejects invalid and out-of-range coordinates', () => {
  const points = collectPlacementPoints([{ placementPoints: [
    { label: 'valid', x: 0, y: 1000 },
    { label: 'negative', x: -1, y: 50 },
    { label: 'too large', x: 1001, y: 50 },
    { label: 'string', x: '50', y: 50 },
    { label: 'not finite', x: Number.NaN, y: 50 },
    { label: 'missing', x: 50 },
  ] }])
  assert.deepEqual(points.map((point) => point.label), ['valid'])
})

test('does not mutate analysis results', () => {
  const original = { wallLabel: 'دیوار A', placementPoints: [{ label: 'نقطه', x: 10, y: 20 }] }
  const copy = structuredClone(original)
  collectPlacementPoints([original])
  assert.deepEqual(original, copy)
})
