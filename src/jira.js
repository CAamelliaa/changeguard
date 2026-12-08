import api, { route } from '@forge/api';

export function resolveIssueKey(payload, explicitKey) {
  if (explicitKey && String(explicitKey).trim()) return String(explicitKey).trim().toUpperCase();
  const fromCtx = payload?.context?.jira?.issueKey;
  if (fromCtx) {
    // Forge sometimes sends numeric issue id in older docs; prefer key when present
    const projectKey = payload?.context?.jira?.projectKey;
    if (typeof fromCtx === 'string' && /[A-Z]/.test(fromCtx)) return fromCtx;
    if (projectKey && Number.isFinite(Number(fromCtx))) {
      // cannot reconstruct key from id alone; fall through
    }
    if (typeof fromCtx === 'string') return fromCtx;
  }
  return null;
}

export function resolveProjectKey(payload, explicitKey) {
  if (explicitKey && String(explicitKey).trim()) return String(explicitKey).trim().toUpperCase();
  return payload?.context?.jira?.projectKey || null;
}

export async function searchIssues(jql, maxResults = 20, fields = ['summary', 'status', 'priority', 'issuetype', 'labels', 'assignee', 'updated']) {
  // Legacy GET /rest/api/3/search was removed (HTTP 410). Use enhanced search.
  // POST body must list fields explicitly: /search/jql defaults to id-only.
  const capped = Math.max(1, Math.min(50, Math.trunc(Number(maxResults)) || 20));
  const response = await api.asApp().requestJira(route`/rest/api/3/search/jql`, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      jql,
      maxResults: capped,
      fields,
    }),
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Jira search failed (${response.status}): ${text.slice(0, 500)}`);
  }
  return response.json();
}

export async function getIssue(issueKey, fields = ['summary', 'status', 'priority', 'issuetype', 'labels', 'assignee', 'description', 'comment', 'issuelinks', 'created', 'updated']) {
  const params = new URLSearchParams({ fields: fields.join(',') });
  const response = await api.asApp().requestJira(route`/rest/api/3/issue/${issueKey}?${params.toString()}`, {
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Jira get issue failed (${response.status}): ${text.slice(0, 500)}`);
  }
  return response.json();
}

export function simplifyIssue(issue) {
  if (!issue) return null;
  const f = issue.fields || {};
  return {
    key: issue.key,
    summary: f.summary,
    status: f.status?.name,
    priority: f.priority?.name,
    issueType: f.issuetype?.name,
    labels: f.labels || [],
    assignee: f.assignee?.displayName || null,
    updated: f.updated,
    descriptionText: adfToPlain(f.description),
    linkedKeys: extractLinkedKeys(f.issuelinks),
  };
}

export function extractLinkedKeys(issuelinks = []) {
  const keys = [];
  for (const link of issuelinks || []) {
    if (link.outwardIssue?.key) keys.push(link.outwardIssue.key);
    if (link.inwardIssue?.key) keys.push(link.inwardIssue.key);
  }
  return [...new Set(keys)];
}

export function adfToPlain(node) {
  if (!node) return '';
  if (typeof node === 'string') return node;
  if (node.type === 'text') return node.text || '';
  const kids = (node.content || []).map(adfToPlain).join('');
  if (node.type === 'paragraph' || node.type === 'heading') return `${kids}\n`;
  return kids;
}

export function textToAdf(text) {
  const paragraphs = String(text || '')
    .split(/\n{2,}/)
    .map((block) => block.split('\n'))
    .map((lines) => ({
      type: 'paragraph',
      content: lines.flatMap((line, idx) => {
        const nodes = [{ type: 'text', text: line || ' ' }];
        if (idx < lines.length - 1) nodes.push({ type: 'hardBreak' });
        return nodes;
      }),
    }));
  return {
    type: 'doc',
    version: 1,
    content: paragraphs.length ? paragraphs : [{ type: 'paragraph', content: [{ type: 'text', text: ' ' }] }],
  };
}

export async function addIssueComment(issueKey, text) {
  const body = {
    body: textToAdf(text),
  };
  const response = await api.asApp().requestJira(route`/rest/api/3/issue/${issueKey}/comment`, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Comment failed (${response.status}): ${errText.slice(0, 500)}`);
  }
  return response.json();
}

export async function createIssue({ projectKey, summary, description, issueType = 'Task', labels = [], parentKey }) {
  const fields = {
    project: { key: projectKey },
    summary,
    description: textToAdf(description),
    issuetype: { name: issueType },
  };
  if (labels?.length) fields.labels = labels;
  if (parentKey) fields.parent = { key: parentKey };

  const response = await api.asApp().requestJira(route`/rest/api/3/issue`, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ fields }),
  });
  if (!response.ok) {
    const errText = await response.text();
    // Retry without parent if sub-task shape unsupported
    if (parentKey && response.status >= 400) {
      delete fields.parent;
      fields.summary = `[Follow-up for ${parentKey}] ${summary}`;
      const retry = await api.asApp().requestJira(route`/rest/api/3/issue`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ fields }),
      });
      if (!retry.ok) {
        const t2 = await retry.text();
        throw new Error(`Create issue failed (${retry.status}): ${t2.slice(0, 500)}`);
      }
      return retry.json();
    }
    throw new Error(`Create issue failed (${response.status}): ${errText.slice(0, 500)}`);
  }
  return response.json();
}
