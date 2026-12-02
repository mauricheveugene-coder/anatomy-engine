# V120 surface audit

Original BVH triangle SAT audit with coplanar axes and mesh-quality inspection. Cross-system default, explicit unresolved results. Counts surface contacts including intended joins. Does not detect containment without surface intersection, self-intersections, continuous motion collisions, or verify bone/muscle meshes. Work cap covers traversal and triangle tests, not BVH construction, quality scans or wall-clock time. No automatic anatomical correction. Tests are synthetic triangle/tetrahedron fixtures, not browser or iPhone benchmarks.

23/23 checks:
- noncoplanar crossing
- parallel separated
- coplanar crossing
- coplanar disjoint with AABB overlap
- vertex touch
- degenerate unresolved
- closed tetra quality
- open boundary
- duplicate detection
- nonmanifold detection
- invalid index
- zero area
- winding
- BVH contact
- disjoint broad phase
- budget unresolved
- pair cap unresolved
- same system ignored
- same system optional
- containment explicitly not surface contact
- touching AABB included
- overlap box false positive eliminated
- script syntax
