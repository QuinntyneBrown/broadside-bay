#!/usr/bin/env node
/**
 * Broadside Bay (broadside-v1) — R02 Palette & Mood Visual Proof Verifier & Composite Renderer
 *
 * Verifies palette-and-mood.html across 1280px, 768px, and 360px viewports and all 3 atmosphere
 * themes (day, golden-hour, storm), asserting:
 *   - 0 console / page errors
 *   - 100% of images loaded (naturalWidth > 0)
 *   - 0px horizontal overflow at 1280px, 768px, and 360px
 *   - Interactive theme switch, reference pillar filter, and <dialog> lightbox work cleanly
 *
 * Also writes curated composite visual proof PNGs at the study root for review & TUTTI_ARTIFACTS_DIR.
 */
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { chromium } from 'playwright';

const REPO_ROOT = resolve('.');
const STUDY_DIR = resolve('docs/research/broadside-v1/r02-stylized-3d-art');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.json': 'application/json; charset=utf-8',
};

function startStaticServer() {
  return new Promise((resolveServer) => {
    const server = createServer((req, res) => {
      const urlPath = (req.url || '/').split('?')[0];
      const rel = decodeURIComponent(urlPath).replace(/^\/+/, '');
      const fullPath = resolve(REPO_ROOT, rel);
      if (!fullPath.startsWith(REPO_ROOT) || !existsSync(fullPath) || statSync(fullPath).isDirectory()) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      const ext = extname(fullPath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      res.end(readFileSync(fullPath));
    });
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolveServer({ server, port: addr.port });
    });
  });
}

async function run() {
  const { server, port } = await startStaticServer();
  const baseUrl = `http://127.0.0.1:${port}/docs/research/broadside-v1/r02-stylized-3d-art/palette-and-mood.html`;
  const browser = await chromium.launch({ headless: true });

  const failures = [];

  try {
    // 1. Desktop 1280px verification across all 3 atmospheres + interactive filter & lightbox
    {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
      const page = await ctx.newPage();
      const errors = [];
      page.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text());
      });
      page.on('pageerror', (e) => errors.push(String(e)));

      await page.goto(baseUrl, { waitUntil: 'networkidle' });
      await page.waitForTimeout(300);

      const checkState = async (label) => {
        const metrics = await page.evaluate(() => {
          const imgs = [...document.querySelectorAll('img:not(#lightbox-img)')];
          const broken = imgs.filter((i) => !i.complete || i.naturalWidth === 0).map((i) => i.src);
          const overflow = Math.max(0, document.documentElement.scrollWidth - window.innerWidth);
          const contrastPasses = document.querySelectorAll('.ratio-pill').length;
          return { totalImgs: imgs.length, broken, overflow, contrastPasses };
        });
        console.log(
          `[CHECK] ${label}: imgs=${metrics.totalImgs - metrics.broken.length}/${metrics.totalImgs} overflow=${metrics.overflow}px contrastRows=${metrics.contrastPasses} errors=${errors.length}`
        );
        if (metrics.broken.length > 0) failures.push(`${label}: broken images ${metrics.broken.join(', ')}`);
        if (metrics.overflow > 0) failures.push(`${label}: horizontal overflow ${metrics.overflow}px`);
        if (metrics.contrastPasses < 9) failures.push(`${label}: missing contrast rows`);
      };

      // Capture Day hero + tokens
      await checkState('1280px day');
      await page.screenshot({ path: join(STUDY_DIR, 'moodboard-day-desktop.png'), fullPage: false });

      // Switch to Golden Hour via UI button and capture
      await page.getByRole('button', { name: 'Golden-Hour Broadside', exact: true }).click();
      await page.waitForTimeout(350);
      await checkState('1280px golden-hour');
      await page.screenshot({ path: join(STUDY_DIR, 'moodboard-golden-hour-desktop.png'), fullPage: false });

      // Switch to Storm via UI button and capture
      await page.getByRole('button', { name: 'Squall-Watch Storm', exact: true }).click();
      await page.waitForTimeout(350);
      await checkState('1280px storm');
      await page.screenshot({ path: join(STUDY_DIR, 'moodboard-storm-desktop.png'), fullPage: false });

      // Switch back to Day and scroll cleanly to Ocean Stack & 3-Atmosphere section
      await page.getByRole('button', { name: 'Sunlit Harbor Day', exact: true }).click();
      await page.waitForTimeout(250);
      await page.locator('#tokens-heading').evaluate((el) => el.closest('section').scrollIntoView({ behavior: 'instant', block: 'start' }));
      await page.waitForTimeout(300);
      await page.screenshot({ path: join(STUDY_DIR, 'moodboard-tokens-desktop.png'), fullPage: false });

      // Scroll cleanly to Fleet Lineup section
      await page.locator('#fleet-heading').evaluate((el) => el.closest('section').scrollIntoView({ behavior: 'instant', block: 'start' }));
      await page.waitForTimeout(300);
      await page.screenshot({ path: join(STUDY_DIR, 'moodboard-fleet-lineup.png'), fullPage: false });

      // Scroll cleanly to Reference Gallery section
      await page.locator('#refs-heading').evaluate((el) => el.closest('section').scrollIntoView({ behavior: 'instant', block: 'start' }));
      await page.waitForTimeout(300);
      await page.screenshot({ path: join(STUDY_DIR, 'moodboard-references-desktop.png'), fullPage: false });

      // Verify filter button reduces visible cards cleanly
      await page.getByRole('button', { name: 'Wind Waker Cel-Water' }).click();
      const visibleCel = await page.locator('.ref-card:not(.ref-card--hidden)').count();
      console.log(`[CHECK] Filter "Wind Waker Cel-Water" visible cards: ${visibleCel}`);
      if (visibleCel !== 3) failures.push(`Expected 3 cel-water cards, got ${visibleCel}`);
      await page.getByRole('button', { name: /All \(12\)/i }).click();

      // Verify lightbox opens and closes via Escape
      await page.locator('#hero-diorama-img').click();
      const isOpen = await page.locator('#lightbox').evaluate((d) => d.open);
      if (!isOpen) failures.push('Lightbox did not open on click');
      await page.keyboard.press('Escape');
      const isClosed = await page.locator('#lightbox').evaluate((d) => !d.open);
      if (!isClosed) failures.push('Lightbox did not close on Escape');
      console.log('[CHECK] Lightbox open/Esc-close verified.');

      if (errors.length > 0) failures.push(`Desktop console errors: ${errors.join('; ')}`);
      await ctx.close();
    }

    // 2. Tablet 768px verification
    {
      const ctx = await browser.newContext({ viewport: { width: 768, height: 1024 }, deviceScaleFactor: 1 });
      const page = await ctx.newPage();
      const errors = [];
      page.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text());
      });
      await page.goto(baseUrl, { waitUntil: 'networkidle' });
      const overflow = await page.evaluate(() => Math.max(0, document.documentElement.scrollWidth - window.innerWidth));
      console.log(`[CHECK] 768px tablet: overflow=${overflow}px errors=${errors.length}`);
      if (overflow > 0) failures.push(`768px horizontal overflow ${overflow}px`);
      if (errors.length > 0) failures.push(`768px console errors: ${errors.join('; ')}`);
      await ctx.close();
    }

    // 3. Mobile 360px verification & capture
    {
      const ctx = await browser.newContext({
        viewport: { width: 360, height: 800 },
        isMobile: true,
        hasTouch: true,
        deviceScaleFactor: 1,
      });
      const page = await ctx.newPage();
      const errors = [];
      page.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text());
      });
      await page.goto(baseUrl, { waitUntil: 'networkidle' });
      await page.waitForTimeout(300);
      const overflow = await page.evaluate(() => Math.max(0, document.documentElement.scrollWidth - window.innerWidth));
      console.log(`[CHECK] 360px mobile: overflow=${overflow}px errors=${errors.length}`);
      if (overflow > 0) failures.push(`360px horizontal overflow ${overflow}px`);
      if (errors.length > 0) failures.push(`360px console errors: ${errors.join('; ')}`);
      await page.screenshot({ path: join(STUDY_DIR, 'moodboard-mobile-360.png'), fullPage: false });
      await ctx.close();
    }
  } finally {
    await browser.close();
    server.close();
  }

  if (failures.length > 0) {
    console.error('VERIFICATION FAILED:\n' + failures.map((f) => '  - ' + f).join('\n'));
    process.exit(1);
  }
  console.log('\nALL R02 PALETTE & MOODBOARD CHECKS PASSED (1280px, 768px, 360px, Day/Golden-Hour/Storm).');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
