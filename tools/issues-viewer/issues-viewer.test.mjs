import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {
  HEALTH_PATH,
  createIssuesViewerHandler,
  listIssues,
  parseIssueMeta,
  resolveContained,
} from './issues-viewer-handler.mjs';
import { createServer, repoRoot } from './server.mjs';

function makeTempSite(t, files = {}) {
  const rootDir = mkdtempSync(path.join(tmpdir(), 'broadside-issues-unit-'));
  t.after(() => rmSync(rootDir, { recursive: true, force: true }));
  mkdirSync(path.join(rootDir, 'tools'), { recursive: true });
  mkdirSync(path.join(rootDir, 'docs', 'issues'), { recursive: true });
  symlinkSync(path.join(repoRoot, 'tools', 'issues-viewer'), path.join(rootDir, 'tools', 'issues-viewer'), 'dir');
  for (const [rel, content] of Object.entries(files)) {
    const abs = path.join(rootDir, rel);
    mkdirSync(path.dirname(abs), { recursive: true });
    writeFileSync(abs, content, 'utf8');
  }
  return rootDir;
}

async function startTempHttp(t, rootDir) {
  const server = createServer(rootDir);
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  t.after(async () => {
    server.closeAllConnections?.();
    await new Promise((resolve) => server.close(() => resolve()));
  });
  const { port } = server.address();
  return `http://127.0.0.1:${port}`;
}

test('parseIssueMeta extracts status, type, journey, effort, title, and checklist counts while ignoring code fences', () => {
  const slice = parseIssueMeta(
    '002-ocean-grid.md',
    [
      '# 002 — Ocean Grid Setup',
      '',
      '**Status:** Open · **Type:** Slice · **Journey:** J02 · **Effort:** 1.5 days',
      '',
      '- [x] Write failing Playwright test',
      '- [ ] Implement grid overlay',
      '',
      '```markdown',
      '- [x] Ignored checkbox inside code fence',
      '```',
    ].join('\n'),
  );

  assert.equal(slice.number, '002');
  assert.equal(slice.title, 'Ocean Grid Setup');
  assert.equal(slice.status, 'open');
  assert.equal(slice.isTracking, false);
  assert.equal(slice.journey, 'J02');
  assert.equal(slice.effortDays, 1.5);
  assert.equal(slice.checkedCount, 1);
  assert.equal(slice.uncheckedCount, 1);
  assert.equal(slice.totalChecks, 2);

  const epic = parseIssueMeta(
    '001-harbor-epic.md',
    '# 001 — Harbor Foundation\n\n**Status:** Completed · **Type:** Epic · **Journey:** n/a · **Effort:** 5 days\n',
  );
  assert.equal(epic.status, 'completed');
  assert.equal(epic.isTracking, true);
  assert.equal(epic.journey, null);

  const readme = parseIssueMeta('README.md', '# Issues\n\nOverview text\n');
  assert.equal(readme.status, 'overview');
  assert.equal(readme.isReadme, true);
  assert.equal(readme.isTracking, false);
});

test('listIssues returns empty list for empty dir, excludes TEMPLATE.md, and sorts README first then numerically', async (t) => {
  const emptyRoot = makeTempSite(t);
  assert.deepEqual(await listIssues(emptyRoot), []);

  const populatedRoot = makeTempSite(t, {
    'docs/issues/TEMPLATE.md': '# NNN — Template\n',
    'docs/issues/README.md': '# Issues Index\n',
    'docs/issues/010-tenth.md': '# 010 — Tenth\n**Status:** Open · **Type:** Slice\n',
    'docs/issues/002-second.md': '# 002 — Second\n**Status:** Completed · **Type:** Slice\n',
  });

  const issues = await listIssues(populatedRoot);
  assert.deepEqual(
    issues.map((i) => i.filename),
    ['README.md', '002-second.md', '010-tenth.md'],
  );
});

test('resolveContained enforces docs directory boundaries and blocks traversal', async (t) => {
  const rootDir = makeTempSite(t, {
    'AGENTS.md': '# Outside docs\n',
    'docs/specs/L2.md': '# L2 Spec\n',
    'docs/issues/001-setup.md': '# 001 — Setup\n',
  });
  const docsDir = path.join(rootDir, 'docs');
  const issuesDir = path.join(docsDir, 'issues');

  const ok = await resolveContained(docsDir, '../specs/L2.md', issuesDir);
  assert.ok(ok && ok.endsWith(path.join('docs', 'specs', 'L2.md')));

  for (const bad of ['../../AGENTS.md', '/etc/passwd', 'C:\\Windows\\win.ini', 'specs\\L2.md', 'specs/L2.md\0.md', '']) {
    assert.equal(await resolveContained(docsDir, bad, issuesDir), null, `expected null for ${bad}`);
  }
});

test('HTTP handler serves viewer HTML, health, issues API, contained docs, and rejects traversal or unsupported methods', async (t) => {
  const rootDir = makeTempSite(t, {
    'AGENTS.md': '# Secret outside docs\n',
    'docs/specs/L2.md': '# L2 Requirements\n\nTarget grid must support keyboard firing.\n',
    'docs/issues/TEMPLATE.md': '# NNN — Title\n',
    'docs/issues/README.md': '# Broadside Bay Issues\n',
    'docs/issues/001-bootstrap.md': '# 001 — Bootstrap\n\n**Status:** Done · **Type:** Slice · **Effort:** 1 day\n',
  });

  const baseUrl = await startTempHttp(t, rootDir);

  const health = await fetch(`${baseUrl}${HEALTH_PATH}`);
  assert.equal(health.status, 200);
  assert.deepEqual(await health.json(), { status: 'ok', service: 'issues-viewer' });

  const home = await fetch(`${baseUrl}/`);
  assert.equal(home.status, 200);
  assert.match(home.headers.get('content-type') || '', /text\/html/);

  const issuesRes = await fetch(`${baseUrl}/api/issues`);
  assert.equal(issuesRes.status, 200);
  const issuesPayload = await issuesRes.json();
  assert.equal(issuesPayload.issuesDir, 'docs/issues');
  assert.deepEqual(
    issuesPayload.issues.map((x) => x.filename),
    ['README.md', '001-bootstrap.md'],
  );

  const docRes = await fetch(`${baseUrl}/api/doc?path=${encodeURIComponent('../specs/L2.md')}`);
  assert.equal(docRes.status, 200);
  const docPayload = await docRes.json();
  assert.equal(docPayload.path, 'docs/specs/L2.md');
  assert.match(docPayload.content, /Target grid must support keyboard firing/);

  const escapeRes = await fetch(`${baseUrl}/api/doc?path=${encodeURIComponent('../../AGENTS.md')}`);
  assert.equal(escapeRes.status, 400);

  const nonMdRes = await fetch(`${baseUrl}/api/doc?path=${encodeURIComponent('../specs/L2.txt')}`);
  assert.equal(nonMdRes.status, 400);

  const methodRes = await fetch(`${baseUrl}/api/issues`, { method: 'POST' });
  assert.equal(methodRes.status, 405);

  // Verify handler factory cleanly closes SSE watchers
  const handler = createIssuesViewerHandler(rootDir);
  assert.equal(typeof handler.close, 'function');
  handler.close();
});

test('repository includes docs/issues/TEMPLATE.md, docs/issues/README.md with local launch command, and excludes template from API', async () => {
  const templatePath = path.join(repoRoot, 'docs', 'issues', 'TEMPLATE.md');
  const readmePath = path.join(repoRoot, 'docs', 'issues', 'README.md');
  assert.equal(existsSync(templatePath), true, 'docs/issues/TEMPLATE.md must exist');
  assert.equal(existsSync(readmePath), true, 'docs/issues/README.md must exist');

  const readmeContent = readFileSync(readmePath, 'utf8');
  assert.match(readmeContent, /npm run issues/);
  assert.match(readmeContent, /127\.0\.0\.1:4321/);

  const issues = await listIssues(repoRoot);
  assert.equal(issues.some((i) => i.filename === 'TEMPLATE.md'), false);
  assert.equal(issues.some((i) => i.filename === 'README.md'), true);
});

test('parseIssueMeta extracts normalized dependsOn numbers from meta line and Dependencies section while ignoring fences and self-references', () => {
  const issue = parseIssueMeta(
    '005-salvo-vfx.md',
    [
      '# 005 — Salvo VFX',
      '',
      '**Status:** Open · **Type:** Slice · **Journey:** J03 · **Effort:** 2 days · **Depends on:** #002, 5, 001',
      '',
      '## Dependencies',
      '',
      '- [003 — Ocean Shaders](003-ocean-shaders.md)',
      '- [002 — Duplicate Ref](002-auth.md)',
      '',
      '```markdown',
      '- [099 — Ignored In Fence](099-ignored.md)',
      '```',
      '',
      '## Notes',
      '',
      'References #088 in notes should not count as a dependency.',
    ].join('\n'),
  );

  assert.deepEqual(issue.dependsOn, ['001', '002', '003']);

  const noDeps = parseIssueMeta(
    '001-bootstrap.md',
    '# 001 — Bootstrap\n\n**Status:** Open · **Type:** Slice · **Depends on:** None\n\n## Dependencies\n\n- None\n',
  );
  assert.deepEqual(noDeps.dependsOn, []);
});

test('HTTP handler serves viewer tokens.css cleanly without 404 when docs/design-system is absent while rejecting traversal', async (t) => {
  const rootDir = makeTempSite(t, {
    'docs/issues/README.md': '# Issues\n',
  });
  const baseUrl = await startTempHttp(t, rootDir);

  const localTokens = await fetch(`${baseUrl}/tokens.css`);
  assert.equal(localTokens.status, 200);
  assert.match(localTokens.headers.get('content-type') || '', /text\/css/);
  assert.match(await localTokens.text(), /--color-bg-canvas/);

  const dsTokens = await fetch(`${baseUrl}/docs/design-system/tokens/tokens.css`);
  assert.equal(dsTokens.status, 200);
  assert.match(dsTokens.headers.get('content-type') || '', /text\/css/);

  const unknownCss = await fetch(`${baseUrl}/docs/design-system/unknown.css`);
  assert.equal(unknownCss.status, 404);

  const traversalCss = await fetch(`${baseUrl}/docs/design-system/../../package.json`);
  assert.equal(traversalCss.status, 404);
});

test('TEMPLATE.md and docs/issues/README.md document Dependencies convention', () => {
  const template = readFileSync(path.join(repoRoot, 'docs', 'issues', 'TEMPLATE.md'), 'utf8');
  const readme = readFileSync(path.join(repoRoot, 'docs', 'issues', 'README.md'), 'utf8');
  assert.match(template, /\*\*Depends on:\*\*/);
  assert.match(template, /^## Dependencies$/m);
  assert.match(readme, /Depends on/i);
});
