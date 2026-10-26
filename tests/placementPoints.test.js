import test from 'node:test'
import assert from 'node:assert/strict'
import { collectPlacementPoints } from '../src/placementPoints.js'

test('returns an empty list when recommendations are missing or invalid', () => {
  assert.deepEqual(collectPlacementPoints(null), [])
  assert.deepEqual(collectPlacementPoints({}), [])
  assert.deepEqual(collectPlacementPoints([{ placementPoints: 'not an array' }]), [])
})

test('numbers points globally across separate walls and keeps their labels', () => {
  const result = collectPlacementPoints([
    {
      wallLabel: 'دیوار شمالی',
      placementPoints: [
        { label: 'انتهای چپ', x: 20, y: 100, confidence: 'بالا' },
        { label: 'انتهای راست', x: 400, y: 100, confidence: 'متوسط' },
      ],
    },
    {
      wallLabel: 'دیوار جنوبی',
      placementPoints: [
        { label: 'کنار بازشو', x: 600, y: 700, confidence: 'پایین' },
      ],
    },
  ])

  assert.deepEqual(result.map((point) => point.number), [1, 2, 3])
  assert.deepEqual(result.map((point) => point.id), ['0-0', '0-1', '1-0'])
  assert.deepEqual(result.map((point) => point.wallLabel), ['دیوار شمالی', 'دیوار شمالی', 'دیوار جنوبی'])
})

test('filters non-numeric, non-finite and out-of-range coordinates', () => {
  const result = collectPlacementPoints([{
    wallLabel: 'آزمایش',
    placementPoints: [
      { label: 'valid', x: 0, y: 1000 },
      { label: 'negative', x: -1, y: 50 },
      { label: 'too large', x: 1001, y: 50 },
      { label: 'string', x: '50', y: 50 },
      { label: 'not finite', x: Number.NaN, y: 50 },
      { label: 'missing', x: 50 },
    ],
  }])

  assert.deepEqual(result.map((point) => point.label), ['valid'])
  assert.equal(result[0].number, 1)
})

test('does not mutate the incoming analysis result', () => {
  const recommendation = {
    wallLabel: 'دیوار A',
    placementPoints: [{ label: 'نقطه', x: 10, y: 20 }],
  }
  const original = structuredClone(recommendation)

  collectPlacementPoints([recommendation])

  assert.deepEqual(recommendation, original)
})
