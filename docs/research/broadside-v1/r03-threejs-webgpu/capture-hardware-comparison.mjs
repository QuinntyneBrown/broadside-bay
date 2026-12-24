#!/usr/bin/env node
/**
 * Broadside Bay (broadside-v1) — R03 Hardware Apple M5 Pro WebGPU vs. Metal WebGL2 vs. SwiftShader Benchmark
 *
 * Compares official Three.js v0.188.0 WebGPU/TSL ocean & instancing examples across three real execution tiers:
 *   1. Hardware WebGPU (Apple M5 Pro Metal-3: --enable-unsafe-webgpu --use-angle=metal)
 *   2. Hardware WebGL2 Fallback (Apple M5 Pro ANGLE Metal: --use-angle=metal --disable-webgpu)
 *   3. CI Headless Software WebGL2 Fallback (ANGLE SwiftShader: default args)
 */
import { writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';

const OUT_DIR = resolve('docs/research/broadside-v1/r03-threejs-webgpu');
const SHOTS_DIR = join(OUT_DIR, 'screenshots');

const TARGETS = [
  { slug: 'webgpu_tsl_raging_sea', url: 'https://threejs.org/examples/webgpu_tsl_raging_sea.html' },
  { slug: 'webgpu_ocean', url: 'https://threejs.org/examples/webgpu_ocean.html' },
  { slug: 'webgpu_backdrop_water', url: 'https://threejs.org/examples/webgpu_backdrop_water.html' },
  { slug: 'webgpu_caustics', url: 'https://threejs.org/examples/webgpu_caustics.html' },
  { slug: 'webgpu_compute_water', url: 'https://threejs.org/examples/webgpu_compute_water.html' },
  { slug: 'webgpu_mesh_batch', url: 'https://threejs.org/examples/webgpu_mesh_batch.html' },
  { slug: 'webgpu_tsl_vfx_flames', url: 'https://threejs.org/examples/webgpu_tsl_vfx_flames.html' },
];

const MODES = [
  {
    id: 'metal-webgpu',
    label: 'Hardware WebGPU (Apple M5 Pro Metal-3)',
    args: ['--enable-unsafe-webgpu', '--use-angle=metal'],
    captureScreenshots: ['webgpu_tsl_raging_sea', 'webgpu_compute_water'],
  },
  {
    id: 'metal-webgl2',
    label: 'Hardware WebGL2 Fallback (Apple M5 Pro Metal, --disable-webgpu)',
    args: ['--use-angle=metal', '--disable-webgpu'],
    captureScreenshots: [],
  },
  {
    id: 'swiftshader-webgl2',
    label: 'Headless CI Software WebGL2 Fallback (SwiftShader)',
    args: [],
    captureScreenshots: [],
  },
];

async function measureMode(mode) {
  const browser = await chromium.launch({ headless: true, args: mode.args });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  const results = [];
  let envInfo = null;

  try {
    for (const target of TARGETS) {
      const page = await ctx.newPage();
      const pageErrors = [];
      const consoleErrors = [];
      page.on('pageerror', (e) => pageErrors.push(String(e)));
      page.on('console', (m) => {
        if (m.type() === 'error') consoleErrors.push(m.text());
      });

      const res = await page.goto(target.url, { waitUntil: 'domcontentloaded', timeout: 30000 });
      await page.waitForTimeout(2800);

      if (!envInfo) {
        envInfo = await page.evaluate(async () => {
          let adapterInfo = null;
          let timestampQuery = false;
          if (navigator.gpu) {
            try {
              const adapter = await navigator.gpu.requestAdapter();
              if (adapter) {
                adapterInfo = {
                  vendor: adapter.info?.vendor ?? null,
                  architecture: adapter.info?.architecture ?? null,
                  isFallbackAdapter: Boolean(adapter.isFallbackAdapter),
                  featuresCount: adapter.features.size,
                };
                timestampQuery = adapter.features.has('timestamp-query');
              }
            } catch {}
          }
          const c = document.createElement('canvas');
          const gl = c.getContext('webgl2');
          const dbg = gl?.getExtension('WEBGL_debug_renderer_info');
          const webgl2Renderer = gl
            ? dbg
              ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)
              : gl.getParameter(gl.RENDERER)
            : null;
          return {
            isSecureContext: window.isSecureContext,
            hasNavigatorGpu: Boolean(navigator.gpu),
            adapterInfo,
            timestampQuery,
            webgl2Renderer,
          };
        });
      }

      const metrics = await page.evaluate(async () => {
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
        const hasCanvas = Boolean(document.querySelector('canvas'));
        const bodySnippet = (document.body?.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 140);
        return {
          hasCanvas,
          meanFrameMs: Number(mean.toFixed(2)),
          p50FrameMs: Number(p50.toFixed(2)),
          p95FrameMs: Number(p95.toFixed(2)),
          estFps: Number((1000 / mean).toFixed(1)),
          bodySnippet,
        };
      });

      let screenshotFile = null;
      if (mode.captureScreenshots.includes(target.slug)) {
        screenshotFile = `screenshots/example-${target.slug}-${mode.id}.png`;
        await page.screenshot({ path: join(OUT_DIR, screenshotFile), fullPage: false });
      }

      results.push({
        slug: target.slug,
        url: target.url,
        status: res?.status() ?? null,
        ...metrics,
        screenshotFile,
        consoleErrorCount: consoleErrors.length,
        pageErrors,
      });

      console.log(
        `[${mode.id}] ${target.slug}: canvas=${metrics.hasCanvas} fps=${metrics.estFps} mean=${metrics.meanFrameMs}ms p95=${metrics.p95FrameMs}ms errs=${pageErrors.length + consoleErrors.length}`
      );
      await page.close();
    }
  } finally {
    await ctx.close();
    await browser.close();
  }

  return { mode: mode.id, label: mode.label, envInfo, results };
}

async function main() {
  const modes = [];
  for (const m of MODES) {
    modes.push(await measureMode(m));
  }
  const output = {
    generatedAt: new Date().toISOString(),
    threeVersion: '0.188.0',
    modes,
  };
  writeFileSync(join(OUT_DIR, 'hardware-comparison-telemetry.json'), JSON.stringify(output, null, 2) + '\n');
  console.log('[R03] Saved hardware-comparison-telemetry.json');
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
