# Liver (Движок органов — печень) — V161.1

PR #148, head `eaec0683c0b7ec30497a028dd14b48d51ee7ed36`, base `3d70d504c5b6f6d1421accf74e0dd0d5a8d22447`. Candidate only, not merged.

V161 cap centers 712 and 713 duplicated rim crest coordinates; four zero-area triangles and eight effective boundary edges. V161.1 centers moved 0.2275 mm each, all other vertices and indices unchanged. All five meshes passed zero-defect topology audit; six local pair classifications unchanged. Falciform volume unchanged to floating-point tolerance. Node regression passed. Previous V161 Chromium mobile IK run failed pointercancel assertion (job 144118344689); WebKit passed. Adjacent PR #149 has separate successful Chromium/WebKit mobile IK checks, not transferable to #148. No edits to IK or thresholds; fresh run 47069004911 required. Liver browser run 47069004828. No real device FPS, full collision/clinical validation. Next: read exact fresh results and inspect genuine render artifacts.
