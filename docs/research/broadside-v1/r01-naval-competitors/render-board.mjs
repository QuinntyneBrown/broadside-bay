#!/usr/bin/env node
/**
 * Verifies docs/research/broadside-v1/r01-naval-competitors/comparison.html across
 * 1280px, 768px, and 360px viewports (0 console errors, 0 broken images, 0 horizontal overflow,
 * interactive controls verified) and renders composite visual comparison PNGs.
 */
import { pathToFileURL } from 'node:url';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';

const OUT_DIR = resolve('docs/research/broadside-v1/r01-naval-competitors');
const HTML_PATH = join(OUT_DIR, 'comparison.html');
const FILE_URL = pathToFileURL(HTML_PATH).href;

async function main() {
  const browser = await chromium.launch({ headless: true });
  try {

  // 1. Desktop 1280px verification + interactive controls test + composite capture
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });

    await page.goto(FILE_URL, { waitUntil: 'load' });
    await page.waitForTimeout(400);

    // Ensure all lazy images load
    const imgCheck = await page.evaluate(async () => {
      const imgs = [...document.querySelectorAll('img:not(#lightbox-img)')];
      for (const img of imgs) {
        img.loading = 'eager';
        img.scrollIntoView();
      }
      await new Promise((r) => setTimeout(r, 350));
      window.scrollTo(0, 0);
      const broken = imgs.filter((i) => !i.complete || i.naturalWidth === 0).map((i) => i.src);
      return {
        totalImgs: imgs.length,
        brokenCount: broken.length,
        broken,
        overflowPx: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
      };
    });

    // Test interactive controls: filter -> viewport -> sort -> lightbox -> reset
    await page.click('[data-filter="web-battleship"]');
    const webCount = await page.locator('.cb-card').count();
    await page.click('[data-filter="all"]');
    const allCount = await page.locator('.cb-card').count();

    await page.click('[data-view="360"]');
    await page.click('[data-view="split"]');
    await page.selectOption('#sort-select', 'total-desc');
    await page.selectOption('#sort-select', 'default');

    // Lightbox open & close
    await page.locator('.cb-shot__trigger').first().click();
    const dialogOpen = await page.locator('#lightbox').evaluate((d) => d.open);
    await page.click('#lightbox-close');
    const dialogClosed = await page.locator('#lightbox').evaluate((d) => !d.open);

    // Render clean composite desktop PNG starting at top (Hero + KPIs + Full Scorecard)
    await page.setViewportSize({ width: 1440, height: 1420 });
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(250);
    await page.screenshot({ path: join(OUT_DIR, 'comparison-board-desktop.png'), fullPage: false });

    // Render top side-by-side live competitor gallery cards
    await page.locator('#cards-grid').scrollIntoViewIfNeeded();
    await page.waitForTimeout(250);
    await page.screenshot({ path: join(OUT_DIR, 'comparison-gallery-desktop.png'), fullPage: false });

    // Render flaws-demolished section capture for review artifact
    await page.locator('#demolish-grid').scrollIntoViewIfNeeded();
    await page.waitForTimeout(250);
    await page.screenshot({ path: join(OUT_DIR, 'comparison-flaws-demolished.png'), fullPage: false });

    console.log(
      JSON.stringify({
        viewport: '1280/1440',
        errors,
        imgCheck,
        webCount,
        allCount,
        dialogOpen,
        dialogClosed,
      })
    );
    if (errors.length > 0 || imgCheck.brokenCount > 0 || imgCheck.overflowPx > 0 || webCount !== 3 || allCount !== 11 || !dialogOpen || !dialogClosed) {
      throw new Error('Desktop comparison.html verification failed');
    }
    await ctx.close();
  }

  // 2. Tablet 768px & Mobile 360px zero-overflow verification + mobile PNG
  for (const width of [768, 360]) {
    const ctx = await browser.newContext({ viewport: { width, height: 800 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(FILE_URL, { waitUntil: 'load' });
    await page.waitForTimeout(300);

    const overflowPx = await page.evaluate(() => Math.max(0, document.documentElement.scrollWidth - window.innerWidth));
    if (width === 360) {
      await page.screenshot({ path: join(OUT_DIR, 'comparison-board-mobile.png'), fullPage: false });
    }
    console.log(JSON.stringify({ viewport: width, errors, overflowPx }));
    if (errors.length > 0 || overflowPx > 0) {
      throw new Error(`Verification failed at ${width}px: overflow=${overflowPx}, errors=${errors.length}`);
    }
    await ctx.close();
  }

  console.log('comparison.html verified cleanly across 1280px, 768px, and 360px.');
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
