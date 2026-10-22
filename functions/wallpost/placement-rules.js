/**
 * Conservative, deterministic Walpost placement suggestions.
 *
 * This module does not inspect drawings and does not certify code compliance.
 * It accepts only geometry already measured/reviewed by a person or a trusted
 * upstream stage. Coordinates and lengths are millimetres, never image pixels.
 */

const DEFAULT_RULES = Object.freeze({
  intermediatePostThresholdMm: 4500,
  ruleVersion: 'user-rule-1',
  minConfidence: 0.8,
})

function finitePositive(value) {
  return Number.isFinite(value) && value > 0
}

function validRange(range) {
  return range && finitePositive(range.startMm) &&
    Number.isFinite(range.endMm) && range.endMm > range.startMm
}

/**
 * Input:
 * {
 *   scaleStatus: 'known' | 'unknown' | 'inferred',
 *   walls: [{id, lengthMm, confidence, startMm?, endMm?, openings?: [{id,startMm,endMm}]}],
 *   rules?: {intermediatePostThresholdMm?, ruleVersion?, minConfidence?}
 * }
 *
 * Returns suggestions, not final engineering instructions. A wall can be
 * skipped with an explicit reason if its dimensions or geometry are uncertain.
 */
export function suggestIntermediatePosts(input) {
  if (!input || !Array.isArray(input.walls)) {
    throw new TypeError('walls must be an array')
  }

  const rules = { ...DEFAULT_RULES, ...(input.rules || {}) }
  if (!finitePositive(rules.intermediatePostThresholdMm) ||
      !Number.isFinite(rules.minConfidence) || rules.minConfidence < 0 ||
      rules.minConfidence > 1 || typeof rules.ruleVersion !== 'string' ||
      !rules.ruleVersion.trim()) {
    throw new TypeError('invalid placement rules')
  }

  const suggestions = []
  const skipped = []
  const seen = new Set()

  for (const wall of input.walls) {
    if (!wall || typeof wall.id !== 'string' || !wall.id.trim() || seen.has(wall.id)) {
      skipped.push({ wallId: wall?.id ?? null, reason: 'missing_or_duplicate_wall_id' })
      continue
    }
    seen.add(wall.id)

    if (input.scaleStatus !== 'known') {
      skipped.push({ wallId: wall.id, reason: 'trusted_scale_required' })
      continue
    }
    if (!finitePositive(wall.lengthMm)) {
      skipped.push({ wallId: wall.id, reason: 'valid_real_length_required' })
      continue
    }
    if (!Number.isFinite(wall.confidence) || wall.confidence < rules.minConfidence) {
      skipped.push({ wallId: wall.id, reason: 'geometry_confidence_too_low' })
      continue
    }
    if (wall.lengthMm <= rules.intermediatePostThresholdMm) continue

    const midpointMm = wall.lengthMm / 2
    const openings = Array.isArray(wall.openings) ? wall.openings : []
    const conflict = openings.some((opening) => validRange(opening) &&
      midpointMm >= opening.startMm && midpointMm <= opening.endMm)

    suggestions.push({
      id: `intermediate:${wall.id}:${rules.ruleVersion}`,
      wallId: wall.id,
      kind: 'intermediate_post',
      positionAlongWallMm: midpointMm,
      wallLengthMm: wall.lengthMm,
      ruleVersion: rules.ruleVersion,
      confidence: wall.confidence,
      status: 'proposed_needs_review',
      conflict: conflict ? 'midpoint_overlaps_opening' : null,
      reason: `Wall length exceeds configured ${rules.intermediatePostThresholdMm} mm threshold; midpoint is a reviewable proposal only.`,
      engineeringApprovalRequired: true,
    })
  }

  return {
    stage: 'placement_suggestions_only',
    ruleVersion: rules.ruleVersion,
    suggestions,
    skipped,
    finalCalculationAllowed: false,
    disclaimer: 'Suggestions only. Verify wall geometry, openings, connections, product details and applicable engineering requirements before use.',
  }
}

export { DEFAULT_RULES }
