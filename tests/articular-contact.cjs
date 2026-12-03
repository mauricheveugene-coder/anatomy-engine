const assert=require('node:assert/strict'),A=require('../articular-engine.js'),C=require('../articular-contact.js');
const vm=require('node:vm'),fs=require('node:fs');const {sdfSample}=vm.runInNewContext(fs.readFileSync('colliders.js','utf8')+'\n;({sdfSample})');
const m={bone:1,opponents:[2],baseVertexCount:3,v:[0,0,0,1,0,0,0,1,0,0,0,1,1,0,1,0,1,1],thickness:[1,1,1],tri:[2,1,0,3,4,5,0,1,4,0,4,3,1,2,5,1,5,4,2,0,3,2,3,5]};
const s=A.create(m),c=C.create(s),toWorld=(id,p)=>p;
const field=limit=>{const n=[5,5,9],o=[-2,-2,-1],step=.25,quant=.001,d=new Int16Array(n.reduce((a,b)=>a*b,1));for(let i=0;i<n[0];i++)for(let j=0;j<n[1];j++)for(let k=0;k<n[2];k++)d[(i*n[1]+j)*n[2]+k]=Math.round((limit-(o[2]+k*step))/quant);return {n,o,step,quant,d};};
// Analytic plane first, then sampled field with coordinates inside grid.
let status;for(let i=0;i<80;i++)status=C.update(c,{toWorld,sample:(id,p)=>.9-p[2],dt:.05});assert(status.contacts===3&&status.residualMm<.001);assert(s.strain.every(x=>x>.1&&x<.22));
for(let i=0;i<80;i++)status=C.update(c,{toWorld,sample:(id,p)=>.4-p[2],dt:.05});assert(status.penetrating===3&&status.residualMm>.3);assert(s.strain.every(x=>x<=.220001));
for(let i=0;i<200;i++)status=C.update(c,{toWorld,sample:()=>2,dt:.05});assert(s.strain.every(x=>x===0));assert(status.contacts===0);
status=C.update(c,{toWorld,sample:()=>null});assert(!status.complete&&status.missing.includes(2));
const f=field(.9);assert(Math.abs(sdfSample(f,-1.5,-1.5,.75)-.15)<.001);
console.log('Contact compression, saturation, recovery, missing fields, sampled SDF passed');

// Cached targets must be identical to recomputation, including missing SDF
// fields, margin changes, relaxation and a changed pose/field revision.
const pair={ref:A.create(m),fast:A.create(m)},ref=C.create(pair.ref),fast=C.create(pair.fast);
let refCalls=0,fastCalls=0;
for(let i=0;i<180;i++){
 const phase=Math.floor(i/45),limit=[.9,.4,2,.75][phase],margin=phase===3?.08:.05;
 const get=(id,p)=>phase===2?null:limit-p[2];
 const dt=[.016,.03,.1][i%3];
 const expected=C.update(ref,{toWorld,sample:(id,p)=>{refCalls++;return get(id,p);},dt,margin});
 const actual=C.update(fast,{toWorld,sample:(id,p)=>{fastCalls++;return get(id,p);},dt,margin,loadKey:phase});
 assert.deepEqual(actual,expected);assert.deepEqual(pair.fast.pos,pair.ref.pos);assert.deepEqual(pair.fast.strain,pair.ref.strain);assert.deepEqual(fast.load,ref.load);
}
assert.equal(fast.loadBuilds,4);assert.equal(fast.loadHits,176);assert(fastCalls<refCalls);
const marginRef=C.update(ref,{toWorld,sample:(id,p)=>.75-p[2],margin:.01});
const marginFast=C.update(fast,{toWorld,sample:(id,p)=>.75-p[2],margin:.01,loadKey:3});assert.deepEqual(marginFast,marginRef);assert.equal(fast.loadBuilds,5);
C.update(fast,{toWorld,sample:()=>null});assert.equal(fast.loadBuilds,6);
console.log('C20_CONTACT_CACHE '+JSON.stringify({steps:180,referenceSamples:refCalls,cachedSamples:fastCalls,exact:true}));

 // MP87.3: compare every result, local coordinate, strain, load and sample
 // sequence in exact reference/scalar runs, including changing frames,
 // missing fields, multiple opponents, contact saturation and cached loads.
 const mesh={...m,opponents:[2,3]},rs=A.create(mesh),cs=A.create(mesh),rc=C.create(rs),cc=C.create(cs);
 let referenceCalls=0,scalarCalls=0,scalarVectors=new Set(),referenceVectors=new Set();
 const vectors=[[-1.2,.3,.2],[.4,1.1,-.3],[.2,-.4,.9]];
 const translate=(id,p,o)=>{for(let k=0;k<3;k++)o[k]=id*.17+vectors[0][k]*p[0]+vectors[1][k]*p[1]+vectors[2][k]*p[2];return o;};
 const worldRef=(id,p)=>translate(id,p,[0,0,0]);
 const worldInto=(id,x,y,z,out)=>{for(let k=0;k<3;k++)out[k]=id*.17+vectors[0][k]*x+vectors[1][k]*y+vectors[2][k]*z;};
 for(let i=0;i<360;i++){
   const phase=Math.floor(i/30),margin=phase%2?.08:.05,key=i%17===0?undefined:phase;
   const values=p=>phase%4===0?.8-p[2]:phase%4===1?.4-p[2]:phase%4===2?2:.73-p[2];
   const query=(id,p)=>phase%5===3&&id===3?null:values(p)+(id===3?.07:0);
   const expected=C.update(rc,{toWorld:worldRef,sample:(id,p)=>{referenceCalls++;referenceVectors.add(p);return query(id,p);},dt:[.016,.03,.1][i%3],margin,loadKey:key});
   const actual=C.update(cc,{toWorld:worldRef,toWorldInto:worldInto,sample:(id,p)=>{scalarCalls++;scalarVectors.add(p);return query(id,p);},dt:[.016,.03,.1][i%3],margin,loadKey:key});
   assert.deepEqual(actual,expected);assert.deepEqual(cs.pos,rs.pos);assert.deepEqual(cs.strain,rs.strain);assert.deepEqual(cc.load,rc.load);
   assert.equal(cc.loadBuilds,rc.loadBuilds);assert.equal(cc.loadHits,rc.loadHits);
 }
 assert.equal(referenceCalls,scalarCalls);assert.equal(scalarVectors.size,360);assert(referenceVectors.size>scalarVectors.size);
 console.log('MP873_CONTACT_SCALAR '+JSON.stringify({steps:360,exact:true,referenceCalls,scalarCalls,referenceVectors:referenceVectors.size,scalarVectors:scalarVectors.size}));

// MP87.4: all triangles retained, local shape cache detects real Float32 changes.
const localState=A.create(m),localCache={},firstLocal=A.localPacked(localState,localCache);
assert(firstLocal.changed);assert.equal(firstLocal.data.length,m.tri.length*6);
const firstCopy=firstLocal.data.slice();assert.equal(A.localPacked(localState,localCache).changed,false);
A.step(localState,.7,.1);const compressedLocal=A.localPacked(localState,localCache);
assert(compressedLocal.changed);assert(compressedLocal.data.some((v,i)=>!Object.is(v,firstCopy[i])));
for(let i=0;i<m.tri.length;i++)for(let k=0;k<3;k++)assert.equal(compressedLocal.data[i*6+k],localState.pos[m.tri[i]*3+k]);
assert.equal(A.localPacked(localState,localCache).changed,false);
for(let i=0;i<200;i++){const a=i*.037,c=Math.cos(a),s=Math.sin(a),frame=[[i,-i,1400],[c,s,0],[-s,c,0],[0,0,1]];assert(A.rigidFrame(frame));}
assert(!A.rigidFrame([[0,0,0],[1,0,0],[0,2,0],[0,0,1]]));assert(!A.rigidFrame([[0,0,0],[1,0,0],[0,1,0],[0,0,-1]]));assert(!A.rigidFrame([[0,0,0],[NaN,0,0],[0,1,0],[0,0,1]]));
console.log('MP874_LOCAL_PACK exact topology, deformation invalidation, retained buffer and 200 rigid frames passed');
