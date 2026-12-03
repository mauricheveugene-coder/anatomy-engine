// Body21: offline, bounded reference fit candidates. Never edit the signed pack or physical skeleton.
const fs=require('node:fs'),zlib=require('node:zlib'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {bvh,direction,fixtures}=require('./sculpt-body19-surface.cjs');
const labels=new Set(['Left femur','Right femur','Left hip bone','Right hip bone']);
const CAP=.15, AREA=.059;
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
  const proposed=correction(before,e.ix,e.anchor,ref,ri,mask,tree);
  const audit=await S.body7MeshAudit(before,proposed,e.ix,async()=>{},mask);
  const next=measure(world(proposed,e.anchor),e.ix,ref,ri,tree);
  const quality=await S.body14Accept(before,proposed,e.ix,async()=>{},mask,CAP);
  const accepted=Boolean(quality&&audit&&audit.moved>0&&audit.protectedChanges===0&&audit.flipped===0&&audit.newDegenerate===0&&audit.maxAreaChange<=.060001&&next.p95<=old.p95+1e-5&&next.max<=old.max+1e-5&&next.rms<old.rms-1e-6&&next.forward.rmsMm<=old.forward.rmsMm+1e-5&&next.reverse.rmsMm<=old.reverse.rmsMm+1e-5);
  const row={label:e.label,vertices:e.vertices,triangles:e.ix.length/3,locked:mask.reduce((s,x)=>s+x,0),accepted,quality,audit,before:old,proposed:next};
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
 console.log('BODY21 '+JSON.stringify(rows.map(r=>({label:r.label,accepted:r.accepted,locked:r.locked,vertices:r.vertices,triangles:r.triangles,moved:r.audit?.moved,maxMove:r.audit?.maxMove,flipped:r.audit?.flipped,newDegenerate:r.audit?.newDegenerate,beforeP95:r.before.p95,afterP95:r.proposed.p95,beforeRms:r.before.rms,afterRms:r.proposed.rms,beforeMax:r.before.max,afterMax:r.proposed.max}))));
 assert(rows.some(r=>r.accepted),'No candidate accepted; do not integrate');
}
main().catch(e=>{console.error(e);process.exitCode=1;});
