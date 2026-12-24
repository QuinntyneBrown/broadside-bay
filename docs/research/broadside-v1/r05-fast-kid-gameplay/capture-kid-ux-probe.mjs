#!/usr/bin/env node
/**
 * Broadside Bay (broadside-v1) — R05 Fast Kid-Friendly Strategy & Party Game UX Probe
 *
 * Captures real Playwright screenshots at 1280x800 (desktop) and 360x800 (mobile)
 * across top kid-friendly strategy/party games, avatar/emote benchmarks, and Web Audio/WCAG docs.
 * Strictly read-only: detects any CAPTCHA / human-verification / 403 gate and skips cleanly without bypass.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';

const OUT_DIR = resolve('docs/research/broadside-v1/r05-fast-kid-gameplay');
const SHOTS_DIR = join(OUT_DIR, 'screenshots');
mkdirSync(SHOTS_DIR, { recursive: true });

const TARGETS = [
  {
    slug: 'kahoot-join',
    name: 'Kahoot! — Instant PIN Lobby',
    category: 'fast-party-lobby',
    url: 'https://kahoot.it/',
    waitMs: 2400,
    captureMobile: true,
  },
  {
    slug: 'blooket-play',
    name: 'Blooket — Kid Avatar Party Join',
    category: 'kid-avatars-party',
    url: 'https://play.blooket.com/play',
    waitMs: 2400,
    captureMobile: true,
  },
  {
    slug: 'blooket-home',
    name: 'Blooket — Home & Animal Avatars',
    category: 'kid-avatars-party',
    url: 'https://www.blooket.com/',
    waitMs: 2400,
    captureMobile: false,
  },
  {
    slug: 'codenames-online',
    name: 'Codenames Online — Instant Strategy Room',
    category: 'fast-web-strategy',
    url: 'https://codenames.game/',
    waitMs: 2400,
    captureMobile: true,
  },
  {
    slug: 'gartic-phone',
    name: 'Gartic Phone — Expressive Party Lobby',
    category: 'fast-party-lobby',
    url: 'https://garticphone.com/',
    waitMs: 2400,
    captureMobile: true,
  },
  {
    slug: 'skribbl-io',
    name: 'Skribbl.io — Avatar Picker & Chat Anti-Pattern',
    category: 'fast-party-lobby',
    url: 'https://skribbl.io/',
    waitMs: 2400,
    captureMobile: true,
  },
  {
    slug: 'polytopia',
    name: 'The Battle of Polytopia — Stylized Fast Strategy',
    category: 'kid-strategy-craft',
    url: 'https://polytopia.io/',
    waitMs: 2400,
    captureMobile: true,
  },
  {
    slug: 'brawl-stars',
    name: 'Supercell — Brawl Stars (Pin Emotes & 2-Min Pace)',
    category: 'kid-emotes-juice',
    url: 'https://supercell.com/en/games/brawlstars/',
    waitMs: 2600,
    captureMobile: true,
  },
  {
    slug: 'clash-royale',
    name: 'Supercell — Clash Royale (Tactile Drag & Emotes)',
    category: 'kid-emotes-juice',
    url: 'https://supercell.com/en/games/clashroyale/',
    waitMs: 2600,
    captureMobile: false,
  },
  {
    slug: 'mario-party-jamboree',
    name: 'Nintendo — Super Mario Party Jamboree',
    category: 'family-party-craft',
    url: 'https://www.nintendo.com/us/store/products/super-mario-party-jamboree-switch/',
    waitMs: 2800,
    captureMobile: false,
  },
  {
    slug: 'clubhouse-games-51',
    name: 'Nintendo — Clubhouse Games: 51 Worldwide Classics',
    category: 'family-tabletop-craft',
    url: 'https://www.nintendo.com/us/store/products/clubhouse-games-51-worldwide-classics-switch/',
    waitMs: 2800,
    captureMobile: false,
  },
  {
    slug: 'among-us-innersloth',
    name: 'Innersloth — Among Us (Quick Chat Safety Ref)',
    category: 'kid-safe-chat',
    url: 'https://www.innersloth.com/games/among-us/',
    waitMs: 2500,
    captureMobile: false,
  },
  {
    slug: 'poki-raft-wars',
    name: 'Poki — Raft Wars (Cartoon Ballistic Naval Arc)',
    category: 'kid-naval-juice',
    url: 'https://poki.com/en/g/raft-wars',
    waitMs: 3000,
    captureMobile: true,
  },
  {
    slug: 'mdn-web-audio-best-practices',
    name: 'MDN — Web Audio API Best Practices',
    category: 'audio-standard',
    url: 'https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API/Best_practices',
    waitMs: 1800,
    captureMobile: false,
  },
  {
    slug: 'wcag22-target-size',
    name: 'W3C — WCAG 2.2 Target Size Minimum',
    category: 'accessibility-standard',
    url: 'https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html',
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
    userAgent:
      viewportName === 'mobile'
        ? 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'
        : undefined,
  });
  const page = await context.newPage();
  const consoleErrors = [];
  const pageErrors = [];
  page.on('console', (m) => {
    if (m.type() === 'error') consoleErrors.push(m.text().slice(0, 180));
  });
  page.on('pageerror', (e) => pageErrors.push(String(e).slice(0, 180)));

  const startMs = Date.now();
  let status = null;
  let finalUrl = target.url;
  let error = null;
  let gated = false;

  try {
    const resp = await page.goto(target.url, { waitUntil: 'domcontentloaded', timeout: 22000 });
    status = resp ? resp.status() : null;
    finalUrl = page.url();
    await page.waitForTimeout(target.waitMs);

    const check = await page.evaluate(() => {
      const title = document.title || '';
      const text = (document.body?.innerText || '').slice(0, 2000);
      const hasCaptchaEl = Boolean(
        document.querySelector(
          'iframe[src*="turnstile"], iframe[src*="recaptcha"], iframe[src*="hcaptcha"], #challenge-running, .cf-turnstile'
        )
      );
      return { title, text, hasCaptchaEl };
    });

    if (
      status === 403 ||
      status === 429 ||
      check.hasCaptchaEl ||
      GATE_REGEX.test(check.title) ||
      GATE_REGEX.test(check.text.slice(0, 450))
    ) {
      gated = true;
      await context.close();
      return {
        viewport: `${width}x${height}`,
        capturedAt: new Date().toISOString(),
        status,
        finalUrl,
        loadMs: Date.now() - startMs,
        gated: true,
        gateTitle: check.title,
        screenshot: null,
      };
    }

    const metrics = await page.evaluate(() => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const overflowX = Math.max(0, Math.round(document.documentElement.scrollWidth - vw));
      const interactive = Array.from(
        document.querySelectorAll('a, button, input, select, textarea, [role="button"], [tabindex]')
      ).filter((el) => {
        const s = getComputedStyle(el);
        const r = el.getBoundingClientRect();
        return s.visibility !== 'hidden' && s.display !== 'none' && r.width > 0 && r.height > 0 && r.top < vh && r.left < vw;
      });
      const sub44 = interactive.filter((el) => {
        const r = el.getBoundingClientRect();
        return r.width < 44 || r.height < 44;
      });
      const sub24 = interactive.filter((el) => {
        const r = el.getBoundingClientRect();
        return r.width < 24 || r.height < 24;
      });
      const minTargetPx = interactive.reduce((min, el) => {
        const r = el.getBoundingClientRect();
        return Math.min(min, Math.round(Math.min(r.width, r.height)));
      }, 999);
      const primaryButtons = Array.from(document.querySelectorAll('button, a[role="button"], input[type="submit"]'))
        .map((el) => {
          const r = el.getBoundingClientRect();
          return {
            text: (el.innerText || el.value || el.getAttribute('aria-label') || '').trim().slice(0, 48),
            w: Math.round(r.width),
            h: Math.round(r.height),
            visible: r.width > 0 && r.height > 0 && r.top >= 0 && r.top < vh,
          };
        })
        .filter((b) => b.visible && b.text.length > 0)
        .slice(0, 8);
      const inputs = Array.from(document.querySelectorAll('input, textarea'))
        .map((el) => ({
          type: el.type || el.tagName.toLowerCase(),
          placeholder: (el.placeholder || el.getAttribute('aria-label') || '').slice(0, 48),
        }))
        .slice(0, 6);
      const textInputCount = inputs.filter((i) => ['text', 'search', 'textarea'].includes(i.type)).length;
      const hasMuteWord = /mute|sound|audio|volume/i.test(document.body?.innerText || '');
      const hasReduceMotionWord = /reduce motion|reduced motion/i.test(document.body?.innerText || '');
      const hasAriaLive = document.querySelectorAll('[aria-live]').length > 0;
      const heading = (document.querySelector('h1, h2')?.innerText || '').trim().slice(0, 90);
      return {
        title: document.title,
        heading,
        overflowX,
        visibleInteractiveCount: interactive.length,
        sub44Count: sub44.length,
        sub44Pct: interactive.length ? Number(((sub44.length / interactive.length) * 100).toFixed(1)) : 0,
        sub24Count: sub24.length,
        minTargetPx: minTargetPx === 999 ? null : minTargetPx,
        primaryButtons,
        inputs,
        textInputCount,
        hasMuteWord,
        hasReduceMotionWord,
        hasAriaLive,
      };
    });

    const shotName = `${target.slug}-${width}.png`;
    const shotPath = join(SHOTS_DIR, shotName);
    await page.screenshot({ path: shotPath, fullPage: false });

    await context.close();
    return {
      viewport: `${width}x${height}`,
      capturedAt: new Date().toISOString(),
      status,
      finalUrl,
      loadMs: Date.now() - startMs,
      gated: false,
      screenshot: `screenshots/${shotName}`,
      consoleErrorCount: consoleErrors.length,
      pageErrorCount: pageErrors.length,
      metrics,
    };
  } catch (err) {
    error = String(err).slice(0, 220);
    await context.close();
    return {
      viewport: `${width}x${height}`,
      capturedAt: new Date().toISOString(),
      status,
      finalUrl,
      loadMs: Date.now() - startMs,
      gated,
      error,
      screenshot: null,
    };
  }
}

async function run() {
  const browser = await chromium.launch({ headless: true });
  const results = [];
  for (const target of TARGETS) {
    console.log(`[probe] ${target.slug} -> ${target.url}`);
    const desktop = await auditViewport(browser, target, 'desktop', 1280, 800);
    let mobile = null;
    if (target.captureMobile && !desktop.gated && !desktop.error) {
      mobile = await auditViewport(browser, target, 'mobile', 360, 800);
    }
    results.push({
      slug: target.slug,
      name: target.name,
      category: target.category,
      url: target.url,
      desktop,
      mobile,
    });
    const dStat = desktop.gated ? `GATED(${desktop.status})` : desktop.error ? 'ERR' : `HTTP ${desktop.status} ${desktop.loadMs}ms ovf=${desktop.metrics?.overflowX}px`;
    const mStat = mobile ? (mobile.gated ? 'GATED' : mobile.error ? 'ERR' : `mob ovf=${mobile.metrics?.overflowX}px sub44=${mobile.metrics?.sub44Pct}%`) : 'skip';
    console.log(`   => ${dStat} | ${mStat}`);
  }
  await browser.close();
  const payload = {
    generatedAt: new Date().toISOString(),
    targetCount: results.length,
    capturedDesktopCount: results.filter((r) => r.desktop?.screenshot).length,
    capturedMobileCount: results.filter((r) => r.mobile?.screenshot).length,
    gatedCount: results.filter((r) => r.desktop?.gated).length,
    results,
  };
  writeFileSync(join(OUT_DIR, 'kid-ux-telemetry.json'), JSON.stringify(payload, null, 2) + '\n');
  console.log(`\nSaved kid-ux-telemetry.json (${payload.capturedDesktopCount} desktop, ${payload.capturedMobileCount} mobile, ${payload.gatedCount} gated).`);
}

run();
