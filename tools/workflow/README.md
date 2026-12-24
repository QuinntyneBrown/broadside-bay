# Timed Research Ledger for Broadside Bay

Each upfront study investigates a concrete Broadside Bay game craft, visual, audio, UX, or architectural question for edition `broadside-v1` (budgeting `studyMinutes` = `15` per sequential study, totaling 2h+ / 120+ documented minutes across sequential planning and research passes before implementation). Use Node 20 or later from the repository root.

```sh
node tools/workflow/study.mjs begin broadside-v1 ocean-shaders 15
node tools/workflow/study.mjs note broadside-v1 ocean-shaders "Describe the first source, observation, or A/B measurement"
node tools/workflow/study.mjs status broadside-v1 ocean-shaders
node tools/workflow/study.mjs finish broadside-v1 ocean-shaders
node tools/workflow/study.mjs audit broadside-v1 15 ocean-shaders
node --test tools/workflow/study.test.mjs
```

## Recording Rules

- Use the actual lowercase alphanumeric/hyphen `edition` (e.g., `broadside-v1`), `slug`, and integer target (`1–22` minutes, `15` for `broadside-v1`).
- Record real UTC timestamp receipts in `docs/research/<edition>/<slug>/log.json` via `study.mjs`. Never fabricate timestamps, pad time, or enter secrets/confidential information.
- Record meaningful observations (`note`, at least 10 characters each) as findings emerge, every 3–5 minutes and before handoff. Each recorded gap credits **at most 7 minutes**.
- Use `status` to check elapsed credited minutes through the last recorded event. `finish` appends the final timestamp and validates all completion gates before marking the receipt complete.
- After an interruption, fetch the latest receipt and run `begin` with the same edition, slug, and target once before resuming. It preserves all prior observations and records a `resumed: true` boundary so the entire offline gap earns **0 minutes**. Completed receipts stay immutable.

## Required Study Artifacts

In `docs/research/<edition>/<slug>/`, keep together:

1. **`log.json`** — Generated real-UTC receipt with at least **3 distinct observations** (`>= 10` characters each) and credited minutes meeting the study target (`1–22` minutes).
2. **`report.md`** — Structured findings citing **at least 3 distinct source URLs** (`https://...` or `http://...`), exact timestamps, viewports, capture conditions, tradeoffs, and the selected Broadside Bay approach. Never copy or redistribute third-party artwork, logos, audio, or trademarks.
3. **Nonempty Evidence File** — At least one nonempty (`> 0` bytes) comparison capture or executable probe (`.png`, `.webp`, `.jpeg`, `.jpg`, `.csv`, `.webm`, `.mp4`, `.wav`, `.svg`, `.html`, `.mjs`, `.js`, `.ts`, `.py`, `.glb`, `.gltf`, `.glsl`, `.wgsl`) alongside `log.json` and `report.md`. Keep heavy raw temporary captures out of Git (in `.cache/` or ignored temporary paths).

## Auditing Completed Studies

`audit <edition> <target> <slug...>` validates one or more distinct completed study slugs. It rejects missing or unfinished records, duplicate slugs, target mismatches, future or reversed timestamps, insufficient credited minutes, fewer than three distinct observations, fewer than three distinct linked URLs, or missing/empty evidence files.
