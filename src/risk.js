/**
 * Deterministic change/deploy risk scoring for ChangeGuard.
 * Pure functions — unit-testable without Forge runtime.
 */

const PRIORITY_WEIGHT = {
  highest: 25,
  blocker: 25,
  high: 18,
  medium: 10,
  low: 4,
  lowest: 2,
};

const TYPE_HINTS = {
  incident: 20,
  bug: 12,
  change: 8,
  story: 4,
  task: 4,
  epic: 6,
};

/**
 * @param {object} input
 * @param {string} [input.priority]
 * @param {string} [input.issueType]
 * @param {number} [input.openIncidentCount]
 * @param {number} [input.similarFailureCount]
 * @param {number} [input.linkedBlockerCount]
 * @param {boolean} [input.hasRollbackPlan]
 * @param {boolean} [input.hasTestEvidence]
 * @param {boolean} [input.touchesProduction]
 * @param {boolean} [input.securitySensitive]
 * @param {string[]} [input.labels]
 */
export function scoreChangeRisk(input = {}) {
  const priority = String(input.priority || 'medium').toLowerCase();
  const issueType = String(input.issueType || 'task').toLowerCase();
  const openIncidents = clampInt(input.openIncidentCount, 0, 50);
  const similarFailures = clampInt(input.similarFailureCount, 0, 50);
  const linkedBlockers = clampInt(input.linkedBlockerCount, 0, 20);
  const labels = (input.labels || []).map((l) => String(l).toLowerCase());

  let score = 0;
  const factors = [];

  const pWeight = PRIORITY_WEIGHT[priority] ?? 10;
  score += pWeight;
  factors.push({ id: 'priority', detail: priority, points: pWeight });

  const typeKey = Object.keys(TYPE_HINTS).find((k) => issueType.includes(k));
  const tWeight = typeKey ? TYPE_HINTS[typeKey] : 5;
  score += tWeight;
  factors.push({ id: 'issueType', detail: issueType, points: tWeight });

  const incidentPts = Math.min(30, openIncidents * 6);
  score += incidentPts;
  if (incidentPts) {
    factors.push({ id: 'openIncidents', detail: String(openIncidents), points: incidentPts });
  }

  const similarPts = Math.min(24, similarFailures * 4);
  score += similarPts;
  if (similarPts) {
    factors.push({ id: 'similarFailures', detail: String(similarFailures), points: similarPts });
  }

  const blockerPts = Math.min(20, linkedBlockers * 8);
  score += blockerPts;
  if (blockerPts) {
    factors.push({ id: 'linkedBlockers', detail: String(linkedBlockers), points: blockerPts });
  }

  if (input.touchesProduction) {
    score += 12;
    factors.push({ id: 'production', detail: 'true', points: 12 });
  }

  if (input.securitySensitive || labels.some((l) => /security|sec|auth|pci|pii|compliance/.test(l))) {
    score += 15;
    factors.push({ id: 'securitySensitive', detail: 'true', points: 15 });
  }

  if (labels.some((l) => /hotfix|sev-?1|sev-?2|outage|rollback/.test(l))) {
    score += 10;
    factors.push({ id: 'hotLabel', detail: 'hotfix/sev/outage', points: 10 });
  }

  // Mitigations reduce risk
  if (input.hasRollbackPlan) {
    score -= 10;
    factors.push({ id: 'rollbackPlan', detail: 'present', points: -10 });
  }
  if (input.hasTestEvidence) {
    score -= 8;
    factors.push({ id: 'testEvidence', detail: 'present', points: -8 });
  }

  score = Math.max(0, Math.min(100, score));
  const band = riskBand(score);
  const recommendation = recommendationFor(band, {
    openIncidents,
    hasRollbackPlan: !!input.hasRollbackPlan,
    hasTestEvidence: !!input.hasTestEvidence,
  });

  return {
    score,
    band,
    recommendation,
    factors,
    checklist: buildChecklist(band, input),
  };
}

export function riskBand(score) {
  if (score >= 75) return 'CRITICAL';
  if (score >= 55) return 'HIGH';
  if (score >= 35) return 'MEDIUM';
  return 'LOW';
}

function recommendationFor(band, ctx) {
  switch (band) {
    case 'CRITICAL':
      return 'Do not proceed without executive/ops approval. Stabilize open incidents first and require dual review + verified rollback.';
    case 'HIGH':
      return ctx.openIncidents > 0
        ? 'Hold deploy until open incidents are mitigated or explicitly waived; require rollback drill and on-call coverage.'
        : 'Proceed only with senior review, staged rollout, and live rollback owner.';
    case 'MEDIUM': {
      const gaps = [];
      if (!ctx.hasRollbackPlan) gaps.push('rollback steps');
      if (!ctx.hasTestEvidence) gaps.push('test evidence');
      return gaps.length
        ? `Proceed with caution: attach ${gaps.join(' and ')} before production change window.`
        : 'Proceed in a controlled window with monitoring and a named rollback owner.';
    }
    default:
      return 'Low residual risk for a standard change window; keep monitoring alerts enabled.';
  }
}

function buildChecklist(band, input) {
  const items = [
    'Confirm change window and affected services',
    'Verify monitoring / alert routes for impacted components',
    'Name an on-call owner for the change window',
  ];
  if (!input.hasRollbackPlan) items.push('Document and rehearse rollback steps');
  if (!input.hasTestEvidence) items.push('Attach test evidence or canary results');
  if (band === 'HIGH' || band === 'CRITICAL') {
    items.push('Get dual approval (eng lead + ops/security)');
    items.push('Use staged or percentage rollout if available');
  }
  if (input.securitySensitive) items.push('Complete security review / threat notes');
  return items;
}

function clampInt(v, min, max) {
  const n = Number.isFinite(Number(v)) ? Math.trunc(Number(v)) : 0;
  return Math.max(min, Math.min(max, n));
}

export function formatRiskBrief({ issueKey, summary, assessment, related = {} }) {
  const lines = [
    `ChangeGuard risk brief for ${issueKey || 'UNKNOWN'}`,
    summary ? `Summary: ${summary}` : null,
    `Score: ${assessment.score}/100 (${assessment.band})`,
    `Recommendation: ${assessment.recommendation}`,
    '',
    'Top factors:',
    ...assessment.factors
      .slice()
      .sort((a, b) => Math.abs(b.points) - Math.abs(a.points))
      .slice(0, 6)
      .map((f) => `- ${f.id}: ${f.detail} (${f.points >= 0 ? '+' : ''}${f.points})`),
    '',
    `Open incidents considered: ${related.openIncidentCount ?? 'n/a'}`,
    `Similar past failures: ${related.similarFailureCount ?? 'n/a'}`,
    '',
    'Checklist:',
    ...assessment.checklist.map((c) => `- [ ] ${c}`),
  ].filter((x) => x !== null);

  return lines.join('\n');
}
