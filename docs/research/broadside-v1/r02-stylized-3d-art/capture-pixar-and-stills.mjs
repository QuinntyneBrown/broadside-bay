#!/usr/bin/env node
/**
 * Broadside Bay (broadside-v1) — R02 Targeted Pixar Stylized Looks + Clean Diorama Stills Probe
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';

const OUT_DIR = resolve('docs/research/broadside-v1/r02-stylized-3d-art');
const SHOTS_DIR = join(OUT_DIR, 'screenshots');

async function analyzePng(page, pngPath) {
  const b64 = readFileSync(pngPath).toString('base64');
  return page.evaluate(async (dataUri) => {
    const img = new Image();
    img.src = `data:image/png;base64,${dataUri}`;
    await img.decode();
    const w = 160;
    const h = Math.max(1, Math.round((img.height / img.width) * w));
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    ctx.drawImage(img, 0, 0, w, h);
    const { data } = ctx.getImageData(0, 0, w, h);
    let satSum = 0;
    let lumSum = 0;
    let warm = 0;
    let cool = 0;
    const lums = [];
    const n = w * h;
    for (let i = 0; i < data.length; i += 4) {
      const rf = data[i] / 255;
      const gf = data[i + 1] / 255;
      const bf = data[i + 2] / 255;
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
        if (hue <= 65 || hue >= 330) warm++;
        if (hue >= 165 && hue <= 245) cool++;
      }
    }
    lums.sort((a, b) => a - b);
    return {
      meanSaturationPct: Number((satSum / n).toFixed(1)),
      meanLuminancePct: Number((lumSum / n).toFixed(1)),
      shadowFloorP05: Number((lums[Math.floor(n * 0.05)] ?? 0).toFixed(1)),
      highlightCeilingP95: Number((lums[Math.floor(n * 0.95)] ?? 0).toFixed(1)),
      warmAccentPct: Number(((warm / n) * 100).toFixed(1)),
      coolOceanPct: Number(((cool / n) * 100).toFixed(1)),
    };
  }, b64);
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
  const aCtx = await browser.newContext({ viewport: { width: 320, height: 240 } });
  const aPage = await aCtx.newPage();
  await aPage.setContent('<!doctype html><html><body></body></html>');

  const out = [];

  // 1. Pixar RenderMan 26 Stylized Looks
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: 'en-US' });
    const page = await ctx.newPage();
    const url = 'https://renderman.pixar.com/resources/RenderMan26/stylizedLooks.html';
    const resp = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 25000 });
    await page.waitForTimeout(2500);
    const status = resp ? resp.status() : null;
    if (status === 200) {
      const p = join(SHOTS_DIR, 'pixar-renderman-stylized-1280.png');
      await page.screenshot({ path: p });
      const pal = await analyzePng(aPage, p);
      out.push({ slug: 'pixar-renderman-stylized', url, finalUrl: page.url(), status, capturedAtUtc: new Date().toISOString(), screenshot: 'screenshots/pixar-renderman-stylized-1280.png', palette: pal });
      console.log(`[OK] pixar-renderman-stylized HTTP ${status} | lum=${pal.meanLuminancePct}% sat=${pal.meanSaturationPct}%`);
    } else {
      console.log(`[SKIP] pixar-renderman-stylized HTTP ${status}`);
    }
    await ctx.close();
  }

  // 2. Dorfromantik scrolled cleanly past live broadcast banner onto gameplay diorama
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: 'en-US' });
    const page = await ctx.newPage();
    const url = 'https://store.steampowered.com/app/1455840/Dorfromantik/';
    const resp = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 25000 });
    await page.waitForTimeout(2500);
    await page.evaluate(() => {
      const box = document.querySelector('#game_highlights');
      if (box) box.scrollIntoView({ behavior: 'instant', block: 'start' });
      else window.scrollTo(0, 620);
    });
    await page.waitForTimeout(900);
    const p = join(SHOTS_DIR, 'steam-dorfromantik-diorama-1280.png');
    await page.screenshot({ path: p });
    const pal = await analyzePng(aPage, p);
    out.push({ slug: 'steam-dorfromantik-diorama', url, finalUrl: page.url(), status: resp?.status(), capturedAtUtc: new Date().toISOString(), screenshot: 'screenshots/steam-dorfromantik-diorama-1280.png', palette: pal });
    console.log(`[OK] steam-dorfromantik-diorama HTTP ${resp?.status()} | lum=${pal.meanLuminancePct}% sat=${pal.meanSaturationPct}%`);
    await ctx.close();
  }

  // 3. Cat Quest III gameplay archipelago screenshot thumbnail (index 2 in strip!)
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: 'en-US' });
    const page = await ctx.newPage();
    const url = 'https://store.steampowered.com/app/2305840/Cat_Quest_III/';
    const resp = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 25000 });
    await page.waitForTimeout(2500);
    // Click 3rd strip item (the first non-movie screenshot showing tropical pirate archipelago!)
    const stripItems = page.locator('#highlight_strip_scroll > div[id^="thumb_screenshot_"]');
    if ((await stripItems.count()) > 0) {
      await stripItems.first().click({ force: true });
      await page.waitForTimeout(1200);
    }
    await page.evaluate(() => window.scrollTo(0, 195));
    await page.waitForTimeout(500);
    const p = join(SHOTS_DIR, 'steam-cat-quest-iii-archipelago-1280.png');
    await page.screenshot({ path: p });
    const pal = await analyzePng(aPage, p);
    out.push({ slug: 'steam-cat-quest-iii-archipelago', url, finalUrl: page.url(), status: resp?.status(), capturedAtUtc: new Date().toISOString(), screenshot: 'screenshots/steam-cat-quest-iii-archipelago-1280.png', palette: pal });
    console.log(`[OK] steam-cat-quest-iii-archipelago HTTP ${resp?.status()} | lum=${pal.meanLuminancePct}% sat=${pal.meanSaturationPct}%`);
    await ctx.close();
  }

  // 4. Three.js WebGPU Sky tuned to 34-degree Sunlit Harbor Day vs default 3-degree Sunset
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: 'en-US' });
    const page = await ctx.newPage();
    const url = 'https://threejs.org/examples/webgpu_sky.html';
    const resp = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 25000 });
    await page.waitForTimeout(3200);
    // Set elevation -> 34 and exposure -> 0.35 using lil-gui label matching
    await page.evaluate(() => {
      const controllers = [...document.querySelectorAll('.lil-gui .controller.number')];
      for (const ctrl of controllers) {
        const name = ctrl.querySelector('.name')?.textContent?.trim();
        const inp = ctrl.querySelector('input[type="text"]');
        if (!inp) continue;
        if (name === 'elevation') {
          inp.value = '34';
          inp.dispatchEvent(new Event('change', { bubbles: true }));
          inp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
        }
        if (name === 'exposure') {
          inp.value = '0.35';
          inp.dispatchEvent(new Event('change', { bubbles: true }));
          inp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
        }
      }
    });
    await page.waitForTimeout(1200);
    const p = join(SHOTS_DIR, 'threejs-webgpu-sky-sunlit-1280.png');
    await page.screenshot({ path: p });
    const pal = await analyzePng(aPage, p);
    out.push({ slug: 'threejs-webgpu-sky-sunlit', url, finalUrl: page.url(), status: resp?.status(), capturedAtUtc: new Date().toISOString(), screenshot: 'screenshots/threejs-webgpu-sky-sunlit-1280.png', palette: pal });
    console.log(`[OK] threejs-webgpu-sky-sunlit HTTP ${resp?.status()} | lum=${pal.meanLuminancePct}% sat=${pal.meanSaturationPct}%`);
    await ctx.close();
  }

  // 5. Re-measure fresh Blender v3 horizon-polished renders
  for (const name of ['blender-diorama-day', 'blender-diorama-golden-hour', 'blender-diorama-storm', 'blender-fleet-silhouette-lineup']) {
    const p = join(SHOTS_DIR, `${name}.png`);
    const pal = await analyzePng(aPage, p);
    out.push({ slug: `${name}-v3`, screenshot: `screenshots/${name}.png`, palette: pal });
    console.log(`[BLENDER-V3] ${name} | sat=${pal.meanSaturationPct}% lum=${pal.meanLuminancePct}% p05=${pal.shadowFloorP05} p95=${pal.highlightCeilingP95} warm=${pal.warmAccentPct}% cool=${pal.coolOceanPct}%`);
  }

  await aCtx.close();
  await browser.close();

  writeFileSync(join(OUT_DIR, 'pixar-and-stills-telemetry.json'), JSON.stringify({ generatedAtUtc: new Date().toISOString(), results: out }, null, 2) + '\n');
  console.log('\nSaved pixar-and-stills-telemetry.json.');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
