# Broadside Bay

**Display Name** — Broadside Bay

**Repository Name** — `broadside-bay`

**Canonical URL** — https://github.com/QuinntyneBrown/broadside-bay

---

## 1. Vision & Quality Bar

**Broadside Bay** is an original, Battleship-inspired, 2-player online naval battle game built for kids, families, and friendly rivals to play together via real accounts on two different machines — or solo against a lively AI captain whenever someone wants to sail immediately.

Every layer of **Broadside Bay** — art direction, 3D scene craft, motion choreography, sound feel, responsive UX, accessibility, and software engineering — is held to a **10x better than Super Bowl commercial quality** bar:

- **Sun-Drenched Toybox-Cinema Art Direction**: Instead of a sterile flat blue spreadsheet, Broadside Bay drops players into a vibrant coastal archipelago bathed in turquoise shallows and warm golden-hour sunlight. Every ship, lighthouse, buoy, splash, and celebratory firework looks lovingly sculpted and art-directed to Pixar-meets-coastal-diorama craft.
- **Zero-Dead-Air Kinetic Joy**: From sign-in to first cannon volley in seconds. Every interaction gives crisp, immediate visual and tactile delight with a snappy **sub-1-second fire-to-splash rhythm** and zero sluggish modal roadblocks.
- **Uncompromising Engineering Craft**: Server-authoritative multiplayer security (true fog-of-war), resilient cross-machine real-time synchronization and reconnection, automated Playwright multi-context verification, and rock-solid Clean Architecture across `.NET` and `Angular`.

---

## 2. Visuals, 3D Graphics & Asset Pipeline

Broadside Bay renders its living naval diorama natively in the browser using **Three.js + WebGPU** paired with bespoke **Blender 5.3** sculpted 3D assets.

### 2.1 Three.js + WebGPU (`WebGPURenderer` with Automatic WebGL2 Fallback)

- **Primary Renderer**: Three.js `WebGPURenderer` using modern node-based shaders (TSL) for smooth, high-framerate water, lighting, foam, and VFX.
- **Automatic WebGL2 Fallback**: Automatic, transparent runtime fallback to WebGL2 (`WebGLRenderer`) on browsers, GPUs, or headless test environments without WebGPU support so the full 3D board, diorama, and VFX render cleanly everywhere without errors or blank canvases.
- **Dynamic Lighting & Atmosphere**: Warm golden-hour directional sunlight with crisp soft shadows, sky dome gradient, subtle atmospheric horizon haze, and gentle camera framing tailored to phone, tablet, and desktop aspect ratios.

### 2.2 Blender 5.3 Sculpted Stylized 3D Fleet & Harbor Island Diorama

All primary hero 3D models are sculpted and authored in **Blender 5.3**, maintained with reproducible source files/scripts, and exported as lightweight, web-optimized glTF binary (`.glb`) assets with clean topology, stylized PBR materials, and baked ambient occlusion:

- **Original 5-Ship Stylized Fleet** (classic 5-4-3-3-2 tactical footprint with unmistakable silhouettes and playful, kid-friendly naval character):
  1. **Skydeck Monarch** — Flagship Carrier (5 cells): broad flight deck, twin control tower, tiny colorful signal flags.
  2. **Suncrest Ironclad** — Dreadnought Cruiser (4 cells): stout brass-trimmed hull, dual stylized rounded turrets, warm smokestack.
  3. **Reef Runner** — Deep Explorer Submarine (3 cells): sleek buoyant hull, bright periscope dome, brass propeller fin.
  4. **Galehound** — Swift Frigate (3 cells): agile bow, crisp mast rigging, compact deck cannon.
  5. **Skipjack** — Patrol Gunboat (2 cells): nimble harbor skiff with a chunky miniature bow launcher and life-ring detailing.
- **Harbor Island Diorama**: A sculpted coastal sanctuary surrounding the 10x10 battle grid — red-and-cream striped lighthouse on a terraced cliff, timber harbor pier, swaying palm trees, sunlit sandbars, rocky sea stacks, gently bobbing channel buoys, and gliding seabirds/clouds framing the playfield without obstructing tactical cell readability.
- **Animated Turquoise / Golden-Hour Ocean Shaders**: Layered animated wave displacement, deep-to-shallow tropical turquoise water gradients, crisp white shoreline and hull foam collars, golden-hour sun-glint specular highlights, and subtle floating grid markers etched cleanly onto the water surface.

### 2.3 Joyful Kinetic VFX

- **Fire & Arc**: Instant deck turret recoil with a bright cartoon puff of brass smoke and a clean, glowing arcing cannonball trail that completes its flight rapidly so the rhythm stays under one second.
- **Miss Splash**: Tall, sculptural turquoise-and-foam water plume with expanding concentric surface rings and a persistent high-contrast marker buoy.
- **Hit Impact**: Punchy comic-pop amber burst, stylized golden sparks, bouncing timber splinters, brief hull rock, and a glowing flame/smoke beacon pinned to the damaged deck cell.
- **Ship Sunk**: Dramatic tilted-keel submersion with rising bubble clusters, full reveal of the sculpted enemy vessel silhouette, a soaring colored signal flare, and a crisp celebratory banner.
- **Victory Salute**: Harbor lighthouse beam sweep, golden confetti streamers, and joyful harbor fireworks over the winning fleet.
- **Reduced Motion Compliance**: Under `prefers-reduced-motion: reduce` (or the in-app Reduced Motion toggle), camera shakes, sweeping arcs, and heavy particle bursts smoothly switch to instant, legible, calm visual state transitions.

---

## 3. Gameplay Experience: Ultra-Fast, Fluid & Family-Friendly

Broadside Bay is designed for effortless pickup-and-play joy for children, parents, and experienced strategists alike — zero dead air, zero confusing walls of rules, and maximum excitement every turn.

### 3.1 Core Gameplay Loop

1. **Sign In & Pick a Captain**: Players log in on their own machines (or create an account in seconds), choose a playful **Captain Avatar** (*Captain Coral*, *Skipper Finn*, *Admiral Penny*, *Bosun Kai*, *Navigator Pip*, or *Commodore Sol*), and land in the sun-lit Harbor Lobby.
2. **Start a Match Instantly**:
   - **Play a Friend (Two Machines)**: Create a private Harbor Room with a short, easy-to-read 6-character Harbor Code (plus 1-click copy invite link) or join a friend's room directly from another machine.
   - **Quick Match**: Join the online matchmaking queue to pair with another logged-in captain automatically.
   - **Solo Practice Bot**: Launch an immediate match against an expressive AI Captain (*Cadet Gull* — Easy, *Captain Barnacle* — Standard, or *Admiral Tide* — Clever) with zero waiting.
3. **Rapid 1-Tap / Drag Fleet Deployment**:
   - All 5 ships can be placed via smooth **drag-and-drop** onto the 3D grid with crisp magnetic cell snapping, or rearranged instantly via **1-tap Auto-Arrange ("Shuffle Fleet")**.
   - **1-tap / `R`-key / Rotate Button** flips ship orientation immediately with clear valid/invalid overlap and boundary cues (both shape/pattern and contrast).
   - Tap **"Ready to Sail!"** to lock in; as soon as both captains lock in, the harbor horn sounds and battle begins immediately.
4. **Snappy Sub-1-Second Battle Rhythm**:
   - Click, tap, or press `Space`/`Enter` on any unexplored enemy coordinate (`A1`–`J10`).
   - Fire-to-splash / fire-to-hit resolution completes in **under 1 second** (`< 900 ms` animation & network round-trip target), keeping turns brisk, reactive, and electric.
   - Live fleet status badges show each captain's remaining ships at a glance without cluttering the ocean view.
5. **Victory & Instant Rematch**:
   - Sinking all 5 enemy ships triggers the celebratory victory podium showing match highlights (accuracy, streak, ships remaining, elapsed time).
   - A single tap on **Instant Rematch** resets both captains directly into a fresh deployment phase in the same room — no re-entering codes or leaving the match.

### 3.2 Game Modes

| Mode | Rules & Pace | Best For |
| --- | --- | --- |
| **Classic Mode** | Alternating 1-shot turns on 10x10 grids. First captain to sink all 5 enemy vessels wins. | Traditional strategic duels & timeless head-to-head play. |
| **Kid-Turbo Salvo Mode** | Fast-paced multi-shot salvos (up to 1 shot per surviving ship, capped at 3–5 rapid staggered volleys per turn with brisk splash choreography) so hits happen frequently and full matches wrap in 2–4 thrilling minutes. | Kids, families, and energetic quick rounds. |
| **Solo Practice Bot** | Full Classic or Kid-Turbo Salvo rules against a server-driven AI Captain with selectable difficulty (`Easy`, `Standard`, `Clever`) and snappy automated return fire. | Practicing strategies, playing solo, or warming up before challenging a friend. |

### 3.3 Kid-Safe Social Delight

- **Captain Avatars**: Charming illustrated captain portraits displayed on match cards, turn indicators, and victory trophies; switchable anytime from the Captain Profile panel.
- **Kid-Safe Animated Emote Wheel**: Zero free-text chat — eliminating moderation hazards and keeping the experience safe for young players. Captains communicate through a joyful radial/quick-bar animated emote wheel (*"Ahoy!"*, *"Nice Shot!"*, *"Splash!"*, *"Whoa!"*, *"Good Game!"*, *"Rematch!"*) synced in real time via SignalR with playful floating animated badges and gentle anti-spam cooldowns.
- **Optional Audio & Instant Mute**: Cheerful nautical sound effects (wooden thump, cannon pop, bubbly splash, brass bell, harbor fanfare) with a persistent, always-accessible mute control (`M` shortcut).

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
- **Full Keyboard Controls**: Every journey — login, room create/join, fleet deployment, battle targeting, emote wheel, settings, and rematch — works 100% by keyboard:
  - Arrow keys / `WASD` move the active tactical cursor across `A1`–`J10`.
  - `Enter` / `Space` selects a ship, confirms placement, or fires a shot.
  - `R` rotates the selected ship during deployment.
  - `Tab` / `Shift+Tab` navigates HUD controls with high-contrast visible focus indicators.
  - `E` toggles the emote wheel; `M` toggles audio mute; `Escape` closes drawers/dialogs.
- **Screen Reader & ARIA Semantics**: The 3D WebGPU/WebGL canvas is synchronized with an accessible ARIA grid overlay so keyboard focus, coordinate labels (`"Row B, Column 4 — unexplored"`), hit/miss/sunk outcomes, turn changes, emotes, and connection status announce cleanly through polite/assertive ARIA live regions.
- **Contrast & Typography**: Text maintains `>= 4.5:1` contrast (large text/UI components `>= 3:1`), supports browser zoom up to 200% without loss of content or function, and honors `prefers-reduced-motion: reduce`.

---

## 5. System Architecture

Broadside Bay pairs a clean, server-authoritative **`.NET`** backend with a modern, signal-driven **`Angular`** frontend hosting the **Three.js WebGPU** 3D tactical board.

### 5.1 Backend — `.NET` (ASP.NET Core Clean Architecture)

Structured in strict Clean Architecture layers with inward-only dependencies:

- **`BroadsideBay.Domain`**: Pure game rules, value objects (`Coordinate`, `ShipPlacement`, `FleetLayout`, `ShotOutcome`), Classic & Kid-Turbo Salvo match state machine, Practice Bot targeting strategies, and domain invariants — zero framework or I/O dependencies.
- **`BroadsideBay.Application`**: Use-case handlers/services for authentication & captain profile management, room lifecycle & matchmaking, fleet placement validation, shot/salvo resolution, fog-of-war view projection (producing strictly sanitized player-specific DTOs), emote dispatch, rematch orchestration, and persistence abstractions.
- **`BroadsideBay.Infrastructure`**:
  - **EF Core Persistence**: Entity Framework Core (`DbContext`, migrations, repositories) using SQLite by default for zero-friction local/CI runs with a clean provider seam for PostgreSQL or SQL Server in production. Persists player accounts, captain avatar selections, active/completed matches, fleet placements, shot histories, and player win/loss statistics.
  - **Real Login & Authentication**: ASP.NET Core Identity / secure salted password hashing (`PBKDF2`/`Argon2`-grade) with signed JWT / HTTP-only authentication tokens for REST endpoints and authenticated SignalR connections across separate machines.
- **`BroadsideBay.WebApi`**:
  - Minimal/Controller REST endpoints (`/api/auth/*`, `/api/profile`, `/api/rooms/*`, `/api/matches/*`, `/api/health`) with OpenAPI documentation and structured problem details.
  - **SignalR Real-Time Match Hub (`/hubs/match`)**: Authenticated, strongly typed real-time hub driving 2-player cross-machine synchronization:
    - Live lobby join/leave & captain presence
    - Ready/deployment sync
    - Sub-second turn & salvo broadcasts (strictly fog-of-war filtered per player connection!)
    - Kid-safe emote broadcasts
    - Instant Rematch readiness and reset
    - **Resilient Reconnect Across Machines**: Automatic client reconnect + server-authoritative `SyncMatchState` snapshot hydration and configurable disconnect grace timer so reloading a browser or brief network hiccups resume seamlessly in place without leaking hidden fleet positions.

### 5.2 Authoritative Fog-of-War Guarantee

- Opponent ship placements are stored and validated exclusively on the `.NET` server.
- No REST response, SignalR payload, or page state ever transmits an enemy ship's coordinates to the opposing player until that specific ship is sunk (revealing only that sunk ship) or the match concludes (revealing remaining ships on the post-game summary).
- Out-of-turn shots, duplicate coordinates, invalid ship overlaps/out-of-bounds placements, and spoofed match IDs are rejected deterministically by the server.

### 5.3 Frontend — `Angular` + Three.js WebGPU

- **Modern Angular Architecture**: Standalone components, Angular signals (`signal`, `computed`, `effect`), modern control flow (`@if`, `@for`, `@switch`), strict TypeScript, and clean service boundaries for Auth, Match State, SignalR Hub Client, Audio, and Accessibility announcements.
- **Strict Component & Styling Discipline**:
  - One folder per component containing separate `.ts`, `.html`, and `.scss` files (no inline templates or inline styles).
  - Strict **BEM CSS** (`block`, `block__element`, `block--modifier`) powered by shared CSS custom properties from `docs/design-system/` — no utility-class CSS frameworks.
- **Three.js WebGPU 3D Board Component (`battle-board-3d`)**:
  - Dedicated standalone Angular component encapsulating `WebGPURenderer` (with automatic WebGL2 fallback), glTF/GLB asset loader for the Blender 5.3 fleet and harbor island diorama, ocean shader loop, raycasted pointer picking, animated cannon/splash/hit/sunk VFX controller, camera presets per viewport (`360px` / `768px` / `1280px+`), and complete GPU resource disposal on destroy.
  - Paired with a synchronized accessible 10x10 DOM/ARIA tactical overlay so keyboard users, screen readers, and automated tests interact with exact coordinate parity alongside 3D raycast clicks.

### 5.4 Automated Verification Strategy

- **Backend Tests (`dotnet test`)**: xUnit unit tests for `Domain` (placement validation, Classic & Kid-Turbo Salvo rules, fog-of-war projection, Practice Bot AI) + `WebApplicationFactory` integration tests covering real account registration/login, room creation/join, SignalR two-client match sync, reconnect state recovery, and anti-cheat rejection.
- **Frontend Unit Tests**: Angular component and signal-store tests verifying state transitions, form validation, accessibility announcements, and fallback resilience.
- **Playwright Page Object Model (POM) E2E Tests**: Automated browser tests using structured Page Objects covering:
  - **Two Separate Logged-In Browser Contexts** (simulating two players on two distinct machines) signing in as separate accounts, creating & joining a room via Harbor Code, deploying fleets, exchanging live SignalR shots, verifying strict fog-of-war (enemy coordinates absent from network/DOM before sink), sending animated kid-safe emotes, completing a match to victory, and launching an Instant Rematch.
  - **Disconnect & Reconnect**: Reloading one logged-in player context mid-match and verifying intact board state, turn continuity, and fog-of-war.
  - **Solo Practice Bot**: Completing a match in Classic and Kid-Turbo Salvo modes against the AI captain.
  - **Keyboard-Only, Reduced Motion & Responsive Layouts**: Full keyboard deployment/firing, reduced-motion checks, zero console/page errors, and zero horizontal overflow at `360px` (phone), `768px` (tablet), and `1280px+` (desktop).

---

## 6. Success Criteria & Boundaries

### 6.1 Release Success Criteria

1. **Cross-Machine 2-Player Online Play**: Two separate users logged in on two separate machines (verified automatically via two isolated Playwright browser contexts) can register/log in, create/join a room, deploy ships, play Classic or Kid-Turbo Salvo to completion over SignalR, exchange kid-safe emotes, reconnect mid-match without losing state, and trigger an Instant Rematch.
2. **True Server-Authoritative Fog-of-War**: Automated tests prove opponent un-sunk ship coordinates are never exposed in REST or SignalR payloads and illegal moves are rejected server-side.
3. **10x Super Bowl Visual Craft & WebGPU Resilience**: Blender 5.3 sculpted fleet & harbor diorama render cleanly in Three.js via `WebGPURenderer` with automatic WebGL2 fallback, turquoise/golden-hour animated ocean shaders, and sub-1-second fire-to-splash kinetic VFX.
4. **Joyful, Zero-Dead-Air Family Gameplay**: Quick 1-tap/drag deployment, solo Practice Bot, Captain Avatars, and kid-safe animated emote wheel work smoothly with zero free-text chat.
5. **Responsive & WCAG 2.2 AA Accessible**: Verified clean across `360px`, `768px`, and `1280px+` viewports with color-blind-safe icons/patterns, full keyboard playability, ARIA live announcements, and `prefers-reduced-motion` support.

### 6.2 Explicit Non-Goals

- No free-text player chat or unmoderated user-generated messaging (kid safety by design).
- No real-money purchases, loot boxes, ads, or third-party behavioral tracking.
- No use of third-party trademarked game names or licensed ship IP — Broadside Bay is 100% original.
- Domain registration, DNS administration, and cloud production billing setup are outside this repository's build scope.
