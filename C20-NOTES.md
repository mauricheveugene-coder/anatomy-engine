# C20 — cartilage system audit and optimization

Scope: C17 geometry baseline, 206 bones, 601 cartilage meshes, 546 articular contacts. C18 and C19 remain separately pending; Sculpt ear preview is not integrated into skeletal cartilage. Re-audit when those geometries are integrated. No anatomy or license changes in the C20 runtime optimizations.

## Verified CI evidence (commit 11dac2ef, 2026-12-01)
- Render: 312,029 original bone triangles; 269,201 at full-body zoom (13.7% fewer); 89,392 in a selected 4x close-up (71.4% fewer than total). Pixel count 913,536 -> 513,864 at full-body zoom (43.75% fewer); full render resolution at 4x with adaptive load scaling disabled.
- LOD visual comparison: worst silhouette difference 0.2052% across 8 browser/view pairs; no anatomical validation implied.
- Dynamic close-up: cartilage 161,160 -> 10,798 submitted triangles (93.3% fewer); muscle 27,428 -> 0 in that particular viewport, not a general reduction.
- Exact synthetic buffer partial upload 7,200 -> 216 bytes; 80 refit comparisons passed. These are unit test workloads, not device-wide memory/transfer reductions.
- SDF cache and tendon mask reuse confirmed in Chromium and WebKit. All 546 articular contacts returned finite residuals, but maximum residuals were 4.317 mm Chromium and 4.350 mm WebKit; contact accuracy remains an open issue.
- CPU occlusion found zero additional hidden bones in sampled views and incurred up to 18.5 ms CPU cost in Chromium. Keep it opt-in.
- Headless input-to-two-rAF median, cartilage off/on: Chromium 222.05/685.35 ms; WebKit 249/496 ms. Earlier C20 snapshot cb58ed57: Chromium 232.30/684.75 ms; WebKit 173.5/314 ms. This is noisy separate-run CI data, NOT proof of FPS gains, and the cartilage path remains expensive. Need controlled A/B on identical hardware and repeatable iPhone tests.
- Skeleton topology audit: 6 degenerate triangles, 2,481 boundary edges, 3,999 nonmanifold edges, 156 inconsistent edges. Packed index topology, not welded or clinical validation. No destructive repair as part of renderer optimization.

## Release gate
C20.8 MuJoCo changes pending latest CI at audit time. Merge latest Sculpt main into the C20 branch only, retain Sculpt assets and navigation, update service worker cache namespace to prevent stale runtime at eventual deployment. Main stays untouched until integration tests pass. Do not equate synthetic timings with device FPS.

## C20.10 contact target reuse
Cache only the rest-extrusion compression target when the full participating bone-frame signature and SDF revision are unchanged. Continue viscoelastic integration and residual sampling each step. Explicitly invalidate on field revision and margin changes. Exact reference-vs-cache test added (180 steps). No contact penetration correction or geometry changes in this patch.

## C20.11 topology repair candidate
Generate a separate repaired index candidate in CI, retaining all vertices and all nonzero-area triangle order/winding. Exact integer cross product identifies zero-area triangles. Report coincident vertices, duplicate face orientation, and index versus diagnostic welded edge topology for each bone. No vertex welding, hole closing, original data replacement, or collider change. Candidate must be visually and topologically reviewed before runtime integration.

## C20.12 contact map
Opt-in test-only snapshot samples the actual deformed outer vertices against declared opposing bone SDFs, records negative distances over 0.1 mm, and draws red x-ray cross markers. CI saves full view and worst-site close-up PNGs plus per-mesh/vertex JSON. No automatic deformation or topology change. This is vertex sampling, not continuous triangle collision or full cartilage/own-bone attachment validation.

## C20.13 shoulder registration candidate
C20.12 Chromium/WebKit sampled 32,149 free vertices: 713/711 penetrations >0.1 mm, worst 4.320/4.336 mm in left shoulder. Four shoulder shells account for 425/426 penetrations. Original shoulder shell thickness is at most 2 mm, so increasing the compression limit is not a valid general fix. C20.13 tests a bounded rigid humerus translation candidate (up to 5 mm, 0.5 mm grid) on both shoulder pairs against opposing SDFs, including base and outer vertices. It keeps both shell and bone field aligned, rejects worsening per-shell depth or aggregate counts, and saves the measured candidate. No runtime pose or source geometry modification; a single pose is not an anatomical or kinematic validation. Topology candidate removed exactly 6 zero-area triangles, remaining 0; original remains intact.

## C20.14 paired actual shoulder renders
Both browser C20.13 registration searches found shifts [4.5,-2,0.5] and [-4.5,-2,0.5] mm: 425 outer penetrations -> 1, 363 base penetrations -> 0, maximum 4.317 -> 0.130 mm in the tested pose. Preview renders full original bone triangles, actual posed cartilage and negative-distance markers, identical orthographic camera before/after, no runtime pose modification. Save four PNGs per browser. The candidate must still be checked in motion; no claim of validated anatomy.

## C20.15 fixed correction motion gate
C20.14 paired actual 732x1248 renders verified on Chromium and WebKit. New test sweeps 10 static shoulder configurations (initial, abduction 0–180 degrees, flexion 30/56/90, combined 90/56), records actual constrained joint angles, and compares the exact same fixed correction vectors against unmodified pose. Marks worsening loss/base/outer depth; does not force a pass or integrate the shift into the rig. The current correction is not yet a validated motion model.

## C20.16 socket-relative correction audit
Compare the previous fixed-world shift with a shift transported in the current scapular frame. For every sampled pose, independently reject candidates that worsen base/outer penetration counts, maximum depths, per-shell depths or total squared penetration. Keep zero correction as fallback. Save a genuine paired render of the worst remaining guarded pose and assert all joint angles restored. This is diagnostic candidate selection, not a smooth runtime correction, nor proof that socket clearance, bone collision, attachments or real anatomical joint translation are acceptable.

## C20.17 humeral head pivot audit
Fit a sphere to the original shoulder articular base coordinates (146 left, 140 right vertices); fitted centers [161.5244,-75.5369,1314.7230] and [-161.5028,-75.6382,1314.7580] mm, radii 21.542/21.515 mm, RMS radial residuals 0.663/0.710 mm. Existing pivots ±158,-76,1312 are about 4.5 mm away. Test the alternate flexion/abduction pivot in 10 static poses without altering source meshes or runtime settings. Compare the same undeformed cartilage geometry, separate from viscoelastic history, and save actual paired worst-pose renders with an identical camera target. This is a geometric proxy; the candidate can fail, and axial rotation, scapular rhythm and complete joint constraints are not validated.

## C20.19 transported humeral pivot experiment
C20.18 all six relevant checks passed. Sphere-fit pivot improved both sides in nine of ten sampled poses, unchanged at zero abduction; worst left combined pose 12.772 -> 9.320 mm, left 180-degree abduction 10.503 -> 4.206 mm. Not sufficient for runtime release. C20.19 evaluates a fitted pivot transported by the current scapular rigid frame before each subsequent shoulder flexion/abduction transform, rather than reusing a fixed world position after girdle movement. Compare identical undeformed cartilage, fixed original pivot, static fitted pivot and transported fitted pivot in the same ten poses. Save actual worst-pose before/after PNGs; no runtime correction enabled. Other rotation axes, full bone collisions, joint spacing and muscle/IK integration remain unvalidated.
