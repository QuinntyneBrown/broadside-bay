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

test.describe('Issues Viewer — Slice 2 Dependencies, Tokens, Accessibility & Responsive Craft', () => {
  test('displays blocked/ready dependency indicators, interactive Depends on & Blocks navigation, missing dependency warning, and live SSE unblock', async ({ page }) => {
    const fixture = await startFixtureServer({
      'docs/issues/README.md': '# Broadside Bay Issues\n',
      'docs/issues/001-harbor-epic.md': [
        '# 001 — Harbor Foundation Epic',
        '',
        '**Status:** Open · **Type:** Epic · **Journey:** n/a · **Effort:** 5 days',
        '',
        '## Child Issues',
        '',
        '- [x] [002 — Auth Accounts](002-auth-accounts.md)',
        '- [ ] [003 — Harbor Room Lobby](003-harbor-room-lobby.md)',
        '- [ ] [004 — SignalR Battle Hub](004-signalr-battle-hub.md)',
      ].join('\n'),
      'docs/issues/002-auth-accounts.md': [
        '# 002 — Auth Accounts',
        '',
        '**Status:** Completed · **Type:** Slice · **Journey:** J01 · **Effort:** 2 days · **Depends on:** None',
        '',
        '- [x] Password hashing',
      ].join('\n'),
      'docs/issues/003-harbor-room-lobby.md': [
        '# 003 — Harbor Room Lobby',
        '',
        '**Status:** Open · **Type:** Slice · **Journey:** J01 · **Effort:** 1 day · **Depends on:** #002',
        '',
        '## Dependencies',
        '',
        '- [002 — Auth Accounts](002-auth-accounts.md)',
        '',
        '- [ ] Create 6-char room code',
      ].join('\n'),
      'docs/issues/004-signalr-battle-hub.md': [
        '# 004 — SignalR Battle Hub',
        '',
        '**Status:** Open · **Type:** Slice · **Journey:** J02 · **Effort:** 2 days · **Depends on:** #002, #003',
        '',
        '## Dependencies',
        '',
        '- [002 — Auth Accounts](002-auth-accounts.md)',
        '- [003 — Harbor Room Lobby](003-harbor-room-lobby.md)',
        '',
        '- [ ] Broadcast shot outcome',
      ].join('\n'),
      'docs/issues/005-broken-dep.md': [
        '# 005 — Broken Dep Check',
        '',
        '**Status:** Open · **Type:** Slice · **Journey:** J02 · **Effort:** 1 day · **Depends on:** #999',
        '',
        '- [ ] Verify missing dep handling',
      ].join('\n'),
    });

    try {
      const viewer = new IssuesViewerPage(page);
      await viewer.goto(fixture.baseUrl);

      // Rail badges reflect dependency readiness accurately
      await expect(viewer.rail.rowReadyTag('003-harbor-room-lobby.md')).toContainText('Deps met');
      await expect(viewer.rail.rowBlockedTag('004-signalr-battle-hub.md')).toContainText('Blocked by #003');
      await expect(viewer.rail.rowBlockedTag('005-broken-dep.md')).toContainText('Blocked by #999');

      // Clicking an issue link inside an epic navigates to the child issue with Back recovery
      await viewer.rail.selectIssue('001-harbor-epic.md');
      await viewer.detail.clickDocLink('004 — SignalR Battle Hub');
      await expect(viewer.detail.toolbarPath).toHaveText('docs/issues/004-signalr-battle-hub.md');
      await expect(viewer.detail.backButton).toBeVisible();

      // Detail dependency bar displays both satisfied (#002) and open (#003) dependencies
      await expect(viewer.detail.depsRegion).toBeVisible();
      await expect(viewer.detail.depChip('002')).toContainText('#002');
      await expect(viewer.detail.depChip('002')).toContainText('Completed');
      await expect(viewer.detail.depChip('003')).toContainText('#003');
      await expect(viewer.detail.depChip('003')).toContainText('Open');

      // Clicking dependency chip #003 navigates directly to #003, showing both Depends on (#002) and Blocks (#004)
      await viewer.detail.clickDependency('003');
      await expect(viewer.detail.toolbarPath).toHaveText('docs/issues/003-harbor-room-lobby.md');
      await expect(viewer.detail.depChip('002')).toContainText('Completed');
      await expect(viewer.detail.blocksChip('004')).toContainText('#004');
      await expect(viewer.detail.blocksChip('004')).toContainText('SignalR Battle Hub');

      // Clicking Back returns to #004
      await viewer.detail.goBack();
      await expect(viewer.detail.toolbarPath).toHaveText('docs/issues/004-signalr-battle-hub.md');

      // Live SSE unblock: completing #003 on disk unblocks #004 automatically
      fixture.writeFixture(
        'docs/issues/003-harbor-room-lobby.md',
        [
          '# 003 — Harbor Room Lobby',
          '',
          '**Status:** Completed · **Type:** Slice · **Journey:** J01 · **Effort:** 1 day · **Depends on:** #002',
          '',
          '- [x] Create 6-char room code',
        ].join('\n'),
      );

      await expect(viewer.rail.rowBlockedTag('004-signalr-battle-hub.md')).toHaveCount(0);
      await expect(viewer.rail.rowReadyTag('004-signalr-battle-hub.md')).toContainText('Deps met');
      await expect(viewer.detail.depChip('003')).toContainText('Completed');

      // Missing dependency renders a clear non-crashing warning chip
      await viewer.rail.selectIssue('005-broken-dep.md');
      await expect(viewer.detail.depChip('999')).toContainText('#999');
      await expect(viewer.detail.depChip('999')).toContainText('Missing');
    } finally {
      await fixture.close();
    }
  });

  test('loads with zero console/network errors, applies Broadside Bay tokens and branding, supports keyboard/theme persistence, and has zero overflow at 360px and 1280px', async ({ page }) => {
    const fixture = await startFixtureServer({
      'docs/issues/README.md': '# Broadside Bay Issues\n\nLaunch with `npm run issues`.\n',
      'docs/issues/001-ocean.md': '# 001 — Ocean Surface\n\n**Status:** Open · **Type:** Slice · **Journey:** J01 · **Effort:** 2 days\n\n- [ ] Gerstner waves\n',
    });
    const consoleErrors = [];
    const pageErrors = [];
    const failedResponses = [];

    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => pageErrors.push(String(err)));
    page.on('response', (res) => {
      if (res.status() >= 400) failedResponses.push(`${res.status()} ${res.url()}`);
    });

    try {
      const viewer = new IssuesViewerPage(page);
      await page.setViewportSize({ width: 1280, height: 800 });
      await viewer.goto(fixture.baseUrl);

      await expect(page).toHaveTitle(/Broadside Bay Issues/);
      await expect(page).not.toHaveTitle(/Tutti/i);
      await expect(viewer.brand).toContainText('Broadside Bay');

      await viewer.rail.selectIssue('001-ocean.md');
      await expect(page).toHaveTitle('Ocean Surface · Broadside Bay Issues');

      // Zero console errors, zero page errors, zero 4xx/5xx responses (including tokens CSS)
      expect(consoleErrors).toEqual([]);
      expect(pageErrors).toEqual([]);
      expect(failedResponses).toEqual([]);

      // Design tokens are actively loaded and applied
      const tokenCheck = await page.evaluate(() => {
        const root = getComputedStyle(document.documentElement);
        return {
          canvas: root.getPropertyValue('--color-bg-canvas').trim(),
          surface: root.getPropertyValue('--color-bg-surface').trim(),
          brand: root.getPropertyValue('--color-brand').trim(),
          topbar: root.getPropertyValue('--layout-topbar-height').trim(),
          overflowX: document.documentElement.scrollWidth > document.documentElement.clientWidth,
        };
      });
      expect(tokenCheck.canvas).not.toBe('');
      expect(tokenCheck.surface).not.toBe('');
      expect(tokenCheck.brand).not.toBe('');
      expect(tokenCheck.topbar).not.toBe('');
      expect(tokenCheck.overflowX).toBe(false);

      // Keyboard shortcut '/' focuses search and Escape blurs it
      await viewer.pressKey('/');
      await expect(viewer.rail.searchInput).toBeFocused();
      await viewer.pressKey('Escape');
      await expect(viewer.rail.searchInput).not.toBeFocused();

      // Theme toggle updates data-theme and persists across reload
      const initialTheme = await page.evaluate(() => document.documentElement.getAttribute('data-theme') || 'auto');
      await viewer.toggleTheme();
      const toggledTheme = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
      expect(['light', 'dark']).toContain(toggledTheme);
      expect(toggledTheme).not.toBe(initialTheme);

      await page.reload();
      await expect(page.locator('html')).toHaveAttribute('data-theme', toggledTheme);

      // Responsive 360px phone layout: zero horizontal overflow and visible rail + viewer
      await page.setViewportSize({ width: 360, height: 780 });
      await expect(viewer.rail.issueRow('001-ocean.md')).toBeVisible();
      const mobileOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      );
      expect(mobileOverflow).toBe(false);
    } finally {
      await fixture.close();
    }
  });
});
