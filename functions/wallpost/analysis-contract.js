/**
 * Shared contract between reviewed drawing geometry, placement review and
 * material takeoff. This validates workflow completeness; it does not infer
 * geometry or certify engineering rules.
 */
const positive = (n) => Number.isFinite(n) && n > 0;
const label = (s) => typeof s === 'string' && s.trim().length > 0;

export function validateReviewedAnalysis(analysis) {
  const errors = [];
  if (!analysis || typeof analysis !== 'object') {
    return { ok: false, errors: ['analysis_required'] };
  }
  if (analysis.schemaVersion !== '1.0') errors.push('unsupported_schema_version');
  if (!label(analysis.projectId)) errors.push('project_id_required');
  if (!analysis.drawing || analysis.drawing.scaleStatus !== 'known') {
    errors.push('trusted_scale_required');
  }
  if (!analysis.drawing || !Array.isArray(analysis.drawing.pages) || analysis.drawing.pages.length === 0) {
    errors.push('drawing_pages_required');
  } else {
    const pageIds = new Set();
    for (const page of analysis.drawing.pages) {
      if (!page || !Number.isInteger(page.pageNumber) || page.pageNumber < 1 ||
          pageIds.has(page.pageNumber)) {
        errors.push('invalid_or_duplicate_page_number');
        continue;
      }
      pageIds.add(page.pageNumber);
      if (page.reviewed !== true) errors.push(`page_not_reviewed:${page.pageNumber}`);
    }
  }
  if (analysis.geometryApproved !== true) errors.push('geometry_review_required');
  if (!Array.isArray(analysis.walls) || analysis.walls.length === 0) {
    errors.push('reviewed_walls_required');
  } else {
    const wallIds = new Set();
    for (const wall of analysis.walls) {
      if (!wall || !label(wall.id) || wallIds.has(wall.id)) {
        errors.push('missing_or_duplicate_wall_id');
        continue;
      }
      wallIds.add(wall.id);
      if (wall.approved !== true) errors.push(`wall_not_approved:${wall.id}`);
      if (!positive(wall.lengthMm) || !positive(wall.heightMm)) errors.push(`invalid_wall_dimensions:${wall.id}`);
      if (!label(wall.profile)) errors.push(`wall_profile_required:${wall.id}`);
      if (wall.conflict === true) errors.push(`wall_conflict_unresolved:${wall.id}`);
      if (!Array.isArray(wall.openings)) errors.push(`opening_review_required:${wall.id}`);
      else for (const opening of wall.openings) {
        if (!opening || !label(opening.id) || opening.approved !== true ||
            !positive(opening.widthMm) || !positive(opening.heightMm)) {
          errors.push(`opening_not_fully_reviewed:${wall.id}`);
        }
      }
    }
  }
  if (!Array.isArray(analysis.placements) || analysis.placements.length === 0) {
    errors.push('member_placements_required');
  } else {
    const wallIds = new Set((analysis.walls || []).filter(Boolean).map((w) => w.id));
    const memberIds = new Set();
    for (const member of analysis.placements) {
      if (!member || !label(member.id) || memberIds.has(member.id)) {
        errors.push('missing_or_duplicate_member_id');
        continue;
      }
      memberIds.add(member.id);
      if (!wallIds.has(member.wallId)) errors.push(`member_wall_not_found:${member.id}`);
      if (member.approved !== true) errors.push(`member_not_approved:${member.id}`);
      if (member.conflict === true) errors.push(`member_conflict_unresolved:${member.id}`);
      if (!label(member.kind) || !label(member.profile) || !positive(member.lengthMm) ||
          !Number.isInteger(member.count) || member.count < 1) {
        errors.push(`invalid_member_record:${member.id}`);
      }
      if (!Number.isInteger(member.platesPerMember) || member.platesPerMember < 0 ||
          !Number.isInteger(member.anchorsPerPlate) || member.anchorsPerPlate < 0) {
        errors.push(`connection_details_required:${member.id}`);
      }
    }
  }
  return { ok: errors.length === 0, errors: [...new Set(errors)] };
}

/**
 * Creates the exact reviewed input expected by calculateMaterialTakeoff.
 * Never fills in a missing dimension, profile, count or connection quantity.
 */
export function buildReviewedTakeoffInput(analysis, prices = {}, invoiceApproved = false) {
  const validation = validateReviewedAnalysis(analysis);
  if (!validation.ok) {
    return { ok: false, stage: 'analysis_review_blocked', errors: validation.errors, invoiceAllowed: false };
  }
  return {
    ok: true,
    input: {
      approved: true,
      scaleStatus: analysis.drawing.scaleStatus,
      members: analysis.placements.map((member) => ({
        id: member.id,
        kind: member.kind,
        profile: member.profile,
        lengthMm: member.lengthMm,
        count: member.count,
        platesPerMember: member.platesPerMember,
        anchorsPerPlate: member.anchorsPerPlate,
        approved: member.approved,
        conflict: member.conflict === true,
      })),
      prices,
      invoiceApproved: invoiceApproved === true,
    },
  };
}
