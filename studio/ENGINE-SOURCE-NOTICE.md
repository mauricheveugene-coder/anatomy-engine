# Anatomy Engine skeletal reference — source and modification record

Source: existing repository `skeleton-data.js` blob 8ed8f1ee66778338b8d73b1b50e0656c168e70a4, fingerprint bafa11ff. 206 entries; 198 individual FJ OBJ identifiers and a merged sternum with three FJ identifiers. Seven entries explicitly labeled "AE procedural · approximate" in the existing source; those are approximations, not DBCLS original meshes. The file identifies BodyParts3D origin, but the original import chain of each modified object has not been independently documented. Verify any additional third-party replacement (e.g. later coccyx asset) before distributing it.

BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International.

- Source: https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html
- License: https://creativecommons.org/licenses/by/4.0/
- Official license notice dated 2026-11-26: https://dbarchive.biosciencedbc.jp/update_histories/180

Modifications in Studio: decode quantized vertices and local triangle indices, convert coordinates (X, Z, −Y) and scale to 10 mm per unit, skip repeated-index faces if any, optional bounded surface smoothing, optional synthetic internal shaft volume constructed from sampled surface sections. The reference render is an original orthographic rasterization of the existing packed mesh, not a new independent anatomical dataset. The synthetic internal volume is NOT CT-derived and does not subtract a real medullary cavity. Not intended for clinical use.

Attribution must be retained for adapted reference data and derivatives. Source data are not exclusively owned by Anatomy Studio. The original source is not overwritten. No legal assurance for unverified third-party replacement assets.
