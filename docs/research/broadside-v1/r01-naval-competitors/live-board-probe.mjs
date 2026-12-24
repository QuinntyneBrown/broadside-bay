#!/usr/bin/env node
/**
 * Broadside Bay (broadside-v1) — R01 Live Battle-Board & Turn-Latency Probe
 *
 * Enters live matches on CardGames.io Sea Battle and PaperGames.io Battleship
 * to measure exact cell touch-target dimensions, clicks-to-first-shot, and real turn latency,
 * plus captures a live gameplay gallery frame from Steam's Hasbro's BATTLESHIP page.
 */
import { writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';

const OUT_DIR = resolve('docs/research/broadside-v1/r01-naval-competitors');
const SHOTS_DIR = join(OUT_DIR, 'screenshots');

async function probeCardGamesLive(browser) {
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
    await page.goto('https://cardgames.io/seabattle/', { waitUntil: 'domcontentloaded', timeout: 25000 });
    await page.waitForTimeout(1500);

    // Dismiss cookie dialog if open
    for (const label of ['Accept Cookies', 'Accept cookies']) {
      try {
        const b = page.getByRole('button', { name: label }).first();
        if (await b.isVisible({ timeout: 600 })) {
          await b.click();
          await page.waitForTimeout(400);
        }
      } catch {}
    }

    // Click Ready to start
    const readyBtn = page.getByRole('button', { name: /ready to start/i }).first();
    if (await readyBtn.isVisible({ timeout: 2000 })) {
      await readyBtn.click();
      await page.waitForTimeout(700);
    }

    // Dismiss "Play with sounds?" modal if triggered
    let soundModalShown = false;
    try {
      const silentBtn = page.getByRole('button', { name: /play silently/i }).first();
      if (await silentBtn.isVisible({ timeout: 1200 })) {
        soundModalShown = true;
        await silentBtn.click();
        await page.waitForTimeout(700);
      }
    } catch {}

    // Inspect enemy grid structure (div-based or table-based)
    const gridInfo = await page.evaluate(() => {
      const candidates = [
        ...document.querySelectorAll(
          '#enemy-board td, #opponent-board td, #computer-board td, .board td, [id*="board"] .cell, [class*="grid"] div, #computer-grid div, #player2 div'
        ),
      ];
      // Fallback: find square clickable elements ~20-45px inside game area
      const allRects = [...document.querySelectorAll('div, td')]
        .map((el) => ({ el, r: el.getBoundingClientRect() }))
        .filter((x) => x.r.width >= 18 && x.r.width <= 48 && Math.abs(x.r.width - x.r.height) <= 3 && x.r.top > 80 && x.r.top < 650);

      // Group by parent to find a 100-cell board
      const byParent = new Map();
      for (const item of allRects) {
        const p = item.el.parentElement;
        if (!p) continue;
        const arr = byParent.get(p) ?? [];
        arr.push(item);
        byParent.set(p, arr);
      }
      const boards = [...byParent.entries()]
        .filter(([, arr]) => arr.length >= 90 && arr.length <= 125)
        .map(([parent, arr]) => ({
          parentId: parent.id,
          parentClass: parent.className,
          cellCount: arr.length,
          left: Math.round(parent.getBoundingClientRect().left),
          width: Math.round(parent.getBoundingClientRect().width),
          cellW: Math.round(arr[0].r.width),
          cellH: Math.round(arr[0].r.height),
        }))
        .sort((a, b) => a.left - b.left);

      return { candidatesCount: candidates.length, boards };
    });

    // Fire 4 shots on the enemy (right-most on desktop or top/active on mobile) board
    const shotLatenciesMs = [];
    const targetBoard = gridInfo.boards.at(-1);
    if (targetBoard) {
      for (const idx of [12, 34, 55, 76]) {
        const t0 = Date.now();
        const beforeSnap = await page.evaluate((pid) => {
          const p = pid ? document.getElementById(pid) : null;
          return p ? p.innerHTML.length : 0;
        }, targetBoard.parentId);

        await page.evaluate(
          ({ pid, pClass, cellIdx }) => {
            const parent = pid
              ? document.getElementById(pid)
              : [...document.querySelectorAll('div')].find((d) => d.className === pClass && d.children.length >= 90);
            if (!parent) return;
            const targetCell = parent.children[cellIdx];
            if (targetCell) {
              targetCell.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
              targetCell.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
              targetCell.click();
            }
          },
          { pid: targetBoard.parentId, pClass: targetBoard.parentClass, cellIdx: idx }
        );

        // Wait up to 2.2s for DOM/class change + opponent turn cycle
        let changedAt = null;
        for (let step = 0; step < 22; step++) {
          await page.waitForTimeout(100);
          const afterSnap = await page.evaluate((pid) => {
            const p = pid ? document.getElementById(pid) : null;
            return p ? p.innerHTML.length : 0;
          }, targetBoard.parentId);
          if (changedAt === null && afterSnap !== beforeSnap) {
            changedAt = Date.now() - t0;
          }
        }
        shotLatenciesMs.push({ visualDeltaMs: changedAt, fullTurnWaitMs: Date.now() - t0 });
      }
    }

    await page.screenshot({ path: join(SHOTS_DIR, `cardgames-live-battle-${vp.key}.png`) });
    out[vp.key] = {
      capturedAtUtc: new Date().toISOString(),
      soundModalShown,
      boardsDetected: gridInfo.boards,
      shotLatenciesMs,
    };
    await ctx.close();
  }
  return out;
}

async function probePaperGamesLiveBoard(browser) {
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
    const t0 = Date.now();
    await page.goto('https://papergames.io/en/battleship', { waitUntil: 'domcontentloaded', timeout: 25000 });
    await page.waitForTimeout(1800);

    const trace = [];
    try {
      await page.getByText('Play vs robot', { exact: false }).first().click({ timeout: 4000 });
      trace.push(`clicked-bot@${Date.now() - t0}ms`);
      await page.waitForTimeout(1200);

      const nameInput = page.locator('input[type="text"], input:not([type])').first();
      if (await nameInput.isVisible({ timeout: 2500 })) {
        await nameInput.fill('CaptainCoral');
        await page.waitForTimeout(500);
        await page.getByRole('button', { name: /continue/i }).first().click({ timeout: 4000 });
        trace.push(`submitted-name@${Date.now() - t0}ms`);
        await page.waitForTimeout(3500);
      }
    } catch (err) {
      trace.push(`err:${err.message.slice(0, 90)}`);
    }

    // Measure live board cells
    const metrics = await page.evaluate(() => {
      const cells = [...document.querySelectorAll('td, [class*="cell" i], .grid-cell, app-battleship-cell')];
      const sized = cells
        .map((c) => c.getBoundingClientRect())
        .filter((r) => r.width >= 16 && r.width <= 60 && Math.abs(r.width - r.height) <= 4);
      return {
        url: location.href,
        overflowPx: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
        detectedCellCount: sized.length,
        sampleCellPx: sized[0] ? { w: Math.round(sized[0].width), h: Math.round(sized[0].height) } : null,
        hasAriaGrid: !!document.querySelector('[role="grid"], [role="gridcell"]'),
        buttonsVisible: [...document.querySelectorAll('button')]
          .filter((b) => b.getBoundingClientRect().width > 0)
          .map((b) => (b.textContent || '').trim())
          .filter(Boolean)
          .slice(0, 12),
      };
    });

    await page.screenshot({ path: join(SHOTS_DIR, `papergames-live-board-${vp.key}.png`) });
    out[vp.key] = {
      capturedAtUtc: new Date().toISOString(),
      elapsedToBoardMs: Date.now() - t0,
      trace,
      metrics,
    };
    await ctx.close();
  }
  return out;
}

async function probeSteamHasbroGallery(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.goto('https://store.steampowered.com/app/893050/Hasbros_BATTLESHIP/', {
    waitUntil: 'domcontentloaded',
    timeout: 25000,
  });
  await page.waitForTimeout(2000);

  // Inspect highlight strip thumbnails and click the 2nd item (first gameplay screenshot after trailer)
  const clicked = await page.evaluate(() => {
    const items = [
      ...document.querySelectorAll(
        '#highlight_strip_scroll .highlight_strip_item, .highlight_strip_item, [id^="thumb_screenshot_"]'
      ),
    ];
    const shotItem = items.find((el) => (el.id || '').includes('screenshot')) || items[1];
    if (shotItem) {
      shotItem.click();
      return { total: items.length, clickedId: shotItem.id || shotItem.className };
    }
    return { total: items.length, clickedId: null };
  });
  await page.waitForTimeout(1200);
  await page.screenshot({ path: join(SHOTS_DIR, 'steam-hasbro-battleship-gameplay-1280.png') });
  await ctx.close();
  return { clicked, capturedAtUtc: new Date().toISOString() };
}

async function main() {
  const browser = await chromium.launch({
    headless: true,
    args: ['--enable-webgl', '--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  const data = {
    generatedAtUtc: new Date().toISOString(),
    cardGamesLive: await probeCardGamesLive(browser),
    paperGamesLiveBoard: await probePaperGamesLiveBoard(browser),
    steamHasbroGallery: await probeSteamHasbroGallery(browser),
  };
  await browser.close();
  writeFileSync(join(OUT_DIR, 'live-board-measurements.json'), JSON.stringify(data, null, 2) + '\n');
  console.log(JSON.stringify(data, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
