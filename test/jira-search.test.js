import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('Jira search uses enhanced /search/jql and requests fields', async () => {
  const src = await readFile(new URL('../src/jira.js', import.meta.url), 'utf8');
  assert.match(src, /\/rest\/api\/3\/search\/jql/);
  assert.doesNotMatch(src, /route`\/rest\/api\/3\/search\?/);
  assert.match(src, /fields,/);
  assert.match(src, /method: 'POST'/);
});
