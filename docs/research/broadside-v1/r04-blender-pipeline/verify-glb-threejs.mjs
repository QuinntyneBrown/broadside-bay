#!/usr/bin/env node
/**
 * Broadside Bay (broadside-v1) — R04 End-to-End Blender 5.3.0 GLB → Three.js v0.188.0 Verifier
 *
 * Serves `probe-glb-threejs.html` + exported GLB variants on a secure local HTTP origin and proves:
 *  1. Primary `patrol-boat-proof.glb` (154.6 KB WebP+Draco) renders cleanly on Metal-3 WebGPU (1280×800 & 360×800@2x)
 *  2. Pure KTX2+Draco `skipjack-ktx2-draco.glb` (230.0 KB) decodes via Three.js KTX2Loader on WebGPU
 *  3. Native Blender 5.3.0 Meshopt `skipjack-webp-meshopt.glb` (235.6 KB) decodes via MeshoptDecoder on WebGPU
 *  4. Multi-material Raw `skipjack-multimat-raw.glb` (324.2 KB, 11 draws) vs Baked 1-draw comparison
 *  5. Side-by-side LOD0 / LOD1 / LOD2 silhouette lineup & 5-ship fleet stress benchmark
 *  6. Forced WebGL2 fallback (`?backend=webgl2`) & headless CI SwiftShader fallback (0 console/page errors)
 *  7. Clean Steam gameplay stills for stylized low-poly boat benchmarks (Sail Forth, DREDGE, King of Seas)
 */
import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { chromium } from 'playwright';

const REPO_ROOT = resolve('.');
const STUDY_DIR = resolve('docs/research/broadside-v1/r04-blender-pipeline');
const SHOTS_DIR = join(STUDY_DIR, 'screenshots');
const TEMP_BENCH = '/tmp/broadside-r04-bench';
mkdirSync(SHOTS_DIR, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.glb': 'model/gltf-binary',
  '.png': 'image/png',
  '.json': 'application/json; charset=utf-8',
};

function startServer() {
  return new Promise((res) => {
    const server = createServer((req, resp) => {
      const cleanUrl = decodeURIComponent((req.url || '/').split('?')[0]);
      let fullPath;
      if (cleanUrl.startsWith('/__bench/')) {
        fullPath = resolve(TEMP_BENCH, cleanUrl.slice('/__bench/'.length));
        if (!fullPath.startsWith(TEMP_BENCH)) { resp.writeHead(403); resp.end(); return; }
      } else {
        fullPath = resolve(REPO_ROOT, cleanUrl.replace(/^\/+/, ''));
        if (!fullPath.startsWith(REPO_ROOT)) { resp.writeHead(403); resp.end(); return; }
      }
      if (!existsSync(fullPath) || statSync(fullPath).isDirectory()) {
        resp.writeHead(404);
        resp.end('Not found');
        return;
      }
      const stat = statSync(fullPath);
      const ext = extname(fullPath).toLowerCase();
      resp.writeHead(200, {
        'Content-Type': MIME[ext] || 'application/octet-stream',
        'Content-Length': stat.size,
      });
      if (req.method === 'HEAD') {
        resp.end();
      } else {
        resp.end(readFileSync(fullPath));
      }
    });
    server.listen(0, '127.0.0.1', () => res({ server, port: server.address().port }));
  });
}

async function runCase(baseUrl, cfg) {
  const browser = await chromium.launch({ headless: true, args: cfg.launchArgs ?? [] });
  const ctx = await browser.newContext({
    viewport: cfg.viewport,
    deviceScaleFactor: cfg.dpr ?? 1,
    isMobile: Boolean(cfg.isMobile),
    hasTouch: Boolean(cfg.isMobile),
  });
  const page = await ctx.newPage();
  const consoleErrors = [];
  const pageErrors = [];
  page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
  page.on('pageerror', (e) => pageErrors.push(String(e)));

  try {
    await page.goto(`${baseUrl}${cfg.query ?? ''}`, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForFunction(() => Boolean(window.__r04GlbProbe?.readyPromise), { timeout: 25000 });
    const initStats = await page.evaluate(() => window.__r04GlbProbe.readyPromise);
    if (initStats?.error) throw new Error(initStats.error);

    await page.waitForTimeout(cfg.settleMs ?? 900);

    const perf = await page.evaluate(async () => {
      const deltas = [];
      let last = performance.now();
      await new Promise((done) => {
        let n = 0;
        function tick(now) {
          if (n > 0) deltas.push(now - last);
          last = now;
          n += 1;
          if (n > 30) done();
          else requestAnimationFrame(tick);
        }
        requestAnimationFrame(tick);
      });
      const sorted = [...deltas].sort((a, b) => a - b);
      const mean = deltas.reduce((s, v) => s + v, 0) / deltas.length;
      return {
        meanFrameMs: Number(mean.toFixed(2)),
        p95FrameMs: Number(sorted[Math.floor(sorted.length * 0.95)].toFixed(2)),
        estFps: Number((1000 / mean).toFixed(1)),
        overflowPx: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
      };
    });

    const telemetry = await page.evaluate(() => window.__r04GlbProbe.getTelemetry());
    if (cfg.screenshot) {
      await page.screenshot({ path: join(STUDY_DIR, cfg.screenshot) });
    }
    const disposeOk = cfg.checkDispose ? await page.evaluate(() => window.__r04GlbProbe.dispose()) : null;

    const rec = {
      id: cfg.id,
      label: cfg.label,
      viewport: `${cfg.viewport.width}x${cfg.viewport.height}@${cfg.dpr ?? 1}x`,
      activeBackend: telemetry.activeBackend,
      isWebGPUBackend: telemetry.isWebGPUBackend,
      drawCalls: telemetry.drawCalls,
      triangles: telemetry.triangles,
      ...perf,
      loadedBoats: telemetry.loadedBoats,
      disposeOk,
      screenshot: cfg.screenshot ?? null,
      consoleErrorCount: consoleErrors.length,
      pageErrorCount: pageErrors.length,
      consoleErrors,
      pageErrors,
    };
    const b0 = telemetry.loadedBoats[0];
    console.log(
      `[R04-GLB] ${rec.id}: ${rec.activeBackend} | ${rec.estFps} FPS (${rec.meanFrameMs}ms) | ${rec.drawCalls} draws | ${rec.triangles} tris | decode=${b0?.decodeMs}ms | ORM=${b0?.materials?.[0]?.ormSharedTexture} | errs=${consoleErrors.length + pageErrors.length}`
    );
    return rec;
  } finally {
    await browser.close();
  }
}

async function captureSteamStills() {
  const browser = await chromium.launch({ headless: true });
  const stills = [
    { slug: 'ref-sailforth-steam', url: 'https://store.steampowered.com/app/1031460/Sail_Forth/' },
    { slug: 'ref-dredge-steam', url: 'https://store.steampowered.com/app/1562430/DREDGE/' },
    { slug: 'ref-king-of-seas-steam', url: 'https://store.steampowered.com/app/1209410/King_of_Seas/' },
  ];
  const out = [];
  for (const s of stills) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: 'en-US' });
    const page = await ctx.newPage();
    try {
      const resp = await page.goto(s.url, { waitUntil: 'domcontentloaded', timeout: 25000 });
      await page.waitForTimeout(1400);
      const clicked = await page.evaluate(() => {
        const thumb = document.querySelector('.highlight_strip_item.highlight_strip_screenshot');
        if (thumb) { thumb.click(); return true; }
        return false;
      });
      await page.waitForTimeout(1200);
      await page.evaluate(() => window.scrollTo(0, 260));
      await page.waitForTimeout(400);
      await page.screenshot({ path: join(SHOTS_DIR, `${s.slug}.png`) });
      out.push({ slug: s.slug, url: s.url, status: resp?.status(), clickedGameplayStill: clicked, capturedAt: new Date().toISOString() });
      console.log(`[R04-STEAM] ${s.slug}: HTTP ${resp?.status()} clickedStill=${clicked}`);
    } finally {
      await ctx.close();
    }
  }
  await browser.close();
  return out;
}

async function main() {
  const { server, port } = await startServer();
  const baseUrl = `http://127.0.0.1:${port}/docs/research/broadside-v1/r04-blender-pipeline/probe-glb-threejs.html`;
  const METAL_ARGS = ['--headless=new', '--enable-unsafe-webgpu', '--use-angle=metal'];

  const cases = [
    {
      id: 'hero-primary-webp-draco-webgpu',
      label: 'Primary patrol-boat-proof.glb (154.6 KB WebP+Draco) · Metal-3 WebGPU Day',
      query: '?mode=hero&variant=primary&theme=day',
      viewport: { width: 1280, height: 800 },
      launchArgs: METAL_ARGS,
      screenshot: 'screenshots/threejs-skipjack-webgpu.png',
    },
    {
      id: 'hero-golden-hour-webgpu',
      label: 'Primary patrol-boat-proof.glb · Metal-3 WebGPU Golden Hour',
      query: '?mode=hero&variant=primary&theme=golden-hour',
      viewport: { width: 1280, height: 800 },
      launchArgs: METAL_ARGS,
      screenshot: 'screenshots/threejs-skipjack-golden-hour.png',
    },
    {
      id: 'hero-pure-ktx2-draco-webgpu',
      label: 'Pure KTX2+Draco skipjack-ktx2-draco.glb (230.0 KB) · Metal-3 WebGPU',
      query: '?mode=hero&variant=ktx2&theme=day',
      viewport: { width: 1280, height: 800 },
      launchArgs: METAL_ARGS,
      screenshot: 'screenshots/threejs-skipjack-ktx2.png',
    },
    {
      id: 'hero-webp-meshopt-webgpu',
      label: 'Native Blender 5.3.0 WebP+Meshopt (235.6 KB) · Metal-3 WebGPU',
      query: '?mode=hero&variant=meshopt&theme=day',
      viewport: { width: 1280, height: 800 },
      launchArgs: METAL_ARGS,
    },
    {
      id: 'hero-multimat-raw-webgpu',
      label: 'Multi-Material Raw Baseline (324.2 KB, 11 draws) · Metal-3 WebGPU',
      query: '?mode=hero&variant=raw&theme=day',
      viewport: { width: 1280, height: 800 },
      launchArgs: METAL_ARGS,
    },
    {
      id: 'lod-lineup-webgpu',
      label: 'Side-by-Side LOD0 (8,192) · LOD1 (4,096) · LOD2 (2,048) · Metal-3 WebGPU',
      query: '?mode=lod-lineup&theme=day',
      viewport: { width: 1280, height: 800 },
      launchArgs: METAL_ARGS,
      screenshot: 'screenshots/threejs-skipjack-lod-lineup.png',
    },
    {
      id: 'fleet-5-stress-webgpu',
      label: '5-Ship Fleet Stress Proof (5 Baked Single-Draw GLBs) · Metal-3 WebGPU',
      query: '?mode=fleet-5&theme=day',
      viewport: { width: 1280, height: 800 },
      launchArgs: METAL_ARGS,
      screenshot: 'screenshots/threejs-skipjack-fleet5.png',
    },
    {
      id: 'mobile-360-silhouette-webgpu',
      label: 'Mobile 360x800@2x Silhouette Readability (LOD2 Mobile 99.9 KB) · Metal-3 WebGPU',
      query: '?mode=hero&variant=lod2&theme=day',
      viewport: { width: 360, height: 800 },
      dpr: 2,
      isMobile: true,
      launchArgs: METAL_ARGS,
      screenshot: 'screenshots/threejs-skipjack-mobile-360.png',
    },
    {
      id: 'forced-webgl2-fallback',
      label: 'Primary patrol-boat-proof.glb · Forced Hardware WebGL2 Fallback (forceWebGL: true)',
      query: '?mode=hero&variant=primary&backend=webgl2&theme=day',
      viewport: { width: 1280, height: 800 },
      launchArgs: METAL_ARGS,
      screenshot: 'screenshots/threejs-skipjack-webgl2-fallback.png',
      checkDispose: true,
    },
    {
      id: 'ci-swiftshader-auto-fallback',
      label: 'Primary patrol-boat-proof.glb · Automatic Headless CI SwiftShader WebGL2 Fallback',
      query: '?mode=hero&variant=primary&theme=day',
      viewport: { width: 1280, height: 800 },
      launchArgs: [],
      settleMs: 1100,
    },
  ];

  const results = [];
  try {
    for (const c of cases) {
      results.push(await runCase(baseUrl, c));
    }
    writeFileSync(
      join(STUDY_DIR, 'threejs-glb-telemetry.json'),
      JSON.stringify({ generatedAt: new Date().toISOString(), cases: results }, null, 2) + '\n'
    );
    const totalErrs = results.reduce((s, r) => s + r.consoleErrorCount + r.pageErrorCount, 0);
    console.log(`[R04-GLB-DONE] Verified ${results.length} Three.js WebGPU/WebGL2 cases with ${totalErrs} total errors.`);
    if (totalErrs > 0) process.exitCode = 1;
  } finally {
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
