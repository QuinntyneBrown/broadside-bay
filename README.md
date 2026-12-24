<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/logo-dark.svg">
    <img alt="Broadside Bay" src="docs/assets/logo-light.svg" width="380">
  </picture>
</p>

<p align="center">
  <strong>An original, ultra-fast 2-player online 3D naval battle game for kids and families.</strong>
</p>

<p align="center">
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-blue.svg"></a>
  <a href="docs/project-brief.md"><img alt="Edition: broadside-v1" src="https://img.shields.io/badge/edition-broadside--v1-0d7c8d"></a>
  <a href=".agents/skills/"><img alt="Agent skills: 20 synced" src="https://img.shields.io/badge/agent%20skills-20%20synced-187759"></a>
  <a href="AGENTS.md"><img alt="Shared instructions: AGENTS.md" src="https://img.shields.io/badge/instructions-AGENTS.md-37496b"></a>
</p>

## Overview

**Broadside Bay** ([`QuinntyneBrown/broadside-bay`](https://github.com/QuinntyneBrown/broadside-bay), edition `broadside-v1`) is an original, Battleship-inspired 2-player online naval battle game designed for kids (ages 7–14), families, and friendly rivals playing across desktop (`1280px+`), tablet (`768px`), and phone (`360px`).

Players sign in with real accounts on separate machines, customize persistent captain profiles with avatars and badges, and jump straight into live matches via 6-character Harbor Room Codes, invite links, quick matchmaking, or a solo Practice Bot. The target architecture combines a **`.NET 10`** Clean Architecture server (authoritative fog-of-war anti-cheat, EF Core + SQLite, SignalR real-time cross-machine sync), an **`Angular 20+`** standalone/signal frontend (strict BEM CSS, zero utility frameworks, WCAG 2.2 AA accessibility), a **Three.js `WebGPURenderer`** real-time 3D ocean with automatic **WebGL2** fallback, and **Blender 5.3.0** sculpted `.glb` toy-armada fleet and lighthouse harbor island assets.

This repository was bootstrapped from the `QuinntyneBrown/bozza` template with coding-agent skills from [`QuinntyneBrown/tutti`](https://github.com/QuinntyneBrown/tutti). All Broadside Bay branding, fleet names, characters, 3D assets, shaders, and audio are 100% original IP.

## Table of Contents

- [Current Status: Working Today vs Planned](#current-status-working-today-vs-planned)
- [Architecture and Planned Features](#architecture-and-planned-features)
- [Getting Started](#getting-started)
  - [Prerequisites](#prerequisites)
  - [Quick Start and Verification](#quick-start-and-verification)
- [Local Development](#local-development)
- [Testing](#testing)
- [Repository Layout](#repository-layout)
- [Documentation](#documentation)
- [Contribution Workflow](#contribution-workflow)
- [Security](#security)
- [License](#license)

## Current Status: Working Today vs Planned

This repository is currently in the **foundation, engineering tooling, and upfront planning stage** (`broadside-v1`). The repository workspace, timed research ledger, file-based Issues Viewer, and automated test harness are **working and verified today**; the `.NET 10` backend, `Angular 20+` frontend, Blender 3D assets, and design specs are **planned** upcoming slices.

| Area | Status | What Exists or Is Scheduled |
| --- | --- | --- |
| Project brief & engineering rules | **Working today** | Complete product scope, Review Shots A–E, and architecture rules in [`docs/project-brief.md`](docs/project-brief.md) and [`AGENTS.md`](AGENTS.md) (imported by [`CLAUDE.md`](CLAUDE.md) and [`GEMINI.md`](GEMINI.md)). |
| Agent skill library | **Working today** | 20 identical skills synced across [`.agents/skills/`](.agents/skills/) and [`.claude/skills/`](.claude/skills/) (18 Bozza/Tutti skills plus `create-tutti-jobs` and `creating-journeys`). |
| Timed research ledger CLI & tests | **Working today** | Zero-dependency Node.js CLI ([`tools/workflow/study.mjs`](tools/workflow/study.mjs)) and acceptance tests ([`tools/workflow/study.test.mjs`](tools/workflow/study.test.mjs)) recording real-UTC study receipts under `docs/research/<edition>/<slug>/log.json`. |
| File-based issue tracking & Issues Viewer | **Working today** | Issue conventions and template in [`docs/issues/README.md`](docs/issues/README.md) and [`docs/issues/TEMPLATE.md`](docs/issues/TEMPLATE.md), plus the zero-dependency local Issues Viewer web app in [`tools/issues-viewer/`](tools/issues-viewer/) (`npm run issues` on `http://127.0.0.1:4321/` with live SSE reload), covered by unit tests and Playwright POM E2E tests. |
| Root test scripts, brand assets & journey scaffold | **Working today** | Root [`package.json`](package.json) (`npm test`, `npm run issues`, `npm run test:workflow`, `npm run test:issues:unit`, `npm run test:issues:e2e`), light/dark SVG logos in [`docs/assets/`](docs/assets/), [`.gitignore`](.gitignore), and initialized [`docs/journeys.md`](docs/journeys.md). |
| Timed upfront research & 50-iteration hill-climb | **Planned** | 2h+ (120+ documented minutes) of sequential 15-minute `broadside-v1` studies under `docs/research/broadside-v1/` plus a 50-iteration visual craft hill-climb on Review Shots A–E. |
| Specs, mocks, design tokens & detailed designs | **Planned** | L1/L2 requirements (`docs/specs/`), HTML mocks (`docs/mocks/`), BEM design tokens (`docs/design-system/`), detailed designs (`docs/detailed-designs/`), and numbered issue files (`docs/issues/NNN-*.md`). |
| `.NET 10` backend & SignalR hub | **Planned** | Clean Architecture (`Domain`, `Application`, `Infrastructure`, `WebApi`), real user registration/login, EF Core + SQLite persistence, SignalR `/hubs/match`, authoritative fog-of-war anti-cheat, disconnect/reconnect recovery, and Practice Bot AI. |
| `Angular 20+` + Three.js WebGPU/WebGL2 app | **Planned** | Standalone signal-based UI with separate `.ts`/`.html`/`.scss` files, strict BEM CSS, WCAG 2.2 AA responsive boards (`360px`, `768px`, `1280px+`), Gerstner/Fresnel/foam/caustics 3D ocean, kinetic VFX, and procedural Web Audio with instant mute. |
| Blender 5.3.0 `.glb` 3D asset pipeline | **Planned** | Reproducible Blender source files/scripts and web-optimized `.glb` exports for the 5-ship toy-armada fleet and lighthouse harbor island diorama. |
| Game backend, frontend & 2P multiplayer tests | **Planned** | Backend `dotnet test` (unit + integration + SignalR fog-of-war), Angular unit tests, and Playwright POM E2E tests exercising two separate logged-in browser contexts playing live matches over SignalR. |

## Architecture and Planned Features

Everything below is specified in [`docs/project-brief.md`](docs/project-brief.md) and **planned** for upcoming implementation slices:

- **Gameplay Modes**:
  - **Classic Mode** — Alternating single-shot turns on 10x10 grids until all 5 enemy vessels are sunk.
  - **Kid-Turbo Salvo Mode** — Multi-shot volleys scaled by surviving ships for fast 2–4 minute family rounds.
  - **Solo Practice Bot** — Server-driven AI captains (*Cadet Gull*, *Captain Barnacle*, *Admiral Tide*) available in both Classic and Kid-Turbo Salvo modes.
- **Original 5-Ship Stylized Toy-Armada Fleet (Blender 5.3.0 `.glb`)**:
  - *Skydeck Monarch* (5 cells), *Suncrest Ironclad* (4 cells), *Reef Runner* (3 cells), *Galehound* (3 cells), and *Skipjack* (2 cells), framed by a sculpted lighthouse harbor island diorama.
- **3D Ocean, VFX and Audio (Three.js `WebGPURenderer` + Automatic WebGL2 Fallback)**:
  - Multi-octave Gerstner waves, Fresnel shimmer, shoreline foam, caustics, sub-100ms optimistic cannon firing, sub-1-second fire-to-splash ballistic arcs, sparkling splash plumes, hit fire/smoke, tilted-keel sinking, victory fireworks, and procedural Web Audio SFX with instant mute (`M`). Targets 60 fps (`<= 16.7ms`) on desktop and 30–60 fps on mobile.
- **Server-Authoritative Multiplayer (`.NET 10` + SignalR + EF Core)**:
  - Real registration/login accounts, persistent captain avatars and badges, 6-character Harbor Room Codes, invite links, quick matchmaking, automatic reconnect hydration (`SyncMatchState`) with a disconnect grace timer, and strict server-side fog-of-war (un-sunk enemy ship coordinates are never serialized to opponents).
- **Accessible, Kid-Safe Responsive UI (`Angular 20+`)**:
  - Zero horizontal overflow at `360px`, `768px`, and `1280px+`; colorblind-safe icons and patterns paired with every state; full keyboard (`Arrow`/`WASD`, `Enter`/`Space`, `R`, `E`, `M`) and touch playability; ARIA live announcements; `prefers-reduced-motion` support; and safe preset quick-chat comic emotes with zero unmoderated free-text chat.

## Getting Started

### Prerequisites

**Required today (for the working repository tools, Issues Viewer, and test suite):**

- **Git** (`2.40+` recommended)
- **Node.js `20+`** and **npm `10+`** (workflow ledger and Issues Viewer runtime/unit tests use Node's built-in modules and `node:test`; `@playwright/test` in [`package.json`](package.json) runs the Issues Viewer browser E2E suite)

**Required for upcoming full-stack and 3D slices (planned):**

- **`.NET 10 SDK`** (`10.0.x`) for backend Clean Architecture projects, EF Core migrations, and xUnit tests
- **Angular `20+` CLI** for the frontend workspace
- **Blender `5.3.0`** (`/Applications/Blender.app/Contents/MacOS/Blender` on macOS) for sculpting and exporting `.glb` 3D fleet and harbor props

### Quick Start and Verification

Clone the repository, install Playwright dev dependencies, install Chromium (first-time setup on a fresh machine), and run the full verified test suite:

```sh
git clone https://github.com/QuinntyneBrown/broadside-bay.git
cd broadside-bay
npm ci
npx playwright install chromium
npm test
```

You can also run the zero-dependency checks immediately without installing any npm packages:

```sh
# Run the timed research ledger and Issues Viewer unit suites
node --test tools/workflow/study.test.mjs
node --test tools/issues-viewer/issues-viewer.test.mjs

# Verify both coding-agent skill directories stay identical (empty output = 0 diffs)
diff -rq .agents/skills .claude/skills
```

Expected result from `npm test`:

- `npm run test:workflow` — passes (`tools/workflow/study.test.mjs`, timed research ledger acceptance tests)
- `npm run test:issues:unit` — passes (`tools/issues-viewer/issues-viewer.test.mjs`, metadata, dependency parsing, path containment, and HTTP handler unit tests)
- `npm run test:issues:e2e` — passes (`tools/issues-viewer/e2e/issues-viewer.spec.mjs`, Chromium Playwright POM E2E tests covering live SSE reload, dependency navigation, keyboard/theme persistence, and responsive layouts)

> **Note:** The `.NET 10` backend solution and `Angular 20+` game frontend are not scaffolded yet; their setup and run commands will be added here as those application slices land.

## Local Development

### Working Today: Issues Viewer (`tools/issues-viewer/`)

Browse Markdown issues in [`docs/issues/`](docs/issues/) locally with live SSE reload:

```sh
npm run issues
# Open http://127.0.0.1:4321/ in your browser
# Override the listening port with:
PORT=5000 npm run issues
```

You can also open [`tools/issues-viewer/index.html`](tools/issues-viewer/index.html) directly from disk as an offline fallback and pick the repository folder. See [`docs/issues/README.md`](docs/issues/README.md) for issue numbering and metadata rules.

### Working Today: Timed Research Ledger (`tools/workflow/study.mjs`)

Upfront planning and visual/engineering research for edition `broadside-v1` uses [`tools/workflow/study.mjs`](tools/workflow/study.mjs) (`studyMinutes` = `15` per sequential study, targeting 2h+ / 120+ total documented minutes before implementation):

```sh
# Start (or safely resume) a 15-minute study receipt under docs/research/broadside-v1/<slug>/log.json
node tools/workflow/study.mjs begin broadside-v1 ocean-shaders 15

# Record real observations (>= 10 characters, distinct) every 3-5 minutes as findings emerge
node tools/workflow/study.mjs note broadside-v1 ocean-shaders "Measured Gerstner wave crest readability across 360px and 1280px viewports"

# Check credited elapsed minutes (capped at 7 minutes per gap; resumed offline gaps credit 0 minutes)
node tools/workflow/study.mjs status broadside-v1 ocean-shaders

# After writing report.md (>= 3 distinct source URLs) and a nonempty evidence file, seal the receipt
node tools/workflow/study.mjs finish broadside-v1 ocean-shaders

# Audit one or more completed studies against the 15-minute target
node tools/workflow/study.mjs audit broadside-v1 15 ocean-shaders
```

See [`tools/workflow/README.md`](tools/workflow/README.md) for all receipt validation rules and accepted evidence file extensions. Keep raw temporary captures under `.cache/` or `tmp/` (ignored by [`.gitignore`](.gitignore)) while keeping curated `docs/research/broadside-v1/<slug>/` artifacts trackable.

### Planned Local Development Stack

Once scaffolded in upcoming vertical slices, local development will expand to include:

- **Backend (`.NET 10`)**: ASP.NET Core Web API + SignalR `/hubs/match` hub backed by EF Core and SQLite for zero-friction local runs.
- **Frontend (`Angular 20+` + Three.js)**: Standalone component workspace with separate `.ts`/`.html`/`.scss` files, CSS custom properties from `docs/design-system/`, and `WebGPURenderer` with transparent WebGL2 fallback.
- **3D Assets (`Blender 5.3.0`)**: Reproducible Blender source files/scripts exporting runtime-optimized `.glb` models to the Angular frontend.

## Testing

### Working Today

Run the complete current test suite (`npm test`) or any individual target from [`package.json`](package.json):

```sh
# Run all current suites (workflow ledger + Issues Viewer unit + Issues Viewer Playwright POM E2E)
npm test

# Individual suites:
npm run test:workflow      # node --test tools/workflow/study.test.mjs
npm run test:issues:unit   # node --test tools/issues-viewer/issues-viewer.test.mjs
npm run test:issues:e2e    # playwright test --config=tools/issues-viewer/playwright.config.mjs
```

Once studies are completed under `docs/research/broadside-v1/`, validate them with:

```sh
node tools/workflow/study.mjs audit broadside-v1 15 <slug...>
```

### Planned Automated Verification

Every implementation slice follows strict **ATDD** (start from a failing acceptance test before production code, make the smallest clean change to pass, refactor, and run regressions):

- **Backend (`dotnet test`)** *(planned)*: xUnit unit tests for `BroadsideBay.Domain` (placement validation, Classic & Kid-Turbo Salvo rules, fog-of-war projections, badges, Practice Bot AI) plus `WebApplicationFactory` integration and SignalR hub tests covering auth, room codes, reconnect recovery, and anti-cheat rejection.
- **Frontend unit tests** *(planned)*: Angular component, signal-store, accessibility announcement, and WebGL2 fallback resilience tests.
- **Game Playwright Page Object Model (POM) E2E suite** *(planned)*: Browser tests against the running game using reusable page/component objects, including **two separate logged-in browser contexts** playing live matches over SignalR, fog-of-war payload/DOM checks, mid-match reload reconnect, preset comic emotes, Solo Practice Bot, keyboard-only play, reduced motion, and zero horizontal overflow at `360px`, `768px`, and `1280px+`.

## Repository Layout

Actual files and directories present in the repository today:

| Path | Purpose |
| --- | --- |
| [`README.md`](README.md) | Project overview, current vs planned status, quick start, and contributor guide. |
| [`AGENTS.md`](AGENTS.md) | Canonical repository instructions, Git workflow, ATDD rules, and stack standards. |
| [`CLAUDE.md`](CLAUDE.md) and [`GEMINI.md`](GEMINI.md) | Agent entrypoints importing [`AGENTS.md`](AGENTS.md). |
| [`package.json`](package.json) and [`package-lock.json`](package-lock.json) | Root npm scripts (`issues`, `test`, `test:workflow`, `test:issues:unit`, `test:issues:e2e`) and Playwright test dependency. |
| [`.agents/skills/`](.agents/skills/) | 20 synced coding-agent skills and reference guides. |
| [`.claude/skills/`](.claude/skills/) | Identical mirror of [`.agents/skills/`](.agents/skills/) for Claude Code. |
| [`docs/project-brief.md`](docs/project-brief.md) | Product vision, fleet roster, Review Shots A–E, architecture, and success criteria. |
| [`docs/journeys.md`](docs/journeys.md) | Prioritized user journey table (header scaffold; updated via `creating-journeys` as specs/designs/mocks land). |
| [`docs/issues/`](docs/issues/) | File-based issue conventions ([`README.md`](docs/issues/README.md)) and template ([`TEMPLATE.md`](docs/issues/TEMPLATE.md)). |
| [`docs/assets/`](docs/assets/) | Original Broadside Bay light and dark SVG logos ([`logo-light.svg`](docs/assets/logo-light.svg), [`logo-dark.svg`](docs/assets/logo-dark.svg)). |
| [`tools/issues-viewer/`](tools/issues-viewer/) | Local Issues Viewer web app (`server.mjs`, `issues-viewer-handler.mjs`, `index.html`, `tokens.css`), unit tests, and Playwright POM E2E suite. |
| [`tools/workflow/`](tools/workflow/) | Timed research ledger CLI ([`study.mjs`](tools/workflow/study.mjs)), acceptance tests ([`study.test.mjs`](tools/workflow/study.test.mjs)), and usage guide ([`README.md`](tools/workflow/README.md)). |
| [`.gitignore`](.gitignore) | Excludes dependencies, build artifacts, caches, and temporary captures while keeping curated research receipts trackable. |
| [`LICENSE`](LICENSE) | MIT License text. |

Planned directories to be added in upcoming slices include `docs/research/broadside-v1/`, `docs/specs/`, `docs/mocks/`, `docs/design-system/`, `docs/detailed-designs/`, Blender 3D asset sources, the `.NET 10` backend, and the `Angular 20+` frontend.

## Documentation

- **[Project Brief](docs/project-brief.md)** — Authoritative product scope, game modes, 5-ship fleet, Review Shots A–E, accessibility bar, and system architecture.
- **[Agent and Contributor Instructions](AGENTS.md)** — Direct-to-`main` Git rules, timed research budget, 50-iteration hill-climb protocol, ATDD workflow, `.NET 10` / `Angular 20+` / Three.js / Blender rules, and pre-push checklist.
- **[Issues Guide](docs/issues/README.md)** and **[Issue Template](docs/issues/TEMPLATE.md)** — File-based issue tracking format and local Issues Viewer instructions.
- **[Timed Research Ledger Guide](tools/workflow/README.md)** — Commands, timestamp integrity rules, artifact checklist, and audit checks for `study.mjs`.
- **[User Journeys](docs/journeys.md)** — Ranked user journey inventory maintained with the [`creating-journeys`](.agents/skills/creating-journeys/SKILL.md) skill.
- **[Synced Agent Skills](.agents/skills/)** — Includes [`implementing-issues`](.agents/skills/implementing-issues/SKILL.md), [`implementing-incrementally`](.agents/skills/implementing-incrementally/SKILL.md), [`angular-developer`](.agents/skills/angular-developer/SKILL.md), [`creating-journeys`](.agents/skills/creating-journeys/SKILL.md), [`engineering-requirements`](.agents/skills/engineering-requirements/SKILL.md), [`writing-html-mocks`](.agents/skills/writing-html-mocks/SKILL.md), [`extracting-design-systems`](.agents/skills/extracting-design-systems/SKILL.md), [`writing-software-design-documents`](.agents/skills/writing-software-design-documents/SKILL.md), [`creating-issues`](.agents/skills/creating-issues/SKILL.md), and [`creating-issues-viewer`](.agents/skills/creating-issues-viewer/SKILL.md).

## Contribution Workflow

Read [`AGENTS.md`](AGENTS.md) before making any change. Key rules for every contributor and coding agent:

1. **Direct to `main` (No Feature Branches or Pull Requests)** — Commit small, coherent, verified increments and push directly to `origin/main` (`git push origin HEAD:main`). Fetch and integrate concurrent commits cleanly (`git fetch origin` + `git rebase origin/main` if needed), never force-push, and verify the remote tip after pushing (`git rev-parse HEAD` vs `git ls-remote origin refs/heads/main`).
2. **File-Based Issues Only** — Track all epics and slices in numbered Markdown files under [`docs/issues/`](docs/issues/) copied from [`docs/issues/TEMPLATE.md`](docs/issues/TEMPLATE.md), and browse them locally with `npm run issues`. **Do not use GitHub Issues.**
3. **Research and Visual Craft Gates** — Complete the 2h+ timed upfront research ledger (`broadside-v1`, 15 minutes per sequential study via `tools/workflow/study.mjs`) prior to implementation, and run the 50-iteration design hill-climb anchored on **Review Shots A–E** across `360px`, `768px`, and `1280px+`.
4. **ATDD Vertical Slices** — Follow the definition of done in order: update L1/L2 specs (`docs/specs/`) → refresh [`docs/journeys.md`](docs/journeys.md) via `creating-journeys` → confirm HTML mocks and BEM design tokens for UI work → write detailed design (`docs/detailed-designs/`) → write and run a failing acceptance test (Red) → implement the smallest passing slice (Green) → refactor and run full regressions.
5. **Maintain Skill Parity and Journey Accuracy** — Keep [`.agents/skills/`](.agents/skills/) and [`.claude/skills/`](.claude/skills/) identical (`diff -rq .agents/skills .claude/skills`), and review [`docs/journeys.md`](docs/journeys.md) after every repository change.
6. **Pre-Push Checklist** — Verify `git status` and `git diff` exclude secrets and temporary artifacts, pass 100% of applicable checks (`npm test`, plus `dotnet test` and Angular tests once scaffolded), and verify the remote commit SHA on `origin/main`.

## Security

- **Reporting vulnerabilities**: Please report security vulnerabilities privately through the repository's [GitHub Security tab](https://github.com/QuinntyneBrown/broadside-bay/security) (using GitHub Security Advisories) or by contacting the repository owner directly instead of opening public issues or sharing exploit details publicly. Never commit credentials, tokens, or `.env` secrets.
- **Security and kid-safety by design**: All game rules and hidden ship positions are planned to remain strictly server-authoritative (true fog-of-war anti-cheat), authentication uses salted password hashing and signed tokens, and player communication is restricted exclusively to safe preset quick-chat comic emotes with zero unmoderated free-text chat, ads, or third-party behavioral tracking.

## License

Broadside Bay is licensed under the [MIT License](LICENSE).

This repository started from the `QuinntyneBrown/bozza` template, and the included agent skills come from [`QuinntyneBrown/tutti`](https://github.com/QuinntyneBrown/tutti/tree/e83b92fd05e8845a076bf3abd3ac275365aa8529) under the [MIT License](LICENSE). All Broadside Bay branding, fleet names, characters, 3D models, shaders, and audio are 100% original fictional creations; no Hasbro trademarks or third-party copyrighted assets are used.
