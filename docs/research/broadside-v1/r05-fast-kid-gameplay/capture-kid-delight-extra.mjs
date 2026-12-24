#!/usr/bin/env node
/**
 * Broadside Bay (broadside-v1) — R05 Supplemental Kid-Delight, Avatars, Timers & Lobby Probe
 *
 * Captures verified HTTP 200 benchmarks for adorable animal party avatars, non-verbal comic bubble
 * communication, fast blitz turn timers, and low-latency web board/party UX.
 * Strictly read-only: skips any CAPTCHA/403 gate cleanly without bypass.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';

const OUT_DIR = resolve('docs/research/broadside-v1/r05-fast-kid-gameplay');
const SHOTS_DIR = join(OUT_DIR, 'screenshots');
mkdirSync(SHOTS_DIR, { recursive: true });

const TARGETS = [
  {
    slug: 'steam-party-animals',
    name: 'Steam — Party Animals (Adorable Toy-Animal Avatars & Comedy)',
    category: 'animal-avatars-delight',
    url: 'https://store.steampowered.com/app/1260320/Party_Animals/',
    waitMs: 2400,
    captureMobile: false,
  },
  {
    slug: 'steam-overcooked-ayce',
    name: 'Steam — Overcooked! All You Can Eat (Fast Family Timers & Icon Bubbles)',
    category: 'family-party-timers',
    url: 'https://store.steampowered.com/app/1243830/Overcooked_All_You_Can_Eat/',
    waitMs: 2400,
    captureMobile: false,
  },
  {
    slug: 'steam-wargroove',
    name: 'Steam — Wargroove (Cute Animal Commanders & Snappy Turn Strategy)',
    category: 'kid-strategy-craft',
    url: 'https://store.steampowered.com/app/607050/Wargroove/',
    waitMs: 2400,
    captureMobile: false,
  },
  {
    slug: 'lichess-blitz-ux',
    name: 'Lichess — Sub-50ms Drag-Snap & Fast Blitz Turn Clocks',
    category: 'fast-blitz-timer',
    url: 'https://lichess.org/',
    waitMs: 2400,
    captureMobile: true,
  },
  {
    slug: 'jackbox-party-join',
    name: 'Jackbox.tv — 4-Letter Room Code Family Party Lobby',
    category: 'fast-party-lobby',
    url: 'https://jackbox.tv/',
    waitMs: 2600,
    captureMobile: true,
  },
  {
    slug: 'playroom-lobby-docs',
    name: 'Playroom Kit — Instant Web Party Join Code & Avatar UX',
    category: 'fast-party-lobby',
    url: 'https://docs.joinplayroom.com/',
    waitMs: 2200,
    captureMobile: false,
  },
  {
    slug: 'mdn-audiocontext',
    name: 'MDN — AudioContext (latencyHint: interactive & Autoplay Unlock)',
    category: 'audio-standard',
    url: 'https://developer.mozilla.org/en-US/docs/Web/API/AudioContext',
    waitMs: 1800,
    captureMobile: false,
  },
];

const GATE_REGEX = /just a moment|verify you are human|checking your browser|cloudflare|turnstile|recaptcha|hcaptcha|access denied|attention required/i;

async function auditViewport(browser, target, viewportName, width, height) {
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 1,
    locale: 'en-US',
  });
  const page = await context.newPage();
  const consoleErrors = [];
  page.on('console', (m) => {
    if (m.type() === 'error') consoleErrors.push(m.text().slice(0, 160));
  });
  const t0 = Date.now();
  try {
    const resp = await page.goto(target.url, { waitUntil: 'domcontentloaded', timeout: 22000 });
    const status = resp ? resp.status() : null;
    const finalUrl = page.url();
    await page.waitForTimeout(target.waitMs);
    const check = await page.evaluate(() => ({
      title: document.title || '',
      text: (document.body?.innerText || '').slice(0, 1500),
      hasCaptcha: Boolean(document.querySelector('iframe[src*="turnstile"], iframe[src*="recaptcha"], iframe[src*="hcaptcha"]')),
    }));
    if (status === 403 || status === 429 || check.hasCaptcha || GATE_REGEX.test(check.title) || GATE_REGEX.test(check.text.slice(0, 400))) {
      await context.close();
      return { viewport: `${width}x${height}`, capturedAt: new Date().toISOString(), status, finalUrl, gated: true, screenshot: null };
    }
    const metrics = await page.evaluate(() => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const overflowX = Math.max(0, Math.round(document.documentElement.scrollWidth - vw));
      const interactive = Array.from(document.querySelectorAll('a, button, input, select, textarea, [role="button"]')).filter((el) => {
        const s = getComputedStyle(el);
        const r = el.getBoundingClientRect();
        return s.visibility !== 'hidden' && s.display !== 'none' && r.width > 0 && r.height > 0 && r.top < vh && r.left < vw;
      });
      const sub44 = interactive.filter((el) => {
        const r = el.getBoundingClientRect();
        return r.width < 44 || r.height < 44;
      });
      return {
        title: document.title,
        overflowX,
        visibleInteractiveCount: interactive.length,
        sub44Pct: interactive.length ? Number(((sub44.length / interactive.length) * 100).toFixed(1)) : 0,
        hasAriaLive: document.querySelectorAll('[aria-live]').length > 0,
      };
    });
    const shotName = `${target.slug}-${width}.png`;
    await page.screenshot({ path: join(SHOTS_DIR, shotName), fullPage: false });
    await context.close();
    return {
      viewport: `${width}x${height}`,
      capturedAt: new Date().toISOString(),
      status,
      finalUrl,
      loadMs: Date.now() - t0,
      gated: false,
      screenshot: `screenshots/${shotName}`,
      consoleErrorCount: consoleErrors.length,
      metrics,
    };
  } catch (err) {
    await context.close();
    return { viewport: `${width}x${height}`, capturedAt: new Date().toISOString(), error: String(err).slice(0, 200), screenshot: null };
  }
}

async function run() {
  const browser = await chromium.launch({ headless: true });
  const results = [];
  for (const target of TARGETS) {
    console.log(`[extra] ${target.slug} -> ${target.url}`);
    const desktop = await auditViewport(browser, target, 'desktop', 1280, 800);
    let mobile = null;
    if (target.captureMobile && !desktop.gated && !desktop.error) {
      mobile = await auditViewport(browser, target, 'mobile', 360, 800);
    }
    results.push({ slug: target.slug, name: target.name, category: target.category, url: target.url, desktop, mobile });
    const dStat = desktop.gated ? `GATED(${desktop.status})` : desktop.error ? 'ERR' : `HTTP ${desktop.status} ${desktop.loadMs}ms ovf=${desktop.metrics?.overflowX}px`;
    const mStat = mobile ? (mobile.gated ? 'GATED' : mobile.error ? 'ERR' : `mob ovf=${mobile.metrics?.overflowX}px sub44=${mobile.metrics?.sub44Pct}%`) : 'skip';
    console.log(`   => ${dStat} | ${mStat}`);
  }
  await browser.close();
  writeFileSync(join(OUT_DIR, 'kid-delight-extra-telemetry.json'), JSON.stringify({ generatedAt: new Date().toISOString(), results }, null, 2) + '\n');
  console.log('Saved kid-delight-extra-telemetry.json');
}

run();
