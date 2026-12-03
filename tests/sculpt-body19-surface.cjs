// Body19: offline bidirectional point-to-triangle audit in millimeters.
// No browser code, no geometric edits. Deterministic samples are not a Hausdorff bound.
const fs=require('node:fs'),zlib=require('node:zlib'),assert=require('node:assert/strict');
const sub=(a,b)=>a.map((v,k)=>v-b[k]),dot=(a,b)=>a.reduce((s,v,k)=>s+v*b[k],0);
function segment2(p,a,b){
 const v=sub(b,a),w=sub(p,a),l=dot(v,v),t=l?Math.max(0,Math.min(1,dot(w,v)/l)):0;
 return w.reduce((s,x,k)=>s+(x-t*v[k])**2,0);
}
function triangle2(p,a,b,c){
 const u=sub(b,a),v=sub(c,a),w=sub(p,a),uu=dot(u,u),uv=dot(u,v),vv=dot(v,v),wu=dot(w,u),wv=dot(w,v);
 const det=uu*vv-uv*uv;
 if(det>Math.max(1e-30,uu*vv*1e-14)){
  const s=(vv*wu-uv*wv)/det,t=(uu*wv-uv*wu)/det;
  if(s>=0&&t>=0&&s+t<=1)return w.reduce((q,x,k)=>q+(x-s*u[k]-t*v[k])**2,0);
 }
 return Math.min(segment2(p,a,b),segment2(p,b,c),segment2(p,c,a));
}
function bvh(points,ix){
 assert(ix.length>=3&&ix.length%3===0);
 const faces=[];
 for(let i=0;i<ix.length;i+=3){
  const a=points[ix[i]],b=points[ix[i+1]],c=points[ix[i+2]];
  const lo=a.map((v,k)=>Math.min(v,b[k],c[k])),hi=a.map((v,k)=>Math.max(v,b[k],c[k]));
  faces.push({i,lo,hi,mid:lo.map((v,k)=>(v+hi[k])*.5)});
 }
 function build(f){
  const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
  for(const a of f)for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],a.lo[k]);hi[k]=Math.max(hi[k],a.hi[k]);}
  if(f.length<=12)return {lo,hi,faces:f};
  let axis=0;for(let k=1;k<3;k++)if(hi[k]-lo[k]>hi[axis]-lo[axis])axis=k;
  f.sort((a,b)=>a.mid[axis]-b.mid[axis]||a.i-b.i);const half=f.length>>1;
  return {lo,hi,left:build(f.slice(0,half)),right:build(f.slice(half))};
 }
 const root=build(faces);
 const box2=(p,n)=>p.reduce((sum,v,k)=>sum+Math.max(n.lo[k]-v,0,v-n.hi[k])**2,0);
 return p=>{
  let best=Infinity,face=-1;
  function visit(n){
   if(box2(p,n)>best)return;
   if(n.faces){for(const f of n.faces){const i=f.i,d=triangle2(p,points[ix[i]],points[ix[i+1]],points[ix[i+2]]);if(d<best){best=d;face=i/3;}}return;}
   if(box2(p,n.left)<=box2(p,n.right)){visit(n.left);visit(n.right);}else{visit(n.right);visit(n.left);}
  }
  visit(root);assert(Number.isFinite(best)&&face>=0);return {distance:Math.sqrt(best),face};
 };
}
function samples(points,ix,limit=768){
 const out=[],n=points.length,m=ix.length/3;
 for(let j=0;j<Math.min(n,limit);j++){const i=Math.floor(j*n/Math.min(n,limit));out.push({point:points[i],vertex:i});}
 for(let j=0;j<Math.min(m,limit);j++){
  const i=Math.floor(j*m/Math.min(m,limit)),a=points[ix[i*3]],b=points[ix[i*3+1]],c=points[ix[i*3+2]];
  out.push({point:a.map((v,k)=>(v+b[k]+c[k])/3),triangle:i});
 }
 // Include axis extremes regardless of sampling stride.
 for(let k=0;k<3;k++){let lo=0,hi=0;for(let i=1;i<n;i++){if(points[i][k]<points[lo][k])lo=i;if(points[i][k]>points[hi][k])hi=i;}out.push({point:points[lo],vertex:lo},{point:points[hi],vertex:hi});}
 return out;
}
function direction(points,ix,target){
 const values=[],thresholds=[.05,.1,.25,.5,1,2],above=thresholds.map(()=>0);let sum=0,worst=null;
 for(const s of samples(points,ix)){
  const q=target(s.point),d=q.distance;values.push(d);sum+=d*d;
  for(let k=0;k<thresholds.length;k++)if(d>thresholds[k])above[k]++;
  if(!worst||d>worst.distance)worst={...s,...q};
 }
 values.sort((a,b)=>a-b);
 return {samples:values.length,rmsMm:Math.sqrt(sum/values.length),p95Mm:values[Math.ceil(.95*values.length)-1],maxSampleMm:worst.distance,worst,above:Object.fromEntries(thresholds.map((t,i)=>[t,above[i]]))};
}
function fixtures(){
 const a=[0,0,0],b=[1,0,0],c=[0,1,0],ix=[0,1,2],p=[a,b,c];
 assert.equal(triangle2([.2,.3,2],a,b,c),4);
 assert.equal(triangle2([2,0,0],a,b,c),1);
 assert.equal(triangle2([0,2,0],a,a,b),4);
 const q=bvh(p,ix);assert.equal(q([.2,.3,2]).distance,2);
 const shifted=p.map(v=>[v[0],v[1],v[2]+.5]);
 assert(Math.abs(direction(shifted,ix,q).maxSampleMm-.5)<1e-12);
 assert(direction(p,ix,q).maxSampleMm<1e-12);
 const many=[],indices=[];for(let i=0;i<40;i++){const j=many.length;many.push([i*2,0,0],[i*2+1,0,0],[i*2,1,0]);indices.push(j,j+1,j+2);}
 const tree=bvh(many,indices);
 for(let i=0;i<80;i++){const point=[i+.2,.35,1.3];let brute=Infinity;for(let j=0;j<indices.length;j+=3)brute=Math.min(brute,triangle2(point,many[indices[j]],many[indices[j+1]],many[indices[j+2]]));assert(Math.abs(tree(point).distance-Math.sqrt(brute))<1e-12);}
}
async function main(){
 fixtures();
 globalThis.crypto??=require('node:crypto').webcrypto;
 const S=new Function(fs.readFileSync('skeleton-compare-v18.js','utf8')+'\nreturn globalThis.AnatomySkeletonCompareV18;')();
 const {bones,raw,ix}=new Function(fs.readFileSync('skeleton-data.js','utf8')+'\nreturn {bones,raw,ix};')();
 const R=new Function(fs.readFileSync('renderer.js','utf8')+'\nreturn AnatomyRenderer;')();
 const path=['Skeleton-38-Sculpt-Smooth3.aev38.gz','Skeleton-38-Sculpt-Smooth2.aev38.gz','Skeleton-38-Sculpt-Smooth1.aev38.gz','Skeleton-38-Locked-Candidate.aev38','Skeleton-38-Locked-Candidate.aev38.gz'].find(p=>fs.existsSync(p));
 assert(path,'Actual signed V38 required');let bytes=fs.readFileSync(path);if(bytes[0]===31&&bytes[1]===139)bytes=zlib.gunzipSync(bytes);
 const fingerprint=R.lodFingerprint(raw,ix),pack=await S.parsePack(new Blob([bytes]),bones,fingerprint);
 const {v,indices}=R.prepareMesh({getExtension:()=>null},raw,ix,bones);
 const display=S.displayEntries(pack,v,bones,indices),rows=[],body20=[];
 assert.equal(display.body20ReferenceCount,2);
 for(let i=0;i<display.entries.length;i++){
  const e=display.entries[i],b=bones[i],start=b[6]*6,end=i+1<bones.length?bones[i+1][6]*6:v.length;
  const ref=[],candidate=[];
  for(let j=start;j<end;j+=6)ref.push([v[j],v[j+1],v[j+2]]);
  const verts=e.packed||e.v,stride=e.packed?6:3;
  for(let j=0;j<verts.length;j+=stride)candidate.push([verts[j]+e.anchor[0],verts[j+1]+e.anchor[1],verts[j+2]+e.anchor[2]]);
  const refIx=indices.subarray(b[4],b[4]+b[5]);
  assert(refIx.every(j=>j<ref.length));assert(e.ix.every(j=>j<candidate.length));
  const forward=direction(candidate,e.ix,bvh(ref,refIx)),reverse=direction(ref,refIx,bvh(candidate,e.ix));
  const row={label:e.label,referenceVertices:ref.length,candidateVertices:candidate.length,referenceTriangles:refIx.length/3,candidateTriangles:e.ix.length/3,forward,reverse,priorityMm:Math.max(forward.p95Mm,reverse.p95Mm),maxSampleMm:Math.max(forward.maxSampleMm,reverse.maxSampleMm)};
  if(e.packed)assert(row.maxSampleMm<.001,'Reference mesh mismatch: '+e.label);
  if(['Coccyx (reconstruction)','Sternum'].includes(e.label)){
   const original=pack.entries[i],old=[];
   for(let j=0;j<original.v.length;j+=3)old.push([original.v[j]+original.anchor[0],original.v[j+1]+original.anchor[1],original.v[j+2]+original.anchor[2]]);
   const f0=direction(old,original.ix,bvh(ref,refIx)),r0=direction(ref,refIx,bvh(old,original.ix));
   assert(e.packed,'Body20 must use current primary mesh');
   assert.deepEqual([...e.ix],[...refIx]);
   for(let j=0;j<e.packed.length;j++){
    const k=j%6,expected=k<3?Math.fround(v[start+j]-e.anchor[k]):v[start+j];
    assert.equal(e.packed[j],expected,'Body20 reference component '+e.label);
   }
   assert.equal((await S.bodyDifference(e,e.packed,v,bones,indices,i)).kind,'same');
   const before=Math.max(f0.p95Mm,r0.p95Mm);
   assert(before>.5&&row.priorityMm<.001&&row.priorityMm<before);
   body20.push({label:e.label,beforeP95Mm:before,afterP95Mm:row.priorityMm,beforeMaxSampleMm:Math.max(f0.maxSampleMm,r0.maxSampleMm),afterMaxSampleMm:row.maxSampleMm,beforeTriangles:original.ix.length/3,afterTriangles:e.ix.length/3});
  }
  rows.push(row);
 }
 assert.equal(rows.length,206);assert.equal(body20.length,2);
 rows.sort((a,b)=>b.priorityMm-a.priorityMm||b.maxSampleMm-a.maxSampleMm);
 const report={asset:path,sourceFingerprint:fingerprint,sha256:require('node:crypto').createHash('sha256').update(bytes).digest('hex'),stage:'displayEntries before runtime sculpt passes',units:'mm',rows,body20,limitations:['Deterministic vertex and centroid samples plus axis extremes; not exhaustive Hausdorff distance or area-weighted percentiles.','Distance is unsigned; cannot certify anatomical correctness, contact or intersections.','This compares the packed baseline before runtime sculpt, not the final shaded browser surface.','Thresholds are diagnostic bins, not anatomical acceptance limits.']};
 fs.mkdirSync('body19-evidence',{recursive:true});fs.writeFileSync('body19-evidence/surface-audit.json',JSON.stringify(report,null,2));
 console.log(JSON.stringify({bones:rows.length,sourceFingerprint:fingerprint,body20,top:rows.slice(0,20).map(r=>({label:r.label,p95Mm:r.priorityMm,maxSampleMm:r.maxSampleMm})),aboveP95:Object.fromEntries([.05,.1,.25,.5,1,2].map(t=>[t,rows.filter(r=>r.priorityMm>t).length]))},null,2));
}
module.exports={bvh,direction,fixtures};
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1;});
