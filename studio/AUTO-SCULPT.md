# Auto Sculpt 0.35.0

Original BVH nearest triangle fitting in aligned millimeter coordinates. Existing V147 kidney study is used without changing its source or license notice. The demo deforms a synthetic copy, then applies bounded nearest-surface steps with local triangle area, orientation and edge-length checks and bidirectional error regression checks. Not registration, clinical validation, global volume preservation, collision or self-intersection proof. No source geometry replaced. Run `node tests/studio-surface-fit.cjs`.

## 0.35.1
Curvature-aware displacement blending (less smoothing at sharp edges), per-step dihedral changes limited to 0.15 rad, reference volume error nonincrease within 0.01 percentage-point tolerance and max 1% relative volume change per step. Requires closed consistently oriented mesh for volume checks. Not exact volume preservation or global collision validation. Both guards can be disabled for controlled trials. Run `node tests/studio-surface-fit-v0351.cjs`.

## 0.35.2
Reuses existing V120 triangle SAT and BVH; unique pairs of triangles without shared vertex indices. The default protection rejects new detected pair IDs and incomplete budget-limited audits, retries with smaller steps. Existing pairs are not repaired or severity-graded. Adjacent triangles and between-step tunneling are not covered. `maxContactWork` default 2 million operations. Run `node tests/studio-surface-fit-v0352.cjs`.
