# Smart Collision 0.1.0

Experimental offline static surface guard, millimetre coordinates. BVH broad phase and triangle separating-axis narrow phase including coplanar axes. Rejects any nonadjacent self-contact or contact against supplied static obstacle triangles within numerical tolerance. Shared-vertex faces are excluded from self checks; adjacent overlap, whole-object containment, swept collision, penetration depth and anatomical contact exceptions are not verified. Pair and node budgets reject rather than silently pass. No automatic displacement of colliding anatomy.

Smart Relax 0.2 checks the baseline and each proposed edit before accepting. A rejected candidate is backtracked; if no candidate passes, the prior accepted mesh is retained. Existing contacts require a separate repair policy. Browser usage must load geometry-guard.js and smart-collision.js before smart-relax.js; Node uses local require. No runtime or UI integration. Original code, no external dependencies.

Validation: 12 collision assertions, 2 additional integration scenarios, 9 existing Relax assertions executed successfully in JS. CI configured, not yet verified. Next: containment, adjacent overlap, explicit anatomical contact exceptions, real-model audit, mobile profiling.
