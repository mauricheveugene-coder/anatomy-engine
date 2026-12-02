# Anatomy Engine V14.0 Beta 1

Experimental, separately versioned snapshot of the Anatomy Performance integration branch. This is not a stable release and is not the latest combined main branch.

- Source snapshot: a419f57c471d3b65a21d62166a5029f516281f13 (V13.15; PR #79)
- Main branch at snapshot creation: 5e8cf544377c32321830556e43017d538defa48b
- Main and performance integration diverged; the 147 main-only commits observed at preparation time are not included here. Main and the existing GitHub Pages site must not be changed by this release.
- The core app's existing subsystem version labels are retained to preserve the tested code.

## Included
- CPU/GPU rigid rendering path, mobile pixel budget, diagnostic panel, render lifecycle, memory and upload optimizations.
- Render normal repair enabled by default; raw geometry is retained for diagnosis.
- Experimental safe ligament collision review and localized correction; not enabled automatically.
- Lazy eye loading and skeleton-only initial display.
- Existing Anatomy Studio and organ modules at the source snapshot.

## Validation and known limitations
- Unified performance gate: success (run 46826138882).
- Browser regression run 46826138891: Chromium confirmed the 483-model render normal gate and organ startup/visibility test. The complete browser suite failed at airway cartilage readiness (tests/browser-smoke.cjs:90); other jobs were still running during preparation.
- V13.14 WebKit: 21/24 sampled bands received approved correction candidates; remaining collisions and dynamic poses require further work. This does not mean 21 bands are entirely collision-free.
- No physical iPhone benchmark, clinical validation, or complete collision certification.
- Existing attribution and license notices are preserved unchanged. The source inventory is not a new independent commercial-license audit; Studio source provenance caveats remain in studio/ENGINE-SOURCE-NOTICE.md.

## Run locally
Extract the source ZIP. From its root, run `python3 -m http.server 8000` and open http://localhost:8000/ in a WebGL-enabled browser. Opening index.html directly may fail because modules fetch JSON files. For an iPhone, use a separately hosted HTTPS copy or a trusted local server reachable from the phone; this release does not change production hosting.

## Rollback
The working main branch remains unchanged. This beta is a separate branch and source release; reverting to the existing published site requires no migration. Further experiments should use new commits/branches, not rewrite this release snapshot.
