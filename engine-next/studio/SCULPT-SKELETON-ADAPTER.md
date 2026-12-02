# Sculpt Skeleton Adapter 0.1.0

Read-only adapter for actual renderer packed positions (stride six) and local bone indices. Rest pose only. Uses AnatomyLigaments.create output A.rest/B.rest to map legacy bilateral knee band anchors to exact bone vertices. All equal nearest matches are pinned; distant points fail. Patch review rejects topology changes, moved pins and foreign audit tokens. The input arrays are caller-owned and must remain immutable for the session; a new adapter/audit is required for a changed revision. No live mutation or general cross-engine approval. Does not cover full ligament footprints, owner-side tissue geometry, all ligament groups, muscle/tendon anchors or clinical accuracy.

SDF plan records embedded and regional fields needing regeneration, flags missing coverage, and never authorizes a commit. Clearing loader cache alone does not regenerate fields. Actual regeneration and live integration are not implemented.

Actual repo fixture: 13 assertions passed in JS; 8 knee bands, 16 exact bone endpoint matches, 6 bones, 16 pinned vertices, left femur 2800 triangles. An extra tamper scenario passed on a small synthetic fixture; real-fixture CI includes it. No actual mesh changes or device profiling. Original dependency-free code.
