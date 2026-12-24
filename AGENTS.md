# Broadside Bay

**Display Name:** Broadside Bay · **Repository:** `broadside-bay` · **Canonical URL:** https://github.com/QuinntyneBrown/broadside-bay

Read [`docs/project-brief.md`](docs/project-brief.md) as the source of truth for product scope, visual craft, accessibility, and system architecture.

---

## Branching and Pushing (Direct to `main`)

- There are **no feature branches and no pull requests**.
- Commit small, coherent, verified increments and push **directly to `origin/main`**.
- Never force-push, never discard others' work, and never skip or weaken tests to pass a push.
- After every push, verify the remote branch tip matches the pushed commit using `git ls-remote origin refs/heads/main`.

## Issue Tracking

- Track all work in numbered Markdown files under `docs/issues/`. Copy `docs/issues/TEMPLATE.md`, follow `docs/issues/README.md`, and browse with `npm run issues`.
- **Do not use GitHub Issues.**

## User Journeys

- After every repository change, apply the `creating-journeys` skill (`.agents/skills/creating-journeys/SKILL.md`) to review and update `docs/journeys.md` before committing or handing off.
- Include journey updates in the same commit; leave an already accurate table untouched.

## ATDD & Definition of Done

Build every change in thin, verifiable vertical slices using **Acceptance Test-Driven Development (ATDD)**:

1. Update or add requirements in `docs/specs/` (L1/L2) first.
2. Refresh `docs/journeys.md` via `creating-journeys`.
3. For UI work, confirm designs, HTML mocks (`docs/mocks/`), and design tokens (`docs/design-system/`) before implementing Angular components.
4. Write or update the detailed design in `docs/detailed-designs/`.
5. **Start implementation from a failing acceptance test** (Playwright POM E2E test for user journeys and/or `.NET` integration/domain test for server behavior).
6. Implement the minimal clean vertical slice to pass the acceptance test, refactor cleanly, and run all required checks before committing and pushing directly to `main`.

---

## .NET Backend Rules

- Follow **ASP.NET Core Clean Architecture** with strict inward dependency flow (`Domain` ← `Application` ← `Infrastructure` / `WebApi`). Keep `Domain` free of ASP.NET Core, EF Core, and SignalR dependencies.
- **Authoritative Server Fog-of-War**: All ship placement validation, turn ownership, shot/salvo resolution, bot decisions, and win checks run strictly on the server. Never serialize hidden opponent ship coordinates to a client before a ship is sunk or the match ends.
- **Real Authentication & Cross-Machine Sync**: Use real account login with secure password hashing and signed auth tokens/cookies across REST and SignalR (`/hubs/match`). Support automatic reconnect with server-authoritative match state hydration (`SyncMatchState`) and a disconnect grace period.
- **Persistence**: Use EF Core with SQLite as the default local/CI database (cleanly abstracted for PostgreSQL/SQL Server in production). Keep migrations deterministic and tested.
- **Verification**: Run `dotnet build` and `dotnet test` (unit + integration + SignalR hub tests) before pushing any backend change.

---

## Angular Frontend Rules

- Use **modern Angular**: standalone components, Angular signals (`signal`, `computed`, `effect`), modern control flow (`@if`, `@for`, `@switch`), and strict TypeScript.
- **Component Structure**: One folder per component containing separate `.ts`, `.html`, and `.scss` files. **Never use inline templates or inline styles** (no single-file components).
- **BEM CSS & Design Tokens**: All CSS class names must follow strict BEM (`block`, `block__element`, `block--modifier`) and consume CSS custom property tokens from `docs/design-system/`. **Do not use utility-class CSS frameworks** (e.g., Tailwind) in the Angular app, HTML mocks, or design system.
- **Responsive & WCAG 2.2 AA Accessible**:
  - Verify layouts at phone (`360px`), tablet (`768px`), and desktop (`1280px+`) with zero horizontal overflow.
  - Never rely on color alone: pair hits, misses, sunk vessels, and placement validity with color-blind-safe icons and patterns.
  - Maintain full keyboard playability (arrow keys/WASD grid cursor, `Enter`/`Space` place & fire, `R` rotate, `E` emotes, `M` mute), visible focus rings, ARIA live announcements, and `prefers-reduced-motion` support.
- **Playwright POM E2E Tests**: Organize E2E specs using the Page Object Model. Multiplayer tests must exercise **two separate logged-in browser contexts** playing a real match over SignalR, asserting fog-of-war integrity, reconnect recovery, emotes, rematch, solo Practice Bot, keyboard play, and responsive breakpoints.

---

## Three.js + WebGPU Rules

- Encapsulate the 3D scene in a dedicated Angular standalone component (`WebGPURenderer` primary with **automatic, transparent WebGL2 fallback** so every browser and headless Playwright runner renders reliably without fatal errors).
- Craft animated turquoise/golden-hour ocean shaders, harbor island diorama framing, and joyful kinetic VFX (cannon recoil, arcing tracer, water plume, hit burst, tilted-keel sinking, victory fireworks) while keeping **fire-to-splash responsiveness under 1 second**.
- Synchronize 3D raycast picking with an accessible 10x10 DOM/ARIA tactical overlay so pointer, touch, keyboard, screen reader, and Playwright tests operate on identical coordinates.
- Honor `prefers-reduced-motion` and the in-app reduced-motion toggle by disabling camera shake and toning down particle/arc motion.
- Dispose all Three.js geometries, materials, textures, animation loops, ResizeObservers, and renderer instances cleanly on component destroy (`DestroyRef` / `ngOnDestroy`).

---

## Blender 5.3 3D Asset Rules

- Sculpt and export Broadside Bay's stylized 5-ship fleet (*Skydeck Monarch*, *Suncrest Ironclad*, *Reef Runner*, *Galehound*, *Skipjack*) and harbor island diorama props using **Blender 5.3** (via Blender MCP or reproducible Blender Python scripts).
- Store reproducible Blender source scripts / `.blend` files in version control (within clean file-size discipline) and export runtime-optimized `.glb` (glTF binary) assets for the Angular frontend.
- Keep silhouettes crisp and readable at both desktop and `360px` mobile scales, maintain clean manifold geometry and web-friendly triangle/texture budgets, and verify every exported `.glb` renders properly inside the Three.js scene with expected scale, pivot origin, and material response.

---

## Pre-Push Checklist

Before every push to `origin/main`:

1. Confirm `git status` and `git diff` contain only intended changes (no secrets, build caches, `__pycache__`, `*.pyc`, `.DS_Store`, or stray artifacts).
2. Run all applicable automated checks (`dotnet test`, Angular build & unit tests, Playwright POM E2E suite, and root `npm test` once configured) and ensure 100% pass.
3. Verify `docs/journeys.md` is up to date once specs/designs/mocks exist.
4. Push cleanly with `git push origin main` and verify the remote SHA with `git ls-remote origin refs/heads/main`.
