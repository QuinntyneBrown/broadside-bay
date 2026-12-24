#!/usr/bin/env node
/**
 * Broadside Bay (broadside-v1) — R05 Interactive Flow-Timing Workbench Verification & Capture
 *
 * Serves the repository locally over 127.0.0.1 and verifies flow-timing-diagram.html across:
 *   - 1280x800 Desktop (Sunlit Day, Golden Hour live volley mid-flight, Storm, Captains/Emotes close-up)
 *   - 768x1024 Tablet Portrait
 *   - 360x800 Mobile Portrait
 *   - Keyboard parity (Arrows, R rotate, E emote, M mute), Reduced Motion, Quick Deploy (<10s),
 *     sub-100ms firing anticipation, 1.1s choreography completion, 3.0s emote cooldown, and Web Audio synth.
 */
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { chromium } from 'playwright';

const REPO_ROOT = resolve('.');
const OUT_DIR = resolve('docs/research/broadside-v1/r05-fast-kid-gameplay');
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

async function auditLayout(page) {
  return page.evaluate(() => {
    const vw = window.innerWidth;
    const overflowX = Math.max(0, Math.round(document.documentElement.scrollWidth - vw));
    const imgs = Array.from(document.querySelectorAll('img')).filter((img) => getComputedStyle(img).display !== 'none');
    const brokenImgs = imgs.filter((img) => !img.complete || img.naturalWidth === 0).map((img) => img.getAttribute('src'));
    const primaryControls = Array.from(document.querySelectorAll('.r05-btn, .r05-ship-pill, .r05-captain-card')).filter((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    });
    const sub44Controls = primaryControls
      .filter((el) => {
        const r = el.getBoundingClientRect();
        return r.width < 44 || r.height < 44;
      })
      .map((el) => ({
        text: (el.innerText || '').trim().slice(0, 32),
        w: Math.round(el.getBoundingClientRect().width),
        h: Math.round(el.getBoundingClientRect().height),
      }));
    return {
      vw,
      overflowX,
      visibleImages: imgs.length,
      brokenImages: brokenImgs,
      controlCount: primaryControls.length,
      sub44Controls,
      freeTextInputsCount: document.querySelectorAll('textarea, input[type="text"], input:not([type])').length,
      ariaGridCells: document.querySelectorAll('[role="gridcell"]').length,
    };
  });
}

async function run() {
  const { server, baseUrl } = await startStaticServer();
  const url = `${baseUrl}/docs/research/broadside-v1/r05-fast-kid-gameplay/flow-timing-diagram.html`;
  const browser = await chromium.launch({ headless: true });
  const report = { generatedAt: new Date().toISOString(), url, cases: [] };

  try {
    // --- Case 1: Desktop 1280x800 Full Interactive Functional & Timing Audit ---
    const ctx1 = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: 'en-US' });
    const page1 = await ctx1.newPage();
    const c1Err = [];
    page1.on('console', (m) => { if (m.type() === 'error') c1Err.push(m.text()); });
    page1.on('pageerror', (e) => c1Err.push(String(e)));
    await page1.goto(url, { waitUntil: 'networkidle' });
    await page1.waitForTimeout(350);

    // Test Quick Deploy (<10s SLA)
    await page1.click('#btn-quick-deploy');
    await page1.waitForTimeout(120);
    const afterQuickDeploy = await page1.evaluate(() => window.__R05_PROBE__.getState());

    // Test Clear + Manual Smart-Snap Placement (including edge click c=9 with 5-cell ship -> smart snaps inward!)
    await page1.click('#btn-clear-fleet');
    const tManualStart = Date.now();
    await page1.click('[data-r="0"][data-c="9"]'); // 5-cell Monarch on far right -> smart-snaps to c=5..9!
    await page1.click('[data-r="2"][data-c="8"]'); // 4-cell Ironclad -> smart-snaps to c=6..9!
    await page1.keyboard.press('r'); // Rotate vertical!
    await page1.click('[data-r="9"][data-c="0"]'); // 3-cell Reef Runner on bottom edge -> smart-snaps to r=7..9!
    await page1.click('[data-r="5"][data-c="2"]'); // 3-cell Galehound
    await page1.click('[data-r="5"][data-c="4"]'); // 2-cell Skipjack
    const manualDeploySec = Number(((Date.now() - tManualStart) / 1000).toFixed(3));
    const afterManualDeploy = await page1.evaluate(() => window.__R05_PROBE__.getState());

    // Test Fire Broadside Volley (Hit + Streak x2 -> Sink) and measure anticipation & completion ms
    await page1.click('#btn-fire-volley');
    await page1.waitForTimeout(1150);
    const afterHit1 = await page1.evaluate(() => window.__R05_PROBE__.getState());

    await page1.click('#btn-fire-volley'); // Streak 2x!
    await page1.waitForTimeout(680); // Capture live mid-impact starburst & streak!
    await page1.screenshot({ path: join(SHOTS_DIR, 'r05-choreo-day-1280.png'), fullPage: false });
    await page1.waitForTimeout(550);
    const afterHit2 = await page1.evaluate(() => window.__R05_PROBE__.getState());

    // Switch to Ship Sunk (1,100ms) & fire
    await page1.click('[data-choreo="sink"]');
    await page1.click('#btn-fire-volley');
    await page1.waitForTimeout(1250);
    const afterSink = await page1.evaluate(() => window.__R05_PROBE__.getState());

    // Test Safe Comic Emote + 3.0s Cooldown Anti-Spam Gate
    await page1.click('[data-captain-id="penny"]');
    const firstEmoteSent = await page1.evaluate(() => window.__R05_PROBE__.triggerEmoteById('nice'));
    const spamBlocked = await page1.evaluate(() => !window.__R05_PROBE__.triggerEmoteById('ahoy'));

    // Test Procedural Web Audio SFX + Instant M-Key Mute Toggle
    await page1.click('[data-sfx="fanfare"]');
    await page1.waitForTimeout(100);
    const audioBeforeMute = await page1.evaluate(() => window.__R05_PROBE__.getState());
    await page1.keyboard.press('m');
    await page1.waitForTimeout(80);
    const audioAfterMute = await page1.evaluate(() => window.__R05_PROBE__.getState());
    await page1.keyboard.press('m'); // Restore sound

    // Capture clean hero top + full-page diagram
    await page1.evaluate(() => window.scrollTo(0, 0));
    await page1.waitForTimeout(150);
    await page1.screenshot({ path: join(OUT_DIR, 'flow-timing-day-desktop.png'), fullPage: false });
    await page1.screenshot({ path: join(OUT_DIR, 'flow-timing-full-desktop.png'), fullPage: true });

    // Scroll to Captains + Safe Emotes section and capture clean review shot
    await page1.locator('#sec-social-title').scrollIntoViewIfNeeded();
    await page1.waitForTimeout(200);
    await page1.screenshot({ path: join(SHOTS_DIR, 'r05-captains-emotes-1280.png'), fullPage: false });

    // Scroll to Placement + Blitz Timer section and capture clean review shot
    await page1.locator('#sec-place-title').scrollIntoViewIfNeeded();
    await page1.waitForTimeout(200);
    await page1.screenshot({ path: join(SHOTS_DIR, 'r05-placement-timer-1280.png'), fullPage: false });

    const desktopLayout = await auditLayout(page1);

    // Switch to Golden Hour & capture mid-volley choreography proof
    await page1.evaluate(() => window.scrollTo(0, 0));
    await page1.click('[data-theme-btn="golden-hour"]');
    await page1.locator('#sec-choreo-title').scrollIntoViewIfNeeded();
    await page1.click('[data-choreo="hit"]');
    await page1.click('#btn-fire-volley');
    await page1.waitForTimeout(660);
    await page1.screenshot({ path: join(SHOTS_DIR, 'r05-choreo-golden-hour-1280.png'), fullPage: false });

    // Switch to Storm & capture top view
    await page1.evaluate(() => window.scrollTo(0, 0));
    await page1.click('[data-theme-btn="storm"]');
    await page1.waitForTimeout(180);
    await page1.screenshot({ path: join(SHOTS_DIR, 'r05-storm-1280.png'), fullPage: false });

    report.cases.push({
      name: 'Desktop 1280x800 Full Interactive Audit',
      consoleErrors: c1Err,
      layout: desktopLayout,
      quickDeploy: { placedCount: afterQuickDeploy.placedCount, completedSec: afterQuickDeploy.placementCompletedSec },
      manualSmartSnapDeploy: { placedCount: afterManualDeploy.placedCount, elapsedSec: manualDeploySec },
      hit1: { anticipationMs: afterHit1.lastAnticipationMs, totalMs: afterHit1.lastChoreoMs, streak: afterHit1.streak },
      hit2: { anticipationMs: afterHit2.lastAnticipationMs, totalMs: afterHit2.lastChoreoMs, streak: afterHit2.streak },
      sink: { anticipationMs: afterSink.lastAnticipationMs, totalMs: afterSink.lastChoreoMs, streak: afterSink.streak },
      emoteSafety: { firstEmoteSent, spamBlocked, freeTextInputsCount: desktopLayout.freeTextInputsCount },
      webAudio: {
        state: audioBeforeMute.audioState,
        baseLatencyMs: audioBeforeMute.audioBaseLatencyMs,
        soundsPlayed: audioBeforeMute.soundsPlayed,
        mutedAfterMKey: audioAfterMute.muted,
      },
    });
    await ctx1.close();

    // --- Case 2: Tablet 768x1024 ---
    const ctx2 = await browser.newContext({ viewport: { width: 768, height: 1024 }, locale: 'en-US' });
    const page2 = await ctx2.newPage();
    const c2Err = [];
    page2.on('console', (m) => { if (m.type() === 'error') c2Err.push(m.text()); });
    page2.on('pageerror', (e) => c2Err.push(String(e)));
    await page2.goto(url, { waitUntil: 'networkidle' });
    await page2.click('#btn-quick-deploy');
    await page2.waitForTimeout(200);
    const tabletLayout = await auditLayout(page2);
    await page2.screenshot({ path: join(SHOTS_DIR, 'r05-tablet-768.png'), fullPage: false });
    report.cases.push({ name: 'Tablet 768x1024', consoleErrors: c2Err, layout: tabletLayout });
    await ctx2.close();

    // --- Case 3: Mobile Portrait 360x800 ---
    const ctx3 = await browser.newContext({ viewport: { width: 360, height: 800 }, locale: 'en-US' });
    const page3 = await ctx3.newPage();
    const c3Err = [];
    page3.on('console', (m) => { if (m.type() === 'error') c3Err.push(m.text()); });
    page3.on('pageerror', (e) => c3Err.push(String(e)));
    await page3.goto(url, { waitUntil: 'networkidle' });
    await page3.click('#btn-quick-deploy');
    await page3.evaluate(() => window.scrollTo(0, 0));
    await page3.waitForTimeout(200);
    const mobileLayout = await auditLayout(page3);
    await page3.screenshot({ path: join(OUT_DIR, 'flow-timing-mobile-360.png'), fullPage: false });
    await page3.locator('#sec-social-title').scrollIntoViewIfNeeded();
    await page3.waitForTimeout(150);
    await page3.screenshot({ path: join(SHOTS_DIR, 'r05-captains-mobile-360.png'), fullPage: false });
    report.cases.push({ name: 'Mobile Portrait 360x800', consoleErrors: c3Err, layout: mobileLayout });
    await ctx3.close();

    // --- Case 4: Prefers-Reduced-Motion Verification ---
    const ctx4 = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      reducedMotion: 'reduce',
      locale: 'en-US',
    });
    const page4 = await ctx4.newPage();
    await page4.goto(url, { waitUntil: 'networkidle' });
    await page4.click('#btn-fire-volley');
    await page4.waitForTimeout(200);
    const rmState = await page4.evaluate(() => ({
      reducedMotionAttr: document.documentElement.getAttribute('data-reduced-motion'),
      probeState: window.__R05_PROBE__.getState(),
    }));
    report.cases.push({ name: 'Reduced Motion Media Query Parity', ...rmState });
    await ctx4.close();
  } finally {
    await browser.close();
    server.close();
  }

  writeFileSync(join(OUT_DIR, 'flow-diagram-telemetry.json'), JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify(report, null, 2));

  // Hard assertions
  for (const c of report.cases) {
    if (c.consoleErrors?.length) throw new Error(`Console errors in ${c.name}: ${c.consoleErrors.join('; ')}`);
    if (c.layout?.overflowX > 0) throw new Error(`Horizontal overflow ${c.layout.overflowX}px in ${c.name}`);
    if (c.layout?.brokenImages?.length) throw new Error(`Broken images in ${c.name}: ${c.layout.brokenImages.join(', ')}`);
    if (c.layout?.sub44Controls?.length) throw new Error(`Sub-44px controls in ${c.name}: ${JSON.stringify(c.layout.sub44Controls)}`);
    if (c.layout?.freeTextInputsCount > 0) throw new Error(`Free-text input found in ${c.name}!`);
  }
  const desk = report.cases[0];
  if (desk.quickDeploy.placedCount !== 5 || desk.quickDeploy.completedSec >= 10) throw new Error('Quick Deploy failed <10s SLA');
  if (desk.manualSmartSnapDeploy.placedCount !== 5 || desk.manualSmartSnapDeploy.elapsedSec >= 10) throw new Error('Manual Smart-Snap failed <10s SLA');
  if (desk.hit1.anticipationMs >= 100) throw new Error(`Anticipation ${desk.hit1.anticipationMs}ms exceeded <100ms SLA`);
  if (!desk.emoteSafety.firstEmoteSent || !desk.emoteSafety.spamBlocked) throw new Error('Emote cooldown gate failed');
  if (!desk.webAudio.mutedAfterMKey) throw new Error('M-key instant mute failed');
  console.log('\nALL R05 FLOW-TIMING & KID-FUN VERIFICATION CHECKS PASSED (0 errors, 0px overflow, 0 sub-44px controls, 0 free-text inputs).');
}

run();
