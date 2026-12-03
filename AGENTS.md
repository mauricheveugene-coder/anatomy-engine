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
