# Experimental XPBD tissue kernel

Standalone module, not connected to live anatomy. Uses tetrahedral signed volumes, normalized local volume constraints and edge distance constraints with XPBD compliance; zero inverse mass denotes kinematic anchors. No calibrated material, Hill activation, SDF collision, or anatomical tetrahedralization yet. Caller owns anchor motion and must restore invalid external anchor poses; rejected steps roll back dynamic positions/velocities, not earlier anchor changes. Use consistent units and do not interpret compliance as Young's modulus. Based on the published XPBD method (Macklin, Müller, Chentanez, 2016, DOI 10.1145/2994258.2994272); independently written, no external code or assets copied.

Run: node tests/xpbd-tissue.cjs

## v0.2
A tapered 36-vertex, 48-tetrahedron block is compressed by moving end anchors over 90 steps, then settled for 90 steps. `step({anchors})` via the second options argument validates and atomically rolls back anchor moves along with dynamic state. Legacy `pin()` still changes positions immediately. Demo: `studio/xpbd-lab.html`. Run `node tests/xpbd-muscle-demo.cjs`. Parameters are numerical trial settings only.

## v0.3: active fiber target metric
The target metric contracts along a normalized global rest-space fiber axis by lambda=1-0.25*activation and expands orthogonally by 1/sqrt(lambda). Its determinant is 1. Edge targets are derived from this metric; local volume constraints remain active. Zero activation preserves legacy distances. This is a geometric active-strain approximation, not Hill force production; no force/stress calibration or collision constraints. One-end-fixed and both-end-fixed trials are provided; fixed-end length is isometric, not a validated isometric force measurement. Run `node tests/xpbd-active-muscle.cjs`.

## v0.4: passive tendon zones
Optional `activeWeights` (one 0–1 weight per vertex) blend the active target metric and numerical edge compliance with `passiveCompliance`. Zero-weight edges retain rest targets; endpoints remain kinematic. A 52-vertex, 72-tetrahedron trial uses passive ends and graded transitions, with 10x lower numerical edge compliance at the passive ends. These are not material moduli or measured tendon strains. No tendon rupture, force calibration or SDF. Run `node tests/xpbd-tendon.cjs`.

## v0.5: sampled SDF contact
Optional `sdf(x,y,z)` returns finite signed distance in the same units as positions (positive outside). `contactMargin` is a clearance, `contactEpsilon` a finite-difference gradient step, and `contactTolerance` the allowed final clearance deficit. Unilateral vertex projection after each solver iteration; immovable anchors remain unchanged; invalid field samples, impossible final clearance and unsafe volume reject the entire step. Plane and cylinder demos are analytic; the UI obstacle silhouette is schematic. This is discrete vertex contact, NOT triangle/edge collision, CCD, friction, self-collision, or real skeleton SDF integration. Run `node tests/xpbd-contact.cjs`.

## v0.6: sampled boundary and motion contact
Optional `surfaceSamples` (0–8 barycentric subdivisions per exterior triangle, 0 disables) creates deduplicated edge and face sample constraints with inverse-mass-weighted projection. `sweepSamples` (0–16) checks interior points along straight previous-to-final trajectories against physical zero distance; the final surface and vertices enforce clearance. Failed or invalid samples roll back the step, including anchors. The cylinder center moved to -2.05 to start clear under the denser check. These are discrete sample tests, not certified CCD or complete triangle collision; thin features or fast trajectories may still be missed. Costs grow with sample count. Run `node tests/xpbd-surface-contact.cjs`.
