const fs=require('node:fs'),assert=require('node:assert/strict');
const S=new Function(fs.readFileSync('skeleton-compare-v18.js','utf8')+'\nreturn globalThis.AnatomySkeletonCompareV18;')();
async function run(){
 const size=20,n=size*size,p=new Float32Array(n*6),idx=[];
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){const i=y*size+x,j=i*6,angle=((x+y)%2?1:-1)*.025;p[j]=x;p[j+1]=y;p[j+3]=Math.sin(angle);p[j+5]=Math.cos(angle);}
 for(let y=0;y<size-1;y++)for(let x=0;x<size-1;x++){const i=y*size+x;idx.push(i,i+1,i+size,i+1,i+size+1,i+size);}
 const ix=new Uint32Array(idx),before=p.slice(),indices=ix.slice();
 for(const label of ['Atlas','Left hip bone','Left capitate','Right talus','Sternum']){
  const r=await S.body5Normals(label,p,ix);assert.equal(r.status,'changed');assert(r.changed>0);assert(r.protectedVertices>0);
  for(let i=0;i<n;i++){const j=i*6,x=i%size,y=Math.floor(i/size);
   for(let k=0;k<3;k++)assert.equal(r.packed[j+k],p[j+k]);
   if(x<2||y<2||x>=size-2||y>=size-2)for(let k=0;k<6;k++)assert.equal(r.packed[j+k],p[j+k]);
   const a=Math.hypot(...p.slice(j+3,j+6)),b=Math.hypot(...r.packed.slice(j+3,j+6));
   assert((p[j+3]*r.packed[j+3]+p[j+4]*r.packed[j+4]+p[j+5]*r.packed[j+5])/(a*b)>=Math.cos(2*Math.PI/180)-1e-7);
  }
  assert.deepEqual(p,before);assert.deepEqual(ix,indices);
 }
 assert.equal((await S.body5Normals('Mandible',p,ix)).status,'invalid');
 assert.equal((await S.body5Normals('Atlas',p,new Int32Array([-1,1,2]))).status,'invalid');
 assert.equal((await S.body5Normals('Atlas',new Float32Array(160001*6),new Uint32Array([0,1,2]))).status,'budget');
 const large=new Float32Array(17000*6);for(let i=0;i<17000;i++)large[i*6+5]=1;
 assert.equal((await S.body5Normals('Left capitate',large,new Uint32Array([0,1,2]))).status,'unchanged');
 // Compare exact ordering above 32 bits, including repeated keys and a dense
 // index-count representative of the shipped sternum (synthetic values).
 for(const length of [0,1,4097,423504]){
  let state=123456789;const a=new Float64Array(length);
  for(let i=0;i<length;i++){state=(Math.imul(state,1664525)+1013904223)>>>0;a[i]=i%7===0?2**34:state*5+(i%5);}
  const expected=a.slice().sort();let pauses=0;
  const got=await S.body4SortEdges(a,160000**2-1,async()=>{pauses++;});
  assert.deepEqual(got,expected);
  if(length>4096)assert(pauses>Math.floor(length/2048));
 }
 // Body13: exact uint32 boundary and stable fallback for larger meshes.
 const compact=S.body13EdgeKeys(65536,4099),wide=S.body13EdgeKeys(65537,4099);
 assert(compact instanceof Uint32Array);assert(wide instanceof Float64Array);
 assert.equal(compact.byteLength*2,wide.byteLength);
 for(let i=0;i<compact.length;i++)compact[i]=i%3===0?4294967295:Math.imul(i,2654435761)>>>0;
 const expectedCompact=compact.slice().sort(),sortedCompact=await S.body4SortEdges(compact,65536**2-1);
 assert.deepEqual(sortedCompact,expectedCompact);
 wide[0]=65537**2-1;assert.equal(wide[0],4295098368);
 assert.throws(()=>S.body13EdgeKeys(160001,1));
 console.log('BODY13 exact uint32 boundary and half-size compact edge storage');
 const pit=p.slice(),center=10*size+10;pit[center*6+2]=-.3;
 const contact=new Uint8Array(n);contact[5*size+5]=1;
 const r=await S.body5Normals('Sternum',pit,ix,async()=>{},contact);
 assert.equal(r.status,'changed');
 for(const i of [center,center-1,center+1,center-size,center+size,5*size+5,5*size+4]){
   assert.deepEqual(r.packed.slice(i*6,i*6+6),pit.slice(i*6,i*6+6));
 }
 for(let i=0;i<n;i++)for(let k=0;k<3;k++)assert.equal(r.packed[i*6+k],pit[i*6+k]);
 const entry={label:'Sternum',anchor:[0,0,0],packed:pit,ix},other={anchor:[0,0,0],v:new Float32Array([4,4,-1,6,6,1])};
 const entries=[entry,other],bounds=S.body3Bounds(entries);
 const mask=await S.body5ContactMask(entry,pit,entries,bounds,0,S.BODY3_PROFILES.thorax);
 assert.equal(mask[5*size+5],1);assert.equal(mask[15*size+15],0);
 assert.deepEqual(mask,S.body3ContactMask(entry,pit,entries,bounds,0,S.BODY3_PROFILES.thorax));
 assert.equal((await S.body5Normals('Sternum',p,ix,async()=>{},new Uint8Array(n).fill(1))).status,'unchanged');
 assert.equal((await S.body5Normals('Sternum',p,ix,async()=>{},new Uint8Array(1))).status,'invalid');
 console.log('BODY5: depression and contact protection, exact original geometry, fully locked fallback');
 const smooth=p.slice();
 for(let i=0;i<n;i++){const j=i*6,angle=(i%size)*.003;smooth[j+3]=Math.sin(angle);smooth[j+4]=0;smooth[j+5]=Math.cos(angle);}
 const coherent=await S.body5Normals('Sternum',smooth,ix);
 assert(['unchanged','energy-rejected'].includes(coherent.status));assert(!coherent.packed);assert(coherent.coherentSkipped>0);
 const noisy=await S.body5Normals('Sternum',p,ix);
 assert.equal(noisy.status,'changed');assert(noisy.afterEnergy<noisy.beforeEnergy);
 const flat=S.body6NormalScore(0,0,1,0,0,1);assert.equal(flat.residual,0);
 const adj=[[1,2,3,4],[],[],[],[]];
 assert(!S.body6PeakCandidate(0,new Float64Array([.02,.02,.02,.02,.02]),adj));
 assert(S.body6PeakCandidate(0,new Float64Array([.05,.01,.01,.01,.01]),adj));
 assert(!S.body6PeakCandidate(0,new Float64Array([.05,NaN,.01,.01,.01]),adj));
 assert(!S.body6PeakCandidate(0,new Float64Array([-.05,.01,.01,.01,.01]),adj));
 let abort=false;const stop={};try{await S.body5Normals('Sternum',p,ix,async()=>{throw stop;});}catch(e){abort=e===stop;}
 assert(abort);assert.deepEqual(p,before);assert.deepEqual(ix,indices);
 console.log('BODY6: coherent curvature preserved, noisy field energy reduced, peak and cancellation guards',noisy.beforeEnergy,noisy.afterEnergy,coherent.status);
 const metrics=await S.body7MeshAudit(p,noisy.packed,ix,async()=>{},new Uint8Array(n));
 assert.equal(metrics.moved,0);assert.equal(metrics.flipped,0);assert.equal(metrics.maxAreaChange,0);assert(metrics.maxNormalAngle<=2.001);assert(metrics.normalChanged>0);
 const m=await S.body7MeshAudit(p,p,ix);assert.equal(m.maxMove,0);assert.equal(m.maxNormalAngle,0);
 assert.equal(await S.body7MeshAudit(p,p,new Int32Array([-1,1,2])),null);
 const inverted=p.slice();inverted[6]=-.5;const triAudit=await S.body7MeshAudit(p,inverted,new Uint32Array([0,1,size]));assert.equal(triAudit.flipped,1);
 const maskAudit=await S.body7MeshAudit(p,inverted,ix,async()=>{},new Uint8Array(n).fill(1));assert.equal(maskAudit.protectedChanges,1);
 console.log('BODY7: same-topology measurements, normal-only invariance and inverted triangle detection',JSON.stringify(metrics));
 const repeated=new Uint32Array(150000);for(let i=0;i<repeated.length;i+=3){repeated[i]=0;repeated[i+1]=1;repeated[i+2]=2;}
 let yields=0;const nonmanifold=await S.body5Normals('Sternum',p,repeated,async()=>{yields++;});
 assert.equal(nonmanifold.status,'unchanged');assert(yields>100);
 console.log('BODY4: exact dense radix ordering, high-bit keys, cooperative duplicate scans');
 console.log('BODY3: five regions, protected boundary rings, angular limit, immutable mesh, malformed and oversized inputs');
}
run().catch(e=>{console.error(e);process.exitCode=1;});
