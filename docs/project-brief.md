# Broadside Bay

**Display Name** — Broadside Bay

**Repository Name** — `broadside-bay`

**Canonical URL** — https://github.com/QuinntyneBrown/broadside-bay

**Edition** — `broadside-v1` · **Study Minutes** — `15` · **Default Branch** — `main`

---

## Supplied Project Brief

Broadside Bay is an original, joyful, ultra-fast 2-player online naval battle game inspired by the classic Battleship board game, engineered to look, sound, and feel 10x better than a Super Bowl commercial. Two players log in on different machines (desktop, tablet, or phone) with real accounts, persistent captain profiles, avatars, and badges, then join a live cross-machine match via 6-character harbor room code, invite link, or quick matchmaking. Gameplay is built to be electric, fluid, and genuinely fun for kids (ages 7-14) and families alike: tactile 3D ship placement with smart-snap and instant rotate/Quick Deploy, sub-100ms optimistic cannon firing with ballistic 3D arcs, dynamic camera anticipation, sparkling ocean plumes, comic splash/hit/sink celebrations, safe preset quick-chat comic emotes (no unmoderated free-text chat), procedural nautical soundscape with instant mute, and celebratory victory fireworks. Visual craft combines custom Blender 5.3.0 stylized 3D toy-armada fleet models (5 distinct ship classes + lighthouse harbor props exported as optimized GLB), a Three.js WebGPURenderer real-time 3D ocean with Gerstner waves, Fresnel shimmer, shoreline foam, caustics, and automatic WebGL2 fallback, plus WCAG 2.2 AA accessible, colorblind-safe, keyboard- and touch-friendly responsive UI across 360px phone, 768px tablet, and 1280px+ desktop. Architecture uses a .NET backend (Clean Architecture, real user registration/login authentication, authoritative server-side board state & strict fog-of-war anti-cheat, SignalR real-time cross-machine turn sync, room codes, disconnect/reconnect grace recovery, and persistence) and an Angular frontend (standalone components with signals, separate .ts/.html/.scss files, BEM + design tokens, zero utility CSS frameworks, Playwright Page Object Model E2E tests, and ATDD on every slice). Use 100% original fictional branding, ship names, characters, art, and audio; never copy Hasbro trademarks, third-party assets, or copyrighted art.

---

## Program Configuration & Quality Gates

- **edition**: `broadside-v1`
- **studyMinutes**: `15`
- **target**: Responsive web app (360px phone, 768px tablet, 1280px+ desktop) with .NET 10 backend (Clean Architecture, auth/login, SignalR authoritative fog-of-war) + Angular 20+ frontend (standalone signals, separate .ts/.html/.scss, BEM + tokens) + Three.js WebGPURenderer with automatic WebGL2 fallback + Blender 5.3.0 (/Applications/Blender.app/Contents/MacOS/Blender) GLB 3D pipeline. Target 60 fps (<= 16.7ms frame time) on desktop WebGPU/WebGL2 and smooth 30-60 fps tier on mobile, < 100ms local input anticipation, full keyboard/touch support, colorblind-safe markers, and reduced-motion compliance.
- **references**: Research and capture real Playwright comparison screenshots of competing Battleship/naval web & game storefronts (e.g. Battleship-style web games, Poki/CrazyGames naval titles, Sea of Thieves official media, Wind Waker/stylized ocean showcases, Three.js WebGPU ocean/TSL official examples, Nintendo/Pixar-grade toy-fleet readability, and top family multiplayer lobby UX). Cite every source URL, timestamp, viewport, and capture conditions. Never copy or redistribute third-party artwork, logos, audio, or trademarks; produce 100% original Broadside Bay assets.
- **reviewShots**:
  - **A.** Hero Harbor Title Diorama & 3D Toy-Armada Fleet Showcase (desktop 1280px & mobile 360px).
  - **B.** 3D Ship Placement Deck with tactile drag, smart-snap water grid, rotate & Quick Deploy.
  - **C.** Live Broadside Volley — glowing aiming reticle, ballistic cannonball arc, muzzle flash, volumetric ocean splash plume, hit fire/smoke & sinking tilt animation.
  - **D.** Kid-Delight Victory Fireworks, Captain Avatars & Safe Quick-Chat Comic Emotes.
  - **E.** Responsive 360px / 768px / 1280px Dual-Board Battle HUD + Cross-Machine 2P Login & Room Lobby.

### Upfront Research & Design Hill-Climb Protocol

- Follow the timed research ledger in [`tools/workflow/README.md`](../tools/workflow/README.md) with [`tools/workflow/study.mjs`](../tools/workflow/study.mjs) using `edition` = `broadside-v1` and `studyMinutes` = `15` (budgeting 2h+ / 120+ total documented minutes of real upfront planning and research across sequential studies before implementation).
- Record real UTC timestamp receipts under `docs/research/broadside-v1/<slug>/log.json` alongside `report.md` (at least three distinct source URLs) and at least one nonempty comparison or executable evidence file.
- Execute the 50-iteration design & visual craft hill-climb evaluated against Review Shots A–E across `360px`, `768px`, and `1280px+` viewports until visual craft, readability, motion feel, and kid-friendly joy surpass every benchmark.

---

## 1. Vision & Quality Bar

**Broadside Bay** is an original, Battleship-inspired, 2-player online naval battle game built for kids (ages 7–14), families, and friendly rivals to play together via real accounts on two different machines — or solo against a lively AI captain whenever someone wants to sail immediately.

Every layer of **Broadside Bay** — art direction, 3D scene craft, motion choreography, procedural audio feel, responsive UX, accessibility, and software engineering — is held to a **10x better than Super Bowl commercial quality** bar:

- **Sun-Drenched Toybox-Cinema Art Direction**: Instead of a sterile flat blue spreadsheet, Broadside Bay drops players into a vibrant coastal archipelago bathed in turquoise shallows and warm golden-hour sunlight. Every ship, lighthouse, buoy, splash, and celebratory firework looks lovingly sculpted and art-directed to Nintendo/Pixar-grade toy-fleet craft.
- **Zero-Dead-Air Kinetic Joy**: From sign-in to first cannon volley in seconds. Every interaction delivers crisp, immediate visual and tactile delight with **sub-100ms optimistic cannon firing**, dynamic camera anticipation, a snappy **sub-1-second fire-to-splash rhythm**, and zero sluggish modal roadblocks.
- **Uncompromising Engineering Craft**: Server-authoritative multiplayer security (true fog-of-war anti-cheat), resilient cross-machine real-time synchronization and reconnection, automated Playwright multi-context POM verification, ATDD on every slice, and rock-solid Clean Architecture across `.NET 10` and `Angular 20+`.

---

## 2. Visuals, 3D Graphics & Asset Pipeline

Broadside Bay renders its living naval diorama natively in the browser using **Three.js + WebGPU** paired with bespoke **Blender 5.3.0** sculpted 3D assets.

### 2.1 Three.js + WebGPU (`WebGPURenderer` with Automatic WebGL2 Fallback)

- **Primary Renderer**: Three.js `WebGPURenderer` using modern node-based shaders (TSL) for smooth, high-framerate real-time 3D ocean waves (Gerstner waves, Fresnel shimmer, shoreline foam, caustics), lighting, and VFX.
- **Automatic WebGL2 Fallback**: Automatic, transparent runtime fallback to WebGL2 (`WebGLRenderer`) on browsers, GPUs, or headless test environments without WebGPU support so the full 3D board, diorama, and VFX render cleanly everywhere without errors or blank canvases.
- **Performance & Atmosphere**: Target **60 fps (`<= 16.7ms` frame time)** on desktop WebGPU/WebGL2 and a smooth **30–60 fps tier** on mobile, with warm golden-hour directional sunlight, crisp soft shadows, sky dome gradient, subtle atmospheric horizon haze, and gentle camera framing tailored to `360px`, `768px`, and `1280px+` aspect ratios.

### 2.2 Blender 5.3.0 Sculpted Stylized 3D Fleet & Harbor Island Diorama

All primary hero 3D models are sculpted and authored in **Blender 5.3.0** (`/Applications/Blender.app/Contents/MacOS/Blender`), maintained with reproducible source files/scripts, and exported as lightweight, web-optimized glTF binary (`.glb`) assets with clean topology, stylized PBR materials, and baked ambient occlusion:

- **Original 5-Ship Stylized Toy-Armada Fleet** (classic 5-4-3-3-2 tactical footprint with unmistakable silhouettes and playful, kid-friendly naval character):
  1. **Skydeck Monarch** — Flagship Carrier (5 cells): broad flight deck, twin control tower, tiny colorful signal flags.
  2. **Suncrest Ironclad** — Dreadnought Cruiser (4 cells): stout brass-trimmed hull, dual stylized rounded turrets, warm smokestack.
  3. **Reef Runner** — Deep Explorer Submarine (3 cells): sleek buoyant hull, bright periscope dome, brass propeller fin.
  4. **Galehound** — Swift Frigate (3 cells): agile bow, crisp mast rigging, compact deck cannon.
  5. **Skipjack** — Patrol Gunboat (2 cells): nimble harbor skiff with a chunky miniature bow launcher and life-ring detailing.
- **Harbor Island Diorama**: A sculpted coastal sanctuary surrounding the 10x10 battle grid — red-and-cream striped lighthouse on a terraced cliff, timber harbor pier, swaying palm trees, sunlit sandbars, rocky sea stacks, gently bobbing channel buoys, and gliding seabirds/clouds framing the playfield without obstructing tactical cell readability.
- **Animated Turquoise / Golden-Hour Ocean Shaders**: Multi-octave Gerstner wave displacement, Fresnel sky shimmer, deep-to-shallow tropical turquoise water gradients, crisp white shoreline and hull foam collars, underwater caustics, golden-hour sun-glint specular highlights, and subtle floating grid markers etched cleanly onto the water surface.

### 2.3 Joyful Kinetic VFX & Procedural Nautical Soundscape

- **Fire & Ballistic Arc**: Sub-100ms optimistic cannon firing with instant deck turret recoil, muzzle flash, dynamic camera anticipation, a bright cartoon puff of brass smoke, and a clean glowing ballistic 3D cannonball arc completing rapidly so the rhythm stays under one second.
- **Miss Splash**: Tall, volumetric sparkling turquoise-and-foam ocean plume with expanding concentric surface rings and a persistent high-contrast marker buoy.
- **Hit Impact**: Punchy comic-pop amber burst, stylized golden sparks, bouncing timber splinters, brief hull rock, and a glowing flame/smoke beacon pinned to the damaged deck cell.
- **Ship Sunk**: Dramatic tilted-keel submersion with rising bubble clusters, full reveal of the sculpted enemy vessel silhouette, a soaring colored signal flare, and a crisp comic sink celebration banner.
- **Victory Salute**: Harbor lighthouse beam sweep, golden confetti streamers, and joyful celebratory victory fireworks over the winning fleet.
- **Procedural Nautical Soundscape**: Synthesized Web Audio nautical ambience and playful Foley/SFX (gentle surf, wooden thump, cannon pop, bubbly ocean plume, brass bell, harbor victory fanfare) with persistent instant mute (`M` shortcut).
- **Reduced Motion Compliance**: Under `prefers-reduced-motion: reduce` (or the in-app Reduced Motion toggle), camera anticipation/shake, sweeping arcs, and heavy particle bursts smoothly switch to instant, legible, calm visual state transitions.

---

## 3. Gameplay Experience: Ultra-Fast, Fluid & Family-Friendly

Broadside Bay is designed for effortless pickup-and-play joy for kids (ages 7–14), families, and experienced strategists alike — zero dead air, zero confusing walls of rules, and maximum excitement every turn.

### 3.1 Core Gameplay Loop

1. **Sign In & Persistent Captain Profile**: Players register or log in on their own machines with real accounts, customize persistent captain profiles with playful **Captain Avatars** (*Captain Coral*, *Skipper Finn*, *Admiral Penny*, *Bosun Kai*, *Navigator Pip*, or *Commodore Sol*) and earned **Captain Badges**, and land in the sun-lit Harbor Lobby.
2. **Start a Match Instantly**:
   - **Play a Friend (Two Machines)**: Create a private Harbor Room with a short, easy-to-read 6-character Harbor Room Code (plus 1-click copy invite link) or join a friend's room directly from another machine.
   - **Quick Matchmaking**: Join the online matchmaking queue to pair with another logged-in captain automatically.
   - **Solo Practice Bot**: Launch an immediate match against an expressive AI Captain (*Cadet Gull* — Easy, *Captain Barnacle* — Standard, or *Admiral Tide* — Clever) with zero waiting.
3. **Rapid Tactile 3D Ship Placement**:
   - Place all 5 ships via smooth **drag-and-drop** onto the 3D water grid with crisp **smart-snap** alignment, or deploy immediately via **1-tap Quick Deploy ("Shuffle Fleet")**.
   - **Instant Rotate (`R`-key / Tap / Rotate Button)** flips ship orientation immediately with clear valid/invalid overlap and boundary cues (both shape/pattern and contrast).
   - Tap **"Ready to Sail!"** to lock in; as soon as both captains lock in, the harbor horn sounds and battle begins immediately.
4. **Snappy Sub-100ms Input / Sub-1-Second Battle Rhythm**:
   - Click, tap, or press `Space`/`Enter` on any unexplored enemy coordinate (`A1`–`J10`).
   - Optimistic local anticipation begins in `< 100ms` while authoritative fire-to-splash / fire-to-hit resolution completes in **under 1 second** (`< 900 ms` animation & network round-trip target), keeping turns brisk, reactive, and electric.
   - Live fleet status badges show each captain's remaining ships at a glance without cluttering the ocean view.
5. **Victory & Instant Rematch**:
   - Sinking all 5 enemy ships triggers celebratory victory fireworks and a victory podium showing match highlights (accuracy, streak, ships remaining, elapsed time, and newly unlocked captain badges).
   - A single tap on **Instant Rematch** resets both captains directly into a fresh deployment phase in the same room — no re-entering codes or leaving the match.

### 3.2 Game Modes

| Mode | Rules & Pace | Best For |
| --- | --- | --- |
| **Classic Mode** | Alternating 1-shot turns on 10x10 grids. First captain to sink all 5 enemy vessels wins. | Traditional strategic duels & timeless head-to-head play. |
| **Kid-Turbo Salvo Mode** | Fast-paced multi-shot salvos (up to 1 shot per surviving ship, capped at 3–5 rapid staggered volleys per turn with brisk splash choreography) so hits happen frequently and full matches wrap in 2–4 thrilling minutes. | Kids (ages 7–14), families, and energetic quick rounds. |
| **Solo Practice Bot** | Full Classic or Kid-Turbo Salvo rules against a server-driven AI Captain with selectable difficulty (`Easy`, `Standard`, `Clever`) and snappy automated return fire. | Practicing strategies, playing solo, or warming up before challenging a friend. |

### 3.3 Kid-Safe Social Delight

- **Captain Avatars & Badges**: Charming illustrated captain portraits and milestone badges displayed on profiles, match cards, turn indicators, and victory trophies; switchable anytime from the Captain Profile panel.
- **Safe Preset Quick-Chat Comic Emotes**: Zero unmoderated free-text chat — eliminating moderation hazards and keeping the experience safe for young players. Captains communicate through a joyful radial/quick-bar comic emote wheel (*"Ahoy!"*, *"Nice Shot!"*, *"Splash!"*, *"Whoa!"*, *"Good Game!"*, *"Rematch!"*) synced in real time via SignalR with playful floating animated comic badges and gentle anti-spam cooldowns.
- **Procedural Nautical Audio & Instant Mute**: Cheerful procedural Web Audio sound effects and ambient harbor waves with a persistent, always-accessible mute control (`M` shortcut).

---

## 4. Responsive Design & WCAG 2.2 AA Accessibility

Broadside Bay is crafted as a single responsive web application that feels native on phones, tablets, and wide desktop displays while meeting **WCAG 2.2 Level AA** standards throughout.

### 4.1 Responsive Breakpoints

- **Phone (`360px` width)**: Clean portrait-first tactical layout with zero horizontal scrolling, large thumb-friendly (`>= 44x44px`) controls, snappy toggle/mini-map switch between **Target Waters** and **My Fleet**, compact fleet health pills, and collapsible emote drawer.
- **Tablet (`768px` width)**: Balanced primary 3D battle canvas with docked fleet roster, persistent turn banner, quick emote bar, and ergonomic touch placement controls.
- **Desktop (`1280px+` width)**: Expansive dual-view naval command deck showcasing the full 3D harbor diorama alongside tactile own-fleet overview, clear coordinate axes (`A–J`, `1–10`), full keyboard hints, and zero HUD overlap over interactive cells.

### 4.2 Accessibility Requirements (WCAG 2.2 AA)

- **Color-Blind-Safe Icons & Patterns**: State is never conveyed by color alone. Every water cell and placement cue pairs high-contrast color tokens with unmistakable iconography and surface geometry/patterns:
  - **Hit**: Starburst / flame icon + bold diamond reticle (`>= 3:1` non-text contrast).
  - **Miss**: Concentric ripple ring + hollow circle marker.
  - **Sunk Vessel**: Distinct hull outline reveal + crossed-anchor / sunk flag badge.
  - **Valid vs. Invalid Placement**: Crisp checkmark highlight vs. diagonal warning hatch + crossed indicator.
- **Full Keyboard & Touch Controls**: Every journey — registration/login, room create/join, fleet deployment, battle targeting, emote wheel, settings, and rematch — works 100% by keyboard as well as touch and mouse:
  - Arrow keys / `WASD` move the active tactical cursor across `A1`–`J10`.
  - `Enter` / `Space` selects a ship, confirms placement, or fires a shot.
  - `R` rotates the selected ship during deployment.
  - `Tab` / `Shift+Tab` navigates HUD controls with high-contrast visible focus indicators.
  - `E` toggles the emote wheel; `M` toggles audio mute; `Escape` closes drawers/dialogs.
- **Screen Reader & ARIA Semantics**: The 3D WebGPU/WebGL canvas is synchronized with an accessible ARIA grid overlay so keyboard focus, coordinate labels (`"Row B, Column 4 — unexplored"`), hit/miss/sunk outcomes, turn changes, emotes, and connection status announce cleanly through polite/assertive ARIA live regions.
- **Contrast & Typography**: Text maintains `>= 4.5:1` contrast (large text/UI components `>= 3:1`), supports browser zoom up to 200% without loss of content or function, and honors `prefers-reduced-motion: reduce`.

---

## 5. System Architecture

Broadside Bay pairs a clean, server-authoritative **`.NET 10`** backend with a modern, signal-driven **`Angular 20+`** frontend hosting the **Three.js WebGPU** 3D tactical board.

### 5.1 Backend — `.NET 10` (ASP.NET Core Clean Architecture)

Structured in strict Clean Architecture layers with inward-only dependencies:

- **`BroadsideBay.Domain`**: Pure game rules, value objects (`Coordinate`, `ShipPlacement`, `FleetLayout`, `ShotOutcome`), Classic & Kid-Turbo Salvo match state machine, badge rules, Practice Bot targeting strategies, and domain invariants — zero framework or I/O dependencies.
- **`BroadsideBay.Application`**: Use-case handlers/services for real user registration/login authentication, persistent captain profile/avatar/badge management, 6-character room code lifecycle & quick matchmaking, fleet placement validation, shot/salvo resolution, fog-of-war view projection (producing strictly sanitized player-specific DTOs), emote dispatch, rematch orchestration, and persistence abstractions.
- **`BroadsideBay.Infrastructure`**:
  - **EF Core Persistence**: Entity Framework Core (`DbContext`, migrations, repositories) using SQLite by default for zero-friction local/CI runs with a clean provider seam for PostgreSQL or SQL Server in production. Persists player accounts, captain avatar & badge profiles, active/completed matches, fleet placements, shot histories, and player win/loss statistics.
  - **Real Login & Authentication**: ASP.NET Core Identity / secure salted password hashing (`PBKDF2`/`Argon2`-grade) with signed JWT / HTTP-only authentication tokens for REST endpoints and authenticated SignalR connections across separate machines.
- **`BroadsideBay.WebApi`**:
  - Minimal/Controller REST endpoints (`/api/auth/*`, `/api/profile`, `/api/rooms/*`, `/api/matches/*`, `/api/health`) with OpenAPI documentation and structured problem details.
  - **SignalR Real-Time Match Hub (`/hubs/match`)**: Authenticated, strongly typed real-time hub driving 2-player cross-machine synchronization:
    - Live lobby join/leave & captain presence
    - Ready/deployment sync
    - Sub-second turn & salvo broadcasts (strictly fog-of-war filtered per player connection!)
    - Safe preset quick-chat comic emote broadcasts
    - Instant Rematch readiness and reset
    - **Resilient Reconnect Across Machines**: Automatic client reconnect + server-authoritative `SyncMatchState` snapshot hydration and configurable disconnect grace timer so reloading a browser or brief network hiccups resume seamlessly in place without leaking hidden fleet positions.

### 5.2 Authoritative Fog-of-War Anti-Cheat Guarantee

- Opponent ship placements are stored and validated exclusively on the `.NET` server.
- No REST response, SignalR payload, or page state ever transmits an enemy ship's coordinates to the opposing player until that specific ship is sunk (revealing only that sunk ship) or the match concludes (revealing remaining ships on the post-game summary).
- Out-of-turn shots, duplicate coordinates, invalid ship overlaps/out-of-bounds placements, and spoofed match IDs are rejected deterministically by the server.

### 5.3 Frontend — `Angular 20+` + Three.js WebGPU

- **Modern Angular Architecture**: Standalone components, Angular signals (`signal`, `computed`, `effect`), modern control flow (`@if`, `@for`, `@switch`), strict TypeScript, and clean service boundaries for Auth, Profile/Badges, Match State, SignalR Hub Client, Procedural Web Audio, and Accessibility announcements.
- **Strict Component & Styling Discipline**:
  - One folder per component containing separate `.ts`, `.html`, and `.scss` files (no inline templates or inline styles).
  - Strict **BEM CSS** (`block`, `block__element`, `block--modifier`) powered by shared CSS custom properties from `docs/design-system/` — zero utility-class CSS frameworks.
- **Three.js WebGPU 3D Board Component (`battle-board-3d`)**:
  - Dedicated standalone Angular component encapsulating `WebGPURenderer` (with automatic WebGL2 fallback), glTF/GLB asset loader for the Blender 5.3.0 fleet and harbor island diorama, Gerstner/Fresnel/foam/caustics ocean shader loop, raycasted pointer picking, sub-100ms optimistic cannon firing and splash/hit/sunk/fireworks VFX controller, camera presets per viewport (`360px` / `768px` / `1280px+`), and complete GPU resource disposal on destroy.
  - Paired with a synchronized accessible 10x10 DOM/ARIA tactical overlay so keyboard users, screen readers, and automated tests interact with exact coordinate parity alongside 3D raycast clicks.

### 5.4 Automated Verification Strategy (ATDD on Every Slice)

- **Backend Tests (`dotnet test`)**: xUnit unit tests for `Domain` (placement validation, Classic & Kid-Turbo Salvo rules, fog-of-war projection, badge awards, Practice Bot AI) + `WebApplicationFactory` integration tests covering real account registration/login, room creation/join, SignalR two-client match sync, reconnect state recovery, and anti-cheat rejection.
- **Frontend Unit Tests**: Angular component and signal-store tests verifying state transitions, form validation, accessibility announcements, and WebGL2 fallback resilience.
- **Playwright Page Object Model (POM) E2E Tests**: Automated browser tests using structured Page Objects covering:
  - **Two Separate Logged-In Browser Contexts** (simulating two players on two distinct machines) signing in as separate accounts, creating & joining a room via 6-character Harbor Code or invite link, deploying fleets, exchanging live SignalR shots, verifying strict fog-of-war (enemy coordinates absent from network/DOM before sink), sending preset quick-chat comic emotes, completing a match to victory fireworks, and launching an Instant Rematch.
  - **Disconnect & Reconnect**: Reloading one logged-in player context mid-match and verifying intact board state, turn continuity, and fog-of-war.
  - **Solo Practice Bot**: Completing a match in Classic and Kid-Turbo Salvo modes against the AI captain.
  - **Keyboard-Only, Reduced Motion & Responsive Layouts**: Full keyboard deployment/firing, reduced-motion checks, zero console/page errors, and zero horizontal overflow at `360px` (phone), `768px` (tablet), and `1280px+` (desktop).

---

## 6. Success Criteria & Boundaries

### 6.1 Release Success Criteria

1. **Cross-Machine 2-Player Online Play**: Two separate users logged in on two separate machines (verified automatically via two isolated Playwright browser contexts) can register/log in with persistent captain profiles, avatars, and badges, create/join a room via 6-character code, invite link, or quick matchmaking, deploy ships, play Classic or Kid-Turbo Salvo to completion over SignalR, exchange safe preset comic emotes, reconnect mid-match without losing state, and trigger an Instant Rematch.
2. **True Server-Authoritative Fog-of-War**: Automated tests prove opponent un-sunk ship coordinates are never exposed in REST or SignalR payloads and illegal moves are rejected server-side.
3. **10x Super Bowl Visual Craft & WebGPU Resilience**: Blender 5.3.0 sculpted toy-armada fleet & lighthouse harbor diorama render cleanly in Three.js via `WebGPURenderer` with automatic WebGL2 fallback, Gerstner/Fresnel/foam/caustics animated ocean shaders, 60 fps (`<= 16.7ms`) desktop target / 30–60 fps mobile tier, `< 100ms` optimistic cannon anticipation, and sub-1-second fire-to-splash kinetic VFX.
4. **Joyful, Zero-Dead-Air Family Gameplay**: Tactile smart-snap drag/rotate/Quick Deploy placement, solo Practice Bot, persistent Captain Avatars & Badges, procedural nautical soundscape with instant mute, and safe preset quick-chat comic emotes work smoothly with zero free-text chat.
5. **Responsive & WCAG 2.2 AA Accessible**: Verified clean across `360px`, `768px`, and `1280px+` viewports with colorblind-safe icons/patterns, full keyboard and touch playability, ARIA live announcements, and `prefers-reduced-motion` support.
6. **100% Original IP & Evidence-Backed Craft**: Complete timed upfront research receipts (`broadside-v1`, 2h+ via `tools/workflow/study.mjs`) and 50-iteration visual craft hill-climb across Review Shots A–E using 100% original branding, ship names, characters, art, and audio.

### 6.2 Explicit Non-Goals

- No unmoderated free-text player chat or user-generated messaging (kid safety by design).
- No real-money purchases, loot boxes, ads, or third-party behavioral tracking.
- No copying of Hasbro trademarks, third-party assets, copyrighted art, or licensed ship IP — Broadside Bay is 100% original.
- Domain registration, DNS administration, and cloud production billing setup are outside this repository's build scope.
