// Body8: offline audit of the actual signed V38 pack, not a synthetic fixture.
const fs=require('node:fs'),zlib=require('node:zlib'),assert=require('node:assert/strict');
const {performance}=require('node:perf_hooks');
globalThis.crypto??=require('node:crypto').webcrypto;
const S=new Function(fs.readFileSync('skeleton-compare-v18.js','utf8')+'\nreturn globalThis.AnatomySkeletonCompareV18;')();
const B=process.env.BODY8_BASELINE?new Function(fs.readFileSync(process.env.BODY8_BASELINE,'utf8')+'\nreturn globalThis.AnatomySkeletonCompareV18;')():null;
// Pinned predecessor: compare the new kernels against the immediate prior release
// in the same CI process, separately from the original Body7 baseline.
const previousSha='9881a9c72f43520e48d81982fe16e23a72ec7b75';
const previousSource=process.env.BODY8_PREVIOUS?fs.readFileSync(process.env.BODY8_PREVIOUS,'utf8'):process.env.GITHUB_ACTIONS==='true'?require('node:child_process').execFileSync('git',['show',previousSha+':skeleton-compare-v18.js'],{encoding:'utf8'}):null;
const P=previousSource?new Function(previousSource+'\nreturn globalThis.AnatomySkeletonCompareV18;')():null;
const {bones,raw,ix}=new Function(fs.readFileSync('skeleton-data.js','utf8')+'\nreturn {bones,raw,ix};')();
const R=new Function(fs.readFileSync('renderer.js','utf8')+'\nreturn AnatomyRenderer;')();
(async()=>{
 const path=process.argv[2]||['Skeleton-38-Sculpt-Smooth3.aev38.gz','Skeleton-38-Sculpt-Smooth2.aev38.gz','Skeleton-38-Sculpt-Smooth1.aev38.gz','Skeleton-38-Locked-Candidate.aev38.gz','Skeleton-38-Locked-Candidate.aev38'].find(p=>fs.existsSync(p));
 assert(path,'Actual V38 asset required');
 let bytes=fs.readFileSync(path);if(bytes[0]===31&&bytes[1]===139)bytes=zlib.gunzipSync(bytes);
 const digest=require('node:crypto').createHash('sha256').update(bytes).digest('hex');
 // Fingerprint is an explicit input; pack parser checks it against its allowlist.
 const fingerprint=R.lodFingerprint(raw,ix);if(process.argv[3])assert.equal(fingerprint,process.argv[3],'Source fingerprint mismatch');
 const pack=await S.parsePack(new Blob([bytes]),bones,fingerprint);
 const {v,indices}=R.prepareMesh({getExtension:()=>null},raw,ix,bones);
 const display=S.displayEntries(pack,v,bones,indices),bounds=S.body3Bounds(display.entries);
 const rows=[],excluded=[],targetInputs=[];
 const targets=new Set(['Left hip bone','Right hip bone','Left tenth rib','Right ninth rib']);
 const referenceLabels=['Sternum','Coccyx (reconstruction)'];
 for(const label of referenceLabels){const e=display.entries.find(e=>e.label===label);assert(e?.packed,'Body20 reference missing: '+label);}
 if(P){const prevDisplay=P.displayEntries(pack,v,bones,indices);for(const label of referenceLabels)assert.deepEqual(display.entries.find(e=>e.label===label),prevDisplay.entries.find(e=>e.label===label),'Reference changed: '+label);}
 const compareFirst=(i)=>i%2===0;
 const timeAsync=async(fn)=>{const t=performance.now();const value=await fn();return {value,ms:performance.now()-t};};
 for(let i=0;i<display.entries.length;i++){
  const e=display.entries[i],region=S.body2Region(e.label);
  if(!region||e.packed){excluded.push({label:e.label,reason:!region?'no-region':'packed-reference',vertices:e.vertices,indices:e.indices});continue;}
  const start=performance.now(),p=S.packVertices(e.v,e.ix),packMs=performance.now()-start;
  const baseline=p.slice(),idx=e.ix.slice();
  let current=p;
  const shaft=S.bodyShaftNormals(e.label,current,e.ix);if(shaft)current=shaft.packed;
  const geometryInput=current;
  const geometryRun=()=>timeAsync(()=>S.body3Geometry(e,current,display.entries,bounds,i));
  const baselineGeometryRun=()=>timeAsync(()=>B.body3Geometry(e,current,display.entries,bounds,i));
  let before=null;if(B&&compareFirst(i))before=await baselineGeometryRun();
  const {value:g,ms:geometryMs}=await geometryRun();
  if(B&&!before)before=await baselineGeometryRun();
  const baselineGeometryMs=before?.ms??null;
  if(before)assert.deepEqual(g,before.value,'Geometry contact mask changed result: '+e.label);
  if(g.packed)current=g.packed;
  const u=performance.now();
  let normalKernelMs=null,contactMaskMs=null,baselineNormalMs=null;
  let n={status:'reference'},mask=null;
  if(e.label!=='Coccyx (reconstruction)'){
   if(current.length/6>160000||e.ix.length>960000)n={status:'budget'};
   else {
    const mt=performance.now();mask=await S.body5ContactMask(e,current,display.entries,bounds,i,S.BODY3_PROFILES[region]);contactMaskMs=performance.now()-mt;
    const normalRun=()=>timeAsync(()=>S.body5Normals(e.label,current,e.ix,async()=>{},mask));
    const baselineNormalRun=()=>timeAsync(()=>B.body5Normals(e.label,current,e.ix,async()=>{},mask));
    let previous=null;if(B&&mask&&!compareFirst(i))previous=await baselineNormalRun();
    const measured=await normalRun();n=measured.value;normalKernelMs=measured.ms;
    if(B&&mask&&!previous)previous=await baselineNormalRun();
    if(previous){baselineNormalMs=previous.ms;assert.deepEqual(n,previous.value,'Normal edge compaction changed result: '+e.label);}
   }
  }
  // Exclude the baseline kernel and comparison overhead from candidate time.
  const normalMs=normalKernelMs===null?performance.now()-u:contactMaskMs+normalKernelMs;

  if(P&&targets.has(e.label)&&mask)targetInputs.push({e,i,geometryInput,normalInput:current,mask});
  if(n.packed){const q=await S.body7MeshAudit(current,n.packed,e.ix,async()=>{},mask);assert(q&&q.moved===0&&q.protectedChanges===0);current=n.packed;}
  const audit=await S.body7MeshAudit(baseline,current,e.ix);
  assert(audit&&audit.flipped===0&&audit.degenerateAfter<=audit.degenerateBefore);
  assert.deepEqual(p,baseline);assert.deepEqual(e.ix,idx);
  rows.push({label:e.label,region,vertices:e.vertices,indices:e.indices,packMs,geometryMs,baselineGeometryMs,normalMs,normalKernelMs,baselineNormalMs,contactMaskMs,comparisonOrder:B?(compareFirst(i)?'baseline-geometry-first':'candidate-geometry-first'):null,geometry:g.state,normal:n.status,geometryOverBudget:geometryMs>=65,normalOverBudget:normalMs>=250,audit});
 }
 assert(rows.length>0,'No regional meshes audited');
 assert.equal(rows.length+excluded.length,display.entries.length,'Unaccounted display entry');
 if(B)assert(rows.every(r=>Number.isFinite(r.baselineGeometryMs)),'Missing geometry baseline');
 const paired=(candidate,baseline)=>{const sample=rows.filter(r=>Number.isFinite(r[candidate])&&Number.isFinite(r[baseline]));const candidateMs=sample.reduce((a,r)=>a+r[candidate],0),baselineMs=sample.reduce((a,r)=>a+r[baseline],0);return {count:sample.length,candidateMs,baselineMs,reductionPct:baselineMs>0?100*(1-candidateMs/baselineMs):null};};
 const summary={audited:rows.length,excluded:excluded.length,geometry:paired('geometryMs','baselineGeometryMs'),normalKernel:paired('normalKernelMs','baselineNormalMs'),normalBudgetSkipped:rows.filter(r=>r.normal==='budget').length};
 const repeated=[];let legacySternum=null;
 if(P){
  assert.equal(targetInputs.length,targets.size,'Missing repeated benchmark target');
  const median=a=>a.slice().sort((x,y)=>x-y)[Math.floor(a.length/2)];
  const bench=async(candidate,previous,label)=>{
   const warmA=await candidate(),warmB=await previous();assert.deepEqual(warmA,warmB,label+' warmup');
   const a=[],b=[];
   for(let j=0;j<5;j++){
    let A,B;
    if(j%2===0){B=await timeAsync(previous);A=await timeAsync(candidate);}
    else {A=await timeAsync(candidate);B=await timeAsync(previous);}
    assert.deepEqual(A.value,B.value,label+' iteration '+j);
    a.push(A.ms);b.push(B.ms);
   }
   const candidateMedianMs=median(a),previousMedianMs=median(b);
   return {candidateMs:a,previousMs:b,candidateMedianMs,previousMedianMs,reductionPct:previousMedianMs>0?100*(1-candidateMedianMs/previousMedianMs):null};
  };
  for(const {e,i,geometryInput,normalInput,mask} of targetInputs){
   const geometry=await bench(()=>S.body3Geometry(e,geometryInput,display.entries,bounds,i),()=>P.body3Geometry(e,geometryInput,display.entries,bounds,i),e.label+' geometry');
   const normal=await bench(()=>S.body5Normals(e.label,normalInput,e.ix,async()=>{},mask),()=>P.body5Normals(e.label,normalInput,e.ix,async()=>{},mask),e.label+' normals');
   repeated.push({label:e.label,geometry,normal});
  }
  // Benchmark the legacy dense sternum only offline. Never replace the Body20 production reference.
  const i=display.entries.findIndex(e=>e.label==='Sternum'),e=pack.entries.find(e=>e.label==='Sternum');
  assert(i>=0&&e&&!e.packed,'Legacy dense sternum missing');
  const entries=display.entries.slice();entries[i]=e;const legacyBounds=S.body3Bounds(entries);
  const p=S.packVertices(e.v,e.ix),original=p.slice(),idx=e.ix.slice();
  const mask=await S.body5ContactMask(e,p,entries,legacyBounds,i,S.BODY3_PROFILES[S.body2Region(e.label)]);
  const normal=await bench(()=>S.body5Normals(e.label,p,e.ix,async()=>{},mask),()=>P.body5Normals(e.label,p,e.ix,async()=>{},mask),'Legacy sternum normals');
  assert.deepEqual(p,original);assert.deepEqual(e.ix,idx);
  legacySternum={label:e.label,scope:'offline-only; production Body20 reference retained',vertices:p.length/6,indices:e.ix.length,normal};
 }
 console.log(JSON.stringify({asset:path,sha256:digest,bytes:bytes.length,sourceFingerprint:fingerprint,rawVertices:pack.nv,rawIndices:pack.ni,displayVertices:display.nv,displayIndices:display.ni,protectedCount:display.protectedCount,rows,excluded,summary,repeatedBenchmark:{previousSha,iterations:5,warmupPairs:1,rows:repeated,legacySternum},referenceLabels,limitations:['Offline single-pass wall-clock measurements, not iPhone FPS; kernel comparisons exclude contact mask; aggregate is single-pass; targeted repeatedBenchmark uses five paired runs with warmup, alternating order and identical inputs','No runtime cancellation or render verification','No AAA acceptance']},null,2));
})().catch(e=>{console.error(e);process.exitCode=1;});
