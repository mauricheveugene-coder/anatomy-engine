// Body21.3: offline fail-closed preparation. Never change signed source mesh or runtime physics.
'use strict';
const fs=require('node:fs'),zlib=require('node:zlib'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {bvh,direction}=require('./sculpt-body19-surface.cjs');
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const sub=(a,b)=>a.map((v,k)=>v-b[k]),dot=(a,b)=>a.reduce((s,v,k)=>s+v*b[k],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const pos=(p,i)=>[p[i*6],p[i*6+1],p[i*6+2]],norm=(p,i)=>[p[i*6+3],p[i*6+4],p[i*6+5]];
const points=p=>Array.from({length:p.length/6},(_,i)=>pos(p,i));
const moved=(a,b,i)=>[0,1,2].some(k=>a[i*6+k]!==b[i*6+k]);
const restore=(a,b,i)=>{for(let k=0;k<6;k++)b[i*6+k]=a[i*6+k];};
const count=a=>a.reduce((s,v)=>s+v,0);
function faceNormal(p,ids){return cross(sub(p[ids[1]],p[ids[0]]),sub(p[ids[2]],p[ids[0]]));}
function facesOf(ix){const faces=[];for(let i=0;i<ix.length;i+=3)faces.push([ix[i],ix[i+1],ix[i+2]]);return faces;}
function featureMask(p,faces){
 const mask=new Uint8Array(p.length),edges=new Map(),normals=faces.map(ids=>faceNormal(p,ids)),lengths=normals.map(n=>Math.hypot(...n));
 for(let f=0;f<faces.length;f++){
  const ids=faces[f];
  if(lengths[f]<1e-10)for(const i of ids)mask[i]=1;
  for(let k=0;k<3;k++){
   const a=Math.min(ids[k],ids[(k+1)%3]),b=Math.max(ids[k],ids[(k+1)%3]),key=a+':'+b;
   let e=edges.get(key);if(!e){e={a,b,f:[]};edges.set(key,e);}e.f.push(f);
  }
 }
 for(const e of edges.values()){
  const [a,b]=e.f;
  if(e.f.length!==2||lengths[a]<1e-10||lengths[b]<1e-10||dot(normals[a],normals[b])<Math.cos(30*Math.PI/180)*lengths[a]*lengths[b])mask[e.a]=mask[e.b]=1;
 }
 return mask;
}
function riskScan(S,a,b,faces){
 const flags=new Uint8Array(a.length),changed=a.map((p,i)=>p.some((v,k)=>v!==b[i][k]));
 const boxes=faces.map((ids,i)=>({...S.body11SweptBounds(ids,a,b),ids,i,changed:ids.some(j=>changed[j])}));
 const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
 for(const box of boxes)for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],box.lo[k]);hi[k]=Math.max(hi[k],box.hi[k]);}
 const axis=[0,1,2].sort((x,y)=>(hi[y]-lo[y])-(hi[x]-lo[x]))[0];
 boxes.sort((x,y)=>x.lo[axis]-y.lo[axis]||x.i-y.i);
 let pairs=0,ambiguous=0,baselineAmbiguous=0,examined=0;
 for(let i=0;i<boxes.length;i++){
  const x=boxes[i];
  for(let j=i+1;j<boxes.length&&boxes[j].lo[axis]<=x.hi[axis]+1e-6;j++){
   const y=boxes[j];
   if(!x.changed&&!y.changed)continue;
   if(++examined>25000000)throw Error('Body21.3 sweep budget exceeded; no export');
   if(x.ids.some(k=>y.ids.includes(k))||!x.lo.every((v,k)=>v<=y.hi[k]+1e-6&&x.hi[k]+1e-6>=y.lo[k]))continue;
   pairs++;
   if(S.body12Separated(x.ids,y.ids,a,b))continue;
   ambiguous++;
   if(!S.body12Separated(x.ids,y.ids,a,a))baselineAmbiguous++;
   for(const k of [...x.ids,...y.ids])if(changed[k])flags[k]=1;
  }
 }
 return {flags,pairs,ambiguous,baselineAmbiguous,examined};
}
function protect(S,before,candidate,ix,mask){
 const p=points(before),faces=facesOf(ix),out=candidate.slice(),feature=featureMask(p,faces),locked=mask.map((v,i)=>v||feature[i]?1:0);
 let featureReverts=0,shapeReverts=0,contactReverts=0,totalPairs=0,totalRisks=0,baselineRisks=0,rounds=0;
 for(let i=0;i<locked.length;i++)if(locked[i]&&moved(before,out,i)){restore(before,out,i);featureReverts++;}
 for(let pass=0;pass<24;pass++){
  rounds++;
  const q=points(out),bad=new Uint8Array(p.length);
  for(const ids of faces){
   if(!ids.some(i=>moved(before,out,i)))continue;
   const a=faceNormal(p,ids),b=faceNormal(q,ids),la=Math.hypot(...a),lb=Math.hypot(...b);
   if(la<=1e-10||lb<=1e-10||dot(a,b)<=0||Math.abs(lb/la-1)>.0600005)for(const i of ids)if(moved(before,out,i))bad[i]=1;
  }
  if(count(bad)){for(let i=0;i<bad.length;i++)if(bad[i]){restore(before,out,i);shapeReverts++;}continue;}
  const scan=riskScan(S,p,q,faces);totalPairs+=scan.pairs;totalRisks+=scan.ambiguous;baselineRisks+=scan.baselineAmbiguous;
  if(!scan.ambiguous)return {packed:out,locked,featureVertices:count(feature),featureReverts,shapeReverts,contactReverts,totalPairs,totalRisks,baselineRisks,rounds,finalPairs:scan.pairs,finalRisks:0};
  assert(count(scan.flags)>0,'Unresolved contact without changed vertices');
  for(let i=0;i<scan.flags.length;i++)if(scan.flags[i]){restore(before,out,i);contactReverts++;}
 }
 throw Error('Body21.3 contact/shape rollback did not converge; no export');
}
// Body21.3a: recover only motion lost by shape/contact rollback, not feature locks.
// Every trial is checked against the ORIGINAL swept envelopes and accepted
// Body21.3 bidirectional scores, never merely against the preceding trial geometry.
function restoreFraction(current,target,ids,fraction){
 const trial=current.slice();
 for(const i of ids)for(let k=0;k<3;k++){
  const j=i*6+k;trial[j]=current[j]+(target[j]-current[j])*fraction;
 }
 return trial;
}
function noRegression(next,previous){
 return next.rms<previous.rms-1e-6&&next.p95<=previous.p95+1e-5&&next.max<=previous.max+1e-5&&next.forwardRms<=previous.forwardRms+1e-5&&next.reverseRms<=previous.reverseRms+1e-5;
}
async function recover(S,before,target,result,ix,anchor,ref,ri,tree){
 const faces=facesOf(ix),origin=points(before),base=result.packed;
 let current=base,score=measure(base,anchor,ix,ref,ri,tree);
 const initial={...score},eligible=[];
 for(let i=0;i<result.locked.length;i++)if(!result.locked[i]&&moved(base,target,i))eligible.push(i);
 const stats={eligible:eligible.length,attempts:0,shapeRejected:0,contactRejected:0,metricRejected:0,unchanged:0,accepted:0,examinedPairs:0,recovered:0,baseline:initial};
 async function attempt(ids,fraction){
  stats.attempts++;
  const trial=restoreFraction(current,target,ids,fraction);
  if(!ids.some(i=>moved(current,trial,i))){stats.unchanged++;return false;}
  if(!await S.body14Accept(before,trial,ix,async()=>{},result.locked,.45)){stats.shapeRejected++;return false;}
  // Keep the same conservative minimum area/winding guard used by protect().
  const q=points(trial);
  for(const ids of faces){
   if(!ids.some(i=>moved(before,trial,i)))continue;
   const a=faceNormal(origin,ids),b=faceNormal(q,ids),la=Math.hypot(...a),lb=Math.hypot(...b);
   if(la<=1e-10||lb<=1e-10||dot(a,b)<=0||Math.abs(lb/la-1)>.0600005){stats.shapeRejected++;return false;}
  }
  const scan=riskScan(S,origin,q,faces);
  stats.examinedPairs+=scan.pairs;
  if(scan.ambiguous){stats.contactRejected++;return false;}
  const next=measure(trial,anchor,ix,ref,ri,tree);
  if(!noRegression(next,score)||!noRegression(next,initial)){stats.metricRejected++;return false;}
  current=trial;score=next;stats.accepted++;return true;
 }
 if(eligible.length){
  // First try a shared fraction; then bounded individual recovery in order
  // of lost displacement. Locks remain exact and all trials are fail-closed.
  for(const fraction of [1,.5,.25,.125])if(await attempt(eligible,fraction))break;
  const priority=eligible.slice().sort((i,j)=>Math.hypot(...sub(pos(target,j),pos(base,j)))-Math.hypot(...sub(pos(target,i),pos(base,i)))||i-j);
  for(const i of priority.slice(0,8)){
   if(!moved(current,target,i))continue;
   for(const fraction of [.5,.125])if(await attempt([i],fraction))break;
  }
 }
 const final=riskScan(S,origin,points(current),faces);
 assert.equal(final.ambiguous,0,'Recovery must pass final swept check');
 assert(await S.body14Accept(before,current,ix,async()=>{},result.locked,.45),'Recovery must pass final geometry guard');
 for(let i=0;i<result.locked.length;i++)if(result.locked[i])assert.deepEqual(current.slice(i*6,i*6+6),before.slice(i*6,i*6+6));
 stats.recovered=eligible.filter(i=>moved(base,current,i)).length;
 stats.after=score;stats.finalPairs=final.pairs;stats.finalRisks=final.ambiguous;
 assert(stats.accepted===0||noRegression(score,initial),'Recovered fit regressed');
 return {packed:current,stats};
}
function normalsFor(S,before,packed,ix,locked){
 const out=packed.slice(),xyz=new Float32Array(packed.length/2),affected=new Uint8Array(locked.length);
 for(let i=0;i<locked.length;i++)xyz.set(pos(packed,i),i*3);
 for(let j=0;j<ix.length;j+=3){const ids=[ix[j],ix[j+1],ix[j+2]];if(ids.some(i=>moved(before,packed,i)))for(const i of ids)affected[i]=1;}
 const calculated=S.packVertices(xyz,ix);let changed=0;
 for(let i=0;i<locked.length;i++){
  if(locked[i]||!affected[i])continue;
  const a=norm(before,i),b=norm(calculated,i),la=Math.hypot(...a),lb=Math.hypot(...b);
  if(la<1e-8||lb<1e-8)continue;
  const u=a.map(v=>v/la),v=b.map(x=>x/lb),c=Math.max(-1,Math.min(1,dot(u,v))),theta=Math.acos(c);
  if(theta<1e-7||Math.PI-theta<1e-7)continue;
  const t=Math.min(theta,1.95*Math.PI/180),w=v.map((x,k)=>(x-c*u[k])/Math.sin(theta)),n=u.map((x,k)=>Math.cos(t)*x+Math.sin(t)*w[k]);
  const l=Math.hypot(...n);if(l<1e-8)continue;
  for(let k=0;k<3;k++)out[i*6+3+k]=n[k]/l;
  if(norm(out,i).some((x,k)=>x!==a[k]))changed++;
 }
 return {packed:out,changed};
}
function measure(p,anchor,ix,ref,ri,tree){
 const q=points(p).map(v=>v.map((x,k)=>x+anchor[k]));
 const f=direction(q,ix,tree),r=direction(ref,ri,bvh(q,ix));
 return {p95:Math.max(f.p95Mm,r.p95Mm),rms:Math.hypot(f.rmsMm,r.rmsMm),max:Math.max(f.maxSampleMm,r.maxSampleMm),forwardRms:f.rmsMm,reverseRms:r.rmsMm};
}
function fixtures(S){
 const a=[[0,0,0],[1,0,0],[0,1,0],[.2,.2,1],[.4,.2,1],[.2,.4,1]],b=a.map(p=>p.slice()),faces=[[0,1,2],[3,4,5]];
 assert.equal(riskScan(S,a,b,faces).ambiguous,0);
 for(let i=3;i<6;i++)b[i][2]=-.1;
 assert.equal(riskScan(S,a,b,faces).ambiguous,1);
 assert.equal(count(riskScan(S,a,b,faces).flags),3);
 const c=a.map(p=>p.slice());for(let i=3;i<6;i++)c[i][2]=.5;
 assert.equal(riskScan(S,a,c,faces).ambiguous,0);
 assert.equal(count(featureMask(a,faces)),6);
 const packed=new Float32Array([0,0,0,0,0,1,1,0,0,0,0,1]),target=packed.slice();target[0]=1;target[6]=3;
 const half=restoreFraction(packed,target,[1],.5);
 assert.equal(half[0],0);assert.equal(half[6],2);assert.equal(half[11],1);assert.equal(packed[6],1);
 const baseline={rms:1,p95:1,max:2,forwardRms:.7,reverseRms:.7};
 assert(noRegression({...baseline,rms:.99},baseline));
 assert(!noRegression({...baseline,rms:.99,p95:1.01},baseline));
 assert(!noRegression({...baseline,rms:.99,reverseRms:.71},baseline));
}
async function main(){
 globalThis.crypto??=crypto.webcrypto;
 const S=new Function(fs.readFileSync('skeleton-compare-v18.js','utf8')+'\nreturn globalThis.AnatomySkeletonCompareV18;')();
 fixtures(S);
 const {bones,raw,ix}=new Function(fs.readFileSync('skeleton-data.js','utf8')+'\nreturn {bones,raw,ix};')();
 const R=new Function(fs.readFileSync('renderer.js','utf8')+'\nreturn AnatomyRenderer;')();
 const source=JSON.parse(fs.readFileSync('body21-evidence/report.json','utf8'));
 let bytes=fs.readFileSync(source.asset);if(bytes[0]===31&&bytes[1]===139)bytes=zlib.gunzipSync(bytes);
 assert.equal(hash(bytes),source.sha256);
 const fingerprint=R.lodFingerprint(raw,ix);assert.equal(fingerprint,source.sourceFingerprint);
 const pack=await S.parsePack(new Blob([bytes]),bones,fingerprint),{v,indices}=R.prepareMesh({getExtension:()=>null},raw,ix,bones);
 const display=S.displayEntries(pack,v,bones,indices),bounds=S.body3Bounds(display.entries);
 fs.mkdirSync('body21-render-evidence',{recursive:true});const rows=[];
 assert.equal(source.rows.length,4);
 for(const row of source.rows){
  assert(row.accepted&&row.candidate);
  const i=display.entries.findIndex(e=>e.label===row.label),e=display.entries[i];assert(e&&!e.packed);
  const before=S.packVertices(e.v,e.ix),buf=fs.readFileSync('body21-evidence/'+row.candidate.file);
  assert.equal(hash(buf),row.candidate.sha256);assert.deepEqual(row.candidate.anchor,e.anchor);
  assert.equal(hash(Buffer.from(e.ix.buffer,e.ix.byteOffset,e.ix.byteLength)),row.candidate.indexSha256);assert.equal(buf.length,before.length*4);
  const candidate=new Float32Array(before.length);for(let j=0;j<candidate.length;j++)candidate[j]=buf.readFloatLE(j*4);
  const contact=await S.body5ContactMask(e,before,display.entries,bounds,i,{margin:4});
  assert(await S.body14Accept(before,candidate,e.ix,async()=>{},contact,.45));
  const result=protect(S,before,candidate,e.ix,contact);
  const bone=bones[i],start=bone[6]*6,end=i+1<bones.length?bones[i+1][6]*6:v.length,ref=[];
  for(let j=start;j<end;j+=6)ref.push([v[j],v[j+1],v[j+2]]);
  const ri=indices.subarray(bone[4],bone[4]+bone[5]),tree=bvh(ref,ri);
  const recovered=await recover(S,before,candidate,result,e.ix,e.anchor,ref,ri,tree);
  const normal=normalsFor(S,before,recovered.packed,e.ix,result.locked);
  const audit=await S.body7MeshAudit(before,normal.packed,e.ix,async()=>{},result.locked),quality=await S.body14Accept(before,normal.packed,e.ix,async()=>{},result.locked,.45);
  const score=measure(normal.packed,e.anchor,e.ix,ref,ri,tree),old=measure(before,e.anchor,e.ix,ref,ri,tree);
  assert.deepEqual(score,recovered.stats.after,'Normal correction changed geometry score');
  const ready=Boolean(quality&&audit&&audit.moved>0&&!audit.protectedChanges&&!audit.flipped&&!audit.newDegenerate&&!result.finalRisks&&!recovered.stats.finalRisks&&score.rms<old.rms-1e-6&&score.p95<=old.p95+1e-5&&score.max<=old.max+1e-5&&score.forwardRms<=old.forwardRms+1e-5&&score.reverseRms<=old.reverseRms+1e-5);
  const {packed,locked,...diagnostics}=result;
  const info={label:e.label,ready,vertices:e.vertices,triangles:e.ix.length/3,locked:count(locked),...diagnostics,recovery:recovered.stats,audit,normalChanged:normal.changed,before:old,body21_2:row.proposed,after:score};
  if(ready){
   const output=Buffer.alloc(normal.packed.length*4);for(let j=0;j<normal.packed.length;j++)output.writeFloatLE(normal.packed[j],j*4);
   fs.writeFileSync('body21-render-evidence/'+row.candidate.file,output);
   info.asset={file:row.candidate.file,bytes:output.length,sha256:hash(output),sourceBoneSha256:hash(Buffer.from(before.buffer,before.byteOffset,before.byteLength)),indexSha256:row.candidate.indexSha256,anchor:e.anchor,stride:6,encoding:'float32le'};
  }
  rows.push(info);
 }
 const report={schema:1,sourceFingerprint:fingerprint,sourcePackSha256:source.sha256,rows,limitations:['Only offline render candidates; not consumed by browser.','Conservative separation over straight swept envelopes for changed, nonincident triangles within each bone. Shared-vertex faces and unchanged pre-existing intersections are excluded; no cross-bone clearance proof. Ambiguous pairs are rolled back, not counted as proven collisions.','30-degree dihedral, nonmanifold and boundary locks are geometric proxies, not anatomical segmentation.','Normal change limited to 1.95 degrees per eligible affected vertex; no screenshot or phone FPS acceptance.','Rollback can reduce Body21.2 gains; bounded recovery requires the Body21.3 baseline and original bidirectional precision gates.']};
 fs.writeFileSync('body21-render-evidence/manifest.json',JSON.stringify(report,null,2));
 console.log('BODY21_3 '+JSON.stringify(rows.map(r=>({label:r.label,ready:r.ready,locked:r.locked,moved:r.audit?.moved,normalChanged:r.normalChanged,featureReverts:r.featureReverts,shapeReverts:r.shapeReverts,contactReverts:r.contactReverts,pairs:r.totalPairs,ambiguous:r.totalRisks,finalRisks:r.finalRisks,beforeRms:r.before.rms,body21_2Rms:r.body21_2.rms,afterRms:r.after.rms,beforeP95:r.before.p95,afterP95:r.after.p95,flipped:r.audit?.flipped,newDegenerate:r.audit?.newDegenerate,bytes:r.asset?.bytes,recovery:r.recovery}))));
 assert(rows.every(r=>r.ready),'Not all four candidates pass render preparation; no runtime integration');
 assert(rows.some(r=>r.recovery.accepted>0),'No measured safe recovery; retain previously validated Body21.3');
}
main().catch(e=>{console.error(e);process.exitCode=1;});
