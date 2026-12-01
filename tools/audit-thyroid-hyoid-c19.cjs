// C19 rest-pose registration/contact diagnostic. No corrections or runtime changes.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {sdfSample}=vm.runInNewContext(fs.readFileSync('colliders.js','utf8')+'\n;({sdfSample})');
const manifest=JSON.parse(fs.readFileSync('sdf-regions/manifest.json','utf8'));
const root=process.argv[2]||'c19-tracheal-candidates',audit={meshes:JSON.parse(fs.readFileSync(root+'/tracheal-rings.json','utf8')).meshes.map(m=>({sourceId:m.id,geometrySha256:m.id,anatomicalRole:m.id,geometryGate:true}))};
const fields=[];
for(const region of ['hyoid','cervical','thoracic','sternum','clavicles','ribsLeft','ribsRight']){
 const r=manifest.regions[region];assert(r,region);
 for(const [id,o,n,encoded,step=2,quant=.125] of JSON.parse(fs.readFileSync('sdf-regions/'+r.file,'utf8'))){
  const b=Buffer.from(encoded,'base64');assert.equal(b.length,2*n.reduce((a,x)=>a*x,1));
  const d=new Int16Array(b.length/2);for(let i=0;i<d.length;i++)d[i]=b.readInt16LE(i*2);
  fields.push({region,id,o,n,d,step,quant});
 }
}
function covered(f,p){return p.every((x,k)=>x>=f.o[k]&&x<f.o[k]+f.step*(f.n[k]-1));}
function load(id){
 const v=[],t=[];
 for(const line of fs.readFileSync(root+'/'+id+'.obj','utf8').split(/\r?\n/)){
  const q=line.trim().split(/\s+/);if(q[0]==='v')v.push(q.slice(1,4).map(Number));
  if(q[0]==='f'){const a=q.slice(1).map(s=>Number(s.split('/')[0]));assert.equal(a.length,3);t.push(a.map(x=>x>0?x-1:v.length+x));}
 }
 assert(v.length&&t.length&&v.flat().every(Number.isFinite));
 assert(t.flat().every(i=>Number.isInteger(i)&&i>=0&&i<v.length));
 return {v,t};
}
function samplePoints({v,t}){
 const p=v.slice(),edges=new Set();
 for(const tri of t){
  p.push([0,1,2].map(k=>tri.reduce((s,j)=>s+v[j][k],0)/3));
  for(let i=0;i<3;i++){const a=tri[i],b=tri[(i+1)%3],key=Math.min(a,b)+':'+Math.max(a,b);if(edges.has(key))continue;edges.add(key);p.push(v[a].map((x,k)=>(x+v[b][k])/2));}
 }return p;
}
function contact(f,p){
 let min=Infinity,inside=0,negative=0,below=0,worst=null;
 for(const x of p){if(!covered(f,x))continue;inside++;const d=sdfSample(f,...x);if(d<min){min=d;worst=x;}if(d<0)negative++;if(d<-.3)below++;}
 return {region:f.region,boneId:f.id,stepMm:f.step,coveredSamples:inside,totalSamples:p.length,minMm:inside?min:null,negativeSamples:negative,belowDiagnosticThreshold:below,worst};
}



// C18.6: static triangle SAT + BVH broad phase. Touching triangles count as intersections. No swept collision guarantee.
const AnatomyLarynxCollision=(function collisionModule(){
 const sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 function triangles(m){let out=[];for(let i=0;i<m.tri.length;i+=3){let v=m.tri.slice(i,i+3).map(j=>m.v.slice(j*3,j*3+3));let lo=v[0].map((x,k)=>Math.min(x,v[1][k],v[2][k])),hi=v[0].map((x,k)=>Math.max(x,v[1][k],v[2][k]));out.push({v,lo,hi,id:i/3});}return out;}
 function tree(t){let lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];for(let q of t)for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],q.lo[k]);hi[k]=Math.max(hi[k],q.hi[k]);}if(t.length<=8)return {lo,hi,t};let k=hi.map((x,i)=>x-lo[i]).indexOf(Math.max(...hi.map((x,i)=>x-lo[i])));t.sort((a,b)=>a.lo[k]+a.hi[k]-b.lo[k]-b.hi[k]);let n=t.length>>1;return {lo,hi,a:tree(t.slice(0,n)),b:tree(t.slice(n))};}
 const overlap=(a,b)=>a.lo.every((x,k)=>x<=b.hi[k]+1e-8&&b.lo[k]<=a.hi[k]+1e-8);
 function intersects(a,b){let A=a.v,B=b.v,ea=[sub(A[1],A[0]),sub(A[2],A[1]),sub(A[0],A[2])],eb=[sub(B[1],B[0]),sub(B[2],B[1]),sub(B[0],B[2])],na=cross(ea[0],ea[1]),nb=cross(eb[0],eb[1]);let axes=[na,nb,...ea.flatMap(x=>eb.map(y=>cross(x,y))),...ea.map(x=>cross(na,x)),...eb.map(x=>cross(nb,x))];for(let ax of axes){let n=Math.hypot(...ax);if(n<1e-12)continue;ax=ax.map(x=>x/n);let p=A.map(x=>dot(x,ax)),q=B.map(x=>dot(x,ax));if(Math.max(...p)<Math.min(...q)-1e-8||Math.max(...q)<Math.min(...p)-1e-8)return false;}return true;}
 function pair(a,b,collect=false){let checks=0,hits=0,examples=[],contacts=[];function visit(a,b){if(!overlap(a,b))return;if(a.t&&b.t){for(let x of a.t)for(let y of b.t)if(overlap(x,y)){checks++;if(intersects(x,y)){hits++;if(collect)contacts.push([x.id,y.id]);if(examples.length<3)examples.push([x.id,y.id]);}}}else if(a.t){visit(a,b.a);visit(a,b.b);}else if(b.t){visit(a.a,b);visit(a.b,b);}else{visit(a.a,b.a);visit(a.a,b.b);visit(a.b,b.a);visit(a.b,b.b);}}visit(a,b);return {checks,hits,examples,...(collect?{contacts}:{})};}
 function create(original){let fixed=original.map(m=>({id:m.id,t:tree(triangles(m))}));return {audit(ms,collect=false){let all=[...fixed,...ms.map(m=>({id:m.id,t:tree(triangles(m))}))],checks=0,hits=0,pairs=[];for(let i=0;i<all.length;i++)for(let j=i+1;j<all.length;j++){if(i<fixed.length&&j<fixed.length)continue;let r=pair(all[i].t,all[j].t,collect);checks+=r.checks;hits+=r.hits;if(r.hits)pairs.push({a:all[i].id,b:all[j].id,hits:r.hits,examples:r.examples,...(collect?{contacts:r.contacts}:{})});}return {checks,hits,pairs};}};}
 return {create,intersects};
})();


// C19 compare sampled SDF with independent triangle surface intersections.
// No mesh changes. Touches count as hits; containment is not detected by SAT.
const {raw,ix,bones}=vm.runInNewContext(fs.readFileSync('skeleton-data.js','utf8')+'\n;({raw,ix,bones})',{atob:s=>Buffer.from(s,'base64').toString('binary')});
const packed=Buffer.from(raw,'base64'),index=Buffer.from(ix,'base64');
function boneMesh(id){const b=bones[id],map=new Map(),v=[],tri=[];for(let i=b[4];i<b[4]+b[5];i++){const j=b[6]+index.readUInt16LE(i*2);if(!map.has(j)){map.set(j,v.length/3);for(let k=0;k<3;k++)v.push(packed.readInt16LE((j*3+k)*2)/10);}tri.push(map.get(j));}return {id:String(id),v,tri};}
assert.equal(audit.meshes.length,1);const id=audit.meshes[0].sourceId;assert.equal(id,'thyroid-original');
const m=load(id),points=samplePoints(m),bone=boneMesh(47),f=fields.find(x=>x.id===47);
assert(/hyoid/i.test(bones[47][0]),bones[47][0]);assert(f);
const C=AnatomyLarynxCollision.create([bone]),shifts=[[0,0,0]];
for(let k=0;k<3;k++)for(let d of [-1,-.75,-.5,-.25,.25,.5,.75,1]){const v=[0,0,0];v[k]=d;shifts.push(v);}
function bounds(ps){return ps.length?[0,1,2].map(k=>[ps.reduce((s,p)=>Math.min(s,p[k]),Infinity),ps.reduce((s,p)=>Math.max(s,p[k]),-Infinity)]):null;}
const rows=[];
for(const shift of shifts){
 const translate=p=>p.map((x,k)=>x+shift[k]),p=points.map(translate),sdf=contact(f,p),negative=p.filter(x=>covered(f,x)&&sdfSample(f,...x)<0);
 const moved={id,tri:m.t.flat(),v:m.v.flatMap(translate)},r=C.audit([moved],true),faces=new Set((r.pairs[0]?.contacts||[]).map(x=>x[1]));
 const surfaceCenters=[...faces].map(i=>[0,1,2].map(k=>m.t[i].reduce((s,j)=>s+moved.v[j*3+k],0)/3));
 rows.push({shiftMm:shift,sdf,negativeBounds:bounds(negative),negativeByX:{negative:negative.filter(x=>x[0]<0).length,nonnegative:negative.filter(x=>x[0]>=0).length},trianglePairs:r.hits,thyroidFaces:faces.size,faceCenterBounds:bounds(surfaceCenters)});
}
const best=rows.slice().sort((a,b)=>a.trianglePairs-b.trianglePairs||a.sdf.negativeSamples-b.sdf.negativeSamples||Math.hypot(...a.shiftMm)-Math.hypot(...b.shiftMm))[0];
const report={scope:'static hyoid surface SAT versus 2 mm SDF; no mesh adjustment; no complete containment or clinical guarantee',bone:bones[47][0],boneTriangles:bone.tri.length/3,thyroidTriangles:m.t.length,baseline:rows[0],best,rows};
fs.writeFileSync(root+'/thyroid-hyoid-exact.json',JSON.stringify(report,null,2));
console.log('C19_HYOID_EXACT '+JSON.stringify({bone:report.bone,boneTriangles:report.boneTriangles,baseline:report.baseline,best,zeroTriangleTrials:rows.filter(r=>r.trianglePairs===0).length,zeroBoth:rows.filter(r=>r.trianglePairs===0&&r.sdf.negativeSamples===0&&r.sdf.coveredSamples>0).length,total:rows.length}));
assert.equal(rows.length,25);
