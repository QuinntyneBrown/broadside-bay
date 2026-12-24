#!/usr/bin/env node
/**
 * Broadside Bay (broadside-v1) — R02 Stylized 3D Ocean & Toy-Fleet Art Capture + Color Telemetry Probe
 *
 * Captures real Playwright screenshots (1280x800 desktop; plus 360x800 on key responsive benchmarks)
 * across stylized ocean, pirate, Wind Waker cel-water, Pixar/Nintendo miniature lighting, tactile
 * board-game diorama, and Three.js WebGPU water/caustics/sky references.
 *
 * Also computes real pixel-level color & lighting telemetry (dominant palette swatches, mean HSV
 * saturation, perceptual luminance, 5th/95th percentile dynamic range, and warm/cool ocean-accent ratio)
 * directly from each captured PNG buffer.
 *
 * Read-only research probe: detects and skips any anti-bot/CAPTCHA gate without attempting bypass.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';

const OUT_DIR = resolve('docs/research/broadside-v1/r02-stylized-3d-art');
const SHOTS_DIR = join(OUT_DIR, 'screenshots');
mkdirSync(SHOTS_DIR, { recursive: true });

const TARGETS = [
  {
    slug: 'sea-of-thieves-the-game',
    name: 'Sea of Thieves — Official The Game Media',
    pillar: 'pirate-ocean',
    url: 'https://www.seaofthieves.com/the-game',
    waitMs: 3000,
    dismissCookies: true,
    scrollToHeroY: 0,
    captureMobile: false,
  },
  {
    slug: 'steam-sea-of-thieves',
    name: 'Sea of Thieves — Official Steam Media Gallery',
    pillar: 'pirate-ocean',
    url: 'https://store.steampowered.com/app/1172620/Sea_of_Thieves_2024_Edition/',
    waitMs: 2500,
    dismissCookies: false,
    captureMobile: false,
  },
  {
    slug: 'roystan-toon-water',
    name: 'Roystan — Wind Waker-Style Toon Water Shader',
    pillar: 'cel-water-breakdown',
    url: 'https://roystan.net/articles/toon-water/',
    waitMs: 2500,
    scrollToHeroY: 220,
    captureMobile: false,
  },
  {
    slug: 'catlikecoding-waves',
    name: 'Catlike Coding — Gerstner Waves Breakdown',
    pillar: 'cel-water-breakdown',
    url: 'https://catlikecoding.com/unity/tutorials/flow/waves/',
    waitMs: 2000,
    scrollToHeroY: 160,
    captureMobile: false,
  },
  {
    slug: 'catlikecoding-water-depth',
    name: 'Catlike Coding — Looking Through Water (Depth & Absorption)',
    pillar: 'cel-water-breakdown',
    url: 'https://catlikecoding.com/unity/tutorials/flow/looking-through-water/',
    waitMs: 2000,
    scrollToHeroY: 160,
    captureMobile: false,
  },
  {
    slug: 'nintendo-links-awakening',
    name: "Nintendo — Zelda: Link's Awakening (Miniature Toybox Diorama)",
    pillar: 'miniature-lighting',
    url: 'https://www.nintendo.com/us/store/products/the-legend-of-zelda-links-awakening-switch/',
    waitMs: 3000,
    dismissCookies: true,
    captureMobile: false,
  },
  {
    slug: 'nintendo-captain-toad',
    name: 'Nintendo — Captain Toad: Treasure Tracker (Tactile Cube Diorama)',
    pillar: 'miniature-lighting',
    url: 'https://www.nintendo.com/us/store/products/captain-toad-treasure-tracker-switch/',
    waitMs: 3000,
    dismissCookies: true,
    captureMobile: false,
  },
  {
    slug: 'pixar-renderman-stylized',
    name: 'Pixar RenderMan — Stylized Looks Shading & Lighting',
    pillar: 'miniature-lighting',
    url: 'https://renderman.pixar.com/stylized-looks',
    waitMs: 3000,
    dismissCookies: true,
    captureMobile: false,
  },
  {
    slug: 'steam-townscaper',
    name: 'Townscaper — Sunlit Coastal Diorama & Turquoise Water',
    pillar: 'boardgame-diorama',
    url: 'https://store.steampowered.com/app/1291340/Townscaper/',
    waitMs: 2500,
    captureMobile: false,
  },
  {
    slug: 'steam-dorfromantik',
    name: 'Dorfromantik — Tactile Tabletop Tile Diorama',
    pillar: 'boardgame-diorama',
    url: 'https://store.steampowered.com/app/1455840/Dorfromantik/',
    waitMs: 2500,
    captureMobile: false,
  },
  {
    slug: 'steam-cat-quest-iii',
    name: 'Cat Quest III — Vibrant Stylized Toy-Fleet Archipelago',
    pillar: 'boardgame-diorama',
    url: 'https://store.steampowered.com/app/2305840/Cat_Quest_III/',
    waitMs: 2500,
    captureMobile: false,
  },
  {
    slug: 'threejs-webgpu-backdrop-water',
    name: 'Three.js WebGPU — Backdrop Water (TSL Refraction & Depth)',
    pillar: 'webgpu-shader',
    url: 'https://threejs.org/examples/webgpu_backdrop_water.html',
    waitMs: 4000,
    captureMobile: true,
  },
  {
    slug: 'threejs-webgpu-caustics',
    name: 'Three.js WebGPU — Real-Time Underwater Caustics',
    pillar: 'webgpu-shader',
    url: 'https://threejs.org/examples/webgpu_caustics.html',
    waitMs: 4000,
    captureMobile: true,
  },
  {
    slug: 'threejs-webgpu-sky',
    name: 'Three.js WebGPU — Procedural Rayleigh/Mie Sky Atmosphere',
    pillar: 'webgpu-shader',
    url: 'https://threejs.org/examples/webgpu_sky.html',
    waitMs: 3500,
    captureMobile: false,
  },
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

async function dismissOptionalBanners(page) {
  const labels = ['Reject', 'Reject all', 'Reject All', 'Accept', 'Close', 'Dismiss'];
  for (const label of labels) {
    try {
      const btn = page.getByRole('button', { name: label, exact: true }).first();
      if (await btn.isVisible({ timeout: 400 })) {
        await btn.click({ timeout: 800 });
        await page.waitForTimeout(350);
        break;
      }
    } catch {
      // ignore non-present buttons
    }
  }
}

async function analyzePngPalette(analyzerPage, pngPath) {
  const base64 = readFileSync(pngPath).toString('base64');
  return analyzerPage.evaluate(async (b64) => {
    const img = new Image();
    img.src = `data:image/png;base64,${b64}`;
    await img.decode();

    const w = 160;
    const h = Math.max(1, Math.round((img.height / img.width) * w));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, w, h);
    const { data } = ctx.getImageData(0, 0, w, h);

    const bins = new Map();
    const lums = [];
    let satSum = 0;
    let lumSum = 0;
    let warmCount = 0;
    let coolWaterCount = 0;
    let vividCount = 0;
    const total = w * h;

    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];

      const rf = r / 255;
      const gf = g / 255;
      const bf = b / 255;
      const max = Math.max(rf, gf, bf);
      const min = Math.min(rf, gf, bf);
      const d = max - min;
      const sat = max === 0 ? 0 : d / max;
      let hue = 0;
      if (d !== 0) {
        if (max === rf) hue = ((gf - bf) / d + (gf < bf ? 6 : 0)) * 60;
        else if (max === gf) hue = ((bf - rf) / d + 2) * 60;
        else hue = ((rf - gf) / d + 4) * 60;
      }
      const lum = (0.2126 * rf + 0.7152 * gf + 0.0722 * bf) * 100;
      lums.push(lum);
      satSum += sat * 100;
      lumSum += lum;

      if (sat >= 0.22 && max >= 0.16) {
        vividCount++;
        if (hue <= 65 || hue >= 330) warmCount++;
        if (hue >= 165 && hue <= 245) coolWaterCount++;
      }

      // 24-level RGB quantization for dominant color clusters
      const qr = Math.min(255, Math.round(r / 24) * 24);
      const qg = Math.min(255, Math.round(g / 24) * 24);
      const qb = Math.min(255, Math.round(b / 24) * 24);
      const key = `${qr},${qg},${qb}`;
      const prev = bins.get(key);
      if (prev) {
        prev.count++;
        prev.r += r;
        prev.g += g;
        prev.b += b;
      } else {
        bins.set(key, { count: 1, r, g, b });
      }
    }

    lums.sort((a, b) => a - b);
    const p05 = lums[Math.floor(total * 0.05)] ?? 0;
    const p50 = lums[Math.floor(total * 0.5)] ?? 0;
    const p95 = lums[Math.floor(total * 0.95)] ?? 0;

    const toHex = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
    const clusters = [...bins.values()]
      .sort((a, b) => b.count - a.count)
      .map((c) => {
        const mr = c.r / c.count;
        const mg = c.g / c.count;
        const mb = c.b / c.count;
        const max = Math.max(mr, mg, mb) / 255;
        const min = Math.min(mr, mg, mb) / 255;
        const sat = max === 0 ? 0 : (max - min) / max;
        return {
          hex: `#${toHex(mr)}${toHex(mg)}${toHex(mb)}`,
          sharePct: Number(((c.count / total) * 100).toFixed(1)),
          satPct: Number((sat * 100).toFixed(1)),
        };
      });

    // Pick top 6 visually distinct swatches (distance > 36)
    const swatches = [];
    const hexToRgb = (hex) => [
      parseInt(hex.slice(1, 3), 16),
      parseInt(hex.slice(3, 5), 16),
      parseInt(hex.slice(5, 7), 16),
    ];
    for (const c of clusters) {
      if (swatches.length >= 6) break;
      const rgb = hexToRgb(c.hex);
      const tooClose = swatches.some((s) => {
        const srgb = hexToRgb(s.hex);
        const dist = Math.hypot(rgb[0] - srgb[0], rgb[1] - srgb[1], rgb[2] - srgb[2]);
        return dist < 38;
      });
      if (!tooClose) swatches.push(c);
    }

    // Also pull top 3 saturated accent swatches (sat >= 28%)
    const vividSwatches = [];
    for (const c of clusters.filter((x) => x.satPct >= 28 && x.sharePct >= 0.4)) {
      if (vividSwatches.length >= 4) break;
      const rgb = hexToRgb(c.hex);
      const tooClose = vividSwatches.some((s) => {
        const srgb = hexToRgb(s.hex);
        return Math.hypot(rgb[0] - srgb[0], rgb[1] - srgb[1], rgb[2] - srgb[2]) < 42;
      });
      if (!tooClose) vividSwatches.push(c);
    }

    return {
      width: img.width,
      height: img.height,
      meanSaturationPct: Number((satSum / total).toFixed(1)),
      meanLuminancePct: Number((lumSum / total).toFixed(1)),
      shadowFloorP05: Number(p05.toFixed(1)),
      medianLuminanceP50: Number(p50.toFixed(1)),
      highlightCeilingP95: Number(p95.toFixed(1)),
      vividPixelPct: Number(((vividCount / total) * 100).toFixed(1)),
      warmAccentPct: Number(((warmCount / total) * 100).toFixed(1)),
      coolOceanPct: Number(((coolWaterCount / total) * 100).toFixed(1)),
      dominantSwatches: swatches,
      vividSwatches,
    };
  }, base64);
}

async function run() {
  const browser = await chromium.launch({
    headless: true,
    args: [
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      '--enable-webgl',
      '--ignore-gpu-blocklist',
    ],
  });

  const analyzerContext = await browser.newContext({ viewport: { width: 320, height: 240 } });
  const analyzerPage = await analyzerContext.newPage();
  await analyzerPage.setContent('<!doctype html><html><body></body></html>');

  const results = [];

  for (const target of TARGETS) {
    const viewports = [{ key: '1280', width: 1280, height: 800, isMobile: false, hasTouch: false }];
    if (target.captureMobile) {
      viewports.push({ key: '360', width: 360, height: 800, isMobile: true, hasTouch: true });
    }

    for (const vp of viewports) {
      const ctx = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        isMobile: vp.isMobile,
        hasTouch: vp.hasTouch,
        locale: 'en-US',
        deviceScaleFactor: 1,
        userAgent: vp.isMobile
          ? 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'
          : 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_5) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      });
      const page = await ctx.newPage();
      const consoleErrors = [];
      page.on('console', (msg) => {
        if (msg.type() === 'error') consoleErrors.push(msg.text().slice(0, 200));
      });
      page.on('pageerror', (err) => consoleErrors.push(String(err).slice(0, 200)));

      const entry = {
        slug: target.slug,
        name: target.name,
        pillar: target.pillar,
        url: target.url,
        viewport: `${vp.width}x${vp.height}`,
        capturedAtUtc: new Date().toISOString(),
        status: null,
        gated: false,
        gateReason: null,
        title: '',
        loadMs: null,
        consoleErrorCount: 0,
        screenshot: null,
        palette: null,
      };

      try {
        const start = Date.now();
        const resp = await page.goto(target.url, { waitUntil: 'domcontentloaded', timeout: 25000 });
        entry.status = resp ? resp.status() : null;
        await page.waitForTimeout(target.waitMs);
        entry.loadMs = Date.now() - start;

        const gate = await detectGate(page, entry.status);
        if (gate) {
          entry.gated = true;
          entry.gateReason = gate;
          console.log(`[SKIP-GATE] ${target.slug} (${vp.key}): ${gate}`);
        } else if (entry.status && entry.status >= 400) {
          entry.gated = true;
          entry.gateReason = `HTTP ${entry.status}`;
          console.log(`[SKIP-HTTP] ${target.slug} (${vp.key}): HTTP ${entry.status}`);
        } else {
          if (target.dismissCookies) {
            await dismissOptionalBanners(page);
          }
          if (target.scrollToHeroY && vp.key === '1280') {
            await page.evaluate((y) => window.scrollTo(0, y), target.scrollToHeroY);
            await page.waitForTimeout(450);
          }
          entry.title = await page.title();
          entry.finalUrl = page.url();
          entry.capturedAtUtc = new Date().toISOString();
          const filename = `${target.slug}-${vp.key}.png`;
          const fullPath = join(SHOTS_DIR, filename);
          await page.screenshot({ path: fullPath, fullPage: false });
          entry.screenshot = `screenshots/${filename}`;
          entry.consoleErrorCount = consoleErrors.length;
          entry.palette = await analyzePngPalette(analyzerPage, fullPath);
          console.log(
            `[OK] ${target.slug} (${vp.key}) HTTP ${entry.status} | sat=${entry.palette.meanSaturationPct}% lum=${entry.palette.meanLuminancePct}% warm=${entry.palette.warmAccentPct}% cool=${entry.palette.coolOceanPct}% | err=${consoleErrors.length}`
          );
        }
      } catch (err) {
        entry.error = String(err.message || err).slice(0, 240);
        console.log(`[ERR] ${target.slug} (${vp.key}): ${entry.error}`);
      } finally {
        await ctx.close();
      }
      results.push(entry);
    }
  }

  await analyzerContext.close();
  await browser.close();

  writeFileSync(
    join(OUT_DIR, 'art-telemetry.json'),
    JSON.stringify({ generatedAtUtc: new Date().toISOString(), count: results.length, results }, null, 2) + '\n'
  );
  console.log(`\nSaved art-telemetry.json (${results.length} captures).`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
