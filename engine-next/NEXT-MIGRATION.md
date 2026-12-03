# Anatomy Engine Next 0.1.0

Source snapshot: 5ded99d69b602382bdca67fe2333f23a243d196d

Existing root build is untouched. All source repository blobs except repository-level CI workflows are mirrored into this directory, including tests, tools, meshes, research, original attribution/license notices and Studio. Unmodified content uses identical Git blob IDs. See assembly.json for inventory and entry points.

This is a consolidated parallel build, not a fully rewritten solver. XPBD 0.6 is linked as an independent laboratory; it does not drive the existing anatomy. No new external assets imported; existing source attribution and unresolved provenance limitations remain. No certification of medical accuracy or commercial licensing of every historical asset.

Storage: new IndexedDB names and cache prefix isolate old projects and service-worker caches; manually export/import local drafts and references where supported. Later root commits are not automatically synchronized. The original source snapshot is retained in Git history. Runtime/browser checks still required.

## 0.1.1 — modular V3
Rebased integration onto the complete Next snapshot (source 5ded99d69b602382bdca67fe2333f23a243d196d), not the older branches. The root build remains untouched. Ported shared pose/SDF interfaces, 14-module registry/profiling, and Ligament Core V2. Latest C36 span-contact and V27 independent airway layers are retained. The optional ligament worker rate is reduced to ~10–29 Hz when render frame EMA increases; worker stops on document hide or ligament layer toggle; outdated pose/field results are ignored. Volume correction remains opt-in for up to four selected compatible bands with added triangle sample checks. This is not a shared worker pool yet. Three unit suites executed in JS with assertion shim; syntax checked. Actual browser, full anatomy and iPhone performance still unverified. No new external assets/dependencies.

## 0.1.2 — modular V4
Bounded optional compute dispatcher with one concurrent job, latest pending task per owner, FIFO fairness, cancellation and diagnostics. Ligament dynamics connected with 3-second timeout, termination and release on disable, and visibility suspension. Other tissue modules and legacy tendon laboratory not connected. Not a shared worker pool or FPS guarantee. Studio 0.35.0 root update a098d85362c2b141a6e4cf5cddc5c0042064ebec discovered; not overwritten or ported yet. Browser/iPhone checks remain outstanding.


## 0.1.3 — modular V5
Extracted the existing musclePhysics numerical solver and adaptive/independent tendon functions into muscle-core.js and tendon-core.js. The renderer uses them synchronously with identical inputs and history. 360 comparisons against the previous source produced identical serialized state; reduced intermediate fascicle arrays from 11 to 1 per solve, no measured FPS gain. Tests cover synthetic strain bounds, axial volume proxy, endpoint invariance. Existing geometry, collision and XPBD paths unchanged. Worker scheduling for muscle/tendon not connected yet. Root C37 and airway V28 updates identified, not ported. PR currently has upstream merge conflicts, no automatic merge. Browser and iPhone tests outstanding.


## 0.1.4 — Modular V6
Port root C37, airway V28 and Studio 0.35.0 from 3dbe5a48c4c945aad046dcf06e5af472a718d3a3. Preserve Next draft DB namespaces and navigation. C37 reports are integrated into geometry core; optional volume-adjusted surfaces explicitly marked not fully audited. No full-browser, iPhone, or clinical validation. No new external assets; no root changes. Worker migration of muscle/tendon remains pending.

Validation: five previous unit suites rerun; C37 clear/unknown/missing field cases passed; Studio kidney synthetic reference fit passed (RMS 1.228 to 0.534 mm). Full airway runtime regression not run. C37 report on demand in settings. Published build unchanged.


## 0.1.5 — Modular V7
Exact-key equilibrium LRU (128 entries), separate history-sensitive velocity calculation, 720 serialized comparisons against V5 passed. On-demand muscle/tendon worker audit uses actual most recent legacy rendered solver inputs, shared bounded dispatcher, timeout and revision check. Live deformation stays synchronous; M39 atlas path not audited. C38/V29 upstream pending. No new dependencies/assets.


## 0.1.6 — Modular V8
Extracted actual articular shell step into cartilage-core.js. Two exponentials per update instead of one per vertex; 700 exact comparisons with previous implementation. Synced root C40 development and airway V30, plus Next Studio 0.35.1 from 87ccd01795cfe19965c10d9d994cdcf2cf7a8948. Retained guarded optional volume adapter. Browser and iPhone performance not tested; airway full regression and Studio 0.35.1 test pending. No new dependencies/assets.


## 0.1.7 — Modular V9
Extracted rigid dental packing into dental-core.js, one reusable buffer and exact parent-frame dirty ranges. 121 synthetic poses matched prior code bit-for-bit. C41 guarded ligament smoothing, V31 breathing integration and Next Studio 0.35.2 ported from 8e32f2ca85f6e24dd9ba61139cba3a753a78e296. Browser/iPhone and full airway regression pending. No new dependencies/assets.


## 0.1.8 — Modular V10
Shared route core in V80/V90 vessels, V100 nerves and V110 lymphatics. Numeric exact cache replaces string keys; one reusable upload scratch per visible subsystem. Original tube geometry/radii preserved. Polyline length diagnostics are not tissue strain or sliding simulation. C42 temporal stabilization and targeted settle integrated; history cleared on reset/hide and disabled in experimental volume mode. No new dependencies/assets. Browser, full anatomy and iPhone performance pending.


## 0.1.9 — Modular V11
Skin Core extracted from existing facial patch constraint solver (100 exact comparisons); Fat Core is an experimental passive XPBD adapter, not live full-body fat. 20 synthetic anchored tetrahedron steps and unsafe-step rollback passed. C43 contact pruning synchronized from 33d4340e8495ee32ff582d3eb004621f3485d5f6; 24 regression cases tested, residual contacts remain in some oblique fixtures. No new external assets. Browser/iPhone performance unverified.


## 0.2.0 — Modular V12
Shared SDF sampling used by ligament and five cartilage paths without changing legacy outside-grid sentinel. Strict bounded audit distinguishes missing, outside and invalid samples; no full cross-tissue physics yet. Revision-aware preparation and 1000 exact sampler comparisons passed. C44 synced and 24 regression fixtures passed thresholds; residual contacts remain. Browser/iPhone and full integration remain pending.


## 0.2.1 — Modular V13
Shared contact adapter integrated into legacy arm muscle collision selection, jaw muscles and facial skin distance sampling. 1000 exact synthetic comparisons, unchanged correction weights and attachment rules. C45 synchronized and 24 original fixture checks passed. Not full tissue-to-tissue physics or M39 migration. Browser/iPhone performance and branch merge pending.


## 0.2.2 — Modular V14
Bounded on-demand surface audit of one current rendered ligament and one current legacy/M39 muscle. No correction, no containment or clinical classification; geometry read-only. C46 residual volume recovery synchronized and 24 fixtures passed. Browser/iPhone and full cross-tissue physics pending.


## 0.2.3 — Modular V15
Extended selected ligament audit to at most four muscle pairs by default with shared work and triangle budget. Added final guard to existing experimental clearance preview: fixed caps, displacement <=2 mm, volume difference <=5%, no increased sampled bone penetration, reject unknown penalties. Limits are engineering heuristics, not validated material constants. No live correction enabled. C47 edge-only contact regression 4/4 passed. Browser/iPhone and merge pending.


## 0.2.4 — Modular V16
Synchronize C48 bounded exact sample cache. Reconcile main and modular history without touching the root deployment: identical overlapping Studio blobs preserved; assembly groups merged. Static release gate checks local script paths, offline cache inventory and runtime module registry. Browser/iPhone remain pending.


## 0.2.5 — Modular V17
C49 normal repair, 552 repository geometry checks across controlled transforms. Startup diagnostic; retry service worker registration after failure. Next Chromium/WebKit smoke and release gates wired to existing browser workflow; no local browser execution due unavailable repository network. No production deployment.


## 0.2.6 — V18
Port MP9 exact fibre/tendon caches and selected MP graphics profiles, pixel budget and zoom hysteresis; no GPU dental or full upstream sync. Next browser passed on prior commit; latest not run. Root tests remain separate failures.

## 0.2.7 — Modular V19 (partial)
Port MP10 exact post-contact muscle packing and partial GPU transfer from upstream, preserving Next muscle audit. Synthetic CPU/mock GPU regression: {"frames":80,"checks":6696000,"packed":97,"reused":1143,"reusePercent":92.1774193548387,"totalBytes":26784000,"uploadedBytes":2095200,"savedPercent":92.1774193548387}. C50 adds a five-pose attachment geometry regression; copied but not run. No new collision algorithm in C50. SDF memory and skeleton transfer remain pending. No new assets, no root deployment, no device FPS measurement.

## 0.2.8 — Modular V20
MP11 lazy muscle/tendon render arrays and delayed (8 s) release of hidden muscle and ligament derived CPU/GPU buffers. Next tissue audit snapshot is invalidated on ligament release; source geometry, collision fields and posed meshes retained. SDF region loader prevalidates sizes and rejects stale generations before decode, with LRU telemetry. Synthetic tests in JS sandbox: {"mp11":{"releasedBytes":12288,"releases":2,"canceled":1,"ligamentRestoreExact":true},"sdf":{"exactLRU":true,"hits":2,"fetches":4,"evictions":2,"peakBytes":32,"rejectedInvalidPayloads":2,"staleDecodes":0,"joined":1}}. No browser/device validation, C50 test not run. No new external assets; production unchanged.

## 0.2.9 — Modular V21
Port MP8 skeletal dirty ranges and partial GPU transfer from upstream, preserving Next skeleton module profiling. Current and previously moved bones both updated, including bones returning to rest; IK probes do not mark render transfers. Full fallback for >65% dirty float span or >32 ranges, query poseUpload=0 restores full transfers. CPU solver and source geometry unchanged. Synthetic mock GPU/bounds regression: {"frames":100,"checks":12000000,"totalBytes":48000000,"savedBytes":41961600,"savedPercent":87.42,"boundsRefit":2316,"boundsPossible":19800,"skipped":0}. No browser/device validation; C50 execution and further MP migration pending.

## 0.2.10 — Modular V22
Adapt MP12 demand-driven scheduler and MP13 bounded automatic graphics calibration to Next, retaining module profiling, separate local storage and manual profiles. 30 FPS economy, 60 FPS mobile normal, desktop auto uncapped. No intentional idle render loop; cancel queued frames on hide/context loss; resume on visibility. Calibration restricted to auto mobile continuous camera movement, excludes pose loops and IK. Idle refinement not ported. Synthetic checks: {"tests/frame-power.cjs":{"proMotion":301,"normal":300,"economy":151,"baseline120":600,"adaptiveFactor":1,"idleDraws":0,"hiddenDraws":0},"tests/graphics-calibration.cjs":{"slow":0.65,"fast":1.2,"limited":1,"pose":1,"normal":1,"pixelCases":256,"slowBudget":422500,"fastBudget":780000}}. Browser/device validation pending, no publication.

## 0.2.11 — Modular V23
MP14 partial: conservative projected bounds for seven vascular, nervous, lymphatic and abdominal/thoracic modules before buffer allocation/upload; existing route caches retained, geometry and physics still computed. Ligament triangle hierarchy and material-range clipping, invalidated on memory eviction. Extended dynamic culling at all zoom levels. Query cameraCull=0 disables the new paths (existing c20 remains). Synthetic checks: 1000 objects, 890 rejected, reentry/indexed/rigid bounds and material ranges passed; dirty cluster refit, reentry and invalid-bound fail-open passed. Browser/device validation pending, no publication. Other MP14 paths not yet ported.

## 0.2.12 — Modular V24
MP14 extension: atlas and preview muscles, jaw and face, skin, soft tissue (eyes/cartilage), ear, airway indexed subparts and digestive route geometry. Existing CPU deformation, contact and organ routing retained; most new paths suppress draw calls only, digestive gate precedes upload. Existing CPU dental cache and dynamic culling retained; GPU dental not ported. 40 synthetic packed/indexed bounds, reentry and fail-open cases passed; seven runtime files parsed. Browser/device validation and publication pending; PR reported nonmergeable at start.

## 0.2.13 — Modular V25
One-shot 450 ms idle refinement, guarded by visibility/context/interaction and pending frame checks; does not sample FPS/adaptive cadence during idle refinement. Preserve geometry and LOD quality. 72 synthetic pixel budget combinations and stale timer cancellation passed. Separate Next regression workflow with individual always-run test steps prevents one failure from hiding later outcomes. Root V24 modular smoke failed at ligaments.test.cjs:762; sample reproduces 118 nonzero cap components in root vs zero in Next (root not modified). No verified browser/device performance or publication. GPU dental pending.

## 0.2.14 — Modular V26
Adapt MP22–MP24: synchronous IK probes bypass global pose invalidation; committed poses retain dirty flags, while nasal and dental geometry invalidate only when exact attached frames change. Cache static thoracic topology, preserving original bone order. `poseWork=0` restores original invalidation behavior (topology cache remains). Synthetic checks: POSE_WORK {"topologyCases":12,"unchangedRegionChecks":200,"probes":100,"commits":1,"nasal":{"changed":1,"reused":101},"dental":{"changed":3,"reused":100}}. V25 independent CI 16/16 passed (46899857781); Chromium and WebKit Next smoke passed, overall browser run cancelled and root browser step failed. V26 browser/device unverified, no deployment.

## 0.2.15 — Modular V27
Port MP27 phase-aware frame scheduler and refit preview muscle bounds after partial orbit/breath updates. Deferred tube path not present in Next and not ported. Synthetic checks: MP27_NEXT {"cadence":[{"hz":60,"fps60":300,"fps30":150},{"hz":90,"fps60":300,"fps30":150},{"hz":120,"fps60":300,"fps30":150},{"hz":144,"fps60":300,"fps30":150}],"partialBoundsReentry":true}. V26 independent CI 17/17 passed; Chromium and WebKit Next smoke passed, root browser failed expected 493 vs 494. V27 browser/device unverified, no deployment.

## 0.2.16 — Modular V28
Remove duplicated organ menu; top Organs button mirrors master visibility, individual selection stays in question/filter panel. Disable breathing in live runtime including muscle UI and M37 callbacks; retain neutral anatomy and standalone research APIs. Syntax and static UI checks passed, browser verification pending.

### V28 — SDF worker revision 1
Port MP28 serialized background decode, transfer ArrayBuffers, CPU fallback, timeout and generation cancellation. Synthetic worker test: MP28_SDF_WORKER {"workerJobs":2,"exact":true,"transferredBytes":32,"fallback":true,"staleCanceled":true,"terminated":2}. Actual worker performance on iPhone not measured.

### V28 — Shared upload revision 2
Port bounded context-local synchronous mesh upload scratch to seven vascular, nervous, lymphatic and digestive/abdominal/thoracic modules. Preserve route caches and fallback packing; do not retain per-part arrays on shared path. 480 mock uploads, 460800 exact float comparisons, two allocations, 6144 retained bytes; oversized upload transient. Prior Next already had packing caches, so fresh-allocation comparison is theoretical. V28.1 SDF worker CI passed; R2 browser/device validation pending.
