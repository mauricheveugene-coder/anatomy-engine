# Modular Anatomy Platform V1

Staged migration, not a rewrite. Preserve existing geometry, draw order, poses, SDF and assets. Host provides module IDs, dependency graph, read-only pose/field revision and visibility access, opt-in CPU profiling. Render timings include nested stage timings; do not sum them. GPU timing is not measured. Fat is planned. Skeleton, tendon, nerve, vascular and lymphatic are cataloged but not individually dispatched. Existing organ draw includes several of those tissues. No worker pool yet.

## Migration order
1. Browser and pose regression baseline.
2. Skeleton pose authority and shared collision query facade (mm, bone IDs, revision counters).
3. Rebase and validate separate Ligament Core V2 PR #80.
4. Muscle and tendon: retain XPBD, activation, volume, anchor and worker paths.
5. Cartilage and dental: retain mesh and contact logic.
6. Organ, nerve, vascular, lymphatic: extract lifecycle and rendering adapters.
7. Skin and fat deformation.
8. Bounded shared worker pool, transferable buffers, cancellation and stale revision rejection; retain single GPU owner.

## Release gates
Unit tests, actual browser startup, visibility/filter controls, pose sweeps, mesh and collision regression, iPhone FPS/CPU/memory and service worker update. No claimed FPS gains without measurement. No new dependencies or assets; preserve attribution. Main remains unchanged until review.
