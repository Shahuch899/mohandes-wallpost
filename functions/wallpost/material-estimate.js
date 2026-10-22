/**
 * Deterministic material takeoff from explicitly reviewed member records.
 *
 * This module does not derive placements from a drawing and does not invent
 * connection details. Quantities are emitted only when the input has been
 * reviewed, scale is trusted, and each member's connection counts are supplied.
 * All lengths are millimetres; prices are per metre or per piece in the same
 * currency unit selected by the caller.
 */

function positive(value) {
  return Number.isFinite(value) && value > 0
}
function nonNegativeInteger(value) {
  return Number.isInteger(value) && value >= 0
}
function cleanLabel(value) {
  return typeof value === 'string' && value.trim().length > 0
}

/**
 * Input:
 * {
 *   approved: true,
 *   scaleStatus: 'known',
 *   members: [{
 *     id, kind, profile, lengthMm, count,
 *     platesPerMember, anchorsPerPlate,
 *     approved: true, conflict?: false
 *   }],
 *   prices?: { [profile]: { perMetre?: number }, plateEach?: number, anchorEach?: number }
 * }
 */
export function calculateMaterialTakeoff(input) {
  if (!input || !Array.isArray(input.members)) {
    throw new TypeError('members must be an array')
  }

  const errors = []
  const warnings = []
  if (input.approved !== true) errors.push('human_review_required')
  if (input.scaleStatus !== 'known') errors.push('trusted_scale_required')

  const ids = new Set()
  const profiles = new Map()
  let plateCount = 0
  let anchorCount = 0
  let totalMemberCount = 0

  for (const member of input.members) {
    if (!member || !cleanLabel(member.id) || ids.has(member.id)) {
      errors.push('missing_or_duplicate_member_id')
      continue
    }
    ids.add(member.id)

    if (member.approved !== true) errors.push(`member_not_approved:${member.id}`)
    if (member.conflict === true) errors.push(`member_has_unresolved_conflict:${member.id}`)
    if (!cleanLabel(member.kind) || !cleanLabel(member.profile)) {
      errors.push(`missing_member_type_or_profile:${member.id}`)
      continue
    }
    if (!positive(member.lengthMm) || !nonNegativeInteger(member.count) || member.count < 1) {
      errors.push(`invalid_member_length_or_count:${member.id}`)
      continue
    }
    if (!nonNegativeInteger(member.platesPerMember) || !nonNegativeInteger(member.anchorsPerPlate)) {
      errors.push(`connection_details_required:${member.id}`)
      continue
    }

    const quantityMm = member.lengthMm * member.count
    if (!Number.isFinite(quantityMm)) {
      errors.push(`quantity_overflow:${member.id}`)
      continue
    }
    const existing = profiles.get(member.profile) || { profile: member.profile, totalLengthMm: 0, pieceCount: 0 }
    existing.totalLengthMm += quantityMm
    existing.pieceCount += member.count
    profiles.set(member.profile, existing)
    plateCount += member.platesPerMember * member.count
    anchorCount += member.platesPerMember * member.anchorsPerPlate * member.count
    totalMemberCount += member.count
  }

  if (errors.length) {
    return {
      ok: false,
      stage: 'material_takeoff_blocked',
      errors: [...new Set(errors)],
      warnings,
      invoiceAllowed: false,
      disclaimer: 'No bill of materials or invoice is approved. Resolve every missing field, conflict and review requirement first.',
    }
  }

  const priceBook = input.prices || {}
  const profileRows = [...profiles.values()].sort((a, b) => a.profile.localeCompare(b.profile))
    .map((row) => {
      const totalMetres = row.totalLengthMm / 1000
      const price = priceBook[row.profile]?.perMetre
      const hasPrice = Number.isFinite(price) && price >= 0
      return {
        ...row,
        totalMetres,
        unitPrice: hasPrice ? price : null,
        amount: hasPrice ? totalMetres * price : null,
      }
    })

  const platePrice = priceBook.plateEach
  const anchorPrice = priceBook.anchorEach
  const platePriced = Number.isFinite(platePrice) && platePrice >= 0
  const anchorPriced = Number.isFinite(anchorPrice) && anchorPrice >= 0
  const allPricesKnown = profileRows.every((row) => row.amount !== null) && platePriced && anchorPriced
  if (!allPricesKnown) warnings.push('price_list_incomplete_totals_not_final')

  const profileSubtotal = profileRows.reduce((sum, row) => sum + (row.amount ?? 0), 0)
  const plateAmount = platePriced ? plateCount * platePrice : null
  const anchorAmount = anchorPriced ? anchorCount * anchorPrice : null
  const total = allPricesKnown ? profileSubtotal + plateAmount + anchorAmount : null

  return {
    ok: true,
    stage: 'reviewed_material_takeoff',
    profileRows,
    totalMemberCount,
    plateCount,
    anchorCount,
    prices: {
      plateEach: platePriced ? platePrice : null,
      plateAmount,
      anchorEach: anchorPriced ? anchorPrice : null,
      anchorAmount,
      subtotal: total,
      currency: cleanLabel(priceBook.currency) ? priceBook.currency : null,
      allPricesKnown,
    },
    invoiceAllowed: allPricesKnown && input.invoiceApproved === true,
    warnings,
    disclaimer: 'Quantities are derived only from supplied approved members and connection counts. Confirm applicable design, fabrication allowances, waste and connection details before procurement or construction.',
  }
}
