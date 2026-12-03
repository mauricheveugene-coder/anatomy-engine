# Anatomy Engine — instructions for coding agents

Read AAA-PROGRESS.md before changing the engine. This repository is developed concurrently by multiple agents; use a fresh branch from current main, small reviewable commits and never force-push or overwrite another subsystem. Rebase or merge non-conflicting changes; stop on unresolved conflicts. Preserve the published GitHub Pages app and mobile-first UI.

## Priorities
- Target iPhone 15 Pro / Safari, with measured frame time, memory, input responsiveness and correct anatomy. Do not equate synthetic tests with real-device FPS or claim arbitrary AAA completion percentages.
- Keep independent engine boundaries for skeleton, muscles, ligaments, cartilage, organs and rendering; respect the shared worker budget. Retain exact attachment, collision, volume and topology behavior. Do not trade anatomy for speed silently.
- Only skeleton visible at startup; organs, cartilage and ligaments are distinct categories. Keep established controls and avoid reintroducing removed menu shortcuts.
- No external code/assets without checking commercial use, modification, redistribution and attribution terms.

## Validation and release
- Run relevant Node regression tests and .github/workflows/modular-smoke.yml checks; browser tests use Chromium and WebKit with a local HTTP server. The experimental ligament pipeline uses ?ligamentGeometryWorker=3; do not make it the default before app-level tests and device measurements.
- Inspect real CI results, record failures and limitations in AAA-PROGRESS.md. A green targeted test is not a green full suite. Increment service worker CACHE when changing shipped assets.
- For a larger Codex task: start with full-app browser regression failures, benchmark ligament activation and continuous pose edits, then implement the next measurable bottleneck in a separate branch. Preserve precision and do not render stale pose geometry as current. GPU deformation must be validated against exact CPU reference before enabling.

## Unified development score — ChatGPT and Codex
- Read `AAA-TASKS.json` together with `AAA-PROGRESS.md`. Run `node scripts/aaa-progress.cjs` to calculate the two independent scores. Report development (implemented/40, three decimals) and AAA acceptance (verified/10, three decimals).
- The 40 milestones are a fixed equal-weight checklist, not measured effort or certification. Mark implemented only when the exact stated scope is integrated into main, backed by specific current source evidence and reproducible tests or documented code inspection. Record path, marker and revision; reopen regressions. Do not change IDs, weights or denominator without explicit user agreement. Do not count unmerged work or substitute synthetic operation counts for device results. The script checks markers; it does not prove behavioral correctness.
- Work in substantial batches; don't ask for confirmation of each small step. Keep separate branches for independent Codex work, rebase before integration, and preserve concurrent changes. Append a concise batch report, evidence, test status, and blockers to AAA-PROGRESS.md. Report failures accurately.
- Next priorities: T03 (full current Chromium/WebKit smoke, investigate nasalPoseAt timeout), L04 (continuous ligament movement without missing/stale geometry), P03 (real iPhone benchmark). Do not weaken tests to claim a milestone.

## Cross-dialog handoff
- Before continuing work in a new chat or agent session, read [PROJECT-STATE.md on project-state](https://github.com/mauricheveugene-coder/anatomy-engine/blob/project-state/PROJECT-STATE.md), its active-work.json and the relevant subsystem journal. This is the cross-dialog checkpoint; main remains the code source of truth.
- Reuse verified results for the same SHA; refresh pending/changed checks, never transfer results to a new SHA. After substantial batches persist exact head/base, PR, CI run IDs, measured results, blockers and next action in project-state, using a checked ref update and preserving other agents' records. Do not merge the state branch into main or put credentials in the journal.
- End ChatGPT work reports with separate actions: Проверить (status only), Продолжить (next approved step), Улучшить (fix/improve). Keep validation gates and real-device acceptance distinct.
