Experimental preview only. Independent SDF run 46419075541 passed: sampled min +0.0957739/+0.0872492 mm, zero detected skull and jaw overlap over 61 jaw positions. 49,128 triangles, 95.9005%/95.4721% original prototype volume retained. No medical/anatomical validation; thickness and lobule border approximate. Excluded fragments archived in source artifact. Preview only by explicit filter; never included in All or validated model count (601).

## Independent packed mesh audit (2026-11-30)
Audited actual auricle-data.json blob 190b82d72414c1561bfb59882a17cd0be2b26db4 by counting undirected triangle-edge incidences and opposite edge orientations.

| Side | Vertices | Triangles | Boundary edges | Non-manifold edges | Inconsistent edge orientations | Faces with repeated indices | Euler characteristic | Genus (assuming connected orientable manifold) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Left | 9301 | 18626 | 0 | 0 | 0 | 0 | -12 | 7 |
| Right | 15237 | 30502 | 0 | 0 | 0 | 0 | -14 | 8 |

15 artificial handles remain; edge-incidence checks do not prove anatomical accuracy, absence of self-intersection, or correct cartilage thickness. Source FJ2811 is external ear, not a separately segmented cartilage. Browser CI runs 46420616293 and 46420616407 on preview commit 27660c15fa4630842f8892ef279fac1efa5416b8 ended action_required; the preview validation run had no jobs returned. Browser behavior remains unverified. Keep PR #44 in draft and main unchanged until browser verification and anatomical/topological review. Do not mark C18 complete or promote preview into validated model inventory.
