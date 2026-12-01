# C21.15 — verified ligament routing checkpoint

Source: [WebKit CI run 46610930695, job 142515665685](https://github.com/mauricheveugene-coder/anatomy-engine/actions/runs/46610930695/job/142515665685), commit 10213072796b36fe65a5f813f67b24c621cc54cb.
Scope: c21-sc mode, five bilateral poses, 10 procedural shoulder bands per pose. Discrete radius-aware SDF estimates, not continuous mesh intersections or clinical validation.

| Band | Maximum initial depth (mm) | Maximum candidate depth (mm) | Initial loss | Candidate loss | Worst candidate pose |
| --- | ---: | ---: | ---: | ---: | --- |
| SGHL | 13.5980 | 10.9997 | 29611.0741 | 16903.2468 | right, abduction90 |
| CHL | 13.3560 | 12.8089 | 17554.6076 | 10511.1909 | left, combined90-56 |
| IGHL posterior | 18.6186 | 14.4859 | 18939.9481 | 10140.8285 | left, abduction180 |
| MGHL | 11.3319 | 9.0552 | 18287.4521 | 8065.6533 | right, abduction180 |
| IGHL anterior | 7.2661 | 4.7349 | 4246.5686 | 949.7016 | right, flexion90 |

Total sampled squared-depth loss: 88639.65048589614 -> 46570.62099473991 (47.46% reduction). All 50 candidates accepted by the bounded search; zero unknown radius-aware samples reported; zero fully clear routes. Maxima across poses can occur at different poses/sides. The penalty is a discrete sum, not a physical volume or a clinical severity measure. These bands are procedural offsets and their attachments are not anatomically registered.

## Next decision
- Prioritize IGHL posterior for maximum residual depth (14.49 mm); SGHL for aggregate residual loss; CHL for both.
- Read insertion profiles from [run 46612155135](https://github.com/mauricheveugene-coder/anatomy-engine/actions/runs/46612155135) before changing rest attachment coordinates. If superseded, use latest contact run with the insertion profile tests.
- Require verified anatomy-specific enthesis registration; a nearest-surface point alone is not evidence of an anatomically correct attachment.
- Inspect matching before/after diagnostic overlays; they are projected centreline previews, not corrected rendered tubes.
- Do not enable routing in the published renderer until continuity, attachment validity and radius-aware clearance are demonstrated; no claim of cartilage-band collision coverage.
- Chromium confirmation and full release gate remain pending or blocked. Leave main unchanged.
