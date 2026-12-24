# R01 — Deep Web Research & Screenshots: Competing Naval Games (`broadside-v1`)

**Study ID:** `r01-naval-competitors` (Card R01 of 8 · Mandatory 2h+ Upfront Planning & Research Phase)  
**Edition:** `broadside-v1` · **Target Active Budget:** `15` minutes  
**Capture Date (UTC):** `2026-12-24T07:35:28Z` – `2026-12-24T07:43:14Z`  
**Browser Engine:** Playwright Chromium headless (`1280×800` desktop & `360×800` mobile portrait, `deviceScaleFactor: 1`, `locale: en-US`, WebGL/WebGPU ANGLE SwiftShader enabled)  
**Interactive Comparison Board:** [`comparison.html`](comparison.html) (verified across `1280px`, `768px`, and `360px` with 0 console errors and 0px horizontal overflow)  
**Raw Telemetry & Reproducible Probes:** [`capture-probe.mjs`](capture-probe.mjs), [`interactive-probe.mjs`](interactive-probe.mjs), [`live-board-probe.mjs`](live-board-probe.mjs), [`render-board.mjs`](render-board.mjs), [`measurements.json`](measurements.json), [`interactive-measurements.json`](interactive-measurements.json), [`live-board-measurements.json`](live-board-measurements.json)

---

## 1. Executive Summary

We conducted live Playwright desktop (`1280×800`) and mobile (`360×800`) visual captures, DOM/accessibility audits, and interactive gameplay probes across **8 competing Battleship-inspired / naval battle games** (spanning standalone browser Battleship games, Poki/CrazyGames web portals, and Steam's official digital *Hasbro's BATTLESHIP*) plus **3 visual craft & ocean-rendering benchmarks** (*Sea of Thieves* official storefront, Three.js official WebGPU Ocean, and Three.js official WebGL Ocean).

The market gap is startlingly wide:

- **Low Market Craft Bar:** Across all **8 competing naval games**, the mean 5-dimension rubric score is only **`21.4 / 50`** (and **`19.9 / 50`** across the 7 free browser-playable naval titles). Not a single browser-native Battleship game combines genuine 3D ocean craft, kid-friendly toy-fleet silhouettes, zero ad intrusion, clean portrait mobile ergonomics, and accessible controls.
- **Zero Accessible Grids (`0 / 8`):** None of the 8 competing naval games exposes a semantic `role="grid"` / `role="gridcell"` tactical board. On mobile (`360px`), **63%–85%** of visible interactive controls on PaperGames.io, BattleshipOnline.org, CrazyGames, and Steam fall below WCAG's `44×44px` touch target guidance (and PaperGames.io live battle cells measure `35×35px` with zero `A–J` / `1–10` axis labels).
- **Severe Ad & Mobile Hostility:** Live in-match captures caught **PaperGames.io** rendering **3 simultaneous ads** (left skyscraper, bottom banner, and a floating auto-playing video ad physically overlapping rows 9–10 of the `360px` mobile game board), **BattleshipOnline.org** displaying two massive ads around a black `"Please rotate your device"` wall on portrait phones, **CrazyGames** overflowing **`227–245px` horizontally** on `360px` with colliding loading/signup dialogs, and **Poki** stacking cookie + feedback popups over 100% of the mobile canvas while letterboxing desktop play.
- **Proven WebGPU + WebGL2 Path:** Three.js's official `webgpu_ocean.html` rendered cleanly in headless Chromium (`0` console errors, `0px` overflow, `14 FPS` desktop / `38 FPS` mobile even under CPU SwiftShader software rasterization), proving `WebGPURenderer` with automatic WebGL2 fallback is viable across user GPUs and automated Playwright CI — while exposing a critical lighting lesson: default `2°` sunset angles crush foreground ocean visibility into near-black, whereas Broadside Bay's `28°–38°` golden-hour turquoise palette preserves both cinematic shimmer and instant kid readability.

---

## 2. Verified Source Inventory & Capture Conditions

All 11 targets returned `HTTP 200` with zero CAPTCHA/anti-bot bypass attempts. Every screenshot in [`screenshots/`](screenshots/) was visually inspected after capture.

| # | Target / Benchmark | Category | Verified Source URL | Capture UTC (`1280px` / `360px`) | Capture Conditions & Live States |
| --- | --- | --- | --- | --- | --- |
| 1 | **PaperGames.io — Battleship** | Web Battleship | https://papergames.io/en/battleship | `07:35:39Z` / `07:35:43Z` (lobby); `07:43:02Z` / `07:43:10Z` (live match) | Lobby + active bot match (`papergames.io/en/r/F0wL5x3rL` & `HS4TBeQuI`), guest nickname flow (`CaptainCoral`). |
| 2 | **CardGames.io — Sea Battle** | Web Battleship | https://cardgames.io/seabattle/ | `07:35:28Z` / `07:35:35Z` (placement); `07:42:21Z` / `07:42:55Z` (live battle) | Placement + post-Ready battle after dismissing stacked Cookie + "Play with sounds?" modals. |
| 3 | **BattleshipOnline.org** | Web Battleship | https://www.battleshiponline.org/ | `07:35:46Z` / `07:35:50Z` | Direct landing capture (`1280×800` & `360×800`); mobile blocked by `"Please rotate your device"`. |
| 4 | **Poki — Battleships Armada** | Web Portal | https://poki.com/en/g/battleships-armada | `07:40:11Z` / `07:40:15Z` | Portal title screen inside iframe (`EASY / NORMAL / HARD`) + observed Privacy Center / feedback popups. |
| 5 | **Poki — Battleship War** | Web Portal | https://poki.com/en/g/battleship-war | `07:35:54Z` / `07:35:59Z` | Portal wrapper + Codethislab game iframe + Privacy Center overlay measurement. |
| 6 | **CrazyGames — Battleship** | Web Portal | https://www.crazygames.com/game/battleship | `07:36:03Z` / `07:36:08Z` | Portal wrapper + Battleship War play screen + mobile `360px` layout telemetry. |
| 7 | **CrazyGames — Ships 3D** | Web Portal (3D) | https://www.crazygames.com/game/ships-3d | `07:36:12Z` / `07:36:17Z` | 3D naval portal wrapper + loading/signup modal collision observed on `360px` mobile. |
| 8 | **Steam — Hasbro's BATTLESHIP** | Commercial Storefront | https://store.steampowered.com/app/893050/Hasbros_BATTLESHIP/ | `07:36:22Z` / `07:36:26Z` | Official Marmalade Game Studio digital Battleship storefront (`Very Positive`, 83% of 857 reviews, `CDN$ 2.47` sale). |
| 9 | **Sea of Thieves Official** | Visual Craft Benchmark | https://www.seaofthieves.com/ | `07:36:29Z` / `07:36:34Z` (raw); `07:40:29Z` / `07:40:32Z` (clean hero) | Clean hero after rejecting Microsoft optional cookie banner; documents stylized wave light & visible `REDUCE MOTION` toggle. |
| 10 | **Three.js — WebGPU Ocean** | WebGPU Tech Benchmark | https://threejs.org/examples/webgpu_ocean.html | `07:36:47Z` / `07:36:52Z` | Official Three.js `WebGPURenderer` ocean shader rendered live in Playwright Chromium (`0` console errors). |
| 11 | **Three.js — WebGL Ocean** | WebGL2 Fallback Benchmark | https://threejs.org/examples/webgl_shaders_ocean.html | `07:36:38Z` / `07:36:43Z` | Official Three.js WebGL ocean shader confirming automatic fallback parity and fast load (`404–479ms`). |

Supplemental lobby UX & kid-safety reference consulted during research:
- Playroom Multiplayer Join/QR Lobby UX Guidelines: https://docs.joinplayroom.com/ (6-character sanitized room codes excluding lookalikes `0/O/1/I/L`, split-box auto-advance, QR/link join, kid-safe visual avatars).

---

## 3. Quantitative Telemetry & Accessibility Audit

Measured programmatically via [`capture-probe.mjs`](capture-probe.mjs) and [`live-board-probe.mjs`](live-board-probe.mjs) on `2026-12-24 UTC`:

| Target | Load `1280` / `360` (ms) | Overflow `1280` / `360` (px) | Touch Targets `<44px` at `360px` | Detected Ad/Promo Area (`1280`) | Game Canvas/Iframe Share (`1280`) | Console Errors (`1280`/`360`) | ARIA Grid / Live / Skip |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| **PaperGames.io (Lobby → Live)** | `718` / `683` (`7,686ms` to live board) | `0` / `0` | `85.2%` (`35×35px` live cells) | `3` live ads + mobile video overlay | DOM grid (217 cells, `0` canvas) | `5` / `5` | No / No / No |
| **CardGames.io — Sea Battle** | `3,080` / `936` | `0` / `0` | `25.0%` (`min 24px`) | Right rail video ad + stacked modals | DOM grid (`0` canvas) | `0` / `0` | No / Yes / No |
| **BattleshipOnline.org** | `1,676` / `2,499` | `0` / `0` (blocked portrait) | `81.3%` (`min 16px`) | `66.4%` (`1280`) / ~80% (`360`) | `37.2%` iframe (`0%` playable `360`) | `0` / `0` | No / No / No |
| **Poki — Battleships Armada** | `~2,000` | `0` / `0` | Privacy + feedback popup lock | Portal grid + 2 stacked popups | Narrow portrait strip (~33% of iframe) | — | No / No / No |
| **Poki — Battleship War** | `2,072` / `1,016` | `0` / `0` | `22.6%` (blocked by 65% popup) | 133 portal images + Privacy modal | `38.4%` iframe (`1280`) | `4` / `4` | No / No / No |
| **CrazyGames — Battleship** | `711` / `1,287` | `0` / **`227px`** | `81.5%` (`min 36px`) | `44.4%` (`1280`) | `37.3%` iframe (`1280`) | `4` / `3` | No / Yes / No |
| **CrazyGames — Ships 3D** | `3,134` / `2,850` | `0` / **`245px`** | `81.5%` (`min 36px`) | `44.4%` + colliding signup overlay | `37.3%` iframe (`1280`) | `4` / `3` | No / Yes / No |
| **Steam — Hasbro's BATTLESHIP** | `1,311` / `880` | `0` / `0` | `63.3%` (`min 12px`) | `17.0%` / `46.7%` storefront chrome | `33.2%` trailer canvas (`1280`) | `0` / `0` | No / Yes / No |
| **Sea of Thieves Official** | `1,606` / `1,443` | `0` / `0` | `90.0%` (nav links) | `0%` (47% cookie banner pre-reject) | Full-bleed video hero | `63` / `54` | No / Yes / **Yes** |
| **Three.js WebGPU Ocean** | `398` / `275` | `0` / `0` | `96.0%` (debug GUI `12px`) | `0%` | **`100%`** (`14 FPS` / `38 FPS` CPU) | **`0` / `0`** | No / No / No |
| **Three.js WebGL Ocean** | `479` / `404` | `0` / `0` | `100%` (debug GUI `15px`) | `0%` | **`100%`** (`16 FPS` / `33 FPS` CPU) | **`0` / `0`** | No / No / No |

---

## 4. Weighted 5-Dimension Competitor Scorecard

Each title is scored `1–10` across five equally weighted craft dimensions (**Total out of 50**):
1. **Visual Appeal (1–10):** Palette joy, art cohesion, lighting quality, ad-free immersion.
2. **3D Depth (1–10):** Real-time 3D silhouettes, ocean shading/motion, diorama framing, kinetic VFX depth.
3. **Turn Snappiness (1–10):** Landing-to-first-shot speed, absence of modal friction, fire-to-result feedback energy.
4. **Kid Readability (1–10):** Instant ship silhouette & coordinate recognition for ages 7–14, colorblind safety, kid-safe social affordances.
5. **Mobile Ergonomics (1–10):** `360px` portrait playability, `0px` horizontal overflow, `>=44px` thumb targets, non-overlapping dual-board/HUD ergonomics.

| Title / Benchmark | Category | Visual Appeal | 3D Depth | Turn Snappiness | Kid Readability | Mobile Ergonomics | Total / 50 |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| **Steam — Hasbro's BATTLESHIP** | Commercial Storefront | 7 | 7 | 6 | 7 | 5 | **32 / 50** |
| **Poki — Battleships Armada** | Web Portal | 6 | 4 | 6 | 7 | 3 | **26 / 50** |
| **CrazyGames — Ships 3D** | Web Portal (3D) | 5 | 7 | 6 | 5 | 1 | **24 / 50** |
| **PaperGames.io — Battleship** | Web Battleship | 4 | 1 | 7 | 6 | 4 | **22 / 50** |
| **CardGames.io — Sea Battle** | Web Battleship | 3 | 1 | 6 | 6 | 5 | **21 / 50** |
| **Poki — Battleship War** | Web Portal | 4 | 3 | 5 | 4 | 3 | **19 / 50** |
| **CrazyGames — Battleship** | Web Portal | 4 | 3 | 4 | 4 | 2 | **17 / 50** |
| **BattleshipOnline.org** | Web Battleship | 2 | 2 | 3 | 2 | 1 | **10 / 50** |
| *Competitor Mean (8 Naval Games)* | *Market Baseline* | *4.4* | *3.5* | *5.4* | *5.1* | *3.0* | ***21.4 / 50*** |
| *Browser-Only Competitor Mean (7 Web)* | *Direct Web Baseline* | *4.0* | *3.0* | *5.3* | *4.9* | *2.7* | ***19.9 / 50*** |
| **Sea of Thieves Official** *(Ref)* | Visual Craft Benchmark | 9 | 9 | 8 | 8 | 6 | **40 / 50** |
| **Three.js WebGPU Ocean** *(Ref)* | WebGPU Tech Benchmark | 9 | 10 | 9 | 5 | 6 | **39 / 50** |
| **Three.js WebGL Ocean** *(Ref)* | WebGL2 Fallback Ref | 8 | 9 | 9 | 5 | 6 | **37 / 50** |
| **Broadside Bay (`broadside-v1`)** | **10x Super Bowl Bar** | **10** | **10** | **10** | **10** | **10** | **50 / 50** *(target >=48)* |

---

## 5. Exact Graphic & UX Flaws Broadside Bay Will Demolish

Visual inspection of our 27 curated screenshots exposed **8 recurring, systemic flaws** across competing Battleship and naval games. Every flaw directly informs Broadside Bay's implementation contract:

1. **Hostile Ad Takeovers & Portal Clutter** *(PaperGames.io, BattleshipOnline.org, Poki, CrazyGames)*:
   - *Evidence:* PaperGames.io's live match injects left + bottom World of Tanks banners plus a floating video ad that physically covers rows 9–10 of the `360px` mobile board (`screenshots/papergames-live-board-360.png`). CrazyGames allocates only `37.3%` of desktop pixels to the game iframe (`screenshots/crazygames-battleship-1280.png`).
   - *Broadside Bay Demolition (Review Shots A & E):* 100% ad-free, standalone full-viewport experience where the sunlit harbor ocean occupies the hero canvas cleanly at `360px`, `768px`, and `1280px+`.
2. **Broken Portrait Mobile Ergonomics & Horizontal Overflow** *(CrazyGames, BattleshipOnline.org, CardGames.io)*:
   - *Evidence:* CrazyGames overflows `227px` (`Battleship`) and `245px` (`Ships 3D`) horizontally on `360px`, colliding header icons and stacking signup/loading copy (`screenshots/crazygames-ships-3d-360.png`). BattleshipOnline.org forces `"Please rotate your device"` in portrait (`screenshots/battleshiponline-org-360.png`). CardGames.io's `"Ready"` speech bubble clips both status text and the bottom-right mini-map (`screenshots/cardgames-live-battle-360.png`).
   - *Broadside Bay Demolition (Review Shot E):* Portrait-native `360px` layout with `0px` horizontal overflow asserted in Playwright E2E, `>=44×44px` touch controls, and a dedicated non-overlapping **Target Waters / My Fleet** switch + docked mini-map.
3. **Spreadsheet Rectangles & Grim Wartime Grays** *(CardGames.io, PaperGames.io, Poki Battleship War)*:
   - *Evidence:* CardGames.io renders flat blue boxes on green card-table felt (`screenshots/cardgames-seabattle-1280.png`); PaperGames.io renders unlabeled rounded colored squares (`screenshots/papergames-live-board-1280.png`); Poki's *Battleship War* uses grim dark military grays (`screenshots/poki-battleship-war-1280.png`). Conversely, *Battleships Armada* (`screenshots/poki-battleships-armada-1280.png`) proves kids respond warmly to turquoise seas, golden explosions, and chunky stylized hulls—even though Poki ruins it by pillarboxing a vertical strip.
   - *Broadside Bay Demolition (Review Shots A & B):* Custom **Blender 5.3.0** stylized 5-ship toy-armada fleet (*Skydeck Monarch*, *Suncrest Ironclad*, *Reef Runner*, *Galehound*, *Skipjack*) + striped lighthouse harbor island diorama with unmistakable silhouettes at both `1280px` and `360px`.
4. **Zero Real-Time 3D Ocean Depth vs. Too-Dark Realistic Shaders** *(Web clones vs. Three.js default sunset)*:
   - *Evidence:* 6 of 7 web Battleship games use flat 2D DOM/Canvas (`0` WebGL/WebGPU depth). Meanwhile, Three.js's default `2°` sunset in `webgpu_ocean.html` (`screenshots/threejs-webgpu-ocean-1280.png`) turns the foreground ocean nearly black, hiding low-contrast silhouettes.
   - *Broadside Bay Demolition (Review Shots A & C):* Three.js `WebGPURenderer` + automatic WebGL2 fallback tuned to a **`28°–38°` golden-hour sun**, deep-to-shallow tropical turquoise absorption, multi-octave Gerstner waves, Fresnel sky shimmer, crisp white hull/shoreline foam collars, and subtle underwater caustics—delivering `60 fps` (`<=16.7ms`) on desktop and `30–60 fps` on mobile while keeping every ship silhouette high-contrast.
5. **Pre-Match Modal Pileups & Dead-Air Turn Rhythm** *(CardGames.io, PaperGames.io, Poki)*:
   - *Evidence:* Clicking `"Ready to start"` on CardGames.io triggers stacked overlapping Cookie + `"Play with sounds?"` modals (`screenshots/cardgames-seabattle-battle-1280.png`). PaperGames.io flashes oversized pink `"IT'S YOUR TURN!"` text colliding over the board headers (`screenshots/papergames-live-board-1280.png`). None deliver physical cannon anticipation.
   - *Broadside Bay Demolition (Review Shots B & C):* Zero blocking sound/privacy modals (persistent `M`-key mute button right in the HUD), 1-tap **Quick Deploy** + instant **`R` Rotate**, `<100ms` optimistic turret recoil & muzzle flash, ballistic 3D cannonball arc + volumetric sparkling splash plume resolving in `<900ms`, plus **Kid-Turbo Salvo** mode (3–5 rapid staggered volleys per turn for 2–4 minute family matches).
6. **Complete Accessibility & Coordinate Readability Neglect** *(All 8 competitors)*:
   - *Evidence:* `0 / 8` competing naval games expose `role="grid"` or `role="gridcell"`. PaperGames.io omits `A–J` / `1–10` coordinates entirely and shrinks live battle cells to `35×35px`. Sea of Thieves (`screenshots/sea-of-thieves-clean-1280.png`) stands out positively by surfacing a visible `REDUCE MOTION` toggle directly on the hero.
   - *Broadside Bay Demolition (WCAG 2.2 AA):* Dual-synced 3D raycast picking + semantic `10×10` ARIA grid overlay (`A1`–`J10`, Arrows/WASD cursor, `Enter`/`Space`, `R`, `E`, `M`), colorblind-safe icons+patterns (amber starburst diamond hit, white concentric ripple miss, hull outline + crossed-anchor sunk badge, diagonal hatch invalid placement), ARIA live turn/outcome announcements, and a visible in-app **Reduce Motion** toggle honoring `prefers-reduced-motion`.
7. **Unmoderated Free-Text Chat & Fragile Cross-Machine Lobbies** *(PaperGames.io, Portal titles, Steam)*:
   - *Evidence:* PaperGames.io displays an open free-text chat column on desktop (unsafe for ages 7–14). Poki games offer solo AI only; Steam *Hasbro's BATTLESHIP* requires paid purchase + desktop client installation.
   - *Broadside Bay Demolition (Review Shots D & E):* Real `.NET 10` accounts + persistent Captain Avatars (*Captain Coral*, *Skipper Finn*, *Admiral Penny*, *Bosun Kai*, *Navigator Pip*, *Commodore Sol*) and Badges, **6-character sanitized Harbor Room Codes** (excluding lookalikes `0/O/1/I/L`, split-box auto-advance + 1-click invite link), **zero free-text chat** (replaced by safe preset quick-chat comic emotes: *"Ahoy!"*, *"Nice Shot!"*, *"Splash!"*, *"Whoa!"*, *"Good Game!"*, *"Rematch!"* with anti-spam cooldown), and 1-tap **Instant Rematch**.
8. **Client-Side State Fragility & Fog-of-War Trust Gaps** *(Browser clones)*:
   - *Evidence:* Casual iframe clones cannot safely synchronize authoritative fog-of-war across two machines or recover seamlessly from a mid-match phone reload.
   - *Broadside Bay Demolition (Backend Architecture):* Authoritative `.NET 10` Clean Architecture + SignalR `/hubs/match` hub where hidden enemy coordinates never leave the server pre-sink, paired with automatic reconnect and `SyncMatchState` hydration across two independent browser contexts/machines.

---

## 6. Evaluated Architectural & Design Approaches

To ground downstream detailed designs (`docs/specs/`, `docs/mocks/`, `docs/detailed-designs/`), we evaluated competing technical and UX approaches against our R01 evidence:

### 6.1 Board Rendering & Accessibility Architecture

| Criterion | Approach A: Pure 2D DOM / SVG Board *(CardGames / PaperGames style)* | Approach B: Pure 3D WebGPU Canvas with Canvas-Only Input *(Ships 3D style)* | **Approach C (Selected): Hybrid Three.js `WebGPURenderer` (+ WebGL2 Fallback) + Synced 10×10 ARIA Grid Overlay** |
| --- | --- | --- | --- |
| Visual Craft ("10x Super Bowl") | Fails — flat spreadsheet feel (`21/50` ceiling) | High — living ocean, Blender GLB ships, ballistic arcs | **Highest** — full Blender 5.3.0 toy-armada + Gerstner/Fresnel/foam/caustics ocean + crisp crisp vector HUD |
| Accessibility & Keyboard Play | Native DOM semantics | Poor — invisible to screen readers, hard to keyboard-tab | **WCAG 2.2 AA** — synchronized `role="grid"`/`gridcell` coordinates (`A1`–`J10`) map 1:1 to 3D raycast cells |
| Automated Playwright Verification | Easy | Fragile pixel-coordinate clicking | **Deterministic POM E2E** — Playwright drives exact coordinates while asserting real 3D canvas render & zero console errors |
| Cross-Device Resilience | Ubiquitous | Risk of blank canvas where WebGPU is absent | **100% Resilient** — transparent WebGL2 fallback verified live (`0` errors in Playwright SwiftShader) |

**Decision:** Adopt **Approach C**. Encapsulate Three.js `WebGPURenderer` + automatic WebGL2 fallback inside a dedicated standalone Angular component (`battle-board-3d`) paired with a coordinate-locked `10×10` ARIA tactical overlay and explicit `A–J` / `1–10` floating harbor markers.

### 6.2 Mobile (`360px`) Dual-Board Ergonomics

| Criterion | Approach A: Stacked Tiny Dual Grids Simultaneously Visible | **Approach B (Selected): Full-Width Active Board + Docked Interactive Mini-Map & Instant Toggle** |
| --- | --- | --- |
| Cell Touch Target Size (`360px`) | Forces `<=26×26px` cells (high fat-finger miss rate) | Maintains **`>=32–34px` grid cells with zoom/confirm focus reticle & `>=44×44px` action bar buttons** (no overlap!) |
| Cognitive Clarity for Kids (7–14) | Cluttered — kids accidentally tap their own ships during attack | Crystal clear — **Target Waters** fills primary canvas on attack; own fleet sits cleanly in a non-overlapping docked mini-map with 1-tap full toggle |
| Visual Evidence | Observed failing on PaperGames/CardGames where overlays collide with compact grids | Refines CardGames.io's proven target-first hierarchy while eliminating overlapping speech bubbles and ads |

**Decision:** Adopt **Approach B** for `360px` phone portrait (switching automatically to side-by-side dual-board framing at `768px` tablet and expansive harbor command deck at `1280px+` desktop).

### 6.3 Cross-Machine 2P Lobby & Family-Safe Social Flow

| Criterion | Approach A: Open Public Server Browser + Free-Text Chat *(PaperGames style)* | **Approach B (Selected): Authenticated Captain Profiles + 6-Char Sanitized Harbor Room Code / Invite Link + Safe Preset Comic Emotes** |
| --- | --- | --- |
| Child Safety (Ages 7–14) | High toxicity / PII risk in open chat | **Zero unmoderated free-text risk** — safe preset comic emotes with anti-spam cooldowns |
| Cross-Machine Ease (Phone ↔ Laptop) | Fragile guest cookies lost on refresh | Real `.NET 10` accounts + persistent avatars/badges + 6-char code (no `0/O/1/I/L`) + 1-click invite link + Quick Matchmaking + Solo Practice Bot |
| Reconnect & Rematch | Manual room recreation | Automatic SignalR reconnect + `SyncMatchState` hydration + 1-tap Instant Rematch in same room |

**Decision:** Adopt **Approach B**, ensuring families on two separate machines go from sign-in to first broadside volley in seconds without sacrificing safety or security.

---

## 7. Concrete Design Decisions Mapped to Review Shots A–E

- **Review Shot A (Harbor Title Diorama & 3D Fleet Showcase — `1280px` & `360px`):** Full-viewport sunlit turquoise archipelago (`28°–38°` sun elevation, golden-hour Fresnel shimmer, shoreline foam, striped lighthouse cliff, bobbing buoys) showcasing all 5 sculpted Blender 5.3.0 vessels in bright toybox-cinema materials; zero ads, zero cookie wall blocking hero, visible `Reduce Motion` and `Mute (M)` affordances.
- **Review Shot B (3D Ship Placement Deck):** Tactile drag-and-snap directly onto the water grid, 1-tap **Quick Deploy** shuffle, instant **`R` / Tap Rotate**, colorblind-safe valid checkmark vs. diagonal warning hatch + crossed invalid indicators, and single bold **"Ready to Sail!"** lock-in (zero post-Ready modal pileup).
- **Review Shot C (Live Broadside Volley):** Glowing diamond aiming reticle on hover/keyboard focus, `<100ms` optimistic turret recoil + brass smoke muzzle flash, dynamic camera anticipation, glowing ballistic 3D cannonball arc, tall sparkling turquoise ocean plume (miss) or comic amber starburst + flame/smoke beacon (hit), tilted-keel submersion + signal flare (sink), resolving in `<900ms`.
- **Review Shot D (Victory Fireworks, Captain Avatars & Safe Quick-Chat Emotes):** Celebratory harbor fireworks + lighthouse beam sweep, match highlights + newly unlocked Captain Badges podium, expressive illustrated Captain Avatars, radial/bar safe preset comic emotes (`E` shortcut), and 1-tap **Instant Rematch**.
- **Review Shot E (Responsive `360px` / `768px` / `1280px` Dual-Board HUD & 2P Room Lobby):** Strict BEM CSS + design tokens (zero Tailwind/utility CSS), `0px` horizontal overflow across all three breakpoints, non-overlapping turn banner & fleet health pills, sanitized 6-character Harbor Room Code split-box entry, invite link copy, Quick Matchmaking, and Solo Practice Bot launch.

---

## 8. Known Limits, Capture Caveats & Original IP Guarantee

1. **Software Rasterizer FPS Floor:** Headless Playwright Chromium ran on ANGLE SwiftShader CPU rasterization (`14–16 FPS` at `1280×800`, `33–38 FPS` at `360×800` on Three.js official ocean shaders). Hardware GPU validation (`<=16.7ms` / `60 fps` desktop target) will be benchmarked directly in upcoming WebGPU/ocean studies (`R02`–`R03`) and live browser profiling.
2. **Storefront vs. Installed Play:** *Hasbro's BATTLESHIP* on Steam is a paid native download; analysis reflects its verified public Steam storefront (`Very Positive`, 83% of 857 reviews, gameplay gallery thumbnails, feature breakdown) rather than a purchased Steam binary install.
3. **Dynamic Portal Ads & Third-Party Consent:** Poki, CrazyGames, PaperGames.io, and BattleshipOnline.org serve dynamic region/session-dependent ad creatives and privacy banners; telemetry documents the exact first-visit DOM and rendered pixels observed on `2026-12-24 UTC`.
4. **100% Original Broadside Bay IP:** All competitor screenshots in `screenshots/` are strictly read-only competitive research artifacts. Broadside Bay uses zero third-party artwork, ship models, logos, audio, or Hasbro trademarks — every vessel (*Skydeck Monarch*, *Suncrest Ironclad*, *Reef Runner*, *Galehound*, *Skipjack*), captain avatar, lighthouse diorama, shader, and procedural sound is 100% original.
