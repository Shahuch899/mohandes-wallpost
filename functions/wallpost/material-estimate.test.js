import test from 'node:test'
import assert from 'node:assert/strict'
import { calculateMaterialTakeoff } from './material-estimate.js'

const validInput = {
  approved: true,
  scaleStatus: 'known',
  members: [
    { id: 'M1', kind: 'end-post', profile: 'C15x7', lengthMm: 3000, count: 2, platesPerMember: 2, anchorsPerPlate: 2, approved: true },
    { id: 'M2', kind: 'intermediate-post', profile: 'C15x7', lengthMm: 3000, count: 1, platesPerMember: 2, anchorsPerPlate: 2, approved: true },
    { id: 'M3', kind: 'opening-member', profile: 'U15x7', lengthMm: 1400, count: 2, platesPerMember: 1, anchorsPerPlate: 2, approved: true },
  ],
  prices: {
    C15x7: { perMetre: 120 },
    U15x7: { perMetre: 100 },
    plateEach: 30,
    anchorEach: 5,
    currency: 'IRR',
  },
  invoiceApproved: true,
}

test('aggregates profile lengths and connection quantities from approved records', () => {
  const result = calculateMaterialTakeoff(validInput)
  assert.equal(result.ok, true)
  assert.equal(result.totalMemberCount, 5)
  assert.equal(result.profileRows.find((x) => x.profile === 'C15x7').totalMetres, 9)
  assert.equal(result.profileRows.find((x) => x.profile === 'U15x7').totalMetres, 2.8)
  assert.equal(result.plateCount, 10)
  assert.equal(result.anchorCount, 20)
  assert.equal(result.prices.allPricesKnown, true)
  assert.equal(result.invoiceAllowed, true)
})

test('blocks takeoff if drawing scale is unknown', () => {
  const result = calculateMaterialTakeoff({ ...validInput, scaleStatus: 'unknown' })
  assert.equal(result.ok, false)
  assert.ok(result.errors.includes('trusted_scale_required'))
  assert.equal(result.invoiceAllowed, false)
})

test('blocks if a human has not approved the takeoff', () => {
  const result = calculateMaterialTakeoff({ ...validInput, approved: false })
  assert.equal(result.ok, false)
  assert.ok(result.errors.includes('human_review_required'))
})

test('blocks a member with an unresolved conflict', () => {
  const result = calculateMaterialTakeoff({
    ...validInput,
    members: validInput.members.map((m) => m.id === 'M2' ? { ...m, conflict: true } : m),
  })
  assert.equal(result.ok, false)
  assert.ok(result.errors.includes('member_has_unresolved_conflict:M2'))
})

test('does not invent missing connection details', () => {
  const result = calculateMaterialTakeoff({
    ...validInput,
    members: validInput.members.map((m) => m.id === 'M1' ? { ...m, anchorsPerPlate: undefined } : m),
  })
  assert.equal(result.ok, false)
  assert.ok(result.errors.includes('connection_details_required:M1'))
})

test('keeps quantity results but withholds final total when prices are incomplete', () => {
  const result = calculateMaterialTakeoff({ ...validInput, prices: { C15x7: { perMetre: 120 } } })
  assert.equal(result.ok, true)
  assert.equal(result.prices.allPricesKnown, false)
  assert.equal(result.prices.subtotal, null)
  assert.equal(result.invoiceAllowed, false)
  assert.ok(result.warnings.includes('price_list_incomplete_totals_not_final'))
})

test('does not allow invoice unless separately approved', () => {
  const result = calculateMaterialTakeoff({ ...validInput, invoiceApproved: false })
  assert.equal(result.ok, true)
  assert.equal(result.invoiceAllowed, false)
})

test('rejects duplicate IDs and invalid quantities', () => {
  const result = calculateMaterialTakeoff({
    ...validInput,
    members: [
      validInput.members[0],
      { ...validInput.members[1], id: 'M1', count: 0 },
    ],
  })
  assert.equal(result.ok, false)
  assert.ok(result.errors.includes('missing_or_duplicate_member_id'))
})
