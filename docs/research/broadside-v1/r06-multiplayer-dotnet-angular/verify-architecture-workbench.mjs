#!/usr/bin/env node
/**
 * Broadside Bay (broadside-v1) — R06 Architecture Workbench & Contract Verification
 *
 * Serves the repository locally over 127.0.0.1 and verifies architecture-workbench.html across:
 *   - 1280x800 Desktop (Sunlit Day overview + full page, Golden Hour interactive fog-of-war/idempotency sim, Squall Storm)
 *   - 768x1024 Tablet Portrait
 *   - 360x800 Mobile Portrait
 *   - prefers-reduced-motion: reduce
 * Plus programmatic validation of architecture-contract.json and sequence-diagrams.svg.
 */
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { chromium } from 'playwright';

const REPO_ROOT = resolve('.');
const OUT_DIR = resolve('docs/research/broadside-v1/r06-multiplayer-dotnet-angular');
const SHOTS_DIR = join(OUT_DIR, 'screenshots');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.json': 'application/json; charset=utf-8',
};

function startStaticServer() {
  return new Promise((resolveServer) => {
    const server = createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
      const fullPath = join(REPO_ROOT, urlPath.replace(/^\/+/, ''));
      if (!fullPath.startsWith(REPO_ROOT) || !existsSync(fullPath) || !statSync(fullPath).isFile()) {
        res.writeHead(404);
        res.end('Not Found');
        return;
      }
      res.writeHead(200, { 'Content-Type': MIME[extname(fullPath)] || 'application/octet-stream' });
      res.end(readFileSync(fullPath));
    });
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolveServer({ server, baseUrl: `http://127.0.0.1:${port}` });
    });
  });
}

async function auditPage(page) {
  return page.evaluate(() => {
    const vw = window.innerWidth;
    const overflowX = Math.max(0, Math.round(document.documentElement.scrollWidth - vw));
    const imgs = Array.from(document.querySelectorAll('img')).filter((img) => getComputedStyle(img).display !== 'none');
    const brokenImgs = imgs.filter((img) => !img.complete || img.naturalWidth === 0).map((img) => img.getAttribute('src'));
    const buttons = Array.from(document.querySelectorAll('.r06-btn')).filter((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    });
    const sub44Controls = buttons
      .filter((el) => {
        const r = el.getBoundingClientRect();
        return r.width < 44 || r.height < 44;
      })
      .map((el) => ({
        text: (el.innerText || '').trim().slice(0, 36),
        w: Math.round(el.getBoundingClientRect().width),
        h: Math.round(el.getBoundingClientRect().height),
      }));
    return {
      vw,
      overflowX,
      visibleImages: imgs.length,
      brokenImages: brokenImgs,
      controlCount: buttons.length,
      sub44Controls,
      leakBadgeText: document.getElementById('r06-leak-badge')?.textContent?.trim() || '',
      reducedMotionAttr: document.documentElement.getAttribute('data-reduced-motion'),
    };
  });
}

function validateContractJson() {
  const contractPath = join(OUT_DIR, 'architecture-contract.json');
  const contract = JSON.parse(readFileSync(contractPath, 'utf8'));
  const requiredTopKeys = [
    'contractId',
    'edition',
    'studyId',
    'stack',
    'cleanArchitectureLayers',
    'authenticationAndCrossMachineSecurity',
    'persistenceSchema',
    'roomDiscoveryAndMatchmaking',
    'restApiContract',
    'signalRHubContract',
    'fogOfWarAntiCheatContract',
    'idempotencyAndConcurrencyContract',
    'disconnectReconnectResyncContract',
    'angular20AndThreeJsIntegration',
    'empiricalDotNet10ProbeVerification',
  ];
  const missing = requiredTopKeys.filter((k) => !(k in contract));
  if (missing.length > 0) throw new Error(`architecture-contract.json missing keys: ${missing.join(', ')}`);
  if (contract.disconnectReconnectResyncContract.gracePeriodSeconds !== 60) {
    throw new Error('gracePeriodSeconds must equal 60');
  }
  if (contract.roomDiscoveryAndMatchmaking.harborRoomCode.length !== 6) {
    throw new Error('harborRoomCode length must equal 6');
  }
  if (!contract.empiricalDotNet10ProbeVerification.fogOfWarZeroLeakPassed) {
    throw new Error('fogOfWarZeroLeakPassed must be true');
  }
  const svgText = readFileSync(join(OUT_DIR, 'sequence-diagrams.svg'), 'utf8');
  if (!svgText.includes('<svg') || !svgText.includes('SyncMatchState') || !svgText.includes('wsTicket')) {
    throw new Error('sequence-diagrams.svg missing expected protocol content');
  }
  return {
    topLevelSections: requiredTopKeys.length,
    restEndpointsCount: contract.restApiContract.length,
    hubClientMethodsCount: contract.signalRHubContract.clientToServerMethods.length,
    hubServerEventsCount: contract.signalRHubContract.serverToClientEvents.length,
    dbTablesCount: Object.keys(contract.persistenceSchema.tables).length,
    svgBytes: Buffer.byteLength(svgText, 'utf8'),
    valid: true,
  };
}

async function run() {
  const contractCheck = validateContractJson();
  const { server, baseUrl } = await startStaticServer();
  const url = `${baseUrl}/docs/research/broadside-v1/r06-multiplayer-dotnet-angular/architecture-workbench.html`;
  const browser = await chromium.launch({ headless: true });
  const report = {
    generatedAt: new Date().toISOString(),
    url,
    contractCheck,
    cases: [],
  };

  try {
    // Case 1: Desktop 1280x800 Sunlit Day + Sequence SVG Capture
    {
      const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: 'en-US' });
      const page = await context.newPage();
      const errors = [];
      page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
      page.on('pageerror', (e) => errors.push(String(e)));

      await page.goto(url, { waitUntil: 'networkidle' });
      const audit = await auditPage(page);
      await page.screenshot({ path: join(OUT_DIR, 'architecture-workbench-desktop.png'), fullPage: true });
      await page.locator('.r06-svg-frame').scrollIntoViewIfNeeded();
      await page.waitForTimeout(150);
      await page.screenshot({ path: join(OUT_DIR, 'sequence-overview-desktop.png'), fullPage: false });

      // Interactive Golden Hour simulation test
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.click('[data-theme-btn="golden-hour"]');
      await page.click('[data-phase-tab="fire"]');
      await page.click('#sim-fire-miss');
      await page.click('#sim-fire-sink');
      await page.click('#sim-dup-retry');
      await page.click('#sim-disconnect');
      await page.waitForTimeout(150);

      const simState = await page.evaluate(() => ({
        seq: document.getElementById('sim-seq')?.textContent,
        replays: document.getElementById('sim-replays')?.textContent,
        conn: document.getElementById('sim-conn')?.textContent,
        leakBadge: document.getElementById('r06-leak-badge')?.textContent,
        wireJson: document.getElementById('sim-wire-json')?.textContent || '',
      }));

      // Assert zero of the 15 unhit cells appear in Captain Coral's wire JSON!
      const unhit15 = ['A6', 'A7', 'A8', 'A9', 'A10', 'C7', 'C8', 'C9', 'C10', 'F8', 'F9', 'F10', 'H8', 'H9', 'H10'];
      const leakedInDom = unhit15.filter((c) => new RegExp(`"${c}"`).test(simState.wireJson));

      await page.locator('.r06-sim-grid').scrollIntoViewIfNeeded();
      await page.waitForTimeout(150);
      await page.screenshot({ path: join(SHOTS_DIR, 'r06-workbench-golden-hour-sim-1280.png'), fullPage: false });

      // Squall Storm theme check
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.click('[data-theme-btn="storm"]');
      await page.waitForTimeout(150);
      await page.screenshot({ path: join(SHOTS_DIR, 'r06-workbench-storm-1280.png'), fullPage: false });

      report.cases.push({
        name: 'desktop-1280-day-golden-storm-interactive',
        errors,
        audit,
        simState: {
          seq: simState.seq,
          replays: simState.replays,
          conn: simState.conn,
          leakBadge: simState.leakBadge,
          leakedInDomCount: leakedInDom.length,
        },
        passed:
          errors.length === 0 &&
          audit.overflowX === 0 &&
          audit.brokenImages.length === 0 &&
          audit.sub44Controls.length === 0 &&
          leakedInDom.length === 0 &&
          simState.replays === '9' &&
          Number(simState.seq) === 4,
      });
      await context.close();
    }

    // Case 2: Tablet 768x1024
    {
      const context = await browser.newContext({ viewport: { width: 768, height: 1024 }, locale: 'en-US' });
      const page = await context.newPage();
      const errors = [];
      page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
      page.on('pageerror', (e) => errors.push(String(e)));

      await page.goto(url, { waitUntil: 'networkidle' });
      const audit = await auditPage(page);
      await page.screenshot({ path: join(SHOTS_DIR, 'r06-workbench-tablet-768.png'), fullPage: false });
      report.cases.push({
        name: 'tablet-768',
        errors,
        audit,
        passed:
          errors.length === 0 &&
          audit.overflowX === 0 &&
          audit.brokenImages.length === 0 &&
          audit.sub44Controls.length === 0,
      });
      await context.close();
    }

    // Case 3: Mobile 360x800
    {
      const context = await browser.newContext({ viewport: { width: 360, height: 800 }, locale: 'en-US' });
      const page = await context.newPage();
      const errors = [];
      page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
      page.on('pageerror', (e) => errors.push(String(e)));

      await page.goto(url, { waitUntil: 'networkidle' });
      const audit = await auditPage(page);
      await page.screenshot({ path: join(OUT_DIR, 'architecture-workbench-mobile-360.png'), fullPage: false });
      await page.screenshot({ path: join(SHOTS_DIR, 'r06-workbench-mobile-360.png'), fullPage: false });
      report.cases.push({
        name: 'mobile-360',
        errors,
        audit,
        passed:
          errors.length === 0 &&
          audit.overflowX === 0 &&
          audit.brokenImages.length === 0 &&
          audit.sub44Controls.length === 0,
      });
      await context.close();
    }

    // Case 4: Reduced Motion
    {
      const context = await browser.newContext({
        viewport: { width: 1280, height: 800 },
        locale: 'en-US',
        reducedMotion: 'reduce',
      });
      const page = await context.newPage();
      const errors = [];
      page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
      page.on('pageerror', (e) => errors.push(String(e)));

      await page.goto(url, { waitUntil: 'networkidle' });
      const audit = await auditPage(page);
      report.cases.push({
        name: 'reduced-motion-1280',
        errors,
        audit,
        passed:
          errors.length === 0 &&
          audit.overflowX === 0 &&
          audit.brokenImages.length === 0 &&
          audit.sub44Controls.length === 0 &&
          audit.reducedMotionAttr === 'true',
      });
      await context.close();
    }
  } finally {
    await browser.close();
    server.close();
  }

  report.allPassed = report.cases.every((c) => c.passed);
  writeFileSync(join(OUT_DIR, 'workbench-telemetry.json'), JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify(report, null, 2));
  if (!report.allPassed) {
    throw new Error('One or more R06 workbench verification checks failed!');
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
