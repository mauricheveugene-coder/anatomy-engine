# Anatomy Studio — Lung Study V1

Status: editable anatomical study, not a medical model. The live Engine lung module is unchanged. The Studio includes independent original, refined and side-by-side comparison workspaces.

- Existing source skeleton blob: 8ed8f1ee66778338b8d73b1b50e0656c168e70a4. Existing baseline: thoracic-v70.js, retained without change.
- Original procedural geometry, no new third-party mesh. Rib envelope sampled from existing Engine bones; costal contour, left cardiac notch, lingular approximation, mediastinal depression, apices and diaphragmatic concavity revised. Three right lobes, two left lobes, approximate planar fissures. The individual lobes are closed meshes separated by a narrow modelling gap.
- Baseline 3,600 triangles; refined 20,334 triangles and 10,177 vertices at phase 0. Whole-lung enclosed volume at phase 0: right 1.534 L and left 1.396 L; at phase 1: right 1.608 L and left 1.462 L. These are geometric volumes, not clinical functional measurements.
- Actual skeleton triangle audit: 108,555 triangles from ribs, thoracic vertebrae, sternum and clavicles. Tested the two unsplit outer surfaces at phases 0, .25, .5, .75, 1 against these bones and existing heart and diaphragm using spatial bins and noncoplanar segment-triangle intersection tests: no intersections found in those cases. Tested both whole and lobar meshes: closed edge incidence, opposing edge winding, finite vertices, positive volumes and nondegenerate faces at all five phases. This is not a continuous collision, containment, self-intersection, pleural contact, or full-body/pose validation.
- Rib references in Studio use existing BodyParts3D source with attribution as recorded in studio/ENGINE-SOURCE-NOTICE.md; existing references unchanged apart from coordinate conversion and mesh concatenation. No new external assets.
- Limitations: no CT registration, patient-specific anatomy, vascular/bronchial tree, microscopic anatomy, physiological or continuous dynamic validation. The existing diaphragm has a narrower simplified contour; lung base is an approximate dome fit, not a verified contact surface. Studio JavaScript syntax checked; actual iPhone/browser interaction and Pages publication require separate verification.

Anatomical references:
- https://www.ncbi.nlm.nih.gov/books/NBK470197/
- https://teachmeanatomy.info/THORAX/ORGANS/LUNGS/
- https://sites.google.com/a/umich.edu/bluelink/curricula/m1-foundational-anatomy/sequence-2-cardiology/pulmonary-anatomy-pleura-lungs-posterior-mediastinum/lablink

Run: `node tests/lung-study-v1.cjs`.
