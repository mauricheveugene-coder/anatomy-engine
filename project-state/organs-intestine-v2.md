# Organs (Движок органов) — Intestine V2

19.12.2026. PR #156: https://github.com/mauricheveugene-coder/anatomy-engine/pull/156. Head 343e836054dfd0b63dadaf0e4e9fd31221d639f6; base 50aa93b33621190f868eb3d96b199839f859ab71.

Original Intestine-v2 GLB fitted to native skeleton mm. 130164 faces. Three closed parts; Blender BVH neutral bone triangle overlap audit reports zero; soft tissue and dynamic pose clearance not accepted. Static sacral frame, lazy loading, old procedural fallback. Local module tests passed; remote checks on exact head: Audit SDF coverage 50472993914 success; Browser regression tests 50472993934 in_progress; PWA lifecycle regression 50472993916 in_progress; Sculpt 0.2 isolated release gate 50472993947 skipped; Import B1 rebuilt coccyx 50472993910 skipped; Import C11 and C12 validated geometry 50472993877 skipped; Main stable zoom verification 50472993897 success; Sculpt real mesh regression 50472993885 success; Modular smoke tests 50472993905 success.

Main remains unchanged. Next: verify all applicable checks and compatibility, then merge and verify Pages. No score increase. iPhone FPS unverified.
