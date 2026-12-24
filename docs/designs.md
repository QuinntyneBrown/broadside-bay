# Broadside Bay — Designs

**Magic Patterns Project Name:** Broadside Bay  
**Stable Project Link:** https://www.magicpatterns.com/os/4aEpTxJ6hFQfT37tr3e9VD  
**MagicOS Project ID (`osId`):** `4aEpTxJ6hFQfT37tr3e9VD`  
**Workspace & Ownership:** `Quinntyne's Workspace` (`owner` permission verified via Magic Patterns MCP `list_projects`)  
**Source Brief:** [`docs/project-brief.md`](project-brief.md) (`broadside-v1`)

---

## Project Frames & Review Shot Mapping

All frames live in the **Broadside Bay** Magic Patterns project ([open canvas](https://www.magicpatterns.com/os/4aEpTxJ6hFQfT37tr3e9VD)) and implement the original Sun-Drenched Toybox-Cinema art direction, 5-ship toy-armada fleet, WCAG 2.2 AA colorblind-safe markers, and safe preset quick-chat comic emotes specified in [`docs/project-brief.md`](project-brief.md):

| Frame | Kind | Review Shot | Stable Magic Patterns Link |
| --- | --- | --- | --- |
| Page 1 | Canvas | Overview | https://www.magicpatterns.com/os/4aEpTxJ6hFQfT37tr3e9VD?file=s5DW47kFuBq3kBD1pzZY4g |
| Broadside Bay | Design (Interactive Flow) | A–E | https://www.magicpatterns.com/os/4aEpTxJ6hFQfT37tr3e9VD?file=qXoQthen8fj85z4tyY9Cm8 |
| Harbor Title & Fleet Showcase | Screen | A | https://www.magicpatterns.com/os/4aEpTxJ6hFQfT37tr3e9VD?file=iNXDvZkPsyerK7dvkAhdpB |
| Captain Sign-In & Harbor Lobby | Screen | E | https://www.magicpatterns.com/os/4aEpTxJ6hFQfT37tr3e9VD?file=f86ep8tsRRKyk86q3co4Ze |
| Ship Placement Deck | Screen | B | https://www.magicpatterns.com/os/4aEpTxJ6hFQfT37tr3e9VD?file=oGxc4Srg26FEEbmEWyrvRC |
| Live Broadside Battle HUD | Screen | C & E | https://www.magicpatterns.com/os/4aEpTxJ6hFQfT37tr3e9VD?file=iXtxcihDrN1d2JnppovYnr |
| Victory Fireworks & Rematch Podium | Screen | D | https://www.magicpatterns.com/os/4aEpTxJ6hFQfT37tr3e9VD?file=mHVSfxdHWesYUexHFpvGsL |
| Project Brief | Markdown | Reference | https://www.magicpatterns.com/os/4aEpTxJ6hFQfT37tr3e9VD?file=tHex7eeA4qWcWg1NufbpYP |

---

## Setup & Verification Notes

- **Ownership & Access:** Confirmed `Broadside Bay` (`4aEpTxJ6hFQfT37tr3e9VD`) appears under `owner` permission in `list_projects` and resolves cleanly via `list_files(osId="4aEpTxJ6hFQfT37tr3e9VD")` and `HTTP 200` at https://www.magicpatterns.com/os/4aEpTxJ6hFQfT37tr3e9VD.
- **MagicOS Credit Fallback:** The initial `ask_magicos` generation thread (`d39c4c60-8781-40b2-b259-c57cc7d8d533`) stopped because the Magic Patterns workspace was out of MagicOS credits; per Magic Patterns MCP guidelines, the full 5-screen interactive design and `Project Brief` markdown frame were authored directly with the project tools (`create_frame`, `write_file`, `edit_file`, `check`, `preview_design`, `done`). If credits are added later, the thread can be resumed with `threadId: d39c4c60-8781-40b2-b259-c57cc7d8d533`.
- **Build & Visual Verification:** `check(osId="4aEpTxJ6hFQfT37tr3e9VD")` type-checked cleanly and built all 6 design/screen frames with zero errors; live desktop (`1280×900`) and mobile (`390×844`) `preview_design` renders were inspected across screens prior to finalizing with `done`.
- **Note on Styling Boundary:** Inside MagicOS, frames follow Magic Patterns' Tailwind v4 convention (`@theme` in `index.css`). Downstream local HTML mocks (`docs/mocks/`), design system (`docs/design-system/`), and the Angular 20+ application must follow strict BEM CSS + CSS custom property tokens with zero utility CSS frameworks per [`AGENTS.md`](../AGENTS.md).
