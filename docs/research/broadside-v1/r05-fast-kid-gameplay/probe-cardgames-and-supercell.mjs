#!/usr/bin/env node
/**
 * Broadside Bay (broadside-v1) — R05 Targeted Shot Cadence & Clean Hero Capture
 * Measures live CardGames.io Sea Battle click-to-shot-result & bot-turn cadence,
 * plus clean cookie-dismissed captures of Supercell Brawl Stars & Clash Royale.
 */
import { writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';

const OUT_DIR = resolve('docs/research/broadside-v1/r05-fast-kid-gameplay');
const SHOTS_DIR = join(OUT_DIR, 'screenshots');

async function probeCardGamesShots(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: 'en-US' });
  const page = await ctx.newPage();
  const res = { url: 'https://cardgames.io/seabattle/', capturedAt: new Date().toISOString() };
  try {
    await page.goto('https://cardgames.io/seabattle/', { waitUntil: 'domcontentloaded', timeout: 22000 });
    await page.waitForTimeout(2000);
    // Dismiss cookie banner if shown
    const acceptCookies = page.locator('button:has-text("Accept Cookies")').first();
    if (await acceptCookies.isVisible().catch(() => false)) {
      await acceptCookies.click();
      await page.waitForTimeout(400);
    }
    // Check if there is a randomize/shuffle link/button inside game play area
    res.placementLinks = await page.evaluate(() =>
      Array.from(document.querySelectorAll('#board a, #board button, #play-page button, #play-page a'))
        .map((el) => ({ text: (el.innerText || '').trim(), w: Math.round(el.getBoundingClientRect().width), h: Math.round(el.getBoundingClientRect().height) }))
        .filter((x) => x.w > 0 && x.h > 0 && x.text.length > 0 && x.text.length < 40)
        .slice(0, 15)
    );

    const readyBtn = page.locator('button:has-text("Ready to start")').first();
    if (await readyBtn.isVisible().catch(() => false)) {
      const tReady = Date.now();
      await readyBtn.click();
      await page.waitForTimeout(700);
      // Detect blocking sound modal
      const soundDialog = page.locator('button:has-text("Yes"), button:has-text("No")');
      res.blockingSoundModalDetected = (await soundDialog.count()) > 0;
      const noBtn = page.locator('button:has-text("No")').first();
      if (await noBtn.isVisible().catch(() => false)) {
        await noBtn.click();
        await page.waitForTimeout(450);
      }
      res.readyToFirstInteractiveMs = Date.now() - tReady;

      // Measure grid cell geometry & shot click -> DOM state change -> bot return fire cadence
      const boardInfo = await page.evaluate(() => {
        const tables = Array.from(document.querySelectorAll('table')).map((t) => ({
          id: t.id,
          cls: t.className,
          tds: t.querySelectorAll('td').length,
          rect: t.getBoundingClientRect(),
        }));
        const divs = Array.from(document.querySelectorAll('[id*="board"], [class*="board"], [id*="grid"], [class*="grid"]'))
          .map((d) => ({ id: d.id, cls: d.className, kids: d.children.length, w: Math.round(d.getBoundingClientRect().width), h: Math.round(d.getBoundingClientRect().height) }))
          .filter((d) => d.w > 120 && d.h > 120)
          .slice(0, 10);
        return { tables, divs };
      });
      res.boardInfo = boardInfo;

      // Find clickable enemy cells (#opponent-grid / .opponent-board / second grid)
      const cells = page.locator('#opponent-board .cell, #computer-board .cell, .enemy-board td, #board-opponent td, #opponent td, .grid-cell');
      let count = await cells.count();
      if (count < 20) {
        // Fallback: inspect divs inside the opponent board container
        const fallback = page.locator('#opponent-grid > div, #grid-computer > div, #computer-grid > div, #enemy-grid > div, #board div.square, td');
        count = await fallback.count();
      }
      res.detectedCells = count;

      // Click directly on center-left of enemy water board using coordinate click + mutation timing
      const shotProbe = await page.evaluate(() => {
        const all = Array.from(document.querySelectorAll('*')).filter((el) => {
          const r = el.getBoundingClientRect();
          return r.width >= 20 && r.width <= 46 && r.height >= 20 && r.height <= 46 && el.children.length === 0;
        });
        // Group squares in right-half (opponent board)
        const rightSquares = all.filter((el) => el.getBoundingClientRect().left > 450 && el.getBoundingClientRect().top > 120 && el.getBoundingClientRect().top < 550);
        return {
          rightSquareCount: rightSquares.length,
          sampleRect: rightSquares[15]?.getBoundingClientRect() || null,
          sampleTag: rightSquares[15]?.tagName || null,
          sampleClass: rightSquares[15]?.className || null,
        };
      });
      res.shotProbe = shotProbe;

      if (shotProbe.sampleRect) {
        const x = shotProbe.sampleRect.left + shotProbe.sampleRect.width / 2;
        const y = shotProbe.sampleRect.top + shotProbe.sampleRect.height / 2;
        const tShot = Date.now();
        await page.mouse.click(x, y);
        // Observe DOM text / turn prompt changes over 2.5s
        const timeline = [];
        let lastMsg = '';
        for (let step = 0; step < 30; step++) {
          const elapsed = Date.now() - tShot;
          const msg = await page.evaluate(() => {
            const speech = document.querySelector('.speech-bubble, #message, #status, .bubble, #turn-message');
            return (speech?.innerText || '').trim().slice(0, 80);
          });
          if (msg && msg !== lastMsg) {
            timeline.push({ elapsedMs: elapsed, msg });
            lastMsg = msg;
          }
          await page.waitForTimeout(80);
        }
        res.shotTimeline = timeline;
      }
      await page.screenshot({ path: join(SHOTS_DIR, 'cardgames-live-cadence-1280.png') });
    }
  } catch (err) {
    res.error = String(err).slice(0, 220);
  }
  await ctx.close();
  return res;
}

async function captureCleanSupercell(browser, slug, url) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: 'en-US' });
  const page = await ctx.newPage();
  const out = { slug, url, capturedAt: new Date().toISOString() };
  try {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 22000 });
    await page.waitForTimeout(2000);
    const acceptBtn = page.locator('button:has-text("Accept All Cookies"), button:has-text("Reject")').first();
    if (await acceptBtn.isVisible().catch(() => false)) {
      await acceptBtn.click();
      await page.waitForTimeout(800);
      out.dismissedCookies = true;
    }
    await page.screenshot({ path: join(SHOTS_DIR, `${slug}-clean-1280.png`) });
    out.screenshot = `screenshots/${slug}-clean-1280.png`;
  } catch (err) {
    out.error = String(err).slice(0, 180);
  }
  await ctx.close();
  return out;
}

async function run() {
  const browser = await chromium.launch({ headless: true });
  const cardgames = await probeCardGamesShots(browser);
  const brawl = await captureCleanSupercell(browser, 'brawl-stars', 'https://supercell.com/en/games/brawlstars/');
  const clash = await captureCleanSupercell(browser, 'clash-royale', 'https://supercell.com/en/games/clashroyale/');
  await browser.close();
  const payload = { generatedAt: new Date().toISOString(), cardgames, supercell: [brawl, clash] };
  writeFileSync(join(OUT_DIR, 'cadence-and-supercell-telemetry.json'), JSON.stringify(payload, null, 2) + '\n');
  console.log(JSON.stringify(payload, null, 2));
}

run();
