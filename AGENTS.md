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


## Unified chat report and action buttons — all Anatomy Engine conversations
- Before every project report, read the current main version of AGENTS.md and AAA-PROGRESS.md. Use one Russian-language report format across MP, Body, Skeleton, Sculpt and every other subsystem, in ChatGPT and Codex. Report the two real progress scores (three decimal places), current update, verified results, CI state and blockers. Do not invent percentages or claim publication before it occurs.
- Use one compact report card with the update name and status. Put the `?` button at the top right. Below it use the same full-width outlined buttons in this exact order, with these exact labels:
  1. `Последний тест ↗` — open the actual most recent relevant CI run for the reported revision, not an older successful result or a guessed URL.
  2. `Открыть Anatomy Engine ↗` — open https://mauricheveugene-coder.github.io/anatomy-engine/ (published app, not a local file, not TATTOO 3D).
  3. `Проверить отчёт` — submit a follow-up to refresh the actual PR, GitHub CI, main, evidence and both scores; identify the current revision/PR.
  4. `Внести` — submit a follow-up to verify current head, mandatory checks and compatibility with current main, preserve concurrent changes and merge only after successful required checks. Never bypass a failed, pending or missing check. Never merge duplicates.
- The `?` action submits a follow-up explaining briefly what is being done in this update, why, and what remains. Keep it in the same position in every report. Do not add, rename, combine or remove approved controls arbitrarily. Do not substitute a PR link for the last test. If no test URL has been verified, state that it is unavailable rather than inventing one; disable that link if supported.
- For an already verified merged update, use the previously approved completed state: `Интеграция GitHub ↗` (actual merge), `Открыть Anatomy Engine ↗`, `Проверить отчёт`, `Внесено ✓` (non-action status), `Продолжить` (next major task). Retain the top-right `?`. Do not claim a button can create or switch to a new chat automatically unless the client actually supports it.
- Render real actionable controls where the client supports them; otherwise use ordinary links and clearly labeled text commands with the same order. No additional decorative controls or images. These are chat report conventions, not changes to the Anatomy Engine web application. Existing messages and independently open chats cannot be retroactively edited or synchronized by a repository file; all agents should read these shared rules on their next project turn.
