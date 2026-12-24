# Broadside Bay Issues

All epics and vertical implementation slices for **Broadside Bay** are tracked as numbered Markdown files in `docs/issues/`. **Do not use GitHub Issues.**

## Local Launch

Start the zero-dependency Issues Viewer against this checkout:

```sh
npm run issues
```

Then open **http://127.0.0.1:4321/** in your browser.

- Override the port with `PORT=5000 npm run issues` (or `node tools/issues-viewer/server.mjs`).
- Live reload watches `docs/` via Server-Sent Events (`/api/events`) and refreshes in place as Markdown files change.
- Offline fallback: open `tools/issues-viewer/index.html` directly from disk and choose the repository (or `docs/`) folder.

## Creating an Issue

1. Copy [`TEMPLATE.md`](TEMPLATE.md) to the next zero-padded 3-digit number (`001-short-slug.md`, `002-short-slug.md`, ...). Never reuse or backfill numbers.
2. Start with a `# NNN — Title` heading.
3. Include one metadata line containing `**Status:**` with fields separated by ` · `:

   `**Status:** Open · **Type:** Slice · **Journey:** J01 · **Effort:** 1 day · **Depends on:** None`

   - **Status**: `Open`, `In progress`, or `Completed` (`Done` / `Closed` also count as completed).
   - **Type**: `Slice` or `Epic` (epics are excluded from slice completion and effort totals).
   - **Journey**: a journey code from [`../journeys.md`](../journeys.md), or `n/a`.
   - **Effort**: estimated days (slices should stay `<= 3` days).
   - **Depends on**: comma-separated issue numbers (e.g. `#001, #002`) or `None`. You can also list linked prerequisite issues under `## Dependencies`; the viewer computes blocked vs ready indicators in the rail and interactive **Depends on** / **Blocks** navigation in the detail header.
4. Use Markdown task lists (`- [ ]` / `- [x]`) to track completion and relative links (e.g. `../specs/L2.md` or `001-prerequisite.md`) for requirements, designs, and dependencies.
5. Add every new epic and slice to the index below.

## Index

| Issue | Title | Type | Status | Journey | Effort |
| --- | --- | --- | --- | --- | ---: |
| — | *No issues filed yet.* | — | — | — | — |
