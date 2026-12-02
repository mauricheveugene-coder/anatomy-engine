# Smart Relax 0.1.0 (experimental)

Tangential vertex relaxation after Smart Remesh; fixed connectivity, optional pinned joint/attachment neighborhoods, cumulative displacement and component-volume limits via Geometry Guard, nondecreasing minimum and mean triangle quality, backtracking and rollback. Optional external candidate veto; no built-in self-intersection or swept collision certification. Offline only; no runtime/UI or mesh changes. Original code, no external dependencies.

Synthetic test results (JS execution against existing Geometry Guard):

```json
{
  "count": 9,
  "before": {
    "min": 0.9380831519646858,
    "mean": 0.9794160493786127
  },
  "after": {
    "min": 0.9906305961914547,
    "mean": 0.9967201850981395
  },
  "steps": 8,
  "maxMoveMm": 0.14986321119905138,
  "volumeFraction": 0.002597670201102076
}
```

Run `node engine-next/tests/smart-relax.cjs`. Next: robust full-mesh collision checks before relaxing real anatomical meshes, then joint and attachment validation and iPhone profiling.
