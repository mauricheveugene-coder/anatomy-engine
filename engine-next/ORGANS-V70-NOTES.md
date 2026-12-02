# Organs Lite V70

Five procedural digestive structures, shared endpoints for adjacent sections, breathing-dependent stomach junctions and independent illustrative cardiac pulse. Cardiac-only updates do not re-upload lung meshes. The 833.333 ms period is an illustrative 72 bpm; external heart volume change is not ejection fraction. Rib motion, full organ packing and collision validation, browser rendering and iPhone FPS remain unverified. No clinical registration or real lumen simulation.

JS checks with mock WebGL and synthetic bone frames (27/27):
- esophagus closed finite mesh
- esophagus endpoints
- duodenum closed finite mesh
- duodenum endpoints
- small-intestine closed finite mesh
- small-intestine endpoints
- colon closed finite mesh
- colon endpoints
- rectum closed finite mesh
- rectum endpoints
- duodenum joins small-intestine
- small-intestine joins colon
- colon joins rectum
- all hidden no draw
- 20 structures
- idle caches
- cardiac volume decreases
- heartbeat only uploads heart
- pulse independent of breath
- cardiac restores
- esophagus distal follows stomach
- esophagus proximal fixed
- nonfinite pulse rejected
- colon individual filter
- filter reset
- digestive hide independent
- script syntax
