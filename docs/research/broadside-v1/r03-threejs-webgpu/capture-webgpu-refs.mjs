#!/usr/bin/env node
/**
 * Broadside Bay (broadside-v1) — R03 Three.js WebGPU & TSL Deep Research Capture Probe
 *
 * 1. Probes official Three.js WebGPU examples manifest (files.json) and live Three.js build version.
 * 2. Tests Chromium Playwright GPU capabilities on macOS:
 *    - Mode A: Default headless Chromium (measures real WebGPU / WebGL2 fallback behavior)
 *    - Mode B: Hardware Metal WebGPU flags (--use-angle=metal --enable-unsafe-webgpu)
 * 3. Captures real Playwright screenshots + live frame-time/FPS/console telemetry across official
 *    Three.js WebGPU docs, TSL wiki, WebGPU water/ocean/caustics/instancing/batching examples,
 *    MDN WebGPU API docs, and Can I Use WebGPU support matrix.
 *
 * Read-only research probe: respects any HTTP 403/CAPTCHA/anti-bot gates without bypass.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';

const OUT_DIR = resolve('docs/research/broadside-v1/r03-threejs-webgpu');
const SHOTS_DIR = join(OUT_DIR, 'screenshots');
mkdirSync(SHOTS_DIR, { recursive: true });

async function detectGpuMode(label, launchArgs) {
  const browser = await chromium.launch({ headless: true, args: launchArgs });
  try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();
    await page.setContent('<!doctype html><canvas id="c" width="64" height="64"></canvas>');
    const info = await page.evaluate(async () => {
      const result = {
        userAgent: navigator.userAgent,
        hasNavigatorGpu: Boolean(navigator.gpu),
        webgpuAdapter: null,
        webgpuFeatures: [],
        webgpuLimits: null,
        webgl2Vendor: null,
        webgl2Renderer: null,
        webgl2MaxTextureSize: null,
      };
      if (navigator.gpu) {
        try {
          const adapter = await navigator.gpu.requestAdapter();
          if (adapter) {
            const ai = adapter.info ?? {};
            result.webgpuAdapter = {
              vendor: ai.vendor ?? null,
              architecture: ai.architecture ?? null,
              device: ai.device ?? null,
              description: ai.description ?? null,
              isFallbackAdapter: Boolean(adapter.isFallbackAdapter),
            };
            result.webgpuFeatures = [...adapter.features];
            result.webgpuLimits = {
              maxTextureDimension2D: adapter.limits.maxTextureDimension2D,
              maxStorageBuffersPerShaderStage: adapter.limits.maxStorageBuffersPerShaderStage,
              maxComputeWorkgroupsPerDimension: adapter.limits.maxComputeWorkgroupsPerDimension,
            };
          }
        } catch (err) {
          result.webgpuError = String(err);
        }
      }
      const canvas = document.getElementById('c');
      const gl = canvas.getContext('webgl2');
      if (gl) {
        const dbg = gl.getExtension('WEBGL_debug_renderer_info');
        result.webgl2Vendor = dbg ? gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR);
        result.webgl2Renderer = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
        result.webgl2MaxTextureSize = gl.getParameter(gl.MAX_TEXTURE_SIZE);
      }
      return result;
    });
    return { label, launchArgs, ...info };
  } finally {
    await browser.close();
  }
}

async function discoverThreeJsExamples(page) {
  const res = await page.request.get('https://threejs.org/examples/files.json');
  const status = res.status();
  let files = {};
  if (status === 200) {
    files = await res.json();
  }
  const webgpuAll = Object.entries(files).flatMap(([cat, arr]) =>
    arr.filter((name) => name.includes('webgpu')).map((name) => ({ category: cat, name }))
  );
  const waterMatches = webgpuAll.filter((x) =>
    /water|ocean|caustic|sky|foam|instan|batch|vfx|tsl|perform|compute|toon/i.test(x.name)
  );
  const pkgRes = await page.request.get('https://threejs.org/package.json');
  let version = null;
  if (pkgRes.status() === 200) {
    const pkg = await pkgRes.json();
    version = pkg.version;
  }
  return {
    manifestStatus: status,
    threeVersion: version,
    totalWebgpuExamples: webgpuAll.length,
    waterAndPerfExamples: waterMatches,
  };
}

async function samplePageTelemetry(page, sampleFrames = 24) {
  return page.evaluate(async (maxFrames) => {
    const deltas = [];
    let last = performance.now();
    await new Promise((resolveDone) => {
      let count = 0;
      function tick(now) {
        if (count > 0) deltas.push(now - last);
        last = now;
        count += 1;
        if (count > maxFrames) {
          resolveDone();
        } else {
          requestAnimationFrame(tick);
        }
      }
      requestAnimationFrame(tick);
    });
    const sorted = [...deltas].sort((a, b) => a - b);
    const mean = deltas.length ? deltas.reduce((s, v) => s + v, 0) / deltas.length : null;
    const p50 = sorted.length ? sorted[Math.floor(sorted.length * 0.5)] : null;
    const p95 = sorted.length ? sorted[Math.floor(sorted.length * 0.95)] : null;
    const canvas = document.querySelector('canvas');
    const title = document.title;
    const h1 = document.querySelector('h1')?.textContent?.trim() ?? null;
    return {
      title,
      h1,
      canvas: canvas
        ? { width: canvas.width, height: canvas.height, clientWidth: canvas.clientWidth, clientHeight: canvas.clientHeight }
        : null,
      framesSampled: deltas.length,
      meanFrameMs: mean ? Number(mean.toFixed(2)) : null,
      p50FrameMs: p50 ? Number(p50.toFixed(2)) : null,
      p95FrameMs: p95 ? Number(p95.toFixed(2)) : null,
      estFps: mean ? Number((1000 / mean).toFixed(1)) : null,
    };
  }, sampleFrames);
}

async function captureTarget(context, target) {
  const page = await context.newPage();
  const consoleErrors = [];
  const pageErrors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => pageErrors.push(String(err)));

  const startedAt = new Date().toISOString();
  let status = null;
  let finalUrl = target.url;
  let gateDetected = false;
  let telemetry = null;
  let screenshotFile = null;

  try {
    const response = await page.goto(target.url, { waitUntil: 'domcontentloaded', timeout: 30000 });
    status = response ? response.status() : null;
    finalUrl = page.url();

    if (status === 403 || status === 429) {
      gateDetected = true;
    } else {
      await page.waitForTimeout(target.waitMs ?? 2500);
      const bodyText = await page.evaluate(() => (document.body?.innerText ?? '').slice(0, 600));
      if (/verify you are human|captcha|cloudflare turnstile|access denied/i.test(bodyText)) {
        gateDetected = true;
      } else {
        if (target.scrollY) {
          await page.evaluate((y) => window.scrollTo(0, y), target.scrollY);
          await page.waitForTimeout(400);
        }
        telemetry = target.is3d ? await samplePageTelemetry(page, 20) : await samplePageTelemetry(page, 6);
        screenshotFile = `screenshots/${target.slug}.png`;
        await page.screenshot({ path: join(OUT_DIR, screenshotFile), fullPage: false });
      }
    }
  } catch (err) {
    pageErrors.push(`Navigation error: ${String(err)}`);
  } finally {
    await page.close();
  }

  return {
    slug: target.slug,
    name: target.name,
    category: target.category,
    url: target.url,
    finalUrl,
    status,
    gateDetected,
    capturedAt: startedAt,
    viewport: target.viewport ?? '1280x800',
    is3d: Boolean(target.is3d),
    screenshotFile,
    telemetry,
    consoleErrorCount: consoleErrors.length,
    consoleErrors: consoleErrors.slice(0, 5),
    pageErrors: pageErrors.slice(0, 5),
  };
}

async function main() {
  console.log('[R03] Probing Chromium GPU modes...');
  const gpuModes = [];
  gpuModes.push(await detectGpuMode('default-headless', []));
  gpuModes.push(
    await detectGpuMode('metal-webgpu-flags', [
      '--enable-unsafe-webgpu',
      '--use-angle=metal',
      '--enable-features=Vulkan,UseSkiaRenderer',
    ])
  );
  gpuModes.push(
    await detectGpuMode('headless-new-metal-webgpu', [
      '--headless=new',
      '--enable-unsafe-webgpu',
      '--use-angle=metal',
    ])
  );

  // Choose best launch flags for live Three.js WebGPU examples (prefer hardware Metal if available)
  const metalWorking = gpuModes.find((m) => m.webgpuAdapter && !m.webgpuAdapter.isFallbackAdapter);
  const preferredArgs = metalWorking ? metalWorking.launchArgs : [];
  console.log('[R03] Best GPU mode:', metalWorking ? metalWorking.label : 'default-headless (WebGL2 fallback)');

  const browser = await chromium.launch({ headless: true, args: preferredArgs });
  const desktopContext = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 1,
    locale: 'en-US',
  });

  const discoveryPage = await desktopContext.newPage();
  const discovery = await discoverThreeJsExamples(discoveryPage);
  await discoveryPage.close();
  console.log(
    `[R03] Discovered Three.js v${discovery.threeVersion} with ${discovery.totalWebgpuExamples} WebGPU examples (${discovery.waterAndPerfExamples.length} water/instancing/TSL matches).`
  );

  // Pick verified live examples from Three.js manifest + official docs
  const availableNames = new Set(discovery.waterAndPerfExamples.map((x) => x.name));
  const candidateExamples = [
    { name: 'webgpu_ocean', label: 'Three.js WebGPU — Realistic Ocean (TSL)' },
    { name: 'webgpu_water', label: 'Three.js WebGPU — Water Flow Map (WaterMesh)' },
    { name: 'webgpu_backdrop_water', label: 'Three.js WebGPU — Backdrop Refraction Water (TSL)' },
    { name: 'webgpu_caustics', label: 'Three.js WebGPU — Real-Time Caustics (TSL)' },
    { name: 'webgpu_compute_water', label: 'Three.js WebGPU — Compute Shader Water Simulation' },
    { name: 'webgpu_instance_mesh', label: 'Three.js WebGPU — InstancedMesh Performance' },
    { name: 'webgpu_instancing_dynamic', label: 'Three.js WebGPU — Dynamic Instancing' },
    { name: 'webgpu_mesh_batch', label: 'Three.js WebGPU — BatchedMesh Multi-Draw' },
    { name: 'webgpu_tsl_vfx_flames', label: 'Three.js WebGPU — TSL VFX Flames' },
    { name: 'webgpu_materials_toon', label: 'Three.js WebGPU — Stylized Toon Materials' },
  ];

  const targets = [
    {
      slug: 'docs-threejs-webgpu-renderer',
      name: 'Three.js Official Docs — WebGPURenderer API',
      category: 'official-docs',
      url: 'https://threejs.org/docs/pages/WebGPURenderer.html',
      waitMs: 2200,
    },
    {
      slug: 'docs-threejs-tsl-wiki',
      name: 'Three.js Official GitHub Wiki — Three.js Shading Language (TSL)',
      category: 'official-docs',
      url: 'https://github.com/mrdoob/three.js/wiki/Three.js-Shading-Language',
      waitMs: 2200,
      scrollY: 120,
    },
    {
      slug: 'docs-mdn-webgpu-api',
      name: 'MDN Web Docs — WebGPU API Reference & Compatibility',
      category: 'official-docs',
      url: 'https://developer.mozilla.org/en-US/docs/Web/API/WebGPU_API',
      waitMs: 2200,
    },
    {
      slug: 'docs-caniuse-webgpu',
      name: 'Can I Use — WebGPU Browser Support Matrix',
      category: 'browser-support',
      url: 'https://caniuse.com/webgpu',
      waitMs: 2500,
    },
  ];

  for (const ex of candidateExamples) {
    if (availableNames.has(ex.name)) {
      targets.push({
        slug: `example-${ex.name}`,
        name: ex.label,
        category: 'threejs-webgpu-example',
        url: `https://threejs.org/examples/${ex.name}.html`,
        waitMs: 3600,
        is3d: true,
      });
    }
  }

  const results = [];
  for (const target of targets) {
    console.log(`[R03] Capturing ${target.slug} (${target.url})...`);
    const res = await captureTarget(desktopContext, target);
    results.push(res);
    console.log(
      `  -> HTTP ${res.status} | gate=${res.gateDetected} | fps=${res.telemetry?.estFps ?? 'n/a'} | frameMs=${res.telemetry?.meanFrameMs ?? 'n/a'} | errs=${res.consoleErrorCount}`
    );
  }

  // Also test one live Three.js ocean/water example on forced WebGL2 fallback (default headless without Metal WebGPU)
  // AND mobile 360x800 viewport to compare WebGPU vs WebGL2 fallback behavior empirically
  const bestWaterEx =
    availableNames.has('webgpu_ocean')
      ? 'webgpu_ocean'
      : availableNames.has('webgpu_water')
        ? 'webgpu_water'
        : 'webgpu_backdrop_water';

  const mobileContext = await browser.newContext({
    viewport: { width: 360, height: 800 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: 'en-US',
  });
  console.log(`[R03] Capturing mobile 360x800 of ${bestWaterEx}...`);
  const mobileRes = await captureTarget(mobileContext, {
    slug: `example-${bestWaterEx}-mobile-360`,
    name: `Three.js WebGPU — ${bestWaterEx} (Mobile 360x800)`,
    category: 'threejs-mobile-example',
    url: `https://threejs.org/examples/${bestWaterEx}.html`,
    waitMs: 3600,
    viewport: '360x800@2x',
    is3d: true,
  });
  results.push(mobileRes);
  await mobileContext.close();
  await desktopContext.close();
  await browser.close();

  // Now capture the same example with WebGPU disabled to verify Three.js automatic WebGL2 fallback live!
  const fallbackBrowser = await chromium.launch({
    headless: true,
    args: ['--disable-webgpu'],
  });
  const fallbackContext = await fallbackBrowser.newContext({
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 1,
    locale: 'en-US',
  });
  console.log(`[R03] Capturing WebGL2 fallback (--disable-webgpu) of ${bestWaterEx}...`);
  const fallbackRes = await captureTarget(fallbackContext, {
    slug: `example-${bestWaterEx}-webgl2-fallback`,
    name: `Three.js WebGPU — ${bestWaterEx} (Automatic WebGL2 Fallback)`,
    category: 'threejs-fallback-example',
    url: `https://threejs.org/examples/${bestWaterEx}.html`,
    waitMs: 3600,
    viewport: '1280x800 (WebGL2 fallback)',
    is3d: true,
  });
  results.push(fallbackRes);
  await fallbackContext.close();
  await fallbackBrowser.close();

  const report = {
    generatedAt: new Date().toISOString(),
    gpuModes,
    selectedModeForCaptures: metalWorking ? metalWorking.label : 'default-headless',
    discovery,
    captures: results,
  };
  writeFileSync(join(OUT_DIR, 'webgpu-refs-telemetry.json'), JSON.stringify(report, null, 2) + '\n');
  console.log('[R03] Wrote webgpu-refs-telemetry.json with', results.length, 'captures.');
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
