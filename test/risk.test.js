import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scoreChangeRisk, formatRiskBrief, riskBand } from '../src/risk.js';

test('low risk baseline', () => {
  const r = scoreChangeRisk({
    priority: 'low',
    issueType: 'task',
    openIncidentCount: 0,
    similarFailureCount: 0,
    hasRollbackPlan: true,
    hasTestEvidence: true,
    touchesProduction: false,
  });
  assert.equal(r.band, 'LOW');
  assert.ok(r.score < 35);
});

test('critical when many incidents + security + high priority', () => {
  const r = scoreChangeRisk({
    priority: 'highest',
    issueType: 'change',
    openIncidentCount: 4,
    similarFailureCount: 3,
    linkedBlockerCount: 2,
    touchesProduction: true,
    securitySensitive: true,
    labels: ['hotfix'],
  });
  assert.ok(r.score >= 75);
  assert.equal(r.band, 'CRITICAL');
});

test('mitigations reduce score', () => {
  const base = scoreChangeRisk({
    priority: 'high',
    issueType: 'change',
    openIncidentCount: 1,
    touchesProduction: true,
  });
  const mitigated = scoreChangeRisk({
    priority: 'high',
    issueType: 'change',
    openIncidentCount: 1,
    touchesProduction: true,
    hasRollbackPlan: true,
    hasTestEvidence: true,
  });
  assert.ok(mitigated.score < base.score);
});

test('formatRiskBrief includes score and checklist', () => {
  const assessment = scoreChangeRisk({ priority: 'medium', issueType: 'story' });
  const text = formatRiskBrief({
    issueKey: 'OPS-1',
    summary: 'Roll CDN config',
    assessment,
    related: { openIncidentCount: 0, similarFailureCount: 1 },
  });
  assert.match(text, /OPS-1/);
  assert.match(text, /Score:/);
  assert.match(text, /Checklist:/);
});

test('riskBand thresholds', () => {
  assert.equal(riskBand(10), 'LOW');
  assert.equal(riskBand(40), 'MEDIUM');
  assert.equal(riskBand(60), 'HIGH');
  assert.equal(riskBand(80), 'CRITICAL');
});

test('clamp handles non-numeric and oversize', () => {
  const a = scoreChangeRisk({ openIncidentCount: 'nope', similarFailureCount: 999 });
  assert.equal(a.factors.find((f) => f.id === 'openIncidents'), undefined);
  assert.ok(a.score <= 100);
});

test('security label triggers sensitivity without flag', () => {
  const a = scoreChangeRisk({ labels: ['auth', 'backend'], priority: 'low' });
  assert.ok(a.factors.some((f) => f.id === 'securitySensitive'));
});

test('formatRiskBrief sorts factors by magnitude', () => {
  const assessment = scoreChangeRisk({
    priority: 'highest',
    openIncidentCount: 3,
    hasRollbackPlan: true,
  });
  const brief = formatRiskBrief({
    issueKey: 'OPS-42',
    summary: 'Deploy edge ACL',
    assessment,
    related: { openIncidentCount: 3, similarFailureCount: 0 },
  });
  assert.match(brief, /OPS-42/);
  assert.match(brief, /Top factors:/);
  const topIdx = brief.indexOf('Top factors:');
  const checklistIdx = brief.indexOf('Checklist:');
  assert.ok(topIdx < checklistIdx);
});
