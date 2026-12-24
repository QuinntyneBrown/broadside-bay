# Broadside Bay

**Display Name:** Broadside Bay · **Repository:** `broadside-bay` · **Canonical URL:** https://github.com/QuinntyneBrown/broadside-bay · **Edition:** `broadside-v1`

Read [`docs/project-brief.md`](docs/project-brief.md) as the source of truth for product scope, visual craft, accessibility, Review Shots A–E, timed research protocol, and system architecture.

---

## Before Editing

- Verify Git identity (`user.name`, `user.email`), `origin` fetch/push URLs (`https://github.com/QuinntyneBrown/broadside-bay.git`), branch `main`, and upstream `origin/main`.
- Keep the verified main checkout at `~/projects/broadside-bay` only. Never create a Git checkout inside a Tutti job workspace.
- Run `git fetch origin`, `git status -sb`, `git log --oneline HEAD..origin/main`, and `git log --oneline origin/main..HEAD` before editing. If strictly behind with a clean tree and no outgoing commits, fast-forward with `git merge --ff-only origin/main`, then verify push access with `git push --dry-run origin HEAD:main`.
- Inspect `.agents/skills/` and `.claude/skills/` before acting and keep both directories synced. Read each relevant `SKILL.md` and follow its references, scripts, and checklists (`implementing-issues`, `implementing-incrementally`, `angular-developer`, `creating-journeys`, `engineering-requirements`, `writing-html-mocks`, `extracting-design-systems`, `writing-software-design-documents`).

## Branching and Pushing (Direct to `main`)

- There are **no feature branches and no pull requests**.
- Commit small, coherent, verified increments and push **directly to `origin/main`** (`git push origin HEAD:main`).
- During active implementation, check at least every 15 minutes for ready changes and unpushed commits; push tested checkpoints promptly without empty or broken commits.
- Never force-push, never discard others' work, and never skip or weaken tests to pass a push.
- After every push, verify that GitHub's `main` tip equals the full lowercase SHA (`git rev-parse HEAD` vs `git ls-remote origin refs/heads/main`, or `git merge-base --is-ancestor HEAD origin/main` after fetching).

## Issue Tracking

- Track all work in numbered Markdown files under `docs/issues/`. Copy `docs/issues/TEMPLATE.md`, follow `docs/issues/README.md`, and browse with `npm run issues`.
- **Do not use GitHub Issues.**

## User Journeys

- After every repository change, apply the `creating-journeys` skill (`.agents/skills/creating-journeys/SKILL.md`) to review and update `docs/journeys.md` before committing or handing off.
- Include journey updates in the same commit; leave an already accurate table untouched.

---

## Mandatory 2h+ Timed Research Ledger (`tools/workflow/study.mjs`)

Upfront planning and research for edition `broadside-v1` follows the timed research ledger in [`tools/workflow/README.md`](tools/workflow/README.md) and [`tools/workflow/study.mjs`](tools/workflow/study.mjs):

- **Budget**: `studyMinutes` = `15` per sequential timed study (validated integer `1–22` min), totaling **>= 2 hours (120+ documented minutes)** across sequential upfront planning & research studies before implementation.
- **Real UTC Receipts**: Store receipts under `docs/research/<edition>/<slug>/log.json` via `node tools/workflow/study.mjs begin|note|status|finish|audit`.
- **Integrity Rules**:
  - Real UTC timestamps only; never pad time or fabricate timestamps or evidence.
  - Each recorded interval earns **at most 7 minutes**; resumed handoff gaps earn **0 minutes** while preserving prior observations.
  - Record meaningful observations (`note`, >= 10 characters each) every 3–5 minutes; require **>= 3 distinct observations** per study.
  - Keep `report.md` with **>= 3 distinct source URLs** (citing URL, timestamp, viewport, and capture conditions) plus at least one **nonempty comparison or executable evidence file** beside `log.json`.
  - Keep external references read-only; never copy or redistribute third-party art, logos, audio, or Hasbro trademarks; produce 100% original Broadside Bay assets.
- **Verification**: Run `node --test tools/workflow/study.test.mjs` and `node tools/workflow/study.mjs audit broadside-v1 15 <slugs...>` on completed studies.

---

## Mandatory 50-Iteration Design Hill-Climb Protocol

To achieve the **10x better than Super Bowl commercial** craft bar, execute a disciplined **50-iteration visual & interaction design hill-climb** anchored on **Review Shots A–E** (`docs/project-brief.md`) across `360px`, `768px`, and `1280px+` viewports:

- **Review Shots A–E**:
  - **A.** Hero Harbor Title Diorama & 3D Toy-Armada Fleet Showcase (`1280px` & `360px`).
  - **B.** 3D Ship Placement Deck with tactile drag, smart-snap water grid, rotate & Quick Deploy.
  - **C.** Live Broadside Volley — glowing aiming reticle, ballistic cannonball arc, muzzle flash, volumetric ocean splash plume, hit fire/smoke & sinking tilt animation.
  - **D.** Kid-Delight Victory Fireworks, Captain Avatars & Safe Quick-Chat Comic Emotes.
  - **E.** Responsive `360px` / `768px` / `1280px` Dual-Board Battle HUD + Cross-Machine 2P Login & Room Lobby.
- **Hill-Climb Loop**: On each iteration, capture real rendered Playwright screenshots against the running mocks/app, critique visual hierarchy, toy-fleet silhouette clarity, Gerstner/Fresnel/foam/caustics ocean beauty, VFX punch, HUD legibility, accessibility/contrast, and kid-friendly joy against cited comparison benchmarks; apply targeted improvements (Blender 5.3.0 geometry/materials, Three.js shaders/lighting/VFX, CSS tokens/layout, audio/motion timing), re-capture under identical camera/viewport conditions, and verify measurable visual progress.
- Keep raw temporary captures out of Git (under `.cache/` or ignored temporary paths) while keeping curated review receipts and evidence trackable.

---

## ATDD & Definition of Done

Build every change in thin, verifiable vertical slices using **Acceptance Test-Driven Development (ATDD)** (`implementing-issues` + `implementing-incrementally`):

1. Update or add requirements in `docs/specs/` (L1/L2) first.
2. Refresh `docs/journeys.md` via `creating-journeys`.
3. For UI work, confirm designs, HTML mocks (`docs/mocks/`), and design tokens (`docs/design-system/`) before implementing Angular components.
4. Write or update the detailed design in `docs/detailed-designs/`.
5. **Start implementation from a failing acceptance test** — map each criterion to an executable acceptance test (Playwright POM E2E test against the running app for browser journeys; xUnit / `node --test` for backend/CLI behavior), run it before production code, and confirm the expected failure on missing behavior (not setup).
6. Implement the smallest clean vertical slice to pass, rerun to confirm green, refactor cleanly, and run full regression checks before committing and pushing directly to `main`.

---

## .NET 10 Backend Rules

- Follow **ASP.NET Core Clean Architecture** (.NET 10) with strict inward dependency flow (`Domain` ← `Application` ← `Infrastructure` / `WebApi`). Keep `Domain` free of ASP.NET Core, EF Core, and SignalR dependencies.
- **Authoritative Server Fog-of-War**: All ship placement validation, turn ownership, shot/salvo resolution, bot decisions, badge unlocks, and win checks run strictly on the server. Never serialize hidden opponent ship coordinates to a client before a ship is sunk or the match ends.
- **Real Authentication & Cross-Machine Sync**: Use real account registration/login with secure password hashing and signed auth tokens/cookies across REST and SignalR (`/hubs/match`). Support 6-character harbor room codes, invite links, quick matchmaking, persistent captain profiles/avatars/badges, and automatic reconnect with server-authoritative state hydration (`SyncMatchState`) plus a disconnect grace period.
- **Persistence**: Use EF Core with SQLite as the default local/CI database (cleanly abstracted for PostgreSQL/SQL Server in production). Keep migrations deterministic and tested.
- **Verification**: Run `dotnet build` and `dotnet test` (unit + integration + SignalR hub tests) before pushing any backend change.

---

## Angular 20+ Frontend Rules

- Use **modern Angular 20+** (`angular-developer` skill): standalone components, Angular signals (`signal`, `computed`, `effect`), modern control flow (`@if`, `@for`, `@switch`), and strict TypeScript.
- **Component Structure**: One folder per component containing separate `.ts`, `.html`, and `.scss` files. **Never use inline templates or inline styles** (no single-file components).
- **BEM CSS & Design Tokens**: All CSS class names must follow strict BEM (`block`, `block__element`, `block--modifier`) and consume CSS custom property tokens from `docs/design-system/`. **Zero utility-class CSS frameworks** (e.g., Tailwind) in the Angular app, HTML mocks, or design system.
- **Responsive & WCAG 2.2 AA Accessible**:
  - Verify layouts at phone (`360px`), tablet (`768px`), and desktop (`1280px+`) with zero horizontal overflow.
  - Never rely on color alone: pair hits, misses, sunk vessels, and placement validity with colorblind-safe icons and patterns.
  - Maintain full keyboard and touch playability (arrow keys/WASD grid cursor, `Enter`/`Space` place & fire, `R` rotate, `E` emotes, `M` mute), visible focus rings, ARIA live announcements, and `prefers-reduced-motion` support.
- **Playwright POM E2E Tests**: Organize E2E specs using the Page Object Model (reuse page and component objects for locators/actions; keep visible outcome assertions in specs; cover success, failure, and recovery; no fixed sleeps, skipped tests, or weakened assertions). Multiplayer tests must exercise **two separate logged-in browser contexts** playing a real match over SignalR, asserting fog-of-war integrity, reconnect recovery, safe preset comic emotes, rematch, solo Practice Bot, keyboard play, and responsive breakpoints.

---

## Three.js WebGPURenderer + WebGL2 Fallback Rules

- Encapsulate the 3D scene in a dedicated Angular standalone component (`WebGPURenderer` primary with **automatic, transparent WebGL2 fallback** so every browser and headless Playwright runner renders reliably without fatal errors).
- Craft a real-time 3D ocean with **Gerstner waves, Fresnel shimmer, shoreline foam, and caustics**, harbor island diorama framing, and joyful kinetic VFX (sub-100ms optimistic cannon anticipation, muzzle flash, ballistic 3D cannonball arc, dynamic camera anticipation, volumetric sparkling ocean splash plume, hit fire/smoke, tilted-keel sinking, victory fireworks) targeting **60 fps (`<= 16.7ms`)** on desktop and smooth **30–60 fps** on mobile, with fire-to-splash resolution under 1 second.
- Synchronize 3D raycast picking with an accessible 10x10 DOM/ARIA tactical overlay so pointer, touch, keyboard, screen reader, and Playwright tests operate on identical coordinates.
- Provide a procedural Web Audio nautical soundscape with persistent instant mute (`M`).
- Honor `prefers-reduced-motion` and the in-app reduced-motion toggle by disabling camera shake and toning down particle/arc motion.
- Dispose all Three.js geometries, materials, textures, animation loops, ResizeObservers, audio nodes, and renderer instances cleanly on component destroy (`DestroyRef` / `ngOnDestroy`).

---

## Blender 5.3.0 GLB 3D Asset Pipeline Rules

- Sculpt and export Broadside Bay's stylized 5-ship toy-armada fleet (*Skydeck Monarch*, *Suncrest Ironclad*, *Reef Runner*, *Galehound*, *Skipjack*) and lighthouse harbor island diorama props using **Blender 5.3.0** (`/Applications/Blender.app/Contents/MacOS/Blender`, via Blender MCP or reproducible Blender Python scripts).
- Store reproducible Blender source scripts / `.blend` files in version control (within clean file-size discipline) and export runtime-optimized `.glb` (glTF binary) assets for the Angular frontend.
- Keep silhouettes crisp and readable at both desktop (`1280px+`) and mobile (`360px`) scales, maintain clean manifold geometry and web-friendly triangle/texture budgets, use 100% original models/materials, and verify every exported `.glb` renders properly inside the Three.js scene with expected scale, pivot origin, and material response.

---

## Pre-Push Checklist

Before every push to `origin/main`:

1. Confirm `git status` and `git diff` contain only intended changes (no secrets, `.cache/`, `node_modules/`, build outputs, `__pycache__`, `*.pyc`, `.DS_Store`, or stray temporary captures).
2. Run all applicable automated checks (`node --test tools/workflow/study.test.mjs`, `dotnet test`, Angular build & unit tests, Playwright POM E2E suite, and root `npm test` once configured) and ensure 100% pass.
3. Verify `docs/journeys.md` is reviewed and updated via `creating-journeys`.
4. Fetch and integrate concurrent changes safely (`git fetch origin` + `git rebase origin/main` if needed), rerun checks on the exact revision, push cleanly with `git push origin HEAD:main`, and verify the remote SHA with `git rev-parse HEAD` and `git ls-remote origin refs/heads/main`.
