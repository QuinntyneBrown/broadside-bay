#!/usr/bin/env node
/**
 * Broadside Bay (broadside-v1) — R01 Naval Competitor & Visual Benchmark Capture Probe
 *
 * Captures real Playwright screenshots at 1280x800 (desktop) and 360x800 (mobile)
 * and measures layout, responsiveness, touch ergonomics, accessibility, and rendering metrics.
 * Read-only research probe: detects and skips any anti-bot/CAPTCHA gate without attempting bypass.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';

const OUT_DIR = resolve('docs/research/broadside-v1/r01-naval-competitors');
const SHOTS_DIR = join(OUT_DIR, 'screenshots');
mkdirSync(SHOTS_DIR, { recursive: true });

const TARGETS = [
  {
    slug: 'cardgames-seabattle',
    name: 'CardGames.io — Sea Battle',
    category: 'web-battleship',
    url: 'https://cardgames.io/seabattle/',
    waitMs: 2500,
    interactiveProbe: 'cardgames',
  },
  {
    slug: 'papergames-battleship',
    name: 'PaperGames.io — Battleship',
    category: 'web-battleship',
    url: 'https://papergames.io/en/battleship',
    waitMs: 2500,
  },
  {
    slug: 'battleshiponline-org',
    name: 'BattleshipOnline.org',
    category: 'web-battleship',
    url: 'https://www.battleshiponline.org/',
    waitMs: 2500,
  },
  {
    slug: 'poki-battleship-war',
    name: 'Poki — Battleship War',
    category: 'portal-naval',
    url: 'https://poki.com/en/g/battleship-war',
    waitMs: 3000,
  },
  {
    slug: 'crazygames-battleship',
    name: 'CrazyGames — Battleship',
    category: 'portal-naval',
    url: 'https://www.crazygames.com/game/battleship',
    waitMs: 3000,
  },
  {
    slug: 'crazygames-ships-3d',
    name: 'CrazyGames — Ships 3D',
    category: 'portal-3d-naval',
    url: 'https://www.crazygames.com/game/ships-3d',
    waitMs: 3000,
  },
  {
    slug: 'steam-hasbro-battleship',
    name: "Steam — Hasbro's BATTLESHIP",
    category: 'storefront-battleship',
    url: 'https://store.steampowered.com/app/893050/Hasbros_BATTLESHIP/',
    waitMs: 2500,
  },
  {
    slug: 'sea-of-thieves-official',
    name: 'Sea of Thieves — Official Storefront',
    category: 'stylized-ocean-reference',
    url: 'https://www.seaofthieves.com/',
    waitMs: 3000,
  },
  {
    slug: 'threejs-ocean-example',
    name: 'Three.js — Official Ocean Shader',
    category: 'webgpu-ocean-reference',
    url: 'https://threejs.org/examples/webgl_shaders_ocean.html',
    waitMs: 3500,
  },
  {
    slug: 'threejs-webgpu-ocean',
    name: 'Three.js — Official WebGPU Ocean',
    category: 'webgpu-ocean-reference',
    url: 'https://threejs.org/examples/webgpu_ocean.html',
    waitMs: 3500,
  },
];

const VIEWPORTS = [
  { key: '1280', width: 1280, height: 800, isMobile: false, hasTouch: false },
  { key: '360', width: 360, height: 800, isMobile: true, hasTouch: true },
];

async function detectGate(page, status) {
  const info = await page.evaluate(() => {
    const title = (document.title || '').toLowerCase();
    const text = (document.body?.innerText || '').slice(0, 1500).toLowerCase();
    const hasTurnstile = !!document.querySelector(
      'iframe[src*="challenges.cloudflare.com"], .cf-turnstile, #challenge-running, .g-recaptcha, .h-captcha'
    );
    return { title, text, hasTurnstile };
  });
  if (status === 403 || status === 503 || info.hasTurnstile) {
    return `HTTP ${status} / anti-bot widget detected`;
  }
  const phrases = [
    'just a moment',
    'verify you are human',
    'checking your browser',
    'attention required',
    'access denied',
    'bot protection',
  ];
  for (const phrase of phrases) {
    if (info.title.includes(phrase) || info.text.includes(phrase)) {
      return `Challenge phrase "${phrase}" detected`;
    }
  }
  return null;
}

async function dismissCookieNotice(page) {
  const selectors = [
    'button:has-text("Accept All")',
    'button:has-text("Accept all")',
    'button:has-text("I Accept")',
    'button:has-text("Accept cookies")',
    'button:has-text("Agree")',
    'button:has-text("Got it")',
    '#acceptAllButton',
  ];
  for (const sel of selectors) {
    try {
      const loc = page.locator(sel).first();
      if (await loc.isVisible({ timeout: 350 })) {
        await loc.click({ timeout: 1000 });
        await page.waitForTimeout(400);
        return sel;
      }
    } catch {
      // Ignore missing consent button
    }
  }
  return null;
}

async function collectTelemetry(page) {
  return page.evaluate(() => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const scrollW = document.documentElement.scrollWidth;
    const scrollH = document.documentElement.scrollHeight;
    const allEls = document.querySelectorAll('*');
    const canvases = [...document.querySelectorAll('canvas')];
    const iframes = [...document.querySelectorAll('iframe')];

    let maxCanvasArea = 0;
    let hasWebglCanvas = false;
    for (const c of canvases) {
      const r = c.getBoundingClientRect();
      maxCanvasArea = Math.max(maxCanvasArea, r.width * r.height);
      if (r.width > 100 && r.height > 100) {
        hasWebglCanvas = true;
      }
    }

    let maxIframeArea = 0;
    for (const f of iframes) {
      const r = f.getBoundingClientRect();
      if (r.width > 200 && r.height > 180) {
        maxIframeArea = Math.max(maxIframeArea, r.width * r.height);
      }
    }

    const interactiveSel = 'a[href], button, input, select, textarea, [role="button"], [tabindex]';
    const interactiveEls = [...document.querySelectorAll(interactiveSel)].filter((el) => {
      const r = el.getBoundingClientRect();
      const style = window.getComputedStyle(el);
      return (
        r.width > 0 &&
        r.height > 0 &&
        r.top < vh &&
        r.bottom > 0 &&
        style.visibility !== 'hidden' &&
        style.display !== 'none'
      );
    });

    let undersizedTouchCount = 0;
    let minTargetPx = null;
    let unnamedInteractiveCount = 0;
    for (const el of interactiveEls) {
      const r = el.getBoundingClientRect();
      const dim = Math.min(r.width, r.height);
      if (dim < 44) undersizedTouchCount++;
      if (minTargetPx === null || dim < minTargetPx) minTargetPx = Math.round(dim);
      const accessibleName =
        (el.getAttribute('aria-label') || '').trim() ||
        (el.getAttribute('title') || '').trim() ||
        (el.textContent || '').trim() ||
        (el.querySelector('img[alt]')?.getAttribute('alt') || '').trim();
      if (!accessibleName) unnamedInteractiveCount++;
    }

    const imgs = [...document.querySelectorAll('img')];
    const imgsWithoutAlt = imgs.filter((img) => !img.hasAttribute('alt')).length;

    const hasAriaGrid = !!document.querySelector('[role="grid"], [role="gridcell"]');
    const hasAriaLive = !!document.querySelector('[aria-live]');
    const hasSkipLink = !![...document.querySelectorAll('a[href^="#"]')].find((a) =>
      /skip|main/i.test(a.textContent || '')
    );

    const adNodes = [
      ...document.querySelectorAll(
        '[id*="ad" i], [class*="ad-" i], [class*="ads" i], [class*="banner" i], ins.adsbygoogle, iframe[src*="doubleclick"], iframe[src*="googlesyndication"]'
      ),
    ];
    let adArea = 0;
    for (const node of adNodes) {
      const r = node.getBoundingClientRect();
      if (r.top < vh && r.bottom > 0 && r.width > 30 && r.height > 30 && r.width < vw * 0.98) {
        adArea += Math.min(r.width, vw) * Math.min(r.height, vh);
      }
    }

    const nav = performance.getEntriesByType('navigation')[0];
    const bgColor = window.getComputedStyle(document.body).backgroundColor;
    const fontFamily = window.getComputedStyle(document.body).fontFamily;

    return {
      viewportWidth: vw,
      viewportHeight: vh,
      scrollWidth: scrollW,
      scrollHeight: scrollH,
      horizontalOverflowPx: Math.max(0, scrollW - vw),
      domElementCount: allEls.length,
      canvasCount: canvases.length,
      maxCanvasCoveragePct: Number(((maxCanvasArea / (vw * vh)) * 100).toFixed(1)),
      hasLargeCanvas: hasWebglCanvas,
      iframeCount: iframes.length,
      maxIframeCoveragePct: Number(((maxIframeArea / (vw * vh)) * 100).toFixed(1)),
      visibleInteractiveCount: interactiveEls.length,
      undersizedTouchTargetsCount: undersizedTouchCount,
      undersizedTouchPct: interactiveEls.length
        ? Number(((undersizedTouchCount / interactiveEls.length) * 100).toFixed(1))
        : 0,
      minTargetPx,
      unnamedInteractiveCount,
      imgCount: imgs.length,
      imgsWithoutAlt,
      hasAriaGrid,
      hasAriaLive,
      hasSkipLink,
      detectedAdCoveragePct: Number(Math.min(100, (adArea / (vw * vh)) * 100).toFixed(1)),
      domContentLoadedMs: nav ? Math.round(nav.domContentLoadedEventEnd) : null,
      loadMs: nav ? Math.round(nav.loadEventEnd) : null,
      bodyBgColor: bgColor,
      bodyFontFamily: fontFamily,
      title: document.title || '',
      h1Text: (document.querySelector('h1')?.textContent || '').trim().slice(0, 120),
    };
  });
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

  const results = [];

  for (const target of TARGETS) {
    const record = {
      slug: target.slug,
      name: target.name,
      category: target.category,
      requestedUrl: target.url,
      captures: {},
    };

    for (const vp of VIEWPORTS) {
      const context = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        isMobile: vp.isMobile,
        hasTouch: vp.hasTouch,
        deviceScaleFactor: 1,
        locale: 'en-US',
      });
      const page = await context.newPage();
      const consoleErrors = [];
      page.on('pageerror', (err) => consoleErrors.push(err.message));
      page.on('console', (msg) => {
        if (msg.type() === 'error') consoleErrors.push(msg.text());
      });

      const startedAt = Date.now();
      let httpStatus = null;
      let error = null;
      let gateReason = null;
      let consentDismissed = null;
      let telemetry = null;
      let screenshotRelPath = null;
      const capturedAtUtc = new Date().toISOString();

      try {
        const response = await page.goto(target.url, {
          waitUntil: 'domcontentloaded',
          timeout: 25000,
        });
        httpStatus = response?.status() ?? null;
        await page.waitForTimeout(target.waitMs);

        gateReason = await detectGate(page, httpStatus);
        if (!gateReason) {
          consentDismissed = await dismissCookieNotice(page);
          await page.waitForTimeout(600);
          telemetry = await collectTelemetry(page);

          const shotFile = `${target.slug}-${vp.key}.png`;
          const shotPath = join(SHOTS_DIR, shotFile);
          await page.screenshot({ path: shotPath, fullPage: false });
          screenshotRelPath = `screenshots/${shotFile}`;
        }
      } catch (err) {
        error = err instanceof Error ? err.message : String(err);
      }

      const elapsedMs = Date.now() - startedAt;
      record.captures[vp.key] = {
        capturedAtUtc,
        finalUrl: page.url(),
        httpStatus,
        elapsedMs,
        gateReason,
        consentDismissed,
        error,
        screenshot: screenshotRelPath,
        consoleErrorCount: consoleErrors.length,
        sampleConsoleErrors: consoleErrors.slice(0, 3),
        telemetry,
      };

      console.log(
        `[${target.slug} @ ${vp.key}px] status=${httpStatus} gate=${gateReason ?? 'none'} err=${error ? 'YES' : 'no'} shot=${screenshotRelPath ?? 'skipped'} overflow=${telemetry?.horizontalOverflowPx ?? '?'}px undersized=${telemetry?.undersizedTouchPct ?? '?'}%`
      );
      await context.close();
    }

    results.push(record);
  }

  await browser.close();

  const summary = {
    generatedAtUtc: new Date().toISOString(),
    browserEngine: 'Playwright Chromium (headless)',
    viewports: VIEWPORTS,
    targetsAttempted: TARGETS.length,
    targetsCapturedBothViewports: results.filter(
      (r) => r.captures['1280']?.screenshot && r.captures['360']?.screenshot
    ).length,
    results,
  };

  writeFileSync(join(OUT_DIR, 'measurements.json'), JSON.stringify(summary, null, 2) + '\n');
  console.log(
    `Done. Captured both viewports for ${summary.targetsCapturedBothViewports}/${summary.targetsAttempted} targets.`
  );
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
