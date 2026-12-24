# R04 — Deep Web Research & Proof Pipeline: Blender 5.3.0 Stylized 3D Fleet Pipeline (`broadside-v1`)

**Study ID:** `r04-blender-pipeline` (Card R04 of 8 · Mandatory 2h+ Upfront Planning & Research Phase)  
**Edition:** `broadside-v1` · **Target Active Budget:** `15` minutes  
**Capture & Experiment Window (UTC):** `2026-12-24T08:32:28Z` – `2026-12-24T08:54:00Z`  
**Tooling & Hardware Environment:** **Blender `5.3.0`** (`/Applications/Blender.app/Contents/MacOS/Blender`, release hash `02f0899d78e3`, built `2026-11-10`, Python `3.13`), macOS `26.5.1` (`arm64`, Apple M5 Pro Metal-3 GPU), Node `v24.22.0`, Playwright Chromium `161.0.8219.4`, Three.js **`v0.188.0`** (`three/webgpu` + `GLTFLoader` + `DRACOLoader` + `KTX2Loader` + `MeshoptDecoder`)  
**Headless Blender Proof Pipeline:** [`build_test_boat.py`](build_test_boat.py) → [`patrol-boat-proof.blend`](patrol-boat-proof.blend) (`556.52 KB`), [`patrol-boat-proof.glb`](patrol-boat-proof.glb) (**`154.60 KB`**, `1` draw call, `8,192` tris, `< 250 KB`), [`skipjack-ktx2-draco.glb`](skipjack-ktx2-draco.glb) (**`229.95 KB`**, pure `KHR_texture_basisu` + Draco), [`patrol-boat-proof.png`](patrol-boat-proof.png) (`1600×960` 4-angle uncropped Cycles AgX lit turntable)  
**Live Three.js WebGPU / WebGL2 Verification Probe:** [`probe-glb-threejs.html`](probe-glb-threejs.html) + [`verify-glb-threejs.mjs`](verify-glb-threejs.mjs) (`10/10` cases verified with **`0` console/page errors**, locked **`60.0 FPS`** on Metal-3 WebGPU & forced WebGL2 fallback, verified `360×800@2x` mobile silhouette & `dispose()` teardown)  
**Raw Measured Telemetry:** [`pipeline-benchmarks.json`](pipeline-benchmarks.json), [`pipeline-refs-telemetry.json`](pipeline-refs-telemetry.json), [`threejs-glb-telemetry.json`](threejs-glb-telemetry.json), plus `31` verified PNG captures in [`screenshots/`](screenshots/)

---

## 1. Executive Summary

Building on R01's competitive teardown (flat 2D DOM grids with zero 3D diorama craft), R02's Sun-Drenched Toybox-Cinema palette & silhouette rules, and R03's Three.js `v0.188.0` `WebGPURenderer` ocean architecture (`23` total draws at `60.0 FPS`), R04 researched, audited, and executed Broadside Bay's end-to-end **Blender 5.3.0 headless Python (`bpy`) → Baked PBR+AO ORM → Compressed GLB → Three.js WebGPU / WebGL2** 3D fleet pipeline.

We captured **18 distinct verified `HTTP 200` web references** (Blender 5.3 official glTF 2.0 & Cycles baking manuals, `bpy.ops.export_scene` API, Khronos `KHR_draco_mesh_compression` / `KHR_texture_basisu` / `EXT_meshopt_compression` specs, `glTF-Transform`, Three.js `GLTFLoader` docs, 3 stylized maritime game benchmarks, and 7 live Three.js `v0.188.0` WebGPU glTF/clearcoat/LOD/KTX2 examples running at `60.0 FPS`), audited Blender 5.3.0's actual shipped `io_scene_gltf2` source code, built and hill-climbed a complete procedural Patrol Boat proof (**"Skipjack"**, 100% original Broadside Bay 2-cell gunboat), benchmarked **10 GLB compression/LOD variants**, and verified every exported asset live inside Three.js `v0.188.0` on Apple M5 Pro Metal-3 WebGPU, forced hardware WebGL2, mobile `360×800@2x`, and headless CI SwiftShader.

Five concrete pipeline laws emerged directly from source-code introspection and live runtime benchmarks:

1. **Cycles `DIFFUSE` Bake Darkens Metallic Surfaces by `(1 − Metallic)` — Always Bake glTF `BaseColor` via an `Emission` Override:** In v1, baking `type='DIFFUSE'` with `use_pass_color=True` baked warm metallic brass (`metallic=0.86`, `#F2C14E`) into dark muddy olive-brown because Cycles' diffuse BSDF albedo attenuates conductors by `(1 − metallic)`. Switching [`build_test_boat.py`](build_test_boat.py) to temporarily wire each material's `Principled BSDF.Base Color` (and `Metallic`) socket into a `ShaderNodeEmission(Strength=1.0)` and baking `type='EMIT'` restored **100% true linear F0 gleaming brass** in `0.60s` total bake time across all 5 channels (`BaseColor`, 32-spp `AO`, `Roughness`, `Metallic`, `Emission`).
2. **Single-Material Baked PBR+AO ORM Cuts Ship Draw Calls by 89% and Unlocks the `< 100` Scene Budget:** Exporting an unbaked 11-material Skipjack (`skipjack-multimat-raw.glb`, `324.20 KB`) consumed **`25` per-frame draw calls** for a single boat in Three.js (`11` main + `11` shadow + ocean/frame) — meaning a 5-ship fleet would burn `110+` draw calls on hulls alone before adding the harbor island, buoys, or VFX! Baking to a single `512×512` `BaseColor` + packed linear `ORM` (`R=AO`, `G=Roughness`, `B=Metallic` wired via Blender 5.3.0's `glTF Material Output` node group) + `Emission` + `KHR_materials_clearcoat` collapsed each vessel to **`1` draw call** (`5` total draws for a solo boat, **`12` total draws for a 5-ship fleet** at `60.0 FPS`), while Three.js `v0.188.0` automatically confirmed `aoChannel: 0` and `ormSharedTexture: true` (zero duplicate UV channel needed!).
3. **Blender 5.3.0 Ships Native `libbf_intern_draco_bridge.dylib`, `libbf_intern_meshopt_bridge.dylib`, `EXT_texture_webp`, and `libktx` — With One Critical KTX2 Exporter Quirk:** Source inspection of `/Applications/Blender.app/Contents/Resources/5.3/scripts/addons_core/io_scene_gltf2/__init__.py` (lines `349–398`) and `blender/exp/material/texture.py` (lines `146–200`) revealed that Blender 5.3.0's `export_image_format` enum omits `'KTX2'`. Consequently, enabling `export_image_add_compressed_images=True, export_compressed_images_type='KTX2', export_compressed_images_fallback=False` on packed PNGs **still embeds both `285.20 KB` of PNG fallbacks AND `171.43 KB` of KTX2 (`515.52 KB` total — 2× over budget!)**. Stripping dead PNG bufferViews (`strip_png_fallback_from_ktx2_glb`) reduced the pure `KHR_texture_basisu` + Draco GLB to **`229.95 KB`** (`< 250 KB`!), which decoded cleanly in Three.js `KTX2Loader` with `0` errors.
4. **`EXT_texture_webp` (Q85) + `KHR_draco_mesh_compression` Wins as Broadside Bay's Primary Fleet Format (`154.60 KB`, `0 KB` BasisU WASM Overhead), with `EXT_meshopt_compression` Winning Decode Latency (`8.2ms`):** On `512×512` stylized ship atlases, Blender 5.3.0's KTX2 encoder compresses `BaseColor` (`22.59 KB` ETC1S) brilliantly, yet forces UASTC+Zstd12 on linear non-color `ORM` (`148.85 KB`, `3.3×` larger than WebP's `45.12 KB`) and requires a `~500 KB` BasisU WASM transcoder (`447.2ms` cold / `97.1ms` warm decode). By contrast, **WebP Q85 + Draco** delivers **`154.60 KB`** total (`38%` under `< 250 KB`), `98.06 KB` total textures, `49.5ms` cold / `4.0–7.8ms` warm decode (`< 60ms` parallel for all 5 ships), and **`0 KB` texture transcoder download**, while native **WebP + Meshopt** (`235.55 KB`, `< 250 KB`) decodes in **`8.2ms`** (`6×` faster cold start than Draco). Pure KTX2 remains reserved for large `1024²–2048²` environment/island textures where 4× GPU VRAM compression outweighs transcoder cost.
5. **Decimate LOD Modifiers Cause Subtle Center-of-Bounds Pivot Drift & UV Seam Pinches Unless Explicitly Re-Centered & Guarded:** In v1, Blender's `DECIMATE` (`COLLAPSE`, `use_symmetry=True`) shifted Skipjack's `LOD1`/`LOD2` bounding-box midpoint by `0.005m` along Z (`gltf_pivot_xz_centered_ok: false`). Adding an automated post-decimate `center_xy_preserve_waterline()` pass restored exact `(0.0, 0.0)` XZ centering and `Y = 0.000` waterline alignment across all three LODs (`LOD0: 8,192 tris / 154.60 KB`, `LOD1: 4,096 tris / 125.48 KB`, `LOD2: 2,048 tris / 99.91 KB`), all verified pixel-clean at `1280×800` and `360×800@2x` mobile portrait.

---

## 2. Verified Source Inventory & Capture Conditions

All **18 distinct external web sources** below returned verified `HTTP 200` on `2026-12-24` with zero CAPTCHA/anti-bot bypasses (`capture-pipeline-refs.mjs`, [`pipeline-refs-telemetry.json`](pipeline-refs-telemetry.json)). Every screenshot in [`screenshots/`](screenshots/) was visually inspected.

| # | Official Spec / Documentation / Live 3D Benchmark | Category | Verified Source URL | Capture UTC | Viewport & Key Measured Findings |
| --- | --- | --- | --- | --- | --- |
| 1 | **Blender 5.3 Official Manual — glTF 2.0 Exporter** | Blender Docs | https://docs.blender.org/manual/en/latest/addons/scene_gltf2.html | `08:42:56Z` | `1280×800`; documents `glTF Material Output` ORM packing (`R=AO, G=Rough, B=Metal`), Draco, WebP, KTX2, Clearcoat & Emissive Strength. |
| 2 | **Blender 5.3 Official Manual — Cycles Render Baking** | Blender Docs | https://docs.blender.org/manual/en/latest/render/cycles/baking.html | `08:42:59Z` | `1280×800`; confirms Cycles `DIFFUSE` excludes metallic reflection (`1-Metallic`), `AO` / `ROUGHNESS` / `EMIT` pass behavior, and `EXTEND` margin dilation. |
| 3 | **Blender Python API — `bpy.ops.export_scene`** | Blender API | https://docs.blender.org/api/current/bpy.ops.export_scene.html | `08:43:01Z` | `1280×800`; authoritative headless `bpy.ops.export_scene.gltf(...)` parameter contract (`export_draco_*`, `export_meshopt_*`, `export_image_format`). |
| 4 | **Khronos glTF 2.0 — `KHR_draco_mesh_compression`** | Khronos Spec | https://github.com/KhronosGroup/glTF/tree/main/extensions/2.0/Khronos/KHR_draco_mesh_compression | `08:43:03Z` | `1280×800`; quantized mesh position/normal/UV compression spec (`5.53×` geometry compression measured on Skipjack). |
| 5 | **Khronos glTF 2.0 — `KHR_texture_basisu` (KTX2)** | Khronos Spec | https://github.com/KhronosGroup/glTF/tree/main/extensions/2.0/Khronos/KHR_texture_basisu | `08:43:06Z` | `1280×800`; GPU-native Basis Universal ETC1S (color) & UASTC+Zstd (data/normal/ORM) transcoding into BC7/ASTC/ETC2. |
| 6 | **Khronos glTF 2.0 — `EXT_meshopt_compression`** | Khronos Spec | https://github.com/KhronosGroup/glTF/tree/main/extensions/2.0/Vendor/EXT_meshopt_compression | `08:43:09Z` | `1280×800`; SIMD/WASM vertex+index filter compression with sub-10ms decode (`8.2ms` measured on Skipjack) and zero quantization artifacts. |
| 7 | **glTF-Transform SDK & CLI** | Pipeline SDK | https://gltf-transform.dev/ | `08:43:11Z` | `1280×800`; industry-standard post-export optimization pipeline (`prune`, `dedup`, `weld`, `draco`, `meshopt`, `ktx2`, `webp`). |
| 8 | **Three.js Official Docs — `GLTFLoader`** | Three.js API | https://threejs.org/docs/pages/GLTFLoader.html | `08:43:13Z` | `1280×800`; confirms `setDRACOLoader()`, `setKTX2Loader()`, `setMeshoptDecoder()`, PBR extension mapping & `dispose()` requirements. |
| 9 | **Three.js Examples Registry (`files.json`)** | Live Registry | https://threejs.org/examples/files.json | `08:42:56Z` | API probe (`HTTP 200`); `13` matched WebGPU glTF/clearcoat/LOD/KTX2 examples live on Three.js `v0.188.0`. |
| 10 | **Sail Forth (Steam)** | Stylized Fleet Ref | https://store.steampowered.com/app/1031460/Sailforth/ | `08:43:15Z` | `1280×800`; low-poly toy-scale wooden boats read instantaneously via high-contrast hull/sail color blocking and chunky bevels. |
| 11 | **DREDGE (Steam)** | Patrol Boat Ref | https://store.steampowered.com/app/1562430/DREDGE/ | `08:43:18Z` | `1280×800`; iconic compact trawler silhouette reads unmistakably from overhead/3/4 camera via raked wheelhouse, warm glowing roof lantern, and bold red/cream hull contrast. |
| 12 | **King of Seas (Steam)** | Naval Diorama Ref | https://store.steampowered.com/app/1209410/King_of_Seas/ | `08:43:28Z` | `1280×800`; top-down stylized fleet readability relies on exaggerated beam-to-length ratios (~1:2.2 vs realistic 1:6) and oversized cannons/masts. |
| 13 | **Three.js WebGPU — `webgpu_loader_gltf_compressed`** | Live WebGPU 3D | https://threejs.org/examples/webgpu_loader_gltf_compressed.html | `08:43:30Z` | `1280×800`, Metal-3 WebGPU: **`60.0 FPS`** (`16.66ms` / P95 `16.8ms`, `0` errors); verifies KTX2 + Meshopt decoding in `WebGPURenderer`. |
| 14 | **Three.js WebGPU — `webgpu_loader_gltf`** | Live WebGPU 3D | https://threejs.org/examples/webgpu_loader_gltf.html | `08:43:33Z` | `1280×800`, Metal-3 WebGPU: **`60.0 FPS`** (`16.67ms`, `0` errors); verifies metallic/roughness/AO/emissive PBR response under PMREM IBL. |
| 15 | **Three.js WebGPU — `webgpu_clearcoat`** | Live WebGPU 3D | https://threejs.org/examples/webgpu_clearcoat.html | `08:43:37Z` | `1280×800`, Metal-3 WebGPU: **`60.0 FPS`** (`16.67ms`, `0` errors); confirms crisp lacquer clearcoat specular sheen (`clearcoat: 0.38`) ideal for Pixar toybox enamel hulls. |
| 16 | **Three.js WebGPU — `webgpu_loader_gltf_anisotropy` & `sheen`** | Live WebGPU 3D | https://threejs.org/examples/webgpu_loader_gltf_anisotropy.html & https://threejs.org/examples/webgpu_loader_gltf_sheen.html | `08:43:40Z` – `08:43:44Z` | `1280×800`, Metal-3 WebGPU: **`60.0 FPS`** (`0` errors); validates `MeshPhysicalMaterial` glTF extension support in WGSL. |
| 17 | **Three.js WebGPU — `webgpu_lod_transition`** | Live WebGPU 3D | https://threejs.org/examples/webgpu_lod_transition.html | `08:43:47Z` | `1280×800`, Metal-3 WebGPU: **`60.0 FPS`** (`0` errors); demonstrates seamless camera/tier LOD switching without frame hitch. |
| 18 | **Three.js WebGPU — `webgpu_loader_texture_ktx2`** | Live WebGPU 3D | https://threejs.org/examples/webgpu_loader_texture_ktx2.html | `08:43:51Z` | `1280×800`, Metal-3 WebGPU: **`60.0 FPS`** (`0` errors); proves native WebGPU `KTX2Loader.detectSupport(renderer)` BC7/ASTC GPU transcoding. |

---

## 3. Blender 5.3.0 Native Toolchain & `io_scene_gltf2` Source Audit

Introspecting the exact Blender 5.3.0 binary installed on this machine (`/Applications/Blender.app/Contents/MacOS/Blender`, release hash `02f0899d78e3`) confirmed **four major native capabilities** that eliminate fragile external CLI dependencies for hero asset exports:

| Capability | Verified Shipped Library / Module in Blender 5.3.0 | Headless `bpy` Flag / Node Wiring | Verified Empirical Behavior |
| --- | --- | --- | --- |
| **Native Draco Mesh Compression** | `/Applications/Blender.app/Contents/Resources/lib/libbf_intern_draco_bridge.dylib` | `export_draco_mesh_compression_enable=True`, `level=6`, `pos=14`, `norm=10`, `uv=12` | **`5.53×` geometry compression** (`319,392 B → 57,717 B` on `8,192` tris) in **`0.047s`**. |
| **Native Meshopt Compression** | `/Applications/Blender.app/Contents/Resources/lib/libbf_intern_meshopt_bridge.dylib` | `export_meshopt_compression_enable=True` | Emits valid `EXT_meshopt_compression` GLB (`235.55 KB` baked) in **`0.045s`**; **`8.2ms` decode** in Three.js! |
| **Native WebP Texture Encoding** | Built-in `EXT_texture_webp` encoder (`io_scene_gltf2`) | `export_image_format="WEBP"`, `export_image_quality=85` | Encodes `512²` BaseColor + ORM + Emission to **`98.06 KB` total** (`66%` smaller than `285.20 KB` PNG) with zero fallback bloat. |
| **Native KTX2 / BasisU Encoding** | Built-in `libktx` (`KHR_texture_basisu` ETC1S + UASTC+Zstd) | `export_image_add_compressed_images=True`, `export_compressed_images_type="KTX2"`, `export_use_ktx_compression=True`, `export_ktx_zstd_level=12` | Encodes ETC1S sRGB (`22.59 KB` BaseColor, `1.91 KB` Emission) + UASTC+Zstd12 linear ORM (`148.85 KB`) in **`0.31s`** — **WARNING:** retains PNG fallback unless post-stripped (see Discovery #3). |
| **Single-Texture glTF ORM Packing** | `glTF Material Output` node group (`Occlusion` input) + `ShaderNodeSeparateColor` | `ORM.R → glTF Material Output.Occlusion`, `ORM.G → Roughness`, `ORM.B → Metallic` | Exports 1 shared `occlusionTexture` + `metallicRoughnessTexture` image; verified `ormSharedTexture: true, aoChannel: 0` in Three.js `v0.188.0`. |

---

## 4. Evaluated Pipeline Architectures & Quantitative Benchmarks

We ran **10 real Blender 5.3.0 exports** (`pipeline-benchmarks.json`) and **10 live Three.js `v0.188.0` runtime verification cases** (`threejs-glb-telemetry.json`) on identical `Skipjack` geometry (`8,192` tris LOD0, `4,096` tris LOD1, `2,048` tris LOD2, `0` non-manifold edges, `0` loose verts, `0` zero-area faces, `0` NaN normals):

### 4.1 Complete GLB Export, Compression & Runtime Benchmark Matrix

| Variant | Material Strategy | Geometry Codec | Texture Format (`512×512`) | Total GLB Size (`< 250 KB`?) | Ship Primitives (Scene Draws) | Baked AO ORM? | Three.js Decode (Cold / Warm) | WebGPU / WebGL2 FPS | Verdict for Broadside Bay |
| --- | --- | --- | --- | ---: | :---: | :---: | :---: | :---: | --- |
| `A_multimat_raw` | 11 unbaked slots | Uncompressed | None (factors) | `324.20 KB` ❌ | `11` (**`25`** draws) | ❌ | `5.5ms` | `60.0` | **Rejected:** 5 ships = `110+` draws (blows `<100` budget) & flat untextured look. |
| `B1_multimat_draco` | 11 unbaked slots | Draco L6 | None (factors) | `72.56 KB` ✅ | `11` (**`25`** draws) | ❌ | ~`35ms` | `60.0` | **Rejected:** Small file, but still `11` primitives/ship & zero baked Cycles AO. |
| `B2_multimat_meshopt` | 11 unbaked slots | Meshopt | None (factors) | `156.80 KB` ✅ | `11` (**`25`** draws) | ❌ | ~`8ms` | `60.0` | **Rejected:** Same 11× draw-call explosion & no baked AO/decal detail. |
| `C_baked_png_raw` | **1 Baked PBR+ORM** | Uncompressed | PNG (`290.91 KB`) | `599.18 KB` ❌ | **`1`** (**`5`** draws) | ✅ | ~`8ms` | `60.0` | **Rejected:** `2.4×` over `< 250 KB` ship budget. |
| **`D1_baked_webp_draco_PRIMARY`** (`patrol-boat-proof.glb`) | **1 Baked PBR+ORM** | **Draco L6** (`56.4 KB`) | **WebP Q85** (`98.1 KB`) | **`154.60 KB`** ✅ | **`1`** (**`5`** draws) | **✅** | `49.5ms` / **`4.0–7.8ms`** | **`60.0` / `60.0`** | **SELECTED PRIMARY:** Best file size (`38%` under cap), `1` draw/ship, `0 KB` texture transcoder, 100% WebGPU+WebGL2 parity. |
| **`D2_baked_webp_meshopt`** | **1 Baked PBR+ORM** | **Native Meshopt** (`136 KB`) | **WebP Q85** (`98.1 KB`) | **`235.55 KB`** ✅ | **`1`** (**`5`** draws) | **✅** | **`8.2ms`** / ~`4ms` | **`60.0`** | **STRONG ALTERNATIVE:** Fits `< 250 KB` with **`6×` faster cold decode** (recommended if assets drop `< 180 KB` gzipped over HTTP/2 + Brotli!). |
| `E1_blender_ktx2_with_png_fallback` | 1 Baked PBR+ORM | Draco L6 | KTX2 (`171.4 KB`) + PNG (`285.2 KB`) | `515.52 KB` ❌ | `1` (`5` draws) | ✅ | ~`97ms` | `60.0` | **Rejected:** Blender 5.3.0 dual-image quirk doubles asset size; never ship unstripped! |
| **`E2_pure_ktx2_draco`** (`skipjack-ktx2-draco.glb`) | **1 Baked PBR+ORM** | **Draco L6** | **Pure KTX2** (`171.4 KB` ETC1S+UASTC) | **`229.95 KB`** ✅ | **`1`** (**`5`** draws) | **✅** | `447.2ms` / `97.1ms` | **`60.0`** | **RESERVED FOR 1024²–2048² ISLAND/DIORAMA:** 4× lower GPU VRAM (`~256 KB` vs `1 MB` RGBA8), but overkill + BasisU WASM cost for `512²` ships. |
| **`LOD1_battle_webp_draco`** | **1 Baked PBR+ORM** | **Draco L6** (`4,096 tris`) | **WebP Q80** (`84.5 KB`) | **`125.48 KB`** ✅ | **`1`** (**`5`** draws) | **✅** | **`7.0ms`** (warm) | **`60.0`** | **SELECTED DESKTOP/TABLET BATTLE LOD:** Indistinguishable from LOD0 at battle camera distance (`-50%` tris, `-19%` KB). |
| **`LOD2_mobile_webp_draco`** | **1 Baked PBR+ORM** | **Draco L6** (`2,048 tris`) | **WebP Q75** (`74.0 KB`) | **`99.91 KB`** ✅ | **`1`** (**`5`** draws) | **✅** | `29.4ms` / **`5.9ms`** | **`60.0`** | **SELECTED MOBILE `360px` LOD:** Sub-100 KB per ship (`< 500 KB` entire 5-ship fleet on mobile cellular!). |

### 4.2 Evaluated Tradeoffs Across Three Core Decisions

1. **Multi-Material Procedural Slots vs. Single-Material Cycles-Baked PBR+AO ORM Atlas:**
   - *Evaluated:* Multi-material (`B1_multimat_draco`, `72.56 KB`) saves ~`82 KB` on disk vs. baked (`154.60 KB`), **but** explodes GPU draw calls **5×** (`25` draws vs. `5` draws for 1 ship; `110+` vs. `12` draws for a 5-ship fleet with directional shadow casting) and loses soft Cycles crevice Ambient Occlusion that gives Pixar/Nintendo toys their tactile grounded warmth.
   - *Decision:* **Mandatory 1-material baked PBR+AO ORM (`glTF Material Output`) for all 5 fleet ships and harbor props.**
2. **Texture Compression: `EXT_texture_webp` vs. Pure `KHR_texture_basisu` (KTX2):**
   - *Evaluated:* Pure KTX2 (`229.95 KB`) cuts GPU VRAM 4× on mobile and shrinks `BaseColor` to `22.59 KB` ETC1S, **but** inflates linear `ORM` to `148.85 KB` (UASTC+Zstd12), adds `~500 KB` BasisU WASM transcoder transfer + `447ms` cold-start latency, and requires a post-export PNG-fallback stripper for Blender 5.3.0. Meanwhile, a `512×512` WebP atlas uses only `3 MB` uncompressed RGBA8 GPU memory across all 3 maps (tiny on modern WebGPU/WebGL2 GPUs — `15 MB` total for all 5 ships), requires **`0 KB` external texture decoder**, and ships at **`154.60 KB`** straight out of Blender 5.3.0.
   - *Decision:* **`EXT_texture_webp` (Q85 LOD0 / Q80 LOD1 / Q75 LOD2) for all 5 ships** (`512×512`, or `1024×1024` for flagship *Skydeck Monarch*); reserve **Pure KTX2 (`KHR_texture_basisu`)** exclusively for large `1024²–2048²` Lighthouse Harbor Island textures if VRAM telemetry on low-memory mobile exceeds `64 MB`.
3. **Geometry Compression: `KHR_draco_mesh_compression` vs. `EXT_meshopt_compression`:**
   - *Evaluated:* Both ship natively inside Blender 5.3.0 (`libbf_intern_draco_bridge.dylib` & `libbf_intern_meshopt_bridge.dylib`) and decode cleanly in Three.js `v0.188.0`. Draco yields the smallest raw file (`154.60 KB` vs `235.55 KB`, `-34%` smaller) with `4.0–7.8ms` warm decode per ship after `~45ms` one-time WASM init. Meshopt skips quantization drift and decodes in `8.2ms` cold (`6×` faster) while compressing extraordinarily well under server HTTP/2 Brotli (`~170 KB` wire transfer).
   - *Decision:* **Ship `KHR_draco_mesh_compression` (`level=6, pos=14, norm=10, uv=12`) as the primary verified format** to guarantee every standalone `.glb` on disk and CDN stays comfortably `< 250 KB` (`100–220 KB`), while retaining Blender's native `EXT_meshopt_compression` as a 1-flag fallback if any future animated/rigged prop requires bit-exact morph/skin vertex preservation.

---

## 5. End-to-End Empirical Proof: "Skipjack" Patrol Boat (`build_test_boat.py`)

### 5.1 Blender 5.3.0 Geometry, Normal, Waterline & Pivot Verification

Running `/Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --python docs/research/broadside-v1/r04-blender-pipeline/build_test_boat.py` completes end-to-end (procedural `bmesh` sculpting, topology audit, Smart UV unwrap, 5-channel Cycles bake in `0.60s`, 10 GLB variant exports + pure-KTX2 repack, 4-angle `800×480` Cycles AgX turntable render, `1600×960` sheet composite, and compressed `.blend` save) in **`11.6s`** total:

| Audit Metric | Requirement | `LOD0 Hero` (`patrol-boat-proof.glb`) | `LOD1 Battle` | `LOD2 Mobile` | Pass? |
| --- | --- | :---: | :---: | :---: | :---: |
| **GLB File Size** | **`< 250 KB`** | **`154.60 KB`** (`158,308 B`) | **`125.48 KB`** | **`99.91 KB`** | **✅ PASS** |
| **Mesh Primitives / Draw Calls** | **`1`** per ship | **`1`** (`Skipjack_BakedPBR_Mat`) | **`1`** | **`1`** | **✅ PASS** |
| **Triangle Count** | WebGPU mobile-safe | `8,192` | `4,096` | `2,048` | **✅ PASS** |
| **Non-Manifold Edges / Loose Verts** | **`0` / `0`** | **`0` / `0`** | **`0` / `0`** | **`0` / `0`** | **✅ PASS** |
| **Zero-Area Faces / NaN Normals** | **`0` / `0`** | **`0` / `0`** | **`0` / `0`** | **`0` / `0`** | **✅ PASS** |
| **glTF Y-Up BBox (`W × H × L`)** | Fits `1.80m × 3.60m` (`2×1` cells) | `1.460m × 2.231m × 3.205m` | `1.458m × 2.233m × 3.199m` | `1.473m × 2.230m × 3.199m` | **✅ PASS** |
| **Pivot Centered XZ (`<= 2mm`)** | `(0.000, 0.000)` | **`0.0000, 0.0000`** (`true`) | **`0.0000, 0.0000`** (`true`) | **`0.0000, 0.0000`** (`true`) | **✅ PASS** |
| **Waterline Plane (`glTF Y = 0`)** | Draft `< -0.20m`, Freeboard `> 1.40m` | `[-0.4009m, +1.8303m]` (`true`) | `[-0.4026m, +1.8303m]` (`true`) | `[-0.4028m, +1.8268m]` (`true`) | **✅ PASS** |
| **PBR Maps Verified in Three.js** | BaseColor + 1-Tex ORM + Emissive + Clearcoat | `map✓ ao(uv0)✓ ORM:1-Tex✓ em✓ CC:0.38` | `map✓ ao(uv0)✓ ORM:1-Tex✓ em✓ CC:0.38` | `map✓ ao(uv0)✓ ORM:1-Tex✓ em✓ CC:0.38` | **✅ PASS** |

### 5.2 Live Three.js `v0.188.0` WebGPU, WebGL2 & Mobile `360px` Runtime Matrix

Measured via [`verify-glb-threejs.mjs`](verify-glb-threejs.mjs) (`30` live `rAF` frames per case, [`threejs-glb-telemetry.json`](threejs-glb-telemetry.json)):

| # | Runtime Case & Viewport | Active Backend | FPS (Mean / P95) | Scene Draws | Scene Tris | Boat Decode | Overflow / Errors | Visual Proof |
| --- | --- | :---: | :---: | ---: | ---: | ---: | :---: | --- |
| 1 | **Primary `patrol-boat-proof.glb` · Day** (`1280×800`) | `WebGPU · WGSL` | **`60.0`** (`16.66ms` / `16.8ms`) | **`5`** | `34,817` | `49.5ms` | `0px` / **`0`** | [`threejs-skipjack-webgpu.png`](screenshots/threejs-skipjack-webgpu.png) |
| 2 | **Primary · Golden Hour** (`1280×800`) | `WebGPU · WGSL` | **`60.0`** (`16.67ms` / `16.7ms`) | **`5`** | `34,817` | `55.9ms` | `0px` / **`0`** | [`threejs-skipjack-golden-hour.png`](screenshots/threejs-skipjack-golden-hour.png) |
| 3 | **Pure KTX2+Draco (`229.95 KB`)** (`1280×800`) | `WebGPU · WGSL` | **`60.0`** (`16.66ms` / `16.7ms`) | **`5`** | `34,817` | `97.1ms` *(warm)* | `0px` / **`0`** | [`threejs-skipjack-ktx2.png`](screenshots/threejs-skipjack-ktx2.png) |
| 4 | **Native Meshopt (`235.55 KB`)** (`1280×800`) | `WebGPU · WGSL` | **`60.0`** (`16.67ms` / `16.7ms`) | **`5`** | `34,817` | **`8.2ms`** | `0px` / **`0`** | Telemetry verified |
| 5 | **Unbaked Multi-Mat Raw (`324.2 KB`)** (`1280×800`) | `WebGPU · WGSL` | `60.0` (`16.67ms` / `16.7ms`) | **`25`** *(5× worse!)* | `34,817` | `5.5ms` | `0px` / **`0`** | Telemetry verified |
| 6 | **LOD0 · LOD1 · LOD2 Lineup** (`1280×800`) | `WebGPU · WGSL` | **`60.0`** (`16.66ms` / `16.8ms`) | **`8`** | `47,105` | `53.8 / 7.0 / 5.9ms` | `0px` / **`0`** | [`threejs-skipjack-lod-lineup.png`](screenshots/threejs-skipjack-lod-lineup.png) |
| 7 | **5-Ship Fleet Stress Proof** (`1280×800`) | `WebGPU · WGSL` | **`60.0`** (`16.67ms` / `16.7ms`) | **`12`** | `100,353` | `55.9 / 7.8 / 7.2 / 6.9 / 4.0ms` | `0px` / **`0`** | [`threejs-skipjack-fleet5.png`](screenshots/threejs-skipjack-fleet5.png) |
| 8 | **Mobile `360×800@2x` Silhouette (`LOD2 99.9 KB`)** | `WebGPU · WGSL` | **`60.0`** (`16.67ms` / `16.7ms`) | **`5`** | `22,529` | `29.4ms` | `0px` / **`0`** | [`threejs-skipjack-mobile-360.png`](screenshots/threejs-skipjack-mobile-360.png) |
| 9 | **Forced Hardware WebGL2 (`forceWebGL: true`)** | `WebGL2 · GLSL` | **`60.0`** (`16.67ms` / `16.8ms`) | **`5`** | `34,817` | `42.0ms` | `0px` / **`0`** *(dispose=`true`)* | [`threejs-skipjack-webgl2-fallback.png`](screenshots/threejs-skipjack-webgl2-fallback.png) |
| 10 | **Headless CI Auto-Fallback (SwiftShader)** | `WebGL2 · GLSL` | **`14.6`** *(CPU)* (`68.33ms`) | **`5`** | `34,817` | `57.2ms` | `0px` / **`0`** | Telemetry verified |

---

## 6. Visual Craft Hill-Climb Iteration Log (`v1 → v3` + Three.js Probe)

| Iteration | Visual / Technical Defect Diagnosed from Real Renders | Exact Fix Applied | Verified Outcome |
| --- | --- | --- | --- |
| **v1 → v2** (`build_test_boat.py`) | (1) Cycles `DIFFUSE` bake darkened `metallic=0.86` brass into muddy olive-brown; (2) mast finial & pennant clipped top edge in bow/port/stern cameras; (3) constant-Z rub-rail creased at the flared bow; (4) `LOD1`/`LOD2` Decimate shifted bounding-box XZ midpoint (`pivot_ok=false`). | Replaced `DIFFUSE` with `Emission` override bake for `BaseColor` + `Metallic`; upgraded rub-rail to sheerline-conforming loft; pulled studio cameras back for 100% uncropped framing; added brass hull portholes & post-decimate `center_xy_preserve_waterline()`. | Gleaming golden brass restored; `0` clipping; `lod_pivots_ok: [true, true, true]`; size dropped `164.0 → 156.8 KB`. |
| **v2 → v3** (`build_test_boat.py`) | (1) High-res port profile revealed `rot_x(+10°)` tilted the mast forward (`-Y`) while the finial sat aft (`+Y`), detaching finial from pole tip; (2) square area light cards cast hard white rectangles onto the lagoon disc; (3) Blender KTX2 export embedded `285 KB` dead PNG fallbacks (`515.5 KB`). | Fixed aft rake to `rot_x(-10°)` / `rot_x(-8°)` with parametric `mast_pt(s)` placement for finial/yard/radar/pennant; switched fill/top cards to `DISK` (`visible_glossy=False` on fill) & softened water `Coat Roughness=0.18`; added `strip_png_fallback_from_ktx2_glb()`. | Razor-clean nautical aft-raked silhouette; dreamy lagoon bokeh; `patrol-boat-proof.glb` **`154.60 KB`** & pure KTX2 **`229.95 KB`** (`< 250 KB`). |
| **Three.js Probe v1 → v2** (`probe-glb-threejs.html`) | (1) `renderer.info.render.calls` showed cumulative frame calls (`315 draws`) instead of per-frame draws; (2) bright `RoomEnvironment` IBL washed out the turquoise water; (3) bottom-right boat in `fleet-5` & bow tip in `mobile-360` grazed viewport margins. | Switched telemetry to `renderer.info.render.drawCalls ?? calls`; lowered `oceanMat.envMapIntensity=0.24`, deepened `#0b96aa → #074678` lagoon, tuned exposure `0.96`; pulled `fleet-5` and `mobile-360` cameras back cleanly. | Accurate **`5` draws** (solo) / **`12` draws** (5-ship fleet) at locked **`60.0 FPS`**; uncropped jewel-turquoise framing across `1280px` & `360px`. |

---

## 7. Production Asset Budgets & Authoring Contract for Broadside Bay (`broadside-v1`)

### 7.1 Full 5-Ship Toy-Armada Fleet & Harbor Island Poly-Count, Texture & GLB Budgets

All coordinates align strictly to R03's **`1.80m / cell`** tactical grid (`10×10 = 18.0m × 18.0m`), centered XZ pivot `(0, 0)`, waterline plane `glTF Y = 0.000`, bow facing **`glTF +Z`** (Blender `-Y`), and **100% original Broadside Bay IP**:

| Asset (Original Broadside Bay IP) | Tactical Footprint (`m`) | Silhouette Hook (`360px` & `1280px`) | `LOD0 Hero` Tris (Desktop Ultra) | `LOD1 Battle` Tris (Balanced/Tablet) | `LOD2 Mobile` Tris (`360px` Low-Power) | Baked Atlas (`WebP Q85/80/75`) | Max GLB Cap (`LOD0` / `LOD2`) | Draw Calls |
| --- | :---: | --- | ---: | ---: | ---: | :---: | :---: | :---: |
| **1. Skydeck Monarch** *(Flagship Carrier, 5 cells)* | `1.56 × 8.46 m` | Broad angled flight deck, twin island tower, miniature signal flags & deck markings | `≤ 12,500` | `≤ 6,200` | `≤ 3,100` | `1024²` Base+ORM, `256²` Emiss | `≤ 245 KB` / `≤ 145 KB` | **`1`** |
| **2. Suncrest Ironclad** *(Dreadnought Cruiser, 4 cells)* | `1.52 × 6.72 m` | Stout brass-trimmed hull, dual rounded turrets, striped smokestack | `≤ 10,500` | `≤ 5,200` | `≤ 2,600` | `512²` Base+ORM+Emiss | `≤ 220 KB` / `≤ 130 KB` | **`1`** |
| **3. Reef Runner** *(Deep Explorer Sub, 3 cells)* | `1.36 × 4.98 m` | Teardrop sunlit-yellow/teal hull, bright dome conning tower, periscope & brass stern prop | `≤ 8,500` | `≤ 4,200` | `≤ 2,100` | `512²` Base+ORM+Emiss | `≤ 185 KB` / `≤ 110 KB` | **`1`** |
| **4. Galehound** *(Swift Frigate, 3 cells)* | `1.44 × 5.04 m` | Sharp flared bow, tall raked twin-yard mast, compact deck cannon | `≤ 9,000` | `≤ 4,500` | `≤ 2,250` | `512²` Base+ORM+Emiss | `≤ 195 KB` / `≤ 115 KB` | **`1`** |
| **5. Skipjack** *(Patrol Gunboat, 2 cells — PROVEN!)* | **`1.46 × 3.21 m`** | Chunky coral hull, cream rub-rail, raked mast+pennant, brass bow launcher & life-rings | **`8,192`** *(measured)* | **`4,096`** *(measured)* | **`2,048`** *(measured)* | **`512²` Base+ORM+Emiss** | **`154.6 KB`** / **`99.9 KB`** | **`1`** |
| **Subtotal: Complete 5-Ship Fleet** | `17` cells | Distinct lengths, beam profiles & color accents | **`≤ 48,692`** | **`≤ 24,196`** | **`≤ 12,098`** | `5` single-mat atlases | **`≤ 999 KB`** / **`≤ 600 KB`** | **`5`** (`10` w/ shadow) |
| **Harbor Lighthouse Island Diorama** *(Cliff, striped lighthouse, pier, palms, rocks)* | Ring around `18m` grid | Iconic red/cream striped lighthouse tower + glowing lantern + swaying palms | `≤ 18,000` | `≤ 10,000` | `≤ 5,500` | `1024²` WebP or Pure KTX2 | `≤ 380 KB` / `≤ 220 KB` | **`2–3`** |
| **Instanced Channel Buoys & Tactical Markers** *(Shared props)* | `24` buoys + `80` markers | High-contrast colorblind-safe shapes (starburst hit / ripple ring miss) | `≤ 600` / prop | `≤ 350` / prop | `≤ 200` / prop | Shared `256²` palette / vertex color | `≤ 45 KB` | **`3`** (`InstancedMesh`) |
| **TOTAL BROADSIDE BAY 3D ASSET PAYLOAD** | Full Diorama | **10× Super Bowl Commercial Toybox Craft** | **`≤ 67.3k` asset tris** | **`≤ 34.5k` asset tris** | **`≤ 17.8k` asset tris** | **All WebGPU+WebGL2 safe** | **`≤ 1.42 MB` Desktop / `≤ 0.86 MB` Mobile** | **`10–11` asset draws (`< 28` full scene!)** |

### 7.2 Mandatory Headless Blender 5.3.0 CI Validation Gate (Reused in Production Fleet Build)

Every production ship script (`tools/blender/build_fleet.py`) must inherit the exact automated assertions proved in [`build_test_boat.py`](build_test_boat.py):
1. **Zero Geometry Defects:** `non_manifold_edges == 0`, `loose_verts == 0`, `zero_area_faces == 0`, `nan_normals == 0`, positive signed volume on every closed sub-part before join.
2. **Coordinate & Grid Contract:** `abs(center_x) <= 0.002m`, `abs(center_z) <= 0.002m`, `min_y < -0.20m` (submerged keel visible during sinking-tilt animation), `max_y > 1.20m`, bow along `glTF +Z`, fits inside `N × 1.80m` cells with `>= 6%` visual margin.
3. **True Metallic BaseColor Bake:** Bake `BaseColor` and `Metallic` via temporary `ShaderNodeEmission(Strength=1.0)` override (never Cycles `DIFFUSE`!) and lift baked Cycles `AO` with Broadside Bay's R02 shadow-floor law (`ao_stylized = 0.46 + 0.54 * ao^0.82`).
4. **1-Draw ORM Packing & Size Gate:** Verify `primitives == 1`, `materials == 1`, `hasOcclusion && hasMetalRoughTex && hasBaseColorTex`, `bytes < 250 * 1024` per ship GLB, and zero console/page errors across Three.js `WebGPURenderer` + `forceWebGL: true` + `dispose()`.

---

## 8. Known Limits, Mitigations & 100% Original IP Guarantee

1. **Aggressive `0.25` Decimate UV Seam Triangulation on Thin Accessories:** Close-up inspection of [`threejs-skipjack-mobile-360.png`](screenshots/threejs-skipjack-mobile-360.png) showed minor diagonal UV-seam interpolation across the 2-color waving pennant on `LOD2` (`ratio=0.25`, `2,048 tris`), whereas `LOD1` (`0.50`) and `LOD0` (`1.0`) were razor-crisp. **Mitigation for production fleet:** Either lock thin multi-color pennants/flags into a protected vertex group excluded from `DECIMATE` (`vertex_group`, `invert_vertex_group=True`) or author `LOD2` at `ratio=0.35` (`~2,600 tris`, still `~105 KB`).
2. **Blender 5.3.0 KTX2 Export Fallback Bloat:** Out-of-the-box `bpy.ops.export_scene.gltf(..., export_compressed_images_type="KTX2")` retains PNG fallbacks (`515.52 KB`). **Mitigation:** Ship WebP Q85 + Draco for all 5 fleet vessels (`154.60 KB`), and run our verified `strip_png_fallback_from_ktx2_glb()` (or `@gltf-transform/cli ktx2`) whenever pure KTX2 is chosen for `1024²–2048²` environment atlases.
3. **Draco WASM Decoder Hosting:** The proof probe loaded Three.js `v0.188.0` Draco/KTX2 decoders from `cdn.jsdelivr.net`. **Mitigation for Angular 20+ production app:** Copy `draco_wasm_wrapper.js` and `draco_decoder.wasm` directly into Angular's local `public/assets/draco/` bundle so offline/LAN 2-player matches and CI Playwright suites have **zero external CDN runtime dependency**.
4. **100% Original IP Guarantee:** Every mesh vertex, texture pixel, ship name (*Skydeck Monarch*, *Suncrest Ironclad*, *Reef Runner*, *Galehound*, *Skipjack*), and shader in R04 is 100% original Broadside Bay work. External web references were captured strictly read-only for technical and visual benchmarking; zero third-party models, textures, logos, or trademarks were copied or redistributed.
