#!/usr/bin/env node
/**
 * Broadside Bay (broadside-v1) — R05 Interactive Competitor Flow & Timing Probe
 *
 * Measures live user-journey timings (clicks-to-play, avatar/lobby responsiveness,
 * ship shuffle/placement speed, shot click-to-visual-outcome latency, and chat-safety hazards)
 * across open, non-gated web party/strategy games. Zero CAPTCHA/anti-bot bypass.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';

const OUT_DIR = resolve('docs/research/broadside-v1/r05-fast-kid-gameplay');
const SHOTS_DIR = join(OUT_DIR, 'screenshots');
mkdirSync(SHOTS_DIR, { recursive: true });

async function probeCodenames(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: 'en-US' });
  const page = await ctx.newPage();
  const out = { slug: 'codenames-room-flow', url: 'https://codenames.game/', capturedAt: new Date().toISOString() };
  try {
    const t0 = Date.now();
    await page.goto('https://codenames.game/', { waitUntil: 'domcontentloaded', timeout: 20000 });
    await page.waitForTimeout(1500);
    out.landingLoadMs = Date.now() - t0;

    // Enter nickname & click "ENTER GAME" on Codenames Online
    const nickInput = page.locator('input[placeholder*="Nickname" i], input[type="text"]').first();
    const enterBtn = page.getByRole('button', { name: /enter game|create room/i }).first();
    const hasEnter = await enterBtn.isVisible().catch(() => false);
    out.hasOneStepEntry = hasEnter;
    if (hasEnter) {
      if (await nickInput.isVisible().catch(() => false)) {
        await nickInput.fill('CaptCoral');
      }
      const tClick = Date.now();
      await enterBtn.click();
      await page.waitForTimeout(2600);
      out.enterToLobbyMs = Date.now() - tClick;
      out.liveRoomUrl = page.url();
      out.totalFlowMs = Date.now() - t0;
      out.clicksToLiveRoom = 1;
      out.roomSummary = await page.evaluate(() => ({
        title: document.title,
        hasCopyLink: /copy|invite|share|link/i.test(document.body.innerText),
        hasFreeTextChat: document.querySelectorAll('textarea, input[placeholder*="chat" i], input[placeholder*="message" i]').length > 0,
        hasTimerOption: /timer|minute|sec|fast|blitz/i.test(document.body.innerText),
        hasCreateRoomBtn: /create room/i.test(document.body.innerText),
      }));
      await page.screenshot({ path: join(SHOTS_DIR, 'codenames-live-room-1280.png') });
    }
  } catch (err) {
    out.error = String(err).slice(0, 220);
  }
  await ctx.close();
  return out;
}

async function probeKahootJoinErgonomics(browser) {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 800 }, locale: 'en-US' });
  const page = await ctx.newPage();
  const out = { slug: 'kahoot-mobile-join-ergonomics', url: 'https://kahoot.it/', capturedAt: new Date().toISOString() };
  try {
    const t0 = Date.now();
    await page.goto('https://kahoot.it/', { waitUntil: 'domcontentloaded', timeout: 20000 });
    await page.waitForTimeout(2000);
    out.loadMs = Date.now() - t0;
    out.ergonomics = await page.evaluate(() => {
      const pinInput = document.querySelector('input');
      const submitBtn = document.querySelector('button[type="submit"], button');
      const pRect = pinInput?.getBoundingClientRect();
      const bRect = submitBtn?.getBoundingClientRect();
      return {
        inputWidth: pRect ? Math.round(pRect.width) : null,
        inputHeight: pRect ? Math.round(pRect.height) : null,
        inputPlaceholder: pinInput?.placeholder || null,
        buttonWidth: bRect ? Math.round(bRect.width) : null,
        buttonHeight: bRect ? Math.round(bRect.height) : null,
        buttonText: (submitBtn?.innerText || '').trim(),
        autofocusActive: document.activeElement === pinInput,
        totalTextWords: (document.body?.innerText || '').trim().split(/\s+/).filter(Boolean).length,
      };
    });
  } catch (err) {
    out.error = String(err).slice(0, 200);
  }
  await ctx.close();
  return out;
}

async function probeCardGamesSeaBattleTiming(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: 'en-US' });
  const page = await ctx.newPage();
  const out = { slug: 'cardgames-seabattle-timing', url: 'https://cardgames.io/seabattle/', capturedAt: new Date().toISOString() };
  try {
    const t0 = Date.now();
    await page.goto('https://cardgames.io/seabattle/', { waitUntil: 'domcontentloaded', timeout: 22000 });
    await page.waitForTimeout(2200);
    out.loadMs = Date.now() - t0;

    // Measure placement UX: check shuffle / randomize & ready buttons
    out.placementControls = await page.evaluate(() => {
      const btns = Array.from(document.querySelectorAll('button, a.button, input[type="button"]'))
        .map((b) => ({
          text: (b.innerText || b.value || '').trim().slice(0, 40),
          w: Math.round(b.getBoundingClientRect().width),
          h: Math.round(b.getBoundingClientRect().height),
          visible: b.getBoundingClientRect().width > 0 && b.getBoundingClientRect().height > 0,
        }))
        .filter((b) => b.visible);
      return btns;
    });

    // Dismiss cookie consent if present
    for (const sel of ['button:has-text("Accept")', 'button:has-text("Agree")', 'button:has-text("Consent")']) {
      const el = page.locator(sel).first();
      if (await el.isVisible().catch(() => false)) {
        await el.click().catch(() => {});
        await page.waitForTimeout(300);
      }
    }

    // Measure shuffle/random button response time if visible
    const shuffleBtn = page.locator('button:has-text("Random"), button:has-text("Shuffle"), #random-positions, #randomize').first();
    if (await shuffleBtn.isVisible().catch(() => false)) {
      const tShuf = Date.now();
      await shuffleBtn.click();
      await page.waitForTimeout(250);
      out.shuffleClickMs = Date.now() - tShuf;
    }

    // Start match ("Ready to start" / "Start")
    const readyBtn = page.locator('button:has-text("Ready"), button:has-text("Start")').first();
    if (await readyBtn.isVisible().catch(() => false)) {
      const tReady = Date.now();
      await readyBtn.click();
      await page.waitForTimeout(900);
      out.readyClickMs = Date.now() - tReady;
      // Check if blocking sound modal appeared after Ready!
      const soundModalVisible = await page.locator('text=/play with sounds|sound effects/i').first().isVisible().catch(() => false);
      out.blockingSoundModalAfterReady = soundModalVisible;
      const noSoundBtn = page.locator('button:has-text("No"), button:has-text("Yes")').first();
      if (soundModalVisible && (await noSoundBtn.isVisible().catch(() => false))) {
        await noSoundBtn.click().catch(() => {});
        await page.waitForTimeout(400);
      }

      // Fire 3 shots on opponent grid and measure full turn-cycle (player click -> enemy return fire complete)
      const shotTimings = [];
      const enemyCells = page.locator('#opponent-board td, .opponent-grid td, table.board td, [id*="computer"] td');
      const cellCount = await enemyCells.count();
      out.detectedBoardCellCount = cellCount;
      if (cellCount >= 20) {
        for (const idx of [12, 34, 56]) {
          const cell = enemyCells.nth(idx);
          const beforeHtml = await cell.innerHTML().catch(() => '');
          const beforeClass = (await cell.getAttribute('class').catch(() => '')) || '';
          const tFire = performance.now();
          await cell.click({ force: true }).catch(() => {});
          // Wait until class or innerHTML mutates (local shot result)
          let localFeedbackMs = null;
          for (let i = 0; i < 60; i++) {
            const curClass = (await cell.getAttribute('class').catch(() => '')) || '';
            const curHtml = await cell.innerHTML().catch(() => '');
            if (curClass !== beforeClass || curHtml !== beforeHtml) {
              localFeedbackMs = Math.round(performance.now() - tFire);
              break;
            }
            await page.waitForTimeout(35);
          }
          await page.waitForTimeout(1600);
          shotTimings.push({ cellIndex: idx, localFeedbackMs });
        }
      }
      out.shotTimings = shotTimings;
      await page.screenshot({ path: join(SHOTS_DIR, 'cardgames-timing-probe-1280.png') });
    }
  } catch (err) {
    out.error = String(err).slice(0, 220);
  }
  await ctx.close();
  return out;
}

async function run() {
  const browser = await chromium.launch({ headless: true });
  const results = [];
  console.log('[interactive] Probing Codenames Online instant room flow...');
  results.push(await probeCodenames(browser));
  console.log('[interactive] Probing Kahoot! mobile PIN ergonomics...');
  results.push(await probeKahootJoinErgonomics(browser));
  console.log('[interactive] Probing CardGames.io Sea Battle placement & shot cadence...');
  results.push(await probeCardGamesSeaBattleTiming(browser));
  await browser.close();

  const payload = { generatedAt: new Date().toISOString(), results };
  writeFileSync(join(OUT_DIR, 'interactive-timing-telemetry.json'), JSON.stringify(payload, null, 2) + '\n');
  console.log(JSON.stringify(payload, null, 2));
}

run();
