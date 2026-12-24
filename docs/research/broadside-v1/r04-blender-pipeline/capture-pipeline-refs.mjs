#!/usr/bin/env node
/**
 * Broadside Bay (broadside-v1) — R04 Blender 5.3.0 Stylized 3D Fleet Pipeline Reference Probe
 *
 * Captures verified HTTP 200 Playwright screenshots + live telemetry across:
 * 1. Official Blender 5.x glTF 2.0 exporter, Cycles baking, and bpy.ops.export_scene docs.
 * 2. Official Khronos glTF 2.0 compression specs (Draco, KTX2/BasisU, Meshopt) & glTF-Transform.
 * 3. Official Three.js v0.188.0 GLTFLoader docs & live WebGPU GLB/Draco/KTX2/clearcoat examples.
 * 4. Stylized 3D low-to-mid-poly maritime/toy-boat silhouette benchmarks (Sailforth, DREDGE, King of Seas).
 *
 * Strictly read-only research probe: respects HTTP 403/CAPTCHA/anti-bot gates without bypass.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';

const OUT_DIR = resolve('docs/research/broadside-v1/r04-blender-pipeline');
const SHOTS_DIR = join(OUT_DIR, 'screenshots');
mkdirSync(SHOTS_DIR, { recursive: true });

const DOC_AND_BENCHMARK_TARGETS = [
  {
    slug: 'docs-blender-gltf2',
    name: 'Blender 5.3 Official Manual — glTF 2.0 Exporter',
    category: 'blender-docs',
    url: 'https://docs.blender.org/manual/en/latest/addons/scene_gltf2.html',
    viewport: { width: 1280, height: 800 },
    scrollY: 160,
  },
  {
    slug: 'docs-blender-cycles-baking',
    name: 'Blender Official Manual — Cycles Render Baking (AO/PBR)',
    category: 'blender-docs',
    url: 'https://docs.blender.org/manual/en/latest/render/cycles/baking.html',
    viewport: { width: 1280, height: 800 },
    scrollY: 120,
  },
  {
    slug: 'docs-blender-bpy-export',
    name: 'Blender Python API — bpy.ops.export_scene',
    category: 'blender-docs',
    url: 'https://docs.blender.org/api/current/bpy.ops.export_scene.html',
    viewport: { width: 1280, height: 800 },
    scrollY: 0,
  },
  {
    slug: 'docs-khronos-draco',
    name: 'Khronos glTF 2.0 — KHR_draco_mesh_compression Spec',
    category: 'gltf-spec',
    url: 'https://github.com/KhronosGroup/glTF/tree/main/extensions/2.0/Khronos/KHR_draco_mesh_compression',
    viewport: { width: 1280, height: 800 },
    scrollY: 220,
  },
  {
    slug: 'docs-khronos-ktx2-basisu',
    name: 'Khronos glTF 2.0 — KHR_texture_basisu (KTX2) Spec',
    category: 'gltf-spec',
    url: 'https://github.com/KhronosGroup/glTF/tree/main/extensions/2.0/Khronos/KHR_texture_basisu',
    viewport: { width: 1280, height: 800 },
    scrollY: 220,
  },
  {
    slug: 'docs-khronos-meshopt',
    name: 'Khronos glTF 2.0 — EXT_meshopt_compression Spec',
    category: 'gltf-spec',
    url: 'https://github.com/KhronosGroup/glTF/tree/main/extensions/2.0/Vendor/EXT_meshopt_compression',
    viewport: { width: 1280, height: 800 },
    scrollY: 220,
  },
  {
    slug: 'docs-gltf-transform',
    name: 'glTF-Transform — Optimization, Draco, KTX2 & Meshopt SDK',
    category: 'gltf-spec',
    url: 'https://gltf-transform.dev/',
    viewport: { width: 1280, height: 800 },
    scrollY: 0,
  },
  {
    slug: 'docs-threejs-gltfloader',
    name: 'Three.js Official Docs — GLTFLoader API',
    category: 'threejs-docs',
    url: 'https://threejs.org/docs/pages/GLTFLoader.html',
    viewport: { width: 1280, height: 800 },
    scrollY: 0,
  },
  {
    slug: 'ref-sailforth-steam',
    name: 'Sailforth (Steam) — Stylized Low-Poly Fleet Silhouette Benchmark',
    category: 'stylized-boat-ref',
    url: 'https://store.steampowered.com/app/1031460/Sailforth/',
    viewport: { width: 1280, height: 800 },
    scrollY: 260,
  },
  {
    slug: 'ref-dredge-steam',
    name: 'DREDGE (Steam) — Low-Poly Stylized Patrol/Fishing Boat Readability',
    category: 'stylized-boat-ref',
    url: 'https://store.steampowered.com/app/1562430/DREDGE/',
    viewport: { width: 1280, height: 800 },
    scrollY: 260,
  },
  {
    slug: 'ref-king-of-seas-steam',
    name: 'King of Seas (Steam) — Toy-Scale Stylized Naval Fleet Benchmark',
    category: 'stylized-boat-ref',
    url: 'https://store.steampowered.com/app/1209410/King_of_Seas/',
    viewport: { width: 1280, height: 800 },
    scrollY: 260,
  },
];

async function sampleTelemetry(page, sampleFrames = 24) {
  return page.evaluate(async (maxFrames) => {
    const deltas = [];
    let last = performance.now();
    await new Promise((done) => {
      let n = 0;
      function tick(now) {
        if (n > 0) deltas.push(now - last);
        last = now;
        n += 1;
        if (n > maxFrames) done();
        else requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    });
    const sorted = [...deltas].sort((a, b) => a - b);
    const mean = deltas.length ? deltas.reduce((s, x) => s + x, 0) / deltas.length : 0;
    const p95 = sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))] : 0;
    const canvas = document.querySelector('canvas');
    return {
      title: document.title,
      h1: document.querySelector('h1')?.textContent?.trim()?.slice(0, 120) ?? null,
      canvas: canvas ? { width: canvas.width, height: canvas.height, clientWidth: canvas.clientWidth, clientHeight: canvas.clientHeight } : null,
      framesSampled: deltas.length,
      meanFrameMs: Number(mean.toFixed(2)),
      p95FrameMs: Number(p95.toFixed(2)),
      estFps: mean > 0 ? Number((1000 / mean).toFixed(1)) : 0,
    };
  }, sampleFrames);
}

async function captureTarget(browser, target, is3d = false) {
  const context = await browser.newContext({
    viewport: target.viewport ?? { width: 1280, height: 800 },
    locale: 'en-US',
    deviceScaleFactor: target.dpr ?? 1,
  });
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
  let error = null;
  let telemetry = null;
  let screenshotFile = null;

  try {
    const resp = await page.goto(target.url, { waitUntil: 'domcontentloaded', timeout: 30000 });
    status = resp ? resp.status() : null;
    finalUrl = page.url();
    await page.waitForTimeout(is3d ? 2600 : 1200);

    const bodyText = await page.evaluate(() => (document.body?.innerText || '').slice(0, 2000));
    if (status === 403 || status === 429 || /verify you are human|captcha|attention required|access denied/i.test(bodyText)) {
      gateDetected = true;
    }

    if (!gateDetected && status === 200) {
      if (target.scrollY) {
        await page.evaluate((y) => window.scrollTo(0, y), target.scrollY);
        await page.waitForTimeout(400);
      }
      telemetry = await sampleTelemetry(page, is3d ? 24 : 6);
      screenshotFile = `screenshots/${target.slug}.png`;
      await page.screenshot({ path: join(OUT_DIR, screenshotFile), fullPage: false });
    }
  } catch (err) {
    error = String(err);
  } finally {
    await context.close();
  }

  const record = {
    slug: target.slug,
    name: target.name,
    category: target.category,
    url: target.url,
    finalUrl,
    status,
    gateDetected,
    error,
    capturedAt: startedAt,
    viewport: `${(target.viewport?.width ?? 1280)}x${(target.viewport?.height ?? 800)}`,
    is3d,
    screenshotFile,
    telemetry,
    consoleErrorCount: consoleErrors.length,
    consoleErrors: consoleErrors.slice(0, 5),
    pageErrors: pageErrors.slice(0, 5),
  };
  console.log(
    `[R04-REF] ${record.slug}: HTTP ${status} gate=${gateDetected} fps=${telemetry?.estFps ?? '-'} errs=${consoleErrors.length + pageErrors.length} file=${screenshotFile ?? 'SKIP'}`
  );
  return record;
}

async function main() {
  // Use Apple Metal hardware WebGPU so Three.js WebGPU glTF examples render at full real hardware fidelity
  const browser = await chromium.launch({
    headless: true,
    args: ['--headless=new', '--enable-unsafe-webgpu', '--use-angle=metal'],
  });
  const results = {
    generatedAt: new Date().toISOString(),
    threeGltfDiscovery: null,
    captures: [],
  };

  try {
    // 1. Discover exact Three.js WebGPU glTF / compression / clearcoat / LOD examples
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const p = await ctx.newPage();
    const manifestRes = await p.request.get('https://threejs.org/examples/files.json');
    let gltfExamples = [];
    if (manifestRes.status() === 200) {
      const files = await manifestRes.json();
      const webgpuAll = Object.values(files).flat().filter((n) => n.includes('webgpu'));
      gltfExamples = webgpuAll.filter((n) => /gltf|clearcoat|lod|draco|ktx|meshopt|toon|anisotropy/i.test(n));
    }
    results.threeGltfDiscovery = {
      manifestStatus: manifestRes.status(),
      matchedExamples: gltfExamples,
    };
    await ctx.close();
    console.log(`[R04-DISCOVERY] Three.js WebGPU glTF/material examples (${gltfExamples.length}): ${gltfExamples.join(', ')}`);

    // 2. Capture official docs & stylized boat visual references
    for (const t of DOC_AND_BENCHMARK_TARGETS) {
      results.captures.push(await captureTarget(browser, t, false));
    }

    // 3. Capture key live Three.js WebGPU glTF & clearcoat examples that exist in live manifest
    const desired3d = [
      { name: 'webgpu_loader_gltf_compressed', label: 'Three.js WebGPU — GLB Compressed (Draco + KTX2 + Meshopt)' },
      { name: 'webgpu_loader_gltf', label: 'Three.js WebGPU — GLTFLoader Standard PBR' },
      { name: 'webgpu_clearcoat', label: 'Three.js WebGPU — Physical Clearcoat Toybox Sheen' },
      { name: 'webgpu_materials_physical_clearcoat', label: 'Three.js WebGPU — Physical Clearcoat Material' },
      { name: 'webgpu_loader_gltf_anisotropy', label: 'Three.js WebGPU — GLTFLoader Anisotropy & Clearcoat' },
      { name: 'webgpu_loader_gltf_sheen', label: 'Three.js WebGPU — GLTFLoader PBR Sheen' },
      { name: 'webgpu_lod_transition', label: 'Three.js WebGPU — LOD Smooth Transition' },
      { name: 'webgpu_loader_texture_ktx2', label: 'Three.js WebGPU — KTX2 Basis Universal Loader' },
    ];
    for (const ex of desired3d) {
      if (gltfExamples.includes(ex.name)) {
        results.captures.push(
          await captureTarget(
            browser,
            {
              slug: `example-${ex.name}`,
              name: ex.label,
              category: 'threejs-webgpu-gltf',
              url: `https://threejs.org/examples/${ex.name}.html`,
              viewport: { width: 1280, height: 800 },
            },
            true
          )
        );
      }
    }
  } finally {
    await browser.close();
  }

  writeFileSync(join(OUT_DIR, 'pipeline-refs-telemetry.json'), JSON.stringify(results, null, 2) + '\n');
  const okCount = results.captures.filter((c) => c.status === 200 && !c.gateDetected && c.screenshotFile).length;
  console.log(`[R04-REF-DONE] Captured ${okCount}/${results.captures.length} verified HTTP 200 references.`);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
