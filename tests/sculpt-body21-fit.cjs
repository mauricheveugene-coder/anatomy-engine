// Body21: offline, bounded reference fit candidates. Never edit the signed pack or physical skeleton.
const fs=require('node:fs'),zlib=require('node:zlib'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {bvh,direction,fixtures}=require('./sculpt-body19-surface.cjs');
const labels=new Set(['Left femur','Right femur','Left hip bone','Right hip bone']);
const CAP=.15, TOTAL_CAP=.45, AREA=.059;
const sub=(a,b)=>a.map((v,k)=>v-b[k]),dot=(a,b)=>a.reduce((s,v,k)=>s+v*b[k],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function closest(p,a,b,c){
 const u=sub(b,a),v=sub(c,a),w=sub(p,a),uu=dot(u,u),uv=dot(u,v),vv=dot(v,v),wu=dot(w,u),wv=dot(w,v),det=uu*vv-uv*uv;
 if(det>Math.max(1e-30,uu*vv*1e-14)){
  const s=(vv*wu-uv*wv)/det,t=(uu*wv-uv*wu)/det;
  if(s>=0&&t>=0&&s+t<=1)return a.map((x,k)=>x+s*u[k]+t*v[k]);
 }
 let best=null,dist=Infinity;
 for(const [x,y] of [[a,b],[b,c],[c,a]]){
  const d=sub(y,x),l=dot(d,d),t=l?Math.max(0,Math.min(1,dot(sub(p,x),d)/l)):0,q=x.map((v,k)=>v+t*d[k]),r=sub(q,p),d2=dot(r,r);
  if(d2<dist){dist=d2;best=q;}
 }
 return best;
}
const point=(p,i)=>[p[i*6],p[i*6+1],p[i*6+2]];
function world(p,anchor){return Array.from({length:p.length/6},(_,i)=>point(p,i).map((v,k)=>v+anchor[k]));}
function measure(points,ix,ref,ri,tree){
 const f=direction(points,ix,tree),r=direction(ref,ri,bvh(points,ix));
 return {forward:f,reverse:r,p95:Math.max(f.p95Mm,r.p95Mm),rms:Math.hypot(f.rmsMm,r.rmsMm),max:Math.max(f.maxSampleMm,r.maxSampleMm)};
}
function correction(before,ix,anchor,ref,ri,mask,tree){
 const n=before.length/6,proposed=before.slice(),delta=new Float32Array(n*3);
 // Two edge rings taper displacement at contact locks. No edits to protected vertices.
 let ring=new Uint8Array(mask.length);for(let i=0;i<n;i++)ring[i]=mask[i]?0:3;
 for(let pass=0;pass<2;pass++){const next=ring.slice();for(let j=0;j<ix.length;j+=3){const ids=[ix[j],ix[j+1],ix[j+2]],m=Math.min(...ids.map(i=>ring[i]));for(const i of ids)next[i]=Math.min(next[i],m+1);}ring=next;}
 for(let i=0;i<n;i++){
  if(mask[i])continue;
  const p=point(before,i).map((v,k)=>v+anchor[k]),hit=tree(p);
  if(hit.distance<.05||hit.distance>3)continue;
  const j=hit.face*3,a=ref[ri[j]],b=ref[ri[j+1]],c=ref[ri[j+2]],normal=cross(sub(b,a),sub(c,a)),l=Math.hypot(...normal);
  if(l<1e-10)continue;
  const own=[before[i*6+3],before[i*6+4],before[i*6+5]];
  if(dot(own,normal)/l<.7)continue; // reject differently oriented surfaces
  const q=closest(p,a,b,c),d=sub(q,p),m=Math.hypot(...d);
  if(m<1e-9)continue;
  const scale=Math.min(.35,CAP/m)*(ring[i]/3);
  for(let k=0;k<3;k++)delta[i*3+k]=d[k]*scale;
 }
 // Reject offending vertices rather than allowing a local fold or area collapse.
 for(let pass=0;pass<16;pass++){
  for(let i=0;i<n;i++)for(let k=0;k<3;k++)proposed[i*6+k]=before[i*6+k]+delta[i*3+k];
  const reject=new Uint8Array(n);let bad=0;
  for(let j=0;j<ix.length;j+=3){
   const a=ix[j],b=ix[j+1],c=ix[j+2];
   if(![a,b,c].some(i=>delta[i*3]||delta[i*3+1]||delta[i*3+2]))continue;
   const A=cross(sub(point(before,b),point(before,a)),sub(point(before,c),point(before,a))),B=cross(sub(point(proposed,b),point(proposed,a)),sub(point(proposed,c),point(proposed,a))),x=Math.hypot(...A),y=Math.hypot(...B);
   if(x<=1e-10||y<=1e-10||dot(A,B)<=0||Math.abs(y/x-1)>AREA){reject[a]=reject[b]=reject[c]=1;bad++;}
  }
  if(!bad)return proposed;
  for(let i=0;i<n;i++)if(reject[i])delta.fill(0,i*3,i*3+3);
 }
 return before.slice(); // fail closed on nonconvergence
}
// Body21.1: preserve the first proven fit; only accept further monotone steps.
// The original mesh remains the reference for cumulative quality and contact locks.
function noWorse(next,old){
 return next.p95<=old.p95+1e-5&&next.max<=old.max+1e-5&&next.rms<old.rms-1e-6&&next.forward.rmsMm<=old.forward.rmsMm+1e-5&&next.reverse.rmsMm<=old.reverse.rmsMm+1e-5;
}
function edgeGuard(original,previous,candidate,ix){
 // Guard both edge stretch and triangle normal direction relative to original.
 // Allow existing first-pass strain, but never worsen it beyond the tolerance.
 for(let j=0;j<ix.length;j+=3){
  const ids=[ix[j],ix[j+1],ix[j+2]];
  const changed=ids.some(i=>[0,1,2].some(k=>previous[i*6+k]!==candidate[i*6+k]));
  if(!changed)continue;
  for(let k=0;k<3;k++){
   const a=ids[k],b=ids[(k+1)%3],l=Math.hypot(...sub(point(original,a),point(original,b)));
   if(l<1e-6)continue;
   const strain=p=>Math.abs(Math.hypot(...sub(point(p,a),point(p,b)))/l-1);
   if(strain(candidate)>Math.max(.06,strain(previous))+1e-6)return false;
  }
  const face=p=>cross(sub(point(p,ids[1]),point(p,ids[0])),sub(point(p,ids[2]),point(p,ids[0])));
  const a=face(original),b=face(previous),c=face(candidate),la=Math.hypot(...a),lb=Math.hypot(...b),lc=Math.hypot(...c);
  if(la>1e-10&&lb>1e-10&&lc>1e-10){
   if(dot(a,c)/(la*lc)<Math.min(Math.cos(5*Math.PI/180),dot(a,b)/(la*lb))-1e-6)return false;
  }
 }
 return true;
}
async function refine(S,before,first,e,ref,ri,mask,tree,firstScore){
 let current=first,score=firstScore;const steps=[];
 for(let pass=0;pass<4;pass++){
  const target=correction(current,e.ix,e.anchor,ref,ri,mask,tree);
  let picked=false;
  for(const fraction of [1,.5,.25,.125,.0625]){
   const candidate=current.slice();
   for(let j=0;j<candidate.length;j+=6){
    if(mask[j/6])continue;
    for(let k=0;k<3;k++)candidate[j+k]=current[j+k]+fraction*(target[j+k]-current[j+k]);
   }
   if(!await S.body14Accept(before,candidate,e.ix,async()=>{},mask,TOTAL_CAP)||!edgeGuard(before,current,candidate,e.ix))continue;
   const next=measure(world(candidate,e.anchor),e.ix,ref,ri,tree);
   if(!noWorse(next,score))continue;
   steps.push({pass:pass+1,fraction,beforeRms:score.rms,afterRms:next.rms,beforeP95:score.p95,afterP95:next.p95});
   current=candidate;score=next;picked=true;break;
  }
  if(!picked)break;
 }
 return {packed:current,score,steps};
}
async function main(){
 fixtures();assert.deepEqual(closest([.2,.3,2],[0,0,0],[1,0,0],[0,1,0]),[.2,.3,0]);
 globalThis.crypto??=crypto.webcrypto;
 const S=new Function(fs.readFileSync('skeleton-compare-v18.js','utf8')+'\nreturn globalThis.AnatomySkeletonCompareV18;')();
 const {bones,raw,ix}=new Function(fs.readFileSync('skeleton-data.js','utf8')+'\nreturn {bones,raw,ix};')();
 const R=new Function(fs.readFileSync('renderer.js','utf8')+'\nreturn AnatomyRenderer;')();
 const path=['Skeleton-38-Sculpt-Smooth3.aev38.gz','Skeleton-38-Sculpt-Smooth2.aev38.gz','Skeleton-38-Sculpt-Smooth1.aev38.gz','Skeleton-38-Locked-Candidate.aev38','Skeleton-38-Locked-Candidate.aev38.gz'].find(p=>fs.existsSync(p));
 assert(path);let bytes=fs.readFileSync(path);if(bytes[0]===31&&bytes[1]===139)bytes=zlib.gunzipSync(bytes);
 const fingerprint=R.lodFingerprint(raw,ix),sha256=crypto.createHash('sha256').update(bytes).digest('hex'),pack=await S.parsePack(new Blob([bytes]),bones,fingerprint);
 const {v,indices}=R.prepareMesh({getExtension:()=>null},raw,ix,bones),display=S.displayEntries(pack,v,bones,indices),bounds=S.body3Bounds(display.entries);
 fs.mkdirSync('body21-evidence',{recursive:true});const rows=[];
 for(let i=0;i<display.entries.length;i++){
  const e=display.entries[i];if(!labels.has(e.label))continue;
  assert(!e.packed);const before=S.packVertices(e.v,e.ix),b=bones[i],start=b[6]*6,end=i+1<bones.length?bones[i+1][6]*6:v.length,ref=[];
  for(let j=start;j<end;j+=6)ref.push([v[j],v[j+1],v[j+2]]);
  const ri=indices.subarray(b[4],b[4]+b[5]),tree=bvh(ref,ri);
  const mask=await S.body5ContactMask(e,before,display.entries,bounds,i,{margin:4});
  const old=measure(world(before,e.anchor),e.ix,ref,ri,tree);
  const first=correction(before,e.ix,e.anchor,ref,ri,mask,tree);
  const firstScore=measure(world(first,e.anchor),e.ix,ref,ri,tree);
  assert(await S.body14Accept(before,first,e.ix,async()=>{},mask,CAP),'First fit regressed: '+e.label);
  assert(noWorse(firstScore,old),'First fit accuracy regressed: '+e.label);
  const result=await refine(S,before,first,e,ref,ri,mask,tree,firstScore);
  const proposed=result.packed,next=result.score;
  const audit=await S.body7MeshAudit(before,proposed,e.ix,async()=>{},mask);
  const quality=await S.body14Accept(before,proposed,e.ix,async()=>{},mask,TOTAL_CAP);
  const accepted=Boolean(quality&&audit&&audit.moved>0&&audit.protectedChanges===0&&audit.flipped===0&&audit.newDegenerate===0&&audit.maxAreaChange<=.060001&&next.p95<=old.p95+1e-5&&next.max<=old.max+1e-5&&next.rms<old.rms-1e-6&&next.forward.rmsMm<=old.forward.rmsMm+1e-5&&next.reverse.rmsMm<=old.reverse.rmsMm+1e-5);
  const row={label:e.label,vertices:e.vertices,triangles:e.ix.length/3,locked:mask.reduce((s,x)=>s+x,0),accepted,quality,audit,before:old,firstPass:firstScore,steps:result.steps,proposed:next};
  if(accepted){
   const name=e.label.toLowerCase().replace(/ /g,'-')+'.f32le',buf=Buffer.alloc(proposed.length*4);
   for(let j=0;j<proposed.length;j++)buf.writeFloatLE(proposed[j],j*4);
   fs.writeFileSync('body21-evidence/'+name,buf);row.candidate={file:name,sha256:crypto.createHash('sha256').update(buf).digest('hex'),anchor:e.anchor,layout:'float32le local position + unchanged original normal, stride 6',indexSha256:crypto.createHash('sha256').update(Buffer.from(e.ix.buffer,e.ix.byteOffset,e.ix.byteLength)).digest('hex')};
  }
  rows.push(row);
 }
 assert.equal(rows.length,4);
 const report={asset:path,sha256,sourceFingerprint:fingerprint,rows,limitations:['Offline candidates only, not loaded by browser.','Contact mask uses expanded neighboring AABBs and elongated bone end locks, not exact articular or attachment segmentation.','No exhaustive self-intersection or visual acceptance; normals unchanged pending a separate shading pass.','Sample distances are not exhaustive Hausdorff bounds.']};
 fs.writeFileSync('body21-evidence/report.json',JSON.stringify(report,null,2));
 console.log('BODY21 '+JSON.stringify(rows.map(r=>({label:r.label,accepted:r.accepted,locked:r.locked,vertices:r.vertices,triangles:r.triangles,moved:r.audit?.moved,maxMove:r.audit?.maxMove,flipped:r.audit?.flipped,newDegenerate:r.audit?.newDegenerate,beforeP95:r.before.p95,firstP95:r.firstPass.p95,afterP95:r.proposed.p95,beforeRms:r.before.rms,firstRms:r.firstPass.rms,afterRms:r.proposed.rms,extraPasses:r.steps.length,beforeMax:r.before.max,afterMax:r.proposed.max}))));
 assert(rows.every(r=>r.accepted),'One or more original candidates regressed; do not integrate');
 assert(rows.some(r=>r.steps.length>0),'No additional precision gain; retain Body21');
}
main().catch(e=>{console.error(e);process.exitCode=1;});
