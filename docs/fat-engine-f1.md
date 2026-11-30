# Fat Engine F1 — reference data and architecture
Source: Selfridge et al. (2023), Low-Dose CT Images of Healthy Cohort, version 3, TCIA, https://doi.org/10.7937/nc7z-4f76.
Collection: https://www.cancerimagingarchive.net/collection/healthy-total-body-cts/
Only the CC BY 4.0 segmentation archive is in scope. Do not fetch controlled CT images. Verify TCIA usage policy before redistribution. Do not publish individual subject volumes; derive non-identifying aggregate regional profiles.
## Pipeline
1. Inspect archive and official label key; verify NIfTI affine, orientation and units.
2. Select subcutaneous and visceral fat labels using the key, not guessed numeric labels.
3. Compute regional thickness/volume profiles and register reference bone landmarks to the engine skeleton.
4. Aggregate across subjects, document variation and uncertainty; avoid claiming individual medical accuracy.
5. Build separate lazy-loaded fat geometry with regional controls, collision against underlying tissues and approximate volume conservation.
6. Verify muscle motion, skin envelope and mobile memory/FPS.
Intermuscular fat is not confirmed in this dataset. Do not treat it as available. F1 has no runtime changes or downloaded assets yet.
