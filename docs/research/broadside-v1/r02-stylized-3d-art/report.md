# R02 — Deep Web Research & Screenshots: Stylized 3D Ocean & Toy-Fleet Art (`broadside-v1`)

**Study ID:** `r02-stylized-3d-art` (Card R02 of 8 · Mandatory 2h+ Upfront Planning & Research Phase)  
**Edition:** `broadside-v1` · **Target Active Budget:** `15` minutes  
**Capture Date (UTC):** `2026-12-24T07:55:06Z` – `2026-12-24T08:05:00Z`  
**Engines Used:** Playwright Chromium headless (`1280×800`, `768×1024`, `360×800`, `deviceScaleFactor: 1`, `locale: en-US`, WebGL/WebGPU ANGLE SwiftShader) + **Blender 5.3.0** (`/Applications/Blender.app/Contents/MacOS/Blender`, Cycles CPU + AgX color management)  
**Interactive Visual Proof:** [`palette-and-mood.html`](palette-and-mood.html) (strict BEM + [`atmosphere-tokens.css`](atmosphere-tokens.css), verified across `1280px`, `768px`, and `360px` with `0` console errors, `18/18` images loaded, `0px` horizontal overflow, and `54/54` WCAG 2.2 AA passing contrast pairs)  
**Reproducible Probes & Raw Telemetry:** [`capture-art-probe.mjs`](capture-art-probe.mjs), [`capture-gallery-probe.mjs`](capture-gallery-probe.mjs), [`capture-pixar-and-stills.mjs`](capture-pixar-and-stills.mjs), [`blender-mood-probe.py`](blender-mood-probe.py), [`render-moodboard.mjs`](render-moodboard.mjs), [`art-telemetry.json`](art-telemetry.json), [`gallery-telemetry.json`](gallery-telemetry.json), [`pixar-and-stills-telemetry.json`](pixar-and-stills-telemetry.json), [`contrast-pairs.json`](contrast-pairs.json)

---

## 1. Executive Summary

Building on R01's competitive baseline (where 7 browser Battleship titles averaged `19.9/50` due to flat 2D grids, grim wartime grays, and ad takeovers), R02 investigated Super Bowl-commercial-grade stylized 3D ocean, pirate, cel-water, miniature diorama, and WebGPU shader art direction. We captured **12 distinct verified `HTTP 200` web art references** via Playwright, extracted pixel-level color/luminance/saturation telemetry from each artwork, and ran a **3-iteration Blender 5.3.0 Cycles AgX 3D lighting & silhouette probe** sculpting all 5 original Broadside Bay ships and our striped lighthouse harbor diorama across three playable atmospheres (**Sunlit Harbor Day**, **Golden-Hour Broadside**, and **Squall-Watch Storm**).

Four empirical art-direction laws emerged directly from measured pixel telemetry and Blender 5.3.0 visual tests:

1. **The Elevated Shadow-Floor Law (`P05 >= 15%` even in Storm):** Joyful miniature benchmarks (*Nintendo Link's Awakening* `P05 = 36.7%`, *Captain Toad* `P05 = 34.0%`, *Roystan Toon Water* `P05 = 49.4%`, *Townscaper* `P05 = 25.5%`) never crush shadows to `#000000` black. In contrast, Three.js's default `3°` sunset (`webgpu_sky.html`) collapses to `meanLum = 9.0%` and `P05 = 0.1%`, turning dark hulls invisible. Broadside Bay locks sun elevation to **`36°` (Day)**, **`24°` (Golden Hour)**, and **`32°` diffused sky break + 240W golden lighthouse beacon (Storm)**, empirically achieving `P05 = 46.1%` (Day), `27.8%` (Golden Hour), and `15.2%` (Storm).
2. **The Jewel-Lagoon Golden-Hour Rule (Prevent Olive Water):** Our Blender v1 Golden-Hour probe revealed that placing a warm peach-orange (`#FFBA69`) gradient across the entire reflection dome causes reflective turquoise water to shift muddy olive. Keeping the sky zenith deep sapphire-teal (`#165A8E` → `#52B8D8`) while confining warm honey-gold (`#FFD07A`) to the lowest 16% horizon band and key directional light (`#FFBA5A`) preserved vibrant jewel-turquoise seas (`coolOceanPct = 78.6%`) alongside warm gilded brass turrets and coral accents in Blender v2/v3.
3. **Toybox Clearcoat & Rounded-Bevel Silhouette Separation:** Modeled in Blender 5.3.0 with `0.06–0.08m` smooth bevels, `0.26–0.34` enamel roughness, `0.30–0.45` clearcoat sheen, and tapered nautical bows (upgraded from boxy blocks after v1 visual critique), all 5 original Broadside Bay ships (*Skydeck Monarch*, *Suncrest Ironclad*, *Reef Runner*, *Galehound*, *Skipjack*) assign distinct primary hull colors (sapphire navy, harbor teal, sunlit amber, sailcloth cream, signal coral) framed by crisp Wind Waker-inspired white waterline foam collars so every vessel reads cleanly at both `1280px` desktop and `360px` mobile.
4. **Unified 3D-to-HUD WCAG 2.2 AA Token Contract (`54 / 54` Passing):** [`atmosphere-tokens.css`](atmosphere-tokens.css) unifies Three.js WebGPU ocean/sky shader uniforms with Angular BEM UI tokens across all three atmospheres, verified programmatically via `.agents/skills/extracting-design-systems/scripts/check_contrast.py` (`54 passed, 0 failed`; body/badge text `5.58:1 – 17.29:1`; borders/focus rings `4.04:1 – 12.07:1`) and paired with 5 colorblind-safe geometric tactical markers.

---

## 2. Verified Source Inventory & Capture Conditions

All 12 captured web references below returned `HTTP 200` with zero CAPTCHA/anti-bot bypasses. Every screenshot in [`screenshots/`](screenshots/) was visually inspected after capture.

| # | Reference / Technical Benchmark | Art Pillar | Verified Source URL | Capture UTC | Viewport & Conditions |
| --- | --- | --- | --- | --- | --- |
| 1 | **Sea of Thieves — Official Storefront Hero** | Pirate Ocean | https://www.seaofthieves.com/ | `07:58:41Z` | `1280×800`; optional Microsoft cookie banner rejected cleanly; documents wave sun-glint & visible `REDUCE MOTION` button. |
| 2 | **Sea of Thieves — Steam Media Gallery** | Pirate Ocean | https://store.steampowered.com/app/1172620/Sea_of_Thieves_2026_Edition/ | `07:55:12Z` & `07:58:49Z` | `1280×800`; official Rare painterly swell + twilight horizon showcase (`Very Positive`, 148,615 reviews). |
| 3 | **Roystan — Unity Toon Water Shader** | Wind Waker Cel-Water | https://roystan.net/articles/toon-water/ | `07:55:16Z` | `1280×800` scrolled `220px`; canonical depth-buffer shoreline foam, stepped wave ripples & red/white toy float contrast. |
| 4 | **Catlike Coding — Gerstner Waves** | Wind Waker Cel-Water | https://catlikecoding.com/unity/tutorials/flow/waves/ | `07:55:20Z` & `07:59:08Z` | `1280×800`; mathematical trochoidal crest-pinching & vertex normal derivation for smooth rolling waves. |
| 5 | **Catlike Coding — Looking Through Water** | Wind Waker Cel-Water | https://catlikecoding.com/unity/tutorials/flow/looking-through-water/ | `07:55:24Z` | `1280×800`; exponential depth fog & underwater color absorption from bright turquoise shallows to deep sapphire. |
| 6 | **Nintendo — Zelda: Link's Awakening** | Nintendo Toy Diorama | https://www.nintendo.com/us/store/products/the-legend-of-zelda-links-awakening-switch/ | `07:55:28Z` | `1280×800`; miniature plastic clearcoat sheen, beveled toy proportions, warm studio key light & tilt-shift DoF framing. |
| 7 | **Nintendo — Captain Toad: Treasure Tracker** | Nintendo Toy Diorama | https://www.nintendo.com/us/store/products/captain-toad-treasure-tracker-switch/ | `07:55:33Z` | `1280×800`; chunky cube-diorama silhouette clarity and warm gold/coral focal beacons for ages 7–14. |
| 8 | **Townscaper — Coastal Diorama** | Tabletop Diorama | https://store.steampowered.com/app/1291340/Townscaper/ | `07:55:41Z` & `07:58:53Z` | `1280×800`; serene turquoise coastal water staging painted coral/amber/cream miniature architecture (`Overwhelmingly Positive`). |
| 9 | **Dorfromantik — Hex-Tile Tabletop Diorama** | Tabletop Diorama | https://store.steampowered.com/app/1455840/Dorfromantik/ | `08:00:46Z` | `1280×800` scrolled cleanly to `#game_highlights`; elevated `32°–38°` tabletop grid perspective and warm sunlit readability. |
| 10 | **Cat Quest III — Pirate Archipelago** | Tabletop & Toy-Fleet | https://store.steampowered.com/app/2305840/Cat_Quest_III/ | `08:00:52Z` | `1280×800`; kid-joyful, non-grim pirate adventure palette balancing vibrant azure/turquoise waters with golden parchment warmth. |
| 11 | **Three.js WebGPU — Backdrop Water** | WebGPU Live Shader | https://threejs.org/examples/webgpu_backdrop_water.html | `07:55:53Z` & `07:55:58Z` | `1280×800` & `360×800`; live TSL depth refraction & caustics rendered cleanly (`0` console errors, SwiftShader fallback). |
| 12 | **Three.js WebGPU — Caustics & Sky** | WebGPU Live Shader | https://threejs.org/examples/webgpu_caustics.html & https://threejs.org/examples/webgpu_sky.html | `07:56:03Z` – `07:59:12Z` | `1280×800` & `360×800`; real-time specular caustics (`0` errors) + Rayleigh/Mie sky verifying low-sun dark-horizon crush (`3°` elev). |

*Gate-Compliance Note:* Pixar RenderMan's public documentation URL (`https://renderman.pixar.com/resources/RenderMan26/stylizedLooks.html`) returned `HTTP 403` to headless Playwright (`capture-pixar-and-stills.mjs`), and `/stylized-looks` & `/features` returned `HTTP 404`; per strict research integrity rules, our probes respected the `403` cleanly without any bypass and synthesized Pixar's published Stylized Looks principles (controllable artistic key angles, soft wrap fill, shape-driven rim separation) directly in our Blender 5.3.0 probes.

---

## 3. Quantitative Pixel-Palette Telemetry (Benchmarks vs. Broadside Bay Blender 5.3.0 Proofs)

Measured directly from rendered PNG buffers via `<canvas>` HSV/luminance quantization (`capture-art-probe.mjs`, `capture-gallery-probe.mjs`, `capture-pixar-and-stills.mjs`):

| Artwork / Render (Pure Art Crop or Full 3D Render) | Mean Sat (%) | Mean Lum (%) | Shadow Floor `P05` (%) | Highlight `P95` (%) | Warm Accent (%) | Cool Ocean (%) | Visual Readability Diagnosis |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| **Roystan Toon Water** *(art crop)* | `44.8%` | `71.6%` | **`49.4%`** | `94.5%` | `56.0%` | `32.5%` | Crisp Wind Waker foam & high-contrast coral float on bright lagoon |
| **Nintendo Link's Awakening** *(art crop)* | `42.9%` | `67.9%` | **`36.7%`** | `97.3%` | `11.4%` | `43.7%` | Glossy toybox bevels, sunlit pastels, zero crushed blacks |
| **Nintendo Captain Toad** *(art crop)* | `40.5%` | `67.5%` | **`34.0%`** | `92.8%` | `42.8%` | `26.7%` | Chunky gold/coral beacons pop effortlessly for kids |
| **Townscaper Coastal Still** *(art crop)* | `29.9%` | `58.6%` | **`25.5%`** | `80.9%` | `1.9%` | `60.2%` | Serene turquoise stage lets painted miniature rooftops sing |
| **Cat Quest III Archipelago** *(gallery)* | `49.7%` | `38.2%` | — | — | — | — | Joyful saturated pirate blue + warm gold parchment balance |
| **Dorfromantik Diorama** *(gallery)* | `38.9%` | `34.2%` | — | — | — | — | Elevated 35° tabletop readability & soft contact AO |
| **Sea of Thieves Swell** *(art crop)* | `31.8%` | `30.2%` | `5.5%` | `56.9%` | `16.6%` | `16.2%` | Cinematic twilight drama; too moody as default kid board |
| **Three.js WebGPU Backdrop Water** *(1280)* | `73.8%` | `54.2%` | `40.3%` | `88.8%` | `0.2%` | `93.4%` | Vibrant TSL turquoise depth & caustics; needs warm focal accents |
| **Three.js WebGPU Sky (`3°` default)** *(1280)* | `64.6%` | **`9.0%`** | **`0.1%`** | `39.3%` | `15.2%` | `2.7%` | **Anti-pattern:** default 3° sunset crushes playable ocean to black |
| **Broadside Bay — Sunlit Harbor Day** *(Blender v3)* | **`47.2%`** | **`61.2%`** | **`46.1%`** | `73.3%` | `2.8%` | `90.8%` | **Target locked:** matches Nintendo/Roystan brightness & toybox pop |
| **Broadside Bay — Golden-Hour** *(Blender v3)* | **`64.4%`** | **`43.9%`** | **`27.8%`** | `63.6%` | `6.7%` | `78.6%` | **Target locked:** gilded brass & warm glow on jewel sapphire sea |
| **Broadside Bay — Squall Storm** *(Blender v3)* | **`86.9%`** | **`26.9%`** | **`15.2%`** | `52.9%` | `3.1%` | `90.4%` | **Target locked:** dramatic dark sea with glowing beacons & readable hulls |
| **Broadside Bay — 5-Ship Lineup** *(Blender v3)* | **`48.9%`** | **`62.2%`** | **`42.0%`** | `72.9%` | `5.0%` | `89.5%` | **Target locked:** all 5 distinct silhouettes crisp on sunlit lagoon |

---

## 4. Evaluated Art-Direction & Rendering Approaches

We formally evaluated competing design and technical approaches across three core visual decisions before locking Broadside Bay's `broadside-v1` specification:

### 4.1 Ocean Shading Pipeline (Three.js `WebGPURenderer` TSL + WebGL2 Fallback)

| Criterion | Approach A: Photorealistic FFT / Realistic Reflections *(default Three.js `webgpu_ocean`)* | Approach B: Pure Unlit 2D Cel Flats *(classic GameCube Wind Waker)* | **Approach C (Selected): Hybrid Stylized TSL Gerstner + Depth-Graded Sapphire/Turquoise + Organic Voronoi Caustics + Stepped Intersection Foam** |
| --- | --- | --- | --- |
| Silhouette Contrast for Kids (7–14) | Poor at low sun angles (`9%` lum crush); noisy specular reflections hide grid lines | High contrast, but lacks 3D specular richness & Super Bowl commercial polish | **Optimal** — calm shallow-to-deep color ramp keeps hulls & 10×10 grid razor clear while coat/Fresnel glint feels cinema-grade |
| Performance (`60 fps` Desktop / `30–60 fps` Mobile) | Heavy FFT textures & planar reflection passes tax mobile GPUs | Trivial GPU cost | **60 fps (`<=16.7ms`)** — 3–4 analytic Gerstner waves + procedural warped Voronoi caustics + depth/radial foam run single-pass in TSL (auto-compiling to WGSL & WebGL2 GLSL) |
| Golden-Hour & Storm Flexibility | Realistic sky dome turns turquoise water olive/brown at sunset | Static flat colors feel lifeless during broadside volleys | **Unified Uniform Driven** — swapping 8 CSS/TSL tokens smoothly transitions Day, Golden Hour, and Storm without muddy water |

**Decision:** Adopt **Approach C**. Implement a 6-layer TSL node shader (Sky Zenith/Horizon → Deep Sapphire `#0A568C` → Mid Harbor Teal `#0D7C8D` → Shallow Lagoon `#16C2C2` → Noise-Warped Voronoi Caustics → Stepped Wind Waker Shoreline & Hull Foam Collars) driven directly by the active atmosphere token set.

### 4.2 Miniature Toy-Fleet Sculpting & Material Lighting Pipeline (Blender 5.3.0 → GLB)

| Criterion | Approach A: Weathered Military Realistic PBR *(grey steel, gritty rust, sharp 90° edges)* | Approach B: Flat Low-Poly Unshaded Blocks *(faceting without bevels or clearcoat)* | **Approach C (Selected): Nintendo/Pixar Toybox-Cinema Sculpted PBR (`0.06–0.08m` Bevels, Tapered Bows, `0.26–0.34` Roughness, `0.30–0.45` Clearcoat, Baked Contact AO)** |
| --- | --- | --- | --- |
| Kid Delight & Family Warmth | Feels grim & militaristic (exact flaw observed in Poki *Battleship War*) | Reads like programmer placeholder geometry (confirmed in our Blender v1 critique) | **10x Super Bowl Commercial** — feels like a lovingly crafted collectible wooden/enamel tabletop toy armada |
| `360px` Mobile Readability | Gray ships disappear into blue-gray waves | Identical rectangular prisms blur ship classes together | **Instant Class Recognition** — tapered bows + 5 distinct hull colors + tall vertical landmarks (flight deck island, twin turrets, glowing sub dome, tall sail pennant, compact coral skiff) |
| GLB Budget & Web Runtime | High-res 4K grunge textures bloat download | Tiny but ugly | **Lean & Fast** — procedural/vertex-colored stylized PBR + lightweight AO bakes keep all 5 ships well under web-friendly triangle & KB budgets |

**Decision:** Adopt **Approach C**. Every ship model exported from Blender 5.3.0 must enforce smooth rounded bevels, tapered bows/sterns, enamel clearcoat response, warm metallic brass hardware (`#EAB84B`, metallic `0.84`, roughness `0.22`), and high-contrast waterline foam collars.

### 4.3 Multi-Atmosphere & Accessibility Token Architecture

| Criterion | Approach A: Fixed Single Dark Theme *(hardcoded hex inside shaders & CSS)* | Approach B: Independent 3D Lighting & Separate UI Palette | **Approach C (Selected): Single-Source Atmosphere Tokens (`atmosphere-tokens.css`) Driving Both Angular BEM HUD & Three.js Uniforms + Dual-Encoded Battle Signals** |
| --- | --- | --- | --- |
| Visual Cohesion | Rigid — cannot celebrate Day / Golden Hour / Storm variety | Jarring clash between warm 3D sunset and cold UI panels | **Seamless Cinema Cohesion** — switching `data-theme` (`day` / `golden-hour` / `storm`) updates logo variant, HUD surfaces, ocean uniforms, and lighthouse beacon energy in lockstep |
| WCAG 2.2 AA & Colorblind Safety | Often fails contrast on dark glassmorphism cards | Risks ad-hoc unverified colors | **100% Machine-Verified** — `check_contrast.py` enforces `54/54` pairs `>= 4.5:1` text / `>= 3.0:1` UI, paired with non-color geometric icons & diagonal hatching |

**Decision:** Adopt **Approach C**. Promote `atmosphere-tokens.css` directly into downstream `docs/mocks/assets/tokens.css` and `docs/design-system/tokens/tokens.css` (zero Tailwind or utility CSS frameworks).

---

## 5. Broadside Bay Signature Visual Identity Specification

### 5.1 Three Calibrated Atmosphere Modes (3D + HUD Token Contract)

Every lighting & UI value below has been visually proven in Blender 5.3.0 ([`blender-mood-probe.py`](blender-mood-probe.py)) and verified to pass `54/54` WCAG 2.2 AA pairs via `check_contrast.py`:

| Token / Parameter | **1. Sunlit Harbor Day** (`day` · Default) | **2. Golden-Hour Broadside** (`golden-hour`) | **3. Squall-Watch Storm** (`storm`) |
| --- | --- | --- | --- |
| **Sun Elevation / Key Color** | `36°` · `#FFF7E4` (4.6 energy) | `24°` · `#FFBA5A` (5.8 energy) | `32°` break · `#CBEAFF` (3.2 energy) |
| **Studio Fill Bounce / Beacon** | `#6FE8EE` (95W) · Beacon `40W` | `#38D6D4` (110W) · Beacon `120W` | `#38E4DE` (125W) · Beacon **`240W`** |
| **Sky Zenith → Horizon** | `#1E88D8` → `#A8F0F7` | `#165A8E` → `#52B8D8` → `#FFD07A` | `#0E2640` → `#4C829E` |
| **Ocean Deep → Mid → Lagoon** | `#0A568C` → `#0D7C8D` → `#16C2C2` | `#0A4A7C` → `#0D6C8A` → `#12A8B2` | `#092948` → `#0E4D70` → `#13718A` |
| **Caustics & Shoreline Foam** | `#9CF8F8` / `#F4FEFF` | `#FFE69C` / `#FFF6DC` | `#7CF0F0` / `#EBFCFF` |
| **HUD Canvas / Surface / Ink** | `#EFF6FA` / `#FFFFFF` / `#0E2439` (`15.79:1`) | `#101E2E` / `#172A40` / `#FFF6E6` (`13.58:1`) | `#081421` / `#0E2034` / `#F0F8FF` (`15.36:1`) |
| **Brand CTA / Coral / Brass** | `#0B6E7D` (`5.93:1`) / `#BF361F` (`5.58:1`) / `#FFCF6E` (`9.94:1`) | `#23D3CF` (`9.63:1`) / `#FF7A5C` (`7.22:1`) / `#FFD166` (`10.05:1`) | `#4CE3DF` (`11.92:1`) / `#FF8568` (`8.01:1`) / `#FFD875` (`12.39:1`) |
| **Focus Ring Ratio on Surface** | `#0A568C` (`7.71:1`, min `3.0:1`) | `#FFD166` (`10.10:1`, min `3.0:1`) | `#5CF2EE` (`12.07:1`, min `3.0:1`) |

### 5.2 Original 5-Ship Toy-Armada Fleet Silhouette & Material Spec

Proven in [`screenshots/blender-fleet-silhouette-lineup.png`](screenshots/blender-fleet-silhouette-lineup.png):

| # | Original Ship Name | Tactical Cells | Primary Silhouette Landmark | Material Palette & PBR Spec |
| --- | --- | :---: | --- | --- |
| 1 | **Skydeck Monarch** | `5` | Broad flat slate flight deck, brass runway dashes, offset coral-capped island, 2 mini coral/amber jets | Navy `#153A63`, Cream `#FFF6E6`, Slate `#294666`, Brass `#EAB84B`, Coral `#E8553A` · Rough `0.30` · Coat `0.38` |
| 2 | **Suncrest Ironclad** | `4` | Stout tapered teal cruiser, teak deck, dual rounded cream/brass turrets fore & aft, striped coral funnel | Teal `#0D8799`, Teak `#CC8E55`, Cream `#FFF6E6`, Brass `#EAB84B`, Coral `#E8553A` · Rough `0.28` · Coat `0.40` |
| 3 | **Reef Runner** | `3` | Buoyant sunlit golden-amber teardrop hull, coral sail, glowing warm lantern dome, brass periscope & dive planes | Amber `#F4A636`, Coral `#E8553A`, Glow `#FFD166`, Brass `#EAB84B` · Rough `0.26` · Coat `0.45` |
| 4 | **Galehound** | `3` | Sleek sailcloth-cream hull over navy keel, tall vertical brass mast with cream sail & billowing coral pennant | Cream `#FFF6E6`, Navy `#153A63`, Teal `#0D8799`, Brass `#EAB84B`, Coral `#E8553A` · Rough `0.34` · Coat `0.30` |
| 5 | **Skipjack** | `2` | Compact playful coral harbor skiff, cream bridge cabin with navy roof, amber life-ring, brass bow launcher | Coral `#E8553A`, Cream `#FFF6E6`, Navy `#153A63`, Amber `#F4A636`, Brass `#EAB84B` · Rough `0.26` · Coat `0.44` |

**Harbor Island Framing Anchor:** Red-and-cream striped lighthouse (`#FFF6E6` + `#E8553A`, matching [`docs/assets/logo-light.svg`](../../../assets/logo-light.svg) and [`logo-dark.svg`](../../../assets/logo-dark.svg)), warm golden lantern (`#FFD166`), terraced sandstone cliff (`#8C7868`), sunlit sandbar (`#F2D49C`), emerald palms (`#2CA36E`), teak harbor pier (`#CC8E55`), and bobbing coral channel buoys framing the 10×10 battle grid without encroaching on interactive cells.

### 5.3 Colorblind-Safe Dual-Encoded Tactical Signals

Zero gameplay meaning relies on hue alone (live proof inside [`palette-and-mood.html`](palette-and-mood.html)):
- **Hit:** Coral/amber 5-point **Starburst + Diamond Reticle** (`6.40:1` Day / `8.79:1` Golden / `9.31:1` Storm) + animated ember flame plume.
- **Miss:** Harbor-teal **Concentric Ripple Rings + Hollow Buoy** (`7.54:1` Day / `11.51:1` Golden / `11.73:1` Storm) + white foam ring.
- **Sunk Vessel:** Deep navy/gold **Crossed Anchor + Full Sculpted Hull Reveal** (`13.51:1` Day / `12.59:1` Golden / `13.27:1` Storm).
- **Valid Placement:** Emerald **Bold Checkmark + Clean Glow Outline** (`6.61:1` Day / `10.27:1` Golden / `11.01:1` Storm).
- **Invalid Placement:** Coral **45° Diagonal Warning Hatch + Bold Cross (`×`)** (`6.09:1` Day / `8.79:1` Golden / `9.31:1` Storm).

### 5.4 Mapping to Canonical Review Shots A–E

- **Review Shot A (Hero Harbor Title Diorama — `1280px` & `360px`):** Opens directly into the sunlit turquoise harbor diorama (`36°` Day default, atmosphere switchable to Golden Hour / Storm) with all 5 sculpted vessels cruising smoothly past the striped lighthouse; on `360px` mobile, the 3D diorama rises cleanly above the title CTA with `0px` overflow.
- **Review Shot B (3D Ship Placement Deck):** Glowing subtle cyan-cream `10×10` water grid (`#D2FCFA`) anchored cleanly above Gerstner wave troughs (`0.16m` hover plane) with colorblind-safe checkmark vs. diagonal hatch invalid snapping and crisp foam collars around placed hulls.
- **Review Shot C (Live Broadside Volley):** High-contrast warm brass muzzle flash (`#FFD166`), bright amber ballistic cannonball trail cutting cleanly across sapphire-turquoise water, crisp white-and-cyan sparkling miss splash plume, coral/gold comic hit starburst, and tilted-keel sinking reveal under `< 1s` fire-to-splash rhythm (`< 100ms` local anticipation).
- **Review Shot D (Victory Fireworks, Captain Avatars & Safe Quick-Chat Emotes):** Golden-hour / twilight lighthouse beam sweep with warm coral, gold, and turquoise starburst fireworks framed cleanly against `#0A4A7C` sapphire sky, paired with warm cream/brass comic emote speech bubbles (`>= 9.9:1` contrast).
- **Review Shot E (Responsive `360px` / `768px` / `1280px` Battle HUD & 2P Room Lobby):** Token-driven BEM surfaces (`atmosphere-tokens.css`, zero Tailwind), `>= 44×44px` touch controls, visible `Reduce Motion` and `Mute (M)` switches, and 100% synchronized ARIA grid labels.

---

## 6. Visual Hill-Climb Log Within R02 (Real Measured Improvements)

1. **Blender Diorama Probe v1 → v2 → v3 (`blender-mood-probe.py`):**
   - *v1 Critique:* Lighthouse roof cropped at top edge; sine-crest foam produced blurry oval clouds; warm `#FFBA69` full-sky reflection muddied Golden-Hour turquoise into olive; rectangular hulls lacked nautical prow taper; fleet lineup clipped *Skydeck Monarch* and *Skipjack*.
   - *v2 Fix:* Added custom `bmesh` tapered nautical hulls, Voronoi-warped caustics + stepped Wind Waker shoreline foam rings, sapphire-zenith Golden-Hour sky ramp (`#165A8E` → `#52B8D8` → `#FFD07A`), wider `32mm` elevated framing capturing full lighthouse lantern, and a spacious two-tier 5-ship lineup.
   - *v3 Polish:* Expanded ocean grid to `140×140` with smooth horizon distance wave attenuation (`atten`), eliminating far-edge triangular wave horizon silhouettes across all three atmospheres.
2. **Interactive Visual Proof Verification (`palette-and-mood.html` + `render-moodboard.mjs`):**
   - Visual inspection of initial `moodboard-mobile-360.png` caught the topbar `R02 · ART & MOOD PROOF` pill clipping at `360px` width and pushing the 3D diorama below the fold. Wrapping `.brand`, compacting mobile switcher pills (`>= 44px` height), and reordering `.hero__stage` above the copy on `< 720px` delivered a magazine-clean mobile showcase verified at `0px` horizontal overflow and `0` console errors across `1280px`, `768px`, and `360px`.

---

## 7. Known Limits, Capture Caveats & Original IP Guarantee

1. **Headless Software Rasterizer vs. Hardware WebGPU:** Three.js `webgpu_backdrop_water.html`, `webgpu_caustics.html`, and `webgpu_sky.html` executed under Playwright ANGLE SwiftShader CPU fallback (`11–19 FPS` at `1280×800`, `0` console errors). Real-time `60 fps` (`<= 16.7ms`) TSL ocean/Gerstner frame-time profiling and mobile tier scaling will be benchmarked directly in Card R03 (`WebGPU/TSL Ocean & VFX`).
2. **Third-Party Gate Respected:** Pixar RenderMan's `stylizedLooks.html` returned `HTTP 403` to headless automation and was cleanly skipped without attempting any bypass; all 12 cited web screenshots in [`screenshots/`](screenshots/) returned verified `HTTP 200`.
3. **Blender Prototype vs. Runtime GLB Assets:** `blender-mood-probe.py` validates silhouettes, lighting, materials, and atmosphere tokens via Cycles AgX renders. Final production manifold `.glb` models with baked AO, clean UVs, and optimized triangle budgets will be authored in Blender 5.3.0 during the 3D asset & 50-iteration hill-climb slices.
4. **100% Original Broadside Bay IP:** Every external web capture in [`screenshots/`](screenshots/) is strictly read-only competitive/art-direction research evidence. Zero third-party meshes, textures, shaders, trademarks, or logos are copied or redistributed; all Broadside Bay ship designs, lighthouse island geometry, brand SVGs, atmosphere tokens, and Blender 5.3.0 renders are 100% original.
