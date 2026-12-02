# Anatomy Studio: biomechanics audit (0.34.3)

## Scope
Sculpt is a geometric editor, not a calibrated constitutive or finite-element solver. The sliders are dimensionless UX controls. A value of 100 does not mean a rigid material. The recovery half-life is an animation parameter, not a measured relaxation time. The previous preset residual deformation values had no calibration; new presets use zero. Old saved values are retained.

## Evidence and design decisions
- Soft tissues are nonlinear and often anisotropic. [Biomechanics of soft biological tissues and organs (2024)](https://pmc.ncbi.nlm.nih.gov/articles/PMC11775666/).
- Passive skeletal muscle properties depend on scale, strain, protocol, and muscle; no universal modulus is defensible. [Systematic review (2021)](https://pmc.ncbi.nlm.nih.gov/articles/PMC8671228/).
- Tendons and ligaments resist longitudinal loading much more than transverse loading. [Load transfer, damage and failure (2018)](https://pmc.ncbi.nlm.nih.gov/articles/PMC6454883/). New manual axis multiplier is an editing heuristic, not a measured tensor. Axis defaults to unset. Anatomical local fiber fields must be supplied separately.
- Healthy articular cartilage exhibits different equilibrium compression and tensile moduli (reported 0.25–3 and 7–13 MPa respectively). [Cartilage biomechanics (2023)](https://doi.org/10.1002/jbm.a.37478). Not representative of all cartilage types.
- Bone varies with structure and density. [Bone mechanical properties (2018)](https://doi.org/10.1146/annurev-bioeng-062117-121139).
- Human adipose stiffness varies by depot, strain and loading rate. [Human adipose mechanical properties (2013)](https://pubmed.ncbi.nlm.nih.gov/24105412/), [strain-dependent shear (2023)](https://pubmed.ncbi.nlm.nih.gov/37276651/).
- Human Achilles tendon measured tensile modulus 816 +/- 218 MPa at 1% strain/s in one experiment. [Study](https://pubmed.ncbi.nlm.nih.gov/11240060/). Not a universal tendon modulus.

## Remaining work
Calibrate tissue-specific constitutive models from comparable measurements; distinguish active muscle from passive mechanics; add local fiber field, tension/compression response, fluid-dependent cartilage, thickness and volume constraints. Existing mesh contact guard does not certify physical realism or eliminate pre-existing contacts. Browser/device validation is still required.

Only original explanatory text and links are included; no external meshes, figures, or source code imported.
