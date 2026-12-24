#!/usr/bin/env node
/**
 * Broadside Bay (broadside-v1) — R02 Follow-up Clean Media Gallery & Blender Pixel Telemetry Probe
 *
 * Captures clean gameplay diorama screenshots (selecting static gallery frames instead of video
 * spinners on Steam & Nintendo, plus Sea of Thieves official hero and Pixar RenderMan features),
 * and runs pixel-level color & lighting telemetry across ALL curated R02 images including our
 * Blender 5.3.0 original Broadside Bay diorama proofs.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';

const OUT_DIR = resolve('docs/research/broadside-v1/r02-stylized-3d-art');
const SHOTS_DIR = join(OUT_DIR, 'screenshots');

const GALLERY_TARGETS = [
  {
    slug: 'sea-of-thieves-official',
    name: 'Sea of Thieves — Official Storefront Hero',
    pillar: 'pirate-ocean',
    url: 'https://www.seaofthieves.com/',
    waitMs: 3200,
    mode: 'sot',
  },
  {
    slug: 'pixar-renderman-features',
    name: 'Pixar RenderMan — Stylized Looks & Lighting Showcase',
    pillar: 'miniature-lighting',
    url: 'https://renderman.pixar.com/features',
    waitMs: 3000,
    mode: 'pixar',
  },
  {
    slug: 'steam-sea-of-thieves-still',
    name: 'Sea of Thieves — Official Stylized Ocean Screenshot',
    pillar: 'pirate-ocean',
    url: 'https://store.steampowered.com/app/1172620/Sea_of_Thieves_2024_Edition/',
    waitMs: 2500,
    mode: 'steam-screenshot',
    shotIndex: 1,
  },
  {
    slug: 'steam-townscaper-still',
    name: 'Townscaper — Coastal Diorama Turquoise Ocean Still',
    pillar: 'boardgame-diorama',
    url: 'https://store.steampowered.com/app/1291340/Townscaper/',
    waitMs: 2500,
    mode: 'steam-screenshot',
    shotIndex: 0,
  },
  {
    slug: 'steam-dorfromantik-still',
    name: 'Dorfromantik — Tabletop Hex-Tile Diorama Still',
    pillar: 'boardgame-diorama',
    url: 'https://store.steampowered.com/app/1455840/Dorfromantik/',
    waitMs: 2500,
    mode: 'steam-screenshot',
    shotIndex: 0,
  },
  {
    slug: 'steam-cat-quest-iii-still',
    name: 'Cat Quest III — Vibrant Toy-Fleet Archipelago Still',
    pillar: 'boardgame-diorama',
    url: 'https://store.steampowered.com/app/2305840/Cat_Quest_III/',
    waitMs: 2500,
    mode: 'steam-screenshot',
    shotIndex: 0,
  },
  {
    slug: 'catlikecoding-waves-diagram',
    name: 'Catlike Coding — Gerstner Wave Crest & Trochoid Geometry',
    pillar: 'cel-water-breakdown',
    url: 'https://catlikecoding.com/unity/tutorials/flow/waves/',
    waitMs: 2200,
    mode: 'scroll-to-img',
    scrollY: 1650,
  },
  {
    slug: 'threejs-webgpu-sky-day',
    name: 'Three.js WebGPU — Tuned 32° Sunlit Harbor Sky Atmosphere',
    pillar: 'webgpu-shader',
    url: 'https://threejs.org/examples/webgpu_sky.html',
    waitMs: 3000,
    mode: 'threejs-sky',
  },
];

async function analyzePngPalette(analyzerPage, pngPath, crop = null) {
  const base64 = readFileSync(pngPath).toString('base64');
  return analyzerPage.evaluate(async ({ b64, cropBox }) => {
    const img = new Image();
    img.src = `data:image/png;base64,${b64}`;
    await img.decode();

    const sx = cropBox ? Math.round(cropBox.x * img.width) : 0;
    const sy = cropBox ? Math.round(cropBox.y * img.height) : 0;
    const sw = cropBox ? Math.round(cropBox.w * img.width) : img.width;
    const sh = cropBox ? Math.round(cropBox.h * img.height) : img.height;

    const w = 160;
    const h = Math.max(1, Math.round((sh / sw) * w));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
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

      const qr = Math.min(255, Math.round(r / 20) * 20);
      const qg = Math.min(255, Math.round(g / 20) * 20);
      const qb = Math.min(255, Math.round(b / 20) * 20);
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

    const hexToRgb = (hex) => [
      parseInt(hex.slice(1, 3), 16),
      parseInt(hex.slice(3, 5), 16),
      parseInt(hex.slice(5, 7), 16),
    ];

    const swatches = [];
    for (const c of clusters) {
      if (swatches.length >= 6) break;
      const rgb = hexToRgb(c.hex);
      if (!swatches.some((s) => Math.hypot(...rgb.map((v, idx) => v - hexToRgb(s.hex)[idx])) < 36)) {
        swatches.push(c);
      }
    }

    const vividSwatches = [];
    for (const c of clusters.filter((x) => x.satPct >= 28 && x.sharePct >= 0.4)) {
      if (vividSwatches.length >= 5) break;
      const rgb = hexToRgb(c.hex);
      if (!vividSwatches.some((s) => Math.hypot(...rgb.map((v, idx) => v - hexToRgb(s.hex)[idx])) < 40)) {
        vividSwatches.push(c);
      }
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
  }, { b64: base64, cropBox: crop });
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

  const analyzerCtx = await browser.newContext({ viewport: { width: 320, height: 240 } });
  const analyzerPage = await analyzerCtx.newPage();
  await analyzerPage.setContent('<!doctype html><html><body></body></html>');

  const galleryResults = [];

  for (const target of GALLERY_TARGETS) {
    const ctx = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      locale: 'en-US',
      deviceScaleFactor: 1,
      userAgent:
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_5) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    });
    const page = await ctx.newPage();
    const consoleErrors = [];
    page.on('console', (m) => {
      if (m.type() === 'error') consoleErrors.push(m.text().slice(0, 180));
    });

    const entry = {
      slug: target.slug,
      name: target.name,
      pillar: target.pillar,
      url: target.url,
      viewport: '1280x800',
      capturedAtUtc: new Date().toISOString(),
      status: null,
      screenshot: null,
      palette: null,
      artworkPalette: null,
      consoleErrorCount: 0,
    };

    try {
      const resp = await page.goto(target.url, { waitUntil: 'domcontentloaded', timeout: 25000 });
      entry.status = resp ? resp.status() : null;
      await page.waitForTimeout(target.waitMs);

      if (entry.status && entry.status >= 400) {
        entry.error = `HTTP ${entry.status}`;
        console.log(`[SKIP] ${target.slug}: HTTP ${entry.status}`);
      } else {
        if (target.mode === 'sot') {
          try {
            const btn = page.getByRole('button', { name: 'Reject', exact: true }).first();
            if (await btn.isVisible({ timeout: 1500 })) {
              await btn.click();
              await page.waitForTimeout(600);
            }
          } catch {}
        } else if (target.mode === 'steam-screenshot') {
          // Close live broadcast banner if present and select a crisp static screenshot thumbnail
          await page.evaluate(() => {
            const broadcast = document.querySelector('.broadcast_embed_top_ctn, .steam_broadcast_ctn');
            if (broadcast) broadcast.style.display = 'none';
          });
          const thumbs = page.locator('.highlight_strip_item.highlight_strip_screenshot');
          const count = await thumbs.count();
          if (count > 0) {
            const idx = Math.min(target.shotIndex ?? 0, count - 1);
            await thumbs.nth(idx).click({ force: true });
            await page.waitForTimeout(1400);
          }
          // Scroll Steam header slightly so main gameplay screenshot fills center frame
          await page.evaluate(() => window.scrollTo(0, 195));
          await page.waitForTimeout(450);
        } else if (target.mode === 'scroll-to-img') {
          await page.evaluate((y) => window.scrollTo(0, y), target.scrollY);
          await page.waitForTimeout(450);
        } else if (target.mode === 'threejs-sky') {
          // Adjust sun elevation control in lil-gui to 32 deg sunlit harbor day for comparison
          const elevInput = page.locator('.lil-gui .controller.number input[type="text"]').nth(3);
          if (await elevInput.isVisible({ timeout: 1000 })) {
            await elevInput.fill('32');
            await elevInput.press('Enter');
            await page.waitForTimeout(900);
          }
        }

        entry.title = await page.title();
        entry.finalUrl = page.url();
        entry.capturedAtUtc = new Date().toISOString();
        const filename = `${target.slug}-1280.png`;
        const fullPath = join(SHOTS_DIR, filename);
        await page.screenshot({ path: fullPath, fullPage: false });
        entry.screenshot = `screenshots/${filename}`;
        entry.consoleErrorCount = consoleErrors.length;
        entry.palette = await analyzePngPalette(analyzerPage, fullPath);
        // For Steam screenshots, also sample the pure artwork region (x: 13%..61%, y: 12%..65%)
        if (target.mode === 'steam-screenshot') {
          entry.artworkPalette = await analyzePngPalette(analyzerPage, fullPath, {
            x: 0.13,
            y: 0.11,
            w: 0.48,
            h: 0.56,
          });
        }
        const p = entry.artworkPalette || entry.palette;
        console.log(
          `[OK] ${target.slug} HTTP ${entry.status} | sat=${p.meanSaturationPct}% lum=${p.meanLuminancePct}% warm=${p.warmAccentPct}% cool=${p.coolOceanPct}%`
        );
      }
    } catch (err) {
      entry.error = String(err.message || err).slice(0, 220);
      console.log(`[ERR] ${target.slug}: ${entry.error}`);
    } finally {
      await ctx.close();
    }
    galleryResults.push(entry);
  }

  // Also compute pure-artwork pixel telemetry for Nintendo, Roystan, and our 4 Blender 5.3.0 probes
  const localArtworkAnalyses = [];
  const localTargets = [
    { slug: 'roystan-toon-water-crop', file: 'roystan-toon-water-1280.png', crop: { x: 0.23, y: 0.16, w: 0.54, h: 0.49 } },
    { slug: 'nintendo-links-awakening-crop', file: 'nintendo-links-awakening-1280.png', crop: { x: 0.05, y: 0.27, w: 0.51, h: 0.46 } },
    { slug: 'nintendo-captain-toad-crop', file: 'nintendo-captain-toad-1280.png', crop: { x: 0.05, y: 0.27, w: 0.51, h: 0.46 } },
    { slug: 'blender-diorama-day', file: 'blender-diorama-day.png', crop: null },
    { slug: 'blender-diorama-golden-hour', file: 'blender-diorama-golden-hour.png', crop: null },
    { slug: 'blender-diorama-storm', file: 'blender-diorama-storm.png', crop: null },
    { slug: 'blender-fleet-silhouette-lineup', file: 'blender-fleet-silhouette-lineup.png', crop: null },
  ];
  for (const lt of localTargets) {
    const pth = join(SHOTS_DIR, lt.file);
    if (existsSync(pth)) {
      const pal = await analyzePngPalette(analyzerPage, pth, lt.crop);
      localArtworkAnalyses.push({ slug: lt.slug, file: `screenshots/${lt.file}`, palette: pal });
      console.log(
        `[ART-PALETTE] ${lt.slug} | sat=${pal.meanSaturationPct}% lum=${pal.meanLuminancePct}% p05=${pal.shadowFloorP05} p95=${pal.highlightCeilingP95} warm=${pal.warmAccentPct}% cool=${pal.coolOceanPct}%`
      );
    }
  }

  await analyzerCtx.close();
  await browser.close();

  writeFileSync(
    join(OUT_DIR, 'gallery-telemetry.json'),
    JSON.stringify(
      { generatedAtUtc: new Date().toISOString(), galleryResults, localArtworkAnalyses },
      null,
      2
    ) + '\n'
  );
  console.log('\nSaved gallery-telemetry.json.');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
