// Body8: offline audit of the actual signed V38 pack, not a synthetic fixture.
const fs=require('node:fs'),zlib=require('node:zlib'),assert=require('node:assert/strict');
const {performance}=require('node:perf_hooks');
globalThis.crypto??=require('node:crypto').webcrypto;
const S=new Function(fs.readFileSync('skeleton-compare-v18.js','utf8')+'\nreturn globalThis.AnatomySkeletonCompareV18;')();
const B=process.env.BODY8_BASELINE?new Function(fs.readFileSync(process.env.BODY8_BASELINE,'utf8')+'\nreturn globalThis.AnatomySkeletonCompareV18;')():null;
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
 const rows=[];
 for(let i=0;i<display.entries.length;i++){
  const e=display.entries[i],region=S.body2Region(e.label);
  if(!region||e.packed)continue;
  const start=performance.now(),p=S.packVertices(e.v,e.ix),packMs=performance.now()-start;
  const baseline=p.slice(),idx=e.ix.slice();
  let current=p;
  const shaft=S.bodyShaftNormals(e.label,current,e.ix);if(shaft)current=shaft.packed;
  const t=performance.now(),g=await S.body3Geometry(e,current,display.entries,bounds,i),geometryMs=performance.now()-t;
  let baselineGeometryMs=null;
  if(B){const bt=performance.now();const bg=await B.body3Geometry(e,current,display.entries,bounds,i);baselineGeometryMs=performance.now()-bt;assert.deepEqual(g,bg,'Geometry contact mask changed result: '+e.label);}
  if(g.packed)current=g.packed;
  const u=performance.now();
  let normalKernelMs=null;
  let n={status:'reference'},mask=null;
  if(e.label!=='Coccyx (reconstruction)'){
   if(current.length/6>160000||e.ix.length>960000)n={status:'budget'};
   else {mask=await S.body5ContactMask(e,current,display.entries,bounds,i,S.BODY3_PROFILES[region]);const nt=performance.now();n=await S.body5Normals(e.label,current,e.ix,async()=>{},mask);normalKernelMs=performance.now()-nt;}
  }
  const normalMs=performance.now()-u;
  let baselineNormalMs=null;
  if(B&&mask){const bt=performance.now();const bn=await B.body5Normals(e.label,current,e.ix,async()=>{},mask);baselineNormalMs=performance.now()-bt;assert.deepEqual(n,bn,'Normal edge compaction changed result: '+e.label);}

  if(n.packed){const q=await S.body7MeshAudit(current,n.packed,e.ix,async()=>{},mask);assert(q&&q.moved===0&&q.protectedChanges===0);current=n.packed;}
  const audit=await S.body7MeshAudit(baseline,current,e.ix);
  assert(audit&&audit.flipped===0&&audit.degenerateAfter<=audit.degenerateBefore);
  assert.deepEqual(p,baseline);assert.deepEqual(e.ix,idx);
  rows.push({label:e.label,region,vertices:e.vertices,indices:e.indices,packMs,geometryMs,baselineGeometryMs,normalMs,normalKernelMs,baselineNormalMs,geometry:g.state,normal:n.status,geometryOverBudget:geometryMs>=65,normalOverBudget:normalMs>=250,audit});
 }
 assert(rows.length>0,'No regional meshes audited');
 console.log(JSON.stringify({asset:path,sha256:digest,bytes:bytes.length,sourceFingerprint:fingerprint,rawVertices:pack.nv,rawIndices:pack.ni,displayVertices:display.nv,displayIndices:display.ni,protectedCount:display.protectedCount,rows,limitations:['Offline wall-clock measurements, not iPhone FPS; normalKernelMs and baselineNormalMs exclude contact mask; baseline runs second, not a controlled benchmark','No runtime cancellation or render verification','No AAA acceptance']},null,2));
})().catch(e=>{console.error(e);process.exitCode=1;});
