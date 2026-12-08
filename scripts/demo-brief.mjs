#!/usr/bin/env node
/**
 * Offline demo of ChangeGuard risk brief (no Forge / no Jira).
 * Usage: node scripts/demo-brief.mjs
 */
import { scoreChangeRisk, formatRiskBrief } from '../src/risk.js';

const assessment = scoreChangeRisk({
  priority: 'High',
  issueType: 'Change',
  openIncidentCount: 2,
  similarFailureCount: 1,
  linkedBlockerCount: 1,
  touchesProduction: true,
  securitySensitive: false,
  labels: ['deploy', 'edge'],
  hasRollbackPlan: false,
  hasTestEvidence: true,
});

const brief = formatRiskBrief({
  issueKey: 'CHG-2048',
  summary: 'Roll new WAF rule set to production edge',
  assessment,
  related: {
    openIncidentCount: 2,
    similarFailureCount: 1,
  },
});

console.log(brief);
console.log('\n--- JSON ---');
console.log(JSON.stringify({ assessment }, null, 2));
