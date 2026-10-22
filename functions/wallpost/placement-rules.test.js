import test from 'node:test'
import assert from 'node:assert/strict'
import { suggestIntermediatePosts } from './placement-rules.js'

test('proposes a reviewable midpoint for a known wall longer than 4.5m', () => {
  const result = suggestIntermediatePosts({
    scaleStatus: 'known',
    walls: [{ id: 'W1', lengthMm: 6000, confidence: 0.98 }],
  })
  assert.equal(result.suggestions.length, 1)
  assert.equal(result.suggestions[0].positionAlongWallMm, 3000)
  assert.equal(result.suggestions[0].status, 'proposed_needs_review')
  assert.equal(result.finalCalculationAllowed, false)
})

test('does not propose for a wall at or below the configured threshold', () => {
  const result = suggestIntermediatePosts({
    scaleStatus: 'known',
    walls: [{ id: 'W1', lengthMm: 4500, confidence: 1 }],
  })
  assert.equal(result.suggestions.length, 0)
})

test('blocks all proposals when the scale is unknown or inferred', () => {
  for (const scaleStatus of ['unknown', 'inferred']) {
    const result = suggestIntermediatePosts({
      scaleStatus,
      walls: [{ id: 'W1', lengthMm: 7000, confidence: 1 }],
    })
    assert.equal(result.suggestions.length, 0)
    assert.equal(result.skipped[0].reason, 'trusted_scale_required')
  }
})

test('does not use low-confidence geometry', () => {
  const result = suggestIntermediatePosts({
    scaleStatus: 'known',
    walls: [{ id: 'W1', lengthMm: 7000, confidence: 0.4 }],
  })
  assert.equal(result.suggestions.length, 0)
  assert.equal(result.skipped[0].reason, 'geometry_confidence_too_low')
})

test('flags a midpoint that falls inside an opening instead of silently moving it', () => {
  const result = suggestIntermediatePosts({
    scaleStatus: 'known',
    walls: [{ id: 'W1', lengthMm: 6000, confidence: 0.99,
      openings: [{ id: 'D1', startMm: 2800, endMm: 3200 }] }],
  })
  assert.equal(result.suggestions[0].conflict, 'midpoint_overlaps_opening')
  assert.equal(result.suggestions[0].engineeringApprovalRequired, true)
})

test('supports a versioned configurable threshold', () => {
  const result = suggestIntermediatePosts({
    scaleStatus: 'known',
    rules: { intermediatePostThresholdMm: 5000, ruleVersion: 'test-rule-2', minConfidence: 0.8 },
    walls: [{ id: 'W1', lengthMm: 4800, confidence: 0.99 }],
  })
  assert.equal(result.suggestions.length, 0)
  assert.equal(result.ruleVersion, 'test-rule-2')
})

test('rejects invalid rule configuration', () => {
  assert.throws(() => suggestIntermediatePosts({
    scaleStatus: 'known', rules: { intermediatePostThresholdMm: 0 }, walls: [],
  }), /invalid placement rules/)
})
