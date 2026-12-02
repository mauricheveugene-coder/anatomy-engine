# Ligament Core V2

Existing geometry/attachment fitting, annular/nuchal meshes, collagen material, contact correction and packed-cache remain authoritative. The new core coordinates all render geometry paths and reuses the loaded SDF. No new mesh, image, dependency or copied source code was introduced. The optional worker computes relative tension, strain, rate, section estimate and a visual material index at up to 30 Hz; bounded settling updates run after motion. Ordinary bands may opt into existing contact-guarded volume correction for up to four selected structures. Complex seams, annular bands and high-resolution study meshes retain prior geometry. All reference lengths and material constants are illustrative; no calibrated forces or joint feedback. The numerical worker and synthetic geometry tests were checked; full anatomy and iPhone performance regression remain required before merging.

## Scientific references (consulted, not imported)
- https://pmc.ncbi.nlm.nih.gov/articles/PMC8719050/ — collagen crimp, anisotropy, viscoelasticity
- https://pmc.ncbi.nlm.nih.gov/articles/PMC7735380/ — graded enthesis
- https://pmc.ncbi.nlm.nih.gov/articles/PMC10929300/ — ACL insertion and fascicles
- https://pmc.ncbi.nlm.nih.gov/articles/PMC7917041/ — PCL morphology
- https://pubmed.ncbi.nlm.nih.gov/2724939/ — distinct ligamentum flavum elasticity
- https://pmc.ncbi.nlm.nih.gov/articles/PMC10834231/ — limitations of simplified ligament models
