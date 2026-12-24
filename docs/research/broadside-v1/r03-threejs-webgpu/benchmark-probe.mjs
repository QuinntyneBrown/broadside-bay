#!/usr/bin/env node
/**
 * Broadside Bay (broadside-v1) — R03 Standalone WebGPU Ocean Prototype Verifier & Profiler
 *
 * Serves probe-webgpu-ocean.html in a secure local origin (http://127.0.0.1) and benchmarks:
 *   1. Hardware Metal-3 WebGPU (Ultra, 1280x800): Day (probe-webgpu.png), Golden Hour, Storm
 *   2. Hardware Metal WebGL2 Fallback (?backend=webgl2, Balanced, 1280x800)
 *   3. Automatic CI SwiftShader WebGL2 Fallback (default headless args, requestAdapter() === null)
 *   4. Mobile 360x800@2x (Low-Power tier, touch/overflow/button checks -> probe-webgpu-mobile-360.png)
 *   5. Tablet 768x1024 (Balanced tier, 0px overflow)
 *   6. Reduced Motion (prefers-reduced-motion: reduce + keyboard Arrow/Enter volley + dispose() teardown)
 */
import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { chromium } from 'playwright';

const REPO_ROOT = resolve('.');
const STUDY_DIR = resolve('docs/research/broadside-v1/r03-threejs-webgpu');
const SHOTS_DIR = join(STUDY_DIR, 'screenshots');
mkdirSync(SHOTS_DIR, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.json': 'application/json; charset=utf-8',
};

function startStaticServer() {
  return new Promise((resolveServer) => {
    const server = createServer((req, res) => {
      const urlPath = (req.url || '/').split('?')[0];
      const rel = decodeURIComponent(urlPath).replace(/^\/+/, '');
      const fullPath = resolve(REPO_ROOT, rel);
      if (!fullPath.startsWith(REPO_ROOT) || !existsSync(fullPath) || statSync(fullPath).isDirectory()) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      const ext = extname(fullPath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      res.end(readFileSync(fullPath));
    });
    server.listen(0, '127.0.0.1', () => {
      resolveServer({ server, port: server.address().port });
    });
  });
}

async function runCase(baseUrl, cfg) {
  const browser = await chromium.launch({ headless: true, args: cfg.launchArgs ?? [] });
  const ctx = await browser.newContext({
    viewport: cfg.viewport,
    deviceScaleFactor: cfg.dpr ?? 1,
    isMobile: Boolean(cfg.isMobile),
    hasTouch: Boolean(cfg.isMobile),
    reducedMotion: cfg.reducedMotion ? 'reduce' : 'no-preference',
  });
  const page = await ctx.newPage();
  const consoleErrors = [];
  const pageErrors = [];
  page.on('console', (m) => {
    if (m.type() === 'error') consoleErrors.push(m.text());
  });
  page.on('pageerror', (e) => pageErrors.push(String(e)));

  try {
    const url = `${baseUrl}${cfg.query ?? ''}`;
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForFunction(() => Boolean(window.__broadsideProbe?.readyPromise), { timeout: 20000 });
    await page.evaluate(() => window.__broadsideProbe.readyPromise);

    // Let shader compile + settle frames for accurate steady-state FPS/draw-call measurement
    await page.waitForTimeout(cfg.settleMs ?? 1400);

    if (cfg.fireVolleyAt) {
      const [c, r] = cfg.fireVolleyAt;
      await page.evaluate(([col, row]) => window.__broadsideProbe.fireVolley(col, row), [c, r]);
      await page.waitForTimeout(cfg.postVolleyWaitMs ?? 420);
    }

    // Measure 36 live animation frames via rAF
    const rafStats = await page.evaluate(async () => {
      const deltas = [];
      let last = performance.now();
      await new Promise((done) => {
        let count = 0;
        function tick(now) {
          if (count > 0) deltas.push(now - last);
          last = now;
          count += 1;
          if (count > 36) done();
          else requestAnimationFrame(tick);
        }
        requestAnimationFrame(tick);
      });
      const sorted = [...deltas].sort((a, b) => a - b);
      const mean = deltas.reduce((s, v) => s + v, 0) / deltas.length;
      const p50 = sorted[Math.floor(sorted.length * 0.5)];
      const p95 = sorted[Math.floor(sorted.length * 0.95)];
      const overflowPx = Math.max(0, document.documentElement.scrollWidth - window.innerWidth);
      const smallBtns = [...document.querySelectorAll('button')]
        .filter((b) => b.offsetParent !== null)
        .filter((b) => {
          const rect = b.getBoundingClientRect();
          return rect.height < 43.5 || rect.width < 43.5;
        })
        .map((b) => ({ text: b.textContent.trim(), w: Math.round(b.getBoundingClientRect().width), h: Math.round(b.getBoundingClientRect().height) }));
      return {
        meanFrameMs: Number(mean.toFixed(2)),
        p50FrameMs: Number(p50.toFixed(2)),
        p95FrameMs: Number(p95.toFixed(2)),
        estFps: Number((1000 / mean).toFixed(1)),
        overflowPx,
        smallBtns,
      };
    });

    let telemetry = await page.evaluate(() => window.__broadsideProbe.getTelemetry());

    // Optional keyboard + dispose check
    let keyboardOk = null;
    let disposeOk = null;
    if (cfg.testKeyboardAndDispose) {
      await page.keyboard.press('ArrowRight');
      await page.keyboard.press('Enter');
      await page.waitForTimeout(200);
      const afterKey = await page.evaluate(() => window.__broadsideProbe.getTelemetry());
      keyboardOk = afterKey.hoverCell === 'F5';
      telemetry = afterKey;
    }

    if (cfg.screenshotPath) {
      await page.screenshot({ path: join(STUDY_DIR, cfg.screenshotPath), fullPage: false });
    }

    if (cfg.testKeyboardAndDispose) {
      disposeOk = await page.evaluate(() => {
        const res = window.__broadsideProbe.dispose();
        return Boolean(res) && !document.querySelector('#stage canvas');
      });
    }

    const record = {
      id: cfg.id,
      label: cfg.label,
      query: cfg.query ?? '',
      viewport: `${cfg.viewport.width}x${cfg.viewport.height}@${cfg.dpr ?? 1}x`,
      activeBackend: telemetry.activeBackend,
      isWebGPUBackend: telemetry.isWebGPUBackend,
      tier: telemetry.tier,
      atmosphere: telemetry.atmosphere,
      reducedMotion: telemetry.reducedMotion,
      adapterLabel: telemetry.hardwareCaps?.adapterLabel ?? null,
      drawCalls: telemetry.stats.drawCalls,
      triangles: telemetry.stats.triangles,
      rafStats,
      keyboardOk,
      disposeOk,
      screenshotPath: cfg.screenshotPath ?? null,
      consoleErrorCount: consoleErrors.length,
      pageErrorCount: pageErrors.length,
      consoleErrors,
      pageErrors,
    };

    console.log(
      `[PROBE] ${cfg.id}: backend=${record.activeBackend} tier=${record.tier} fps=${rafStats.estFps} mean=${rafStats.meanFrameMs}ms p95=${rafStats.p95FrameMs}ms draws=${record.drawCalls} tris=${record.triangles} overflow=${rafStats.overflowPx}px errs=${consoleErrors.length + pageErrors.length}`
    );
    return record;
  } finally {
    await ctx.close();
    await browser.close();
  }
}

async function main() {
  const { server, port } = await startStaticServer();
  const baseUrl = `http://127.0.0.1:${port}/docs/research/broadside-v1/r03-threejs-webgpu/probe-webgpu-ocean.html`;
  const METAL_ARGS = ['--enable-unsafe-webgpu', '--use-angle=metal'];

  const cases = [
    {
      id: 'metal-webgpu-ultra-day',
      label: 'Hardware WebGPU (Apple M5 Pro Metal-3) · Ultra · Day',
      launchArgs: METAL_ARGS,
      viewport: { width: 1280, height: 800 },
      query: '?tier=ultra&theme=day',
      fireVolleyAt: [4, 4],
      postVolleyWaitMs: 360,
      screenshotPath: 'probe-webgpu.png',
    },
    {
      id: 'metal-webgpu-ultra-golden',
      label: 'Hardware WebGPU (Apple M5 Pro Metal-3) · Ultra · Golden Hour',
      launchArgs: METAL_ARGS,
      viewport: { width: 1280, height: 800 },
      query: '?tier=ultra&theme=golden-hour',
      fireVolleyAt: [2, 2],
      postVolleyWaitMs: 740,
      screenshotPath: 'screenshots/probe-webgpu-golden-hour.png',
    },
    {
      id: 'metal-webgpu-ultra-storm',
      label: 'Hardware WebGPU (Apple M5 Pro Metal-3) · Ultra · Storm',
      launchArgs: METAL_ARGS,
      viewport: { width: 1280, height: 800 },
      query: '?tier=ultra&theme=storm',
      screenshotPath: 'screenshots/probe-webgpu-storm.png',
    },
    {
      id: 'metal-webgl2-balanced-day',
      label: 'Forced WebGL2 Fallback (Apple M5 Pro Metal, forceWebGL: true) · Balanced · Day',
      launchArgs: METAL_ARGS,
      viewport: { width: 1280, height: 800 },
      query: '?backend=webgl2&tier=balanced&theme=day',
      screenshotPath: 'screenshots/probe-webgl2-fallback.png',
    },
    {
      id: 'swiftshader-auto-fallback-lowpower',
      label: 'Automatic WebGL2 Fallback (Headless CI SwiftShader, requestAdapter()=null) · Auto Low-Power · Day',
      launchArgs: [],
      viewport: { width: 1280, height: 800 },
      query: '?theme=day',
      screenshotPath: 'screenshots/probe-swiftshader-auto-fallback.png',
    },
    {
      id: 'metal-webgpu-mobile-360',
      label: 'Mobile Portrait 360x800@2x · Auto Low-Power · Day',
      launchArgs: METAL_ARGS,
      viewport: { width: 360, height: 800 },
      dpr: 2,
      isMobile: true,
      query: '?theme=day',
      screenshotPath: 'probe-webgpu-mobile-360.png',
    },
    {
      id: 'metal-webgpu-tablet-768',
      label: 'Tablet 768x1024 · Balanced · Golden Hour',
      launchArgs: METAL_ARGS,
      viewport: { width: 768, height: 1024 },
      query: '?tier=balanced&theme=golden-hour',
      screenshotPath: 'screenshots/probe-tablet-768.png',
    },
    {
      id: 'metal-webgpu-reduced-motion',
      label: 'Reduced Motion Mode (prefers-reduced-motion: reduce + Keyboard + Dispose Check)',
      launchArgs: METAL_ARGS,
      viewport: { width: 1280, height: 800 },
      query: '?tier=ultra&theme=day',
      reducedMotion: true,
      testKeyboardAndDispose: true,
      screenshotPath: 'screenshots/probe-reduced-motion.png',
    },
  ];

  const results = [];
  const failures = [];

  try {
    for (const c of cases) {
      const r = await runCase(baseUrl, c);
      results.push(r);
      if (r.consoleErrorCount > 0 || r.pageErrorCount > 0) {
        failures.push(`${r.id}: errors (${[...r.consoleErrors, ...r.pageErrors].join('; ')})`);
      }
      if (r.rafStats.overflowPx > 0) {
        failures.push(`${r.id}: horizontal overflow ${r.rafStats.overflowPx}px`);
      }
      if (r.drawCalls <= 0 || r.drawCalls >= 100) {
        failures.push(`${r.id}: drawCalls ${r.drawCalls} outside (0, 100) budget`);
      }
      if (r.id === 'metal-webgpu-ultra-day' && !r.isWebGPUBackend) {
        failures.push(`${r.id}: expected active WebGPU backend`);
      }
      if (r.id === 'metal-webgl2-balanced-day' && r.isWebGPUBackend) {
        failures.push(`${r.id}: expected forced WebGL2 fallback`);
      }
      if (r.id === 'swiftshader-auto-fallback-lowpower' && r.isWebGPUBackend) {
        failures.push(`${r.id}: expected automatic WebGL2 fallback under SwiftShader`);
      }
      if (r.id === 'metal-webgpu-reduced-motion' && (!r.reducedMotion || !r.keyboardOk || !r.disposeOk)) {
        failures.push(`${r.id}: reducedMotion=${r.reducedMotion} keyboardOk=${r.keyboardOk} disposeOk=${r.disposeOk}`);
      }
    }
  } finally {
    server.close();
  }

  writeFileSync(
    join(STUDY_DIR, 'probe-benchmark-telemetry.json'),
    JSON.stringify({ generatedAt: new Date().toISOString(), threeVersion: '0.188.0', results, failures }, null, 2) + '\n'
  );

  if (failures.length > 0) {
    console.error('\nBENCHMARK FAILURES:\n' + failures.map((f) => '  - ' + f).join('\n'));
    process.exit(1);
  }
  console.log('\nALL 8 BROADSIDE BAY WEBGPU/WEBGL2 PROBE BENCHMARKS PASSED WITH 0 ERRORS!');
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
