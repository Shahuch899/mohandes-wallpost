import test from 'node:test'
import assert from 'node:assert/strict'
import { buildReviewedTakeoffInput, validateReviewedAnalysis } from './analysis-contract.js'

const validAnalysis = {
  schemaVersion: '1.0',
  projectId: 'P-001',
  drawing: { scaleStatus: 'known', pages: [{ pageNumber: 1, reviewed: true }, { pageNumber: 2, reviewed: true }] },
  geometryApproved: true,
  walls: [{
    id: 'W1', lengthMm: 5000, heightMm: 3000, profile: 'C15x7', approved: true,
    openings: [{ id: 'O1', widthMm: 1200, heightMm: 1400, approved: true }],
  }],
  placements: [{
    id: 'M1', wallId: 'W1', kind: 'intermediate-post', profile: 'C15x7',
    lengthMm: 3000, count: 1, platesPerMember: 2, anchorsPerPlate: 2, approved: true,
  }],
}

test('accepts fully reviewed analysis and creates takeoff input without changing quantities', () => {
  const result = buildReviewedTakeoffInput(validAnalysis, { 'C15x7': { perMetre: 100 }, plateEach: 10, anchorEach: 2 }, true)
  assert.equal(result.ok, true)
  assert.equal(result.input.members[0].lengthMm, 3000)
  assert.equal(result.input.members[0].count, 1)
  assert.equal(result.input.invoiceApproved, true)
})

test('blocks unknown scale and unreviewed pages', () => {
  const result = validateReviewedAnalysis({
    ...validAnalysis,
    drawing: { scaleStatus: 'inferred', pages: [{ pageNumber: 1, reviewed: false }] },
  })
  assert.equal(result.ok, false)
  assert.ok(result.errors.includes('trusted_scale_required'))
  assert.ok(result.errors.includes('page_not_reviewed:1'))
})

test('blocks any unapproved opening, wall or placement', () => {
  const changed = structuredClone(validAnalysis)
  changed.walls[0].openings[0].approved = false
  changed.placements[0].approved = false
  const result = validateReviewedAnalysis(changed)
  assert.equal(result.ok, false)
  assert.ok(result.errors.includes('opening_not_fully_reviewed:W1'))
  assert.ok(result.errors.includes('member_not_approved:M1'))
})

test('blocks missing connection quantities instead of guessing them', () => {
  const changed = structuredClone(validAnalysis)
  delete changed.placements[0].anchorsPerPlate
  const result = buildReviewedTakeoffInput(changed)
  assert.equal(result.ok, false)
  assert.ok(result.errors.includes('connection_details_required:M1'))
})

test('blocks unresolved geometry conflicts and dangling wall references', () => {
  const changed = structuredClone(validAnalysis)
  changed.walls[0].conflict = true
  changed.placements[0].wallId = 'W404'
  const result = validateReviewedAnalysis(changed)
  assert.ok(result.errors.includes('wall_conflict_unresolved:W1'))
  assert.ok(result.errors.includes('member_wall_not_found:M1'))
})
