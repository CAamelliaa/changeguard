import { scoreChangeRisk, formatRiskBrief } from './risk.js';
import {
  resolveIssueKey,
  resolveProjectKey,
  getIssue,
  simplifyIssue,
  searchIssues,
  addIssueComment,
  createIssue,
} from './jira.js';

function boolish(v, fallback = false) {
  if (typeof v === 'boolean') return v;
  if (v == null || v === '') return fallback;
  const s = String(v).toLowerCase();
  if (['true', 'yes', '1', 'y'].includes(s)) return true;
  if (['false', 'no', '0', 'n'].includes(s)) return false;
  return fallback;
}

/**
 * Fetch a single issue (current context or explicit key) with linked keys.
 */
export async function getIssueContext(payload) {
  const issueKey = resolveIssueKey(payload, payload.issueKey);
  if (!issueKey) {
    return {
      error: 'MISSING_ISSUE_KEY',
      message: 'Open a Jira issue or provide issueKey.',
    };
  }
  const issue = simplifyIssue(await getIssue(issueKey));
  return { issue };
}

/**
 * Find open incidents / sev bugs in the project (ops signal).
 */
export async function findRelatedIncidents(payload) {
  const projectKey = resolveProjectKey(payload, payload.projectKey);
  if (!projectKey) {
    return { error: 'MISSING_PROJECT_KEY', message: 'Provide projectKey or open an issue in a project.' };
  }
  const jql = [
    `project = ${projectKey}`,
    'statusCategory != Done',
    '(issuetype in (Incident, Bug) OR labels in (incident, sev-1, sev-2, outage, production-down) OR priority in (Highest, High))',
  ].join(' AND ');

  const data = await searchIssues(jql, Number(payload.maxResults) || 15);
  const issues = (data.issues || []).map(simplifyIssue);
  return {
    projectKey,
    jql,
    count: issues.length,
    issues,
  };
}

/**
 * Find similar past changes/failures by keyword overlap with current issue summary.
 */
export async function findSimilarChanges(payload) {
  const issueKey = resolveIssueKey(payload, payload.issueKey);
  const projectKey = resolveProjectKey(payload, payload.projectKey);
  let keywords = (payload.keywords || '').trim();

  let current = null;
  if (issueKey) {
    current = simplifyIssue(await getIssue(issueKey));
    if (!keywords && current?.summary) {
      keywords = current.summary
        .split(/[^a-zA-Z0-9]+/)
        .filter((w) => w.length > 3)
        .slice(0, 5)
        .join(' ');
    }
  }

  if (!projectKey) {
    return { error: 'MISSING_PROJECT_KEY', message: 'Provide projectKey or open an issue in a project.' };
  }
  if (!keywords) {
    return { error: 'MISSING_KEYWORDS', message: 'Provide keywords or an issue with a summary.' };
  }

  const quoted = keywords
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 5)
    .map((w) => `"${w.replace(/"/g, '')}"`)
    .join(' ');

  const jql = [
    `project = ${projectKey}`,
    `text ~ ${quoted}`,
    issueKey ? `key != ${issueKey}` : null,
  ]
    .filter(Boolean)
    .join(' AND ');

  const data = await searchIssues(`${jql} ORDER BY updated DESC`, Number(payload.maxResults) || 10);
  const issues = (data.issues || []).map(simplifyIssue);
  const failureLike = issues.filter((i) => {
    const blob = `${i.issueType} ${(i.labels || []).join(' ')} ${i.status}`.toLowerCase();
    return /incident|bug|fail|outage|rollback|sev/.test(blob);
  });

  return {
    projectKey,
    keywords,
    currentIssue: current,
    count: issues.length,
    similarFailureCount: failureLike.length,
    issues,
    failureLike,
  };
}

/**
 * Score change risk from structured signals (and optionally hydrate from Jira).
 */
export async function assessChangeRisk(payload) {
  const issueKey = resolveIssueKey(payload, payload.issueKey);
  let issue = null;
  if (issueKey) {
    try {
      issue = simplifyIssue(await getIssue(issueKey));
    } catch (e) {
      // continue with explicit inputs
      issue = null;
    }
  }

  let openIncidentCount = Number(payload.openIncidentCount);
  let similarFailureCount = Number(payload.similarFailureCount);
  let linkedBlockerCount = Number(payload.linkedBlockerCount);

  const projectKey = resolveProjectKey(payload, payload.projectKey) || issue?.key?.split('-')[0];

  if (projectKey && !Number.isFinite(openIncidentCount)) {
    try {
      const incidents = await findRelatedIncidents({ ...payload, projectKey, maxResults: 20 });
      openIncidentCount = incidents.count || 0;
    } catch {
      openIncidentCount = 0;
    }
  }
  if (projectKey && issueKey && !Number.isFinite(similarFailureCount)) {
    try {
      const similar = await findSimilarChanges({ ...payload, projectKey, issueKey, maxResults: 10 });
      similarFailureCount = similar.similarFailureCount || 0;
    } catch {
      similarFailureCount = 0;
    }
  }
  if (!Number.isFinite(linkedBlockerCount)) {
    linkedBlockerCount = issue?.linkedKeys?.length || 0;
  }

  const assessment = scoreChangeRisk({
    priority: payload.priority || issue?.priority,
    issueType: payload.issueType || issue?.issueType,
    openIncidentCount: openIncidentCount || 0,
    similarFailureCount: similarFailureCount || 0,
    linkedBlockerCount: linkedBlockerCount || 0,
    hasRollbackPlan: boolish(payload.hasRollbackPlan, false),
    hasTestEvidence: boolish(payload.hasTestEvidence, false),
    touchesProduction: boolish(payload.touchesProduction, true),
    securitySensitive: boolish(payload.securitySensitive, false),
    labels: issue?.labels || [],
  });

  const brief = formatRiskBrief({
    issueKey: issueKey || issue?.key,
    summary: issue?.summary,
    assessment,
    related: { openIncidentCount: openIncidentCount || 0, similarFailureCount: similarFailureCount || 0 },
  });

  return {
    issue,
    assessment,
    brief,
  };
}

/**
 * Post the risk brief as a Jira comment.
 */
export async function postRiskBrief(payload) {
  const issueKey = resolveIssueKey(payload, payload.issueKey);
  if (!issueKey) {
    return { error: 'MISSING_ISSUE_KEY', message: 'Provide issueKey or open an issue.' };
  }

  let brief = payload.brief;
  if (!brief) {
    const scored = await assessChangeRisk(payload);
    brief = scored.brief;
  }

  const comment = await addIssueComment(issueKey, brief);
  return {
    issueKey,
    commentId: comment.id,
    brief,
  };
}

/**
 * Create follow-up checklist tasks from the risk assessment.
 */
export async function createFollowupChecklist(payload) {
  const issueKey = resolveIssueKey(payload, payload.issueKey);
  const projectKey = resolveProjectKey(payload, payload.projectKey) || (issueKey ? issueKey.split('-')[0] : null);
  if (!projectKey) {
    return { error: 'MISSING_PROJECT_KEY', message: 'Provide projectKey.' };
  }

  const scored = await assessChangeRisk(payload);
  const items = scored.assessment.checklist.slice(0, Number(payload.maxItems) || 5);
  const created = [];

  for (const item of items) {
    const issue = await createIssue({
      projectKey,
      summary: item,
      description: `Created by ChangeGuard for ${issueKey || 'manual assessment'}.\n\nRisk band: ${scored.assessment.band} (${scored.assessment.score}/100)`,
      issueType: payload.issueType || 'Task',
      labels: ['changeguard', 'change-checklist'],
      parentKey: boolish(payload.asSubtasks, false) ? issueKey : undefined,
    });
    created.push({ key: issue.key, summary: item });
  }

  return {
    projectKey,
    parentIssueKey: issueKey,
    band: scored.assessment.band,
    created,
  };
}
