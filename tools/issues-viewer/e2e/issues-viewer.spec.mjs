import { test, expect } from '@playwright/test';
import { IssuesViewerPage } from './pages/issues-viewer.page.mjs';
import { startFixtureServer, startRepoServer } from './fixtures/site-fixture.mjs';

test.describe('Issues Viewer — Slice 1 Core Behavior', () => {
  test('renders empty state cleanly when docs/issues has no files', async ({ page }) => {
    const fixture = await startFixtureServer({});
    try {
      const viewer = new IssuesViewerPage(page);
      await viewer.goto(fixture.baseUrl);

      await expect(viewer.rail.emptyMessage).toHaveText('No issues yet.');
      await expect(viewer.detail.emptyMessage).toContainText('No issues found in docs/issues/.');
      await expect(viewer.rail.statsRegion).toContainText('Slices complete');
      await expect(viewer.rail.statsRegion).toContainText('0 / 0 (0%)');
      await expect(viewer.rail.progressBar).toHaveAttribute('aria-valuenow', '0');
      await expect(viewer.rail.statsRegion).toContainText('Effort done');
      await expect(viewer.rail.statsRegion).toContainText('0 / 0 days');
      await expect(viewer.rail.statsRegion).toContainText('Checklist');
      await expect(viewer.rail.statsRegion).toContainText('0 / 0');
    } finally {
      await fixture.close();
    }
  });

  test('renders index-only empty state, excludes TEMPLATE.md, and recovers from empty status filters', async ({ page }) => {
    const fixture = await startFixtureServer({
      'docs/issues/TEMPLATE.md': '# NNN — Template\n\n**Status:** Open · **Type:** Slice · **Effort:** 1 day\n',
      'docs/issues/README.md': '# Broadside Bay Issues\n\nLaunch locally with `npm run issues`.\n',
    });
    try {
      const viewer = new IssuesViewerPage(page);
      await viewer.goto(fixture.baseUrl);

      await expect(viewer.rail.issueRows).toHaveCount(1);
      await expect(viewer.rail.issueRow('README.md')).toBeVisible();
      await expect(viewer.rail.issueRow('TEMPLATE.md')).toHaveCount(0);
      await expect(viewer.rail.rowStatus('README.md')).toContainText('Overview');
      await expect(viewer.rail.statsRegion).toContainText('0 / 0 (0%)');
      await expect(viewer.detail.markdownArticle).toContainText('Broadside Bay Issues');

      await viewer.rail.filterByStatus('open');
      await expect(viewer.rail.emptyMessage).toHaveText('No issues match the filters.');

      await viewer.rail.filterByStatus('all');
      await expect(viewer.rail.issueRow('README.md')).toBeVisible();
    } finally {
      await fixture.close();
    }
  });

  test('renders issue detail, toggles Raw/Rendered, opens linked docs, and recovers from missing doc error', async ({ page }) => {
    const fixture = await startFixtureServer({
      'docs/specs/L2.md': '# L2 Requirements\n\n## L2-001 Harbor Lobby\n\nPlayers join rooms with a 6-character code.\n',
      'docs/issues/README.md': '# Issues Index\n',
      'docs/issues/001-harbor-lobby.md': [
        '# 001 — Harbor Lobby',
        '',
        '**Status:** Open · **Type:** Slice · **Journey:** J01 · **Effort:** 2 days',
        '',
        '## Requirements',
        '',
        '- [L2-001 Harbor Lobby](../specs/L2.md)',
        '- [Missing Spec](../specs/missing.md)',
        '',
        '## Checklist',
        '',
        '- [x] Add room code spec',
        '- [ ] Implement room creation',
        '',
        '| Field | Value |',
        '| --- | --- |',
        '| Code Length | 6 |',
      ].join('\n'),
    });
    try {
      const viewer = new IssuesViewerPage(page);
      await viewer.goto(fixture.baseUrl);

      await viewer.rail.selectIssue('001-harbor-lobby.md');
      await expect(viewer.detail.toolbarPath).toHaveText('docs/issues/001-harbor-lobby.md');
      await expect(viewer.detail.markdownArticle).toContainText('001 — Harbor Lobby');
      await expect(viewer.detail.markdownArticle).toContainText('Code Length');
      await expect(viewer.detail.taskCheckboxes).toHaveCount(2);
      await expect(viewer.detail.taskCheckboxes.nth(0)).toBeChecked();
      await expect(viewer.detail.taskCheckboxes.nth(1)).not.toBeChecked();

      await viewer.detail.switchToRaw();
      await expect(viewer.detail.rawContent).toContainText('**Status:** Open');
      await viewer.detail.switchToRendered();
      await expect(viewer.detail.markdownArticle).toContainText('Harbor Lobby');

      // Open valid linked doc and return via Back button
      await viewer.detail.clickDocLink('L2-001 Harbor Lobby');
      await expect(viewer.detail.toolbarPath).toHaveText('docs/specs/L2.md');
      await expect(viewer.detail.markdownArticle).toContainText('Players join rooms with a 6-character code.');
      await expect(viewer.detail.backButton).toBeVisible();

      await viewer.detail.goBack();
      await expect(viewer.detail.toolbarPath).toHaveText('docs/issues/001-harbor-lobby.md');
      await expect(viewer.detail.backButton).toBeHidden();

      // Open missing linked doc -> error notice -> recover via Back button
      await viewer.detail.clickDocLink('Missing Spec');
      await expect(viewer.detail.dangerNotice).toContainText('Could not open');
      await expect(viewer.detail.dangerNotice).toContainText('docs/specs/missing.md');
      await expect(viewer.detail.backButton).toBeVisible();

      await viewer.detail.goBack();
      await expect(viewer.detail.toolbarPath).toHaveText('docs/issues/001-harbor-lobby.md');
      await expect(viewer.detail.dangerNotice).toHaveCount(0);
    } finally {
      await fixture.close();
    }
  });

  test('displays status labels, epic tags, status filters, Hide epics, and search recovery', async ({ page }) => {
    const fixture = await startFixtureServer({
      'docs/issues/README.md': '# Issues Index\n',
      'docs/issues/001-foundation-epic.md': [
        '# 001 — Harbor Foundation Epic',
        '',
        '**Status:** Open · **Type:** Epic · **Journey:** n/a · **Effort:** 5 days',
        '',
        '- [x] [002 — Auth Flow](002-auth-flow.md)',
        '- [ ] [003 — Cannon Physics](003-cannon-physics.md)',
      ].join('\n'),
      'docs/issues/002-auth-flow.md': [
        '# 002 — Auth Flow',
        '',
        '**Status:** Completed · **Type:** Slice · **Journey:** J01 · **Effort:** 2 days',
        '',
        '- [x] Register account',
        '- [x] Login session',
      ].join('\n'),
      'docs/issues/003-cannon-physics.md': [
        '# 003 — Cannon Physics',
        '',
        '**Status:** In progress · **Type:** Slice · **Journey:** J03 · **Effort:** 3 days',
        '',
        '- [x] Parabolic arc prototype',
        '- [ ] Splash plume VFX',
      ].join('\n'),
      'docs/issues/004-victory-fireworks.md': [
        '# 004 — Victory Fireworks',
        '',
        '**Status:** Open · **Type:** Slice · **Journey:** J04 · **Effort:** 1 day',
        '',
        '- [ ] Particle burst',
      ].join('\n'),
    });
    try {
      const viewer = new IssuesViewerPage(page);
      await viewer.goto(fixture.baseUrl);

      await expect(viewer.rail.rowStatus('README.md')).toContainText('Overview');
      await expect(viewer.rail.rowStatus('001-foundation-epic.md')).toContainText('Open');
      await expect(viewer.rail.rowTags('001-foundation-epic.md')).toContainText(['Epic']);
      await expect(viewer.rail.rowStatus('002-auth-flow.md')).toContainText('Completed');
      await expect(viewer.rail.rowStatus('003-cannon-physics.md')).toContainText('In progress');
      await expect(viewer.rail.rowStatus('004-victory-fireworks.md')).toContainText('Open');

      await viewer.rail.filterByStatus('completed');
      await expect(viewer.rail.issueRows).toHaveCount(1);
      await expect(viewer.rail.issueRow('002-auth-flow.md')).toBeVisible();

      await viewer.rail.filterByStatus('open');
      await expect(viewer.rail.issueRows).toHaveCount(3);
      await viewer.rail.setHideEpics(true);
      await expect(viewer.rail.issueRows).toHaveCount(2);
      await expect(viewer.rail.issueRow('001-foundation-epic.md')).toHaveCount(0);

      await viewer.rail.setHideEpics(false);
      await viewer.rail.filterByStatus('all');
      await expect(viewer.rail.issueRows).toHaveCount(5);

      await viewer.rail.search('Parabolic');
      await expect(viewer.rail.issueRows).toHaveCount(1);
      await expect(viewer.rail.issueRow('003-cannon-physics.md')).toBeVisible();

      await viewer.rail.search('nonexistent-xyz-query');
      await expect(viewer.rail.emptyMessage).toHaveText('No issues match the filters.');

      await viewer.rail.clearSearch();
      await expect(viewer.rail.issueRows).toHaveCount(5);
    } finally {
      await fixture.close();
    }
  });

  test('computes slice completion metrics excluding epics and updates live via SSE when files change', async ({ page }) => {
    const fixture = await startFixtureServer({
      'docs/issues/README.md': '# Issues Index\n',
      'docs/issues/001-fleet-epic.md': [
        '# 001 — Fleet Epic',
        '',
        '**Status:** Open · **Type:** Epic · **Journey:** n/a · **Effort:** 10 days',
        '',
        '- [x] [002 — Ship Models](002-ship-models.md)',
        '- [ ] [003 — Ocean Shaders](003-ocean-shaders.md)',
        '- [ ] [004 — Audio FX](004-audio-fx.md)',
      ].join('\n'),
      'docs/issues/002-ship-models.md': [
        '# 002 — Ship Models',
        '',
        '**Status:** Completed · **Type:** Slice · **Journey:** J02 · **Effort:** 2 days',
        '',
        '- [x] Export GLB',
        '- [x] Validate pivots',
      ].join('\n'),
      'docs/issues/003-ocean-shaders.md': [
        '# 003 — Ocean Shaders',
        '',
        '**Status:** Open · **Type:** Slice · **Journey:** J02 · **Effort:** 3 days',
        '',
        '- [x] Gerstner waves',
        '- [ ] Fresnel foam',
      ].join('\n'),
      'docs/issues/004-audio-fx.md': [
        '# 004 — Audio FX',
        '',
        '**Status:** Open · **Type:** Slice · **Journey:** J03 · **Effort:** 2 days',
        '',
        '- [ ] Cannon pop',
        '- [ ] Splash SFX',
      ].join('\n'),
    });
    try {
      const viewer = new IssuesViewerPage(page);
      await viewer.goto(fixture.baseUrl);

      await expect(viewer.rail.statsRegion).toContainText('1 / 3 (33%)');
      await expect(viewer.rail.progressBar).toHaveAttribute('aria-valuenow', '33');
      await expect(viewer.rail.statsRegion).toContainText('2 / 7 days');
      await expect(viewer.rail.statsRegion).toContainText('3 / 6');
      await expect(viewer.rail.statsRegion).toContainText('Epics');
      await expect(viewer.rail.rowChecklistFact('002-ship-models.md')).toContainText('2/2');
      await expect(viewer.rail.rowChecklistFact('003-ocean-shaders.md')).toContainText('1/2');
      await expect(viewer.rail.rowChecklistFact('004-audio-fx.md')).toContainText('0/2');

      // Mutate fixture on disk -> SSE should live-refresh metrics & status without reload
      fixture.writeFixture(
        'docs/issues/003-ocean-shaders.md',
        [
          '# 003 — Ocean Shaders',
          '',
          '**Status:** Completed · **Type:** Slice · **Journey:** J02 · **Effort:** 3 days',
          '',
          '- [x] Gerstner waves',
          '- [x] Fresnel foam',
        ].join('\n'),
      );

      await expect(viewer.rail.statsRegion).toContainText('2 / 3 (67%)');
      await expect(viewer.rail.progressBar).toHaveAttribute('aria-valuenow', '67');
      await expect(viewer.rail.statsRegion).toContainText('5 / 7 days');
      await expect(viewer.rail.statsRegion).toContainText('4 / 6');
      await expect(viewer.rail.rowStatus('003-ocean-shaders.md')).toContainText('Completed');
      await expect(viewer.rail.rowChecklistFact('003-ocean-shaders.md')).toContainText('2/2');
    } finally {
      await fixture.close();
    }
  });

  test('serves the real repository checkout with README index and excludes TEMPLATE.md', async ({ page }) => {
    const repoServer = await startRepoServer();
    try {
      const viewer = new IssuesViewerPage(page);
      await viewer.goto(repoServer.baseUrl);

      await expect(viewer.rail.issueRow('README.md')).toBeVisible();
      await expect(viewer.rail.issueRow('TEMPLATE.md')).toHaveCount(0);
      await expect(viewer.rail.deployedAt).toHaveText('Working tree (live)');
    } finally {
      await repoServer.close();
    }
  });
});
