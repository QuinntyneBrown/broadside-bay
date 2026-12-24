#!/usr/bin/env node
/**
 * Broadside Bay (broadside-v1) — R01 Interactive Gameplay & Clean-Reference Probe
 *
 * Measures real interactive gameplay latency (clicks-to-first-shot, turn cadence),
 * captures in-battle board states on live Battleship web games, adds Poki Battleships Armada,
 * and captures clean gameplay gallery frames from Steam Hasbro's BATTLESHIP and Sea of Thieves.
 */
import { writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';

const OUT_DIR = resolve('docs/research/broadside-v1/r01-naval-competitors');
const SHOTS_DIR = join(OUT_DIR, 'screenshots');

async function probeCardGamesBattle(browser) {
  const result = { slug: 'cardgames-seabattle', interactiveFindings: {} };
  for (const vp of [
    { key: '1280', width: 1280, height: 800, isMobile: false, hasTouch: false },
    { key: '360', width: 360, height: 800, isMobile: true, hasTouch: true },
  ]) {
    const ctx = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
      isMobile: vp.isMobile,
      hasTouch: vp.hasTouch,
      deviceScaleFactor: 1,
    });
    const page = await ctx.newPage();
    await page.goto('https://cardgames.io/seabattle/', { waitUntil: 'domcontentloaded', timeout: 25000 });
    await page.waitForTimeout(1500);
    try {
      const accept = page.locator('button:has-text("Accept cookies")').first();
      if (await accept.isVisible({ timeout: 800 })) await accept.click();
    } catch {}
    await page.waitForTimeout(500);

    // Click Ready to start
    const readyBtn = page.locator('button:has-text("Ready to start"), input[value="Ready to start"]').first();
    const clicksToBattle = { startFound: false, shotsFired: 0, shotTimingsMs: [], cellSizePx: null };
    if (await readyBtn.isVisible({ timeout: 2000 })) {
      clicksToBattle.startFound = true;
      await readyBtn.click();
      await page.waitForTimeout(900);

      // Measure enemy grid cell dimensions and fire 4 shots
      const gridInfo = await page.evaluate(() => {
        const tables = [...document.querySelectorAll('table')];
        const visibleTables = tables
          .map((t) => ({ el: t, rect: t.getBoundingClientRect(), cells: t.querySelectorAll('td').length }))
          .filter((t) => t.cells >= 100 && t.rect.width > 120);
        // Right-most or primary target table
        const target = visibleTables.at(-1);
        if (!target) return null;
        const firstCell = target.el.querySelector('td');
        const cr = firstCell ? firstCell.getBoundingClientRect() : null;
        return {
          tableCount: visibleTables.length,
          tableWidth: Math.round(target.rect.width),
          tableHeight: Math.round(target.rect.height),
          cellWidth: cr ? Math.round(cr.width) : null,
          cellHeight: cr ? Math.round(cr.height) : null,
        };
      });
      clicksToBattle.cellSizePx = gridInfo;

      // Fire 4 shots on enemy board cells
      const targetCoords = [
        [2, 2],
        [4, 4],
        [6, 6],
        [8, 3],
      ];
      for (const [r, c] of targetCoords) {
        const t0 = Date.now();
        const clicked = await page.evaluate(
          ([rowIdx, colIdx]) => {
            const tables = [...document.querySelectorAll('table')].filter(
              (t) => t.querySelectorAll('td').length >= 100 && t.getBoundingClientRect().width > 120
            );
            const target = tables.at(-1);
            if (!target) return false;
            const rows = target.querySelectorAll('tr');
            const row = rows[rowIdx];
            if (!row) return false;
            const cells = row.querySelectorAll('td');
            const cell = cells[colIdx];
            if (!cell) return false;
            cell.click();
            return true;
          },
          [r, c]
        );
        if (clicked) {
          clicksToBattle.shotsFired++;
          // Wait for opponent turn response
          await page.waitForTimeout(1600);
          clicksToBattle.shotTimingsMs.push(Date.now() - t0);
        }
      }
      await page.screenshot({ path: join(SHOTS_DIR, `cardgames-seabattle-battle-${vp.key}.png`) });
    }
    result.interactiveFindings[vp.key] = clicksToBattle;
    await ctx.close();
  }
  return result;
}

async function probePaperGamesLive(browser) {
  const result = { slug: 'papergames-battleship', interactiveFindings: {} };
  for (const vp of [
    { key: '1280', width: 1280, height: 800, isMobile: false, hasTouch: false },
    { key: '360', width: 360, height: 800, isMobile: true, hasTouch: true },
  ]) {
    const ctx = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
      isMobile: vp.isMobile,
      hasTouch: vp.hasTouch,
      deviceScaleFactor: 1,
    });
    const page = await ctx.newPage();
    const tStart = Date.now();
    await page.goto('https://papergames.io/en/battleship', { waitUntil: 'domcontentloaded', timeout: 25000 });
    await page.waitForTimeout(1800);

    const steps = [];
    try {
      const botBtn = page.locator('button:has-text("Play vs robot"), a:has-text("Play vs robot")').first();
      if (await botBtn.isVisible({ timeout: 2500 })) {
        await botBtn.click();
        steps.push('clicked-play-vs-robot');
        await page.waitForTimeout(1500);
      }

      // Check if nickname prompt modal appears
      const input = page.locator('input[type="text"], input[placeholder*="name" i], input[name*="user" i]').first();
      if (await input.isVisible({ timeout: 2000 })) {
        await input.fill('CaptainTest');
        steps.push('filled-guest-nickname');
        const submit = page
          .locator('button:has-text("Continue"), button:has-text("Play"), button:has-text("Start"), button[type="submit"]')
          .first();
        if (await submit.isVisible({ timeout: 1500 })) {
          await submit.click();
          steps.push('submitted-guest-nickname');
          await page.waitForTimeout(2500);
        }
      }

      // If still a confirm/play modal exists
      const startNow = page.locator('button:has-text("Play"), button:has-text("Start")').first();
      if (await startNow.isVisible({ timeout: 1500 })) {
        await startNow.click();
        steps.push('clicked-start');
        await page.waitForTimeout(2500);
      }
    } catch (err) {
      steps.push(`err:${err.message.slice(0, 80)}`);
    }

    const boardMetrics = await page.evaluate(() => {
      const url = location.href;
      const bodyText = (document.body?.innerText || '').slice(0, 400);
      const gridCells = document.querySelectorAll('td, [class*="cell" i], [class*="grid" i]').length;
      const canvases = document.querySelectorAll('canvas').length;
      const overflowPx = Math.max(0, document.documentElement.scrollWidth - window.innerWidth);
      return { url, gridCells, canvases, overflowPx, sampleText: bodyText.replace(/\s+/g, ' ').trim() };
    });

    await page.screenshot({ path: join(SHOTS_DIR, `papergames-battleship-gameplay-${vp.key}.png`) });
    result.interactiveFindings[vp.key] = {
      elapsedMs: Date.now() - tStart,
      steps,
      boardMetrics,
    };
    await ctx.close();
  }
  return result;
}

async function probePokiArmadaAndCleanWar(browser) {
  const results = [];
  for (const item of [
    { slug: 'poki-battleships-armada', url: 'https://poki.com/en/g/battleships-armada' },
    { slug: 'poki-battleship-war-clean', url: 'https://poki.com/en/g/battleship-war' },
  ]) {
    const rec = { slug: item.slug, url: item.url, viewports: {} };
    for (const vp of [
      { key: '1280', width: 1280, height: 800, isMobile: false, hasTouch: false },
      { key: '360', width: 360, height: 800, isMobile: true, hasTouch: true },
    ]) {
      const ctx = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        isMobile: vp.isMobile,
        hasTouch: vp.hasTouch,
        deviceScaleFactor: 1,
      });
      const page = await ctx.newPage();
      const resp = await page.goto(item.url, { waitUntil: 'domcontentloaded', timeout: 25000 });
      await page.waitForTimeout(3000);

      // Measure privacy overlay before dismissing
      const overlayBefore = await page.evaluate(() => {
        const heading = [...document.querySelectorAll('*')].find((el) =>
          (el.textContent || '').includes('Choose your cookies')
        );
        if (!heading) return null;
        let box = heading;
        while (box.parentElement && box.getBoundingClientRect().height < 200) {
          box = box.parentElement;
        }
        const r = box.getBoundingClientRect();
        return {
          width: Math.round(r.width),
          height: Math.round(r.height),
          viewportCoveragePct: Number((((r.width * r.height) / (window.innerWidth * window.innerHeight)) * 100).toFixed(1)),
        };
      });

      // Dismiss privacy popup via its close icon button
      let closedOverlay = false;
      try {
        const closeBtn = page.locator('[aria-label*="close" i], button:has-text("×"), svg[class*="close" i]').first();
        if (await closeBtn.isVisible({ timeout: 1000 })) {
          await closeBtn.click();
          closedOverlay = true;
          await page.waitForTimeout(600);
        } else {
          // Try clicking the top-right close button inside the cookie modal
          const clicked = await page.evaluate(() => {
            const buttons = [...document.querySelectorAll('button')];
            const candidate = buttons.find((b) => {
              const r = b.getBoundingClientRect();
              return r.width > 10 && r.width < 48 && r.height > 10 && r.height < 48 && r.top > 150 && r.right > 300;
            });
            if (candidate) {
              candidate.click();
              return true;
            }
            return false;
          });
          closedOverlay = clicked;
          if (clicked) await page.waitForTimeout(600);
        }
      } catch {}

      const metrics = await page.evaluate(() => ({
        title: document.title,
        h1: (document.querySelector('h1')?.textContent || '').trim(),
        overflowPx: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
        iframeCount: document.querySelectorAll('iframe').length,
      }));

      await page.screenshot({ path: join(SHOTS_DIR, `${item.slug}-${vp.key}.png`) });
      rec.viewports[vp.key] = {
        capturedAtUtc: new Date().toISOString(),
        httpStatus: resp?.status() ?? null,
        overlayBefore,
        closedOverlay,
        metrics,
      };
      await ctx.close();
    }
    results.push(rec);
  }
  return results;
}

async function probeSteamGameplayFrame(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.goto('https://store.steampowered.com/app/893050/Hasbros_BATTLESHIP/', {
    waitUntil: 'domcontentloaded',
    timeout: 25000,
  });
  await page.waitForTimeout(2000);

  // Click the first screenshot thumbnail in Steam's highlight strip (skipping the movie thumbnail)
  let clickedThumb = false;
  try {
    const thumb = page.locator('.highlight_strip_screenshot').first();
    if (await thumb.isVisible({ timeout: 2500 })) {
      await thumb.click();
      clickedThumb = true;
      await page.waitForTimeout(1000);
    }
  } catch {}

  const details = await page.evaluate(() => ({
    reviewSummary: (document.querySelector('.game_review_summary')?.textContent || '').trim(),
    priceText: (document.querySelector('.game_purchase_price, .discount_final_price')?.textContent || '').trim(),
    tags: [...document.querySelectorAll('.app_tag')].slice(0, 6).map((t) => t.textContent.trim()),
  }));

  await page.screenshot({ path: join(SHOTS_DIR, 'steam-hasbro-battleship-gameplay-1280.png') });
  await ctx.close();
  return { slug: 'steam-hasbro-battleship', clickedThumb, details, capturedAtUtc: new Date().toISOString() };
}

async function probeSeaOfThievesClean(browser) {
  const out = {};
  for (const vp of [
    { key: '1280', width: 1280, height: 800, isMobile: false, hasTouch: false },
    { key: '360', width: 360, height: 800, isMobile: true, hasTouch: true },
  ]) {
    const ctx = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
      isMobile: vp.isMobile,
      hasTouch: vp.hasTouch,
      deviceScaleFactor: 1,
    });
    const page = await ctx.newPage();
    await page.goto('https://www.seaofthieves.com/', { waitUntil: 'domcontentloaded', timeout: 25000 });
    await page.waitForTimeout(2000);
    let cookieDismissed = false;
    try {
      const rejectBtn = page.locator('button:has-text("Reject"), button:has-text("Accept")').first();
      if (await rejectBtn.isVisible({ timeout: 1500 })) {
        await rejectBtn.click();
        cookieDismissed = true;
        await page.waitForTimeout(800);
      }
    } catch {}
    await page.screenshot({ path: join(SHOTS_DIR, `sea-of-thieves-clean-${vp.key}.png`) });
    out[vp.key] = { cookieDismissed, capturedAtUtc: new Date().toISOString() };
    await ctx.close();
  }
  return out;
}

async function main() {
  const browser = await chromium.launch({
    headless: true,
    args: [
      '--enable-unsafe-webgpu',
      '--enable-webgl',
      '--ignore-gpu-blocklist',
      '--use-gl=angle',
      '--use-angle=swiftshader',
    ],
  });

  const interactive = {
    generatedAtUtc: new Date().toISOString(),
    cardGamesBattle: await probeCardGamesBattle(browser),
    paperGamesLive: await probePaperGamesLive(browser),
    pokiCaptures: await probePokiArmadaAndCleanWar(browser),
    steamGameplay: await probeSteamGameplayFrame(browser),
    seaOfThievesClean: await probeSeaOfThievesClean(browser),
  };

  await browser.close();
  writeFileSync(join(OUT_DIR, 'interactive-measurements.json'), JSON.stringify(interactive, null, 2) + '\n');
  console.log(JSON.stringify(interactive, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
