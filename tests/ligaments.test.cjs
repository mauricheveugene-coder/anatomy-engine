const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const A=require('../ligament-engine.js');
const s=fs.readFileSync(path.join(__dirname,'../skeleton-data.js'),'utf8'),{bones,raw}=vm.runInNewContext(s+'\n;({bones,raw})');
const bytes=Buffer.from(raw,'base64'),v=new Float32Array(bytes.length);
for(let i=0;i<bytes.length/6;i++)for(let k=0;k<3;k++)v[i*6+k]=bytes.readInt16LE(i*6+k*2)/10;
const byBone=new Map(),anchor=(id,p)=>{const a={now:p.slice(),rest:p.slice()};if(!byBone.has(id))byBone.set(id,[]);byBone.get(id).push(a);return a;};
const l=A.create(bones,v,anchor),before=A.diagnostics(l);assert.equal(l.length,8);assert.equal(new Set(before.map(x=>x.side+x.id)).size,8);assert(before.every(x=>x.restLengthMm>10&&x.registrationMm.every(d=>d<25)));
const data=A.vertices(l);assert.equal(data.length,8*260*18);assert(data.every(Number.isFinite));
for(const a of byBone.get(95))a.now[1]+=10;const after=A.diagnostics(l);assert(after.filter(x=>x.side==='left'&&x.bones[1]===95).every(x=>x.to[1]===before.find(b=>b.side===x.side&&b.id===x.id).to[1]+10));assert.deepEqual(after.filter(x=>x.side==='right'),before.filter(x=>x.side==='right'));assert(A.vertices(l).every(Number.isFinite));console.log('PASS 8 knee ligaments, actual bone vertices, topology and independent anchor motion');

const elbows=A.createElbows(bones,v,anchor);assert.deepEqual(elbows.errors,[]);
const ed=A.elbowDiagnostics(elbows);assert.equal(ed.length,10);assert.equal(new Set(ed.map(x=>x.side+x.id)).size,10);
assert(ed.every(x=>Number.isFinite(x.lengthMm)&&x.lengthMm>2&&x.registrationMm.every(d=>d<=25)));
const ev=A.elbowVertices(elbows);assert.equal(ev.length,(8*260+2*420)*18);assert(ev.every(Number.isFinite));
const leftRing=ed.find(x=>x.side==='left'&&x.id==='AL');
for(const a of byBone.get(99))a.now[1]+=5;
const changed=A.elbowDiagnostics(elbows);const moved=changed.find(x=>x.side==='left'&&x.id==='AL');
assert(moved.path.every((p,i)=>Math.abs(p[1]-leftRing.path[i][1]-5)<1e-8));
assert(Math.abs(moved.lengthMm-leftRing.lengthMm)<1e-8);assert.deepEqual(changed.filter(x=>x.side==='right'),ed.filter(x=>x.side==='right'));
assert(A.elbowVertices(elbows).every(Number.isFinite));
console.log('PASS 10 elbow ligament meshes, annular band fixed to ulna, independent side motion');

const Jaw=require('../jaw-kinematics.js'),jaw=A.createJaw(bones,v,anchor,Jaw.data.centers);
assert.deepEqual(jaw.errors,[]);const jd=A.diagnostics(jaw.bands);assert.equal(jd.length,8);
assert.equal(new Set(jd.map(x=>x.side+x.id)).size,8);assert(jd.every(x=>x.bones[1]===102&&x.restLengthMm>2&&x.registrationMm.every(d=>d<=25)));
assert.equal(A.vertices(jaw.bands).length,8*260*18);
const rot=(p,q)=>{const a=q.angle*Math.PI/180,u=q.axis,d=p.map((x,k)=>x-q.pivot[k]),c=Math.cos(a),s=Math.sin(a),dot=d.reduce((v,x,k)=>v+x*u[k],0),cross=[u[1]*d[2]-u[2]*d[1],u[2]*d[0]-u[0]*d[2],u[0]*d[1]-u[1]*d[0]];return d.map((x,k)=>q.pivot[k]+q.shift[k]+x*c+cross[k]*s+u[k]*dot*(1-c));};
for(let angle=0;angle<=30;angle+=2){
 const q=Jaw.pose(angle);for(const a of byBone.get(102))a.now=rot(a.rest,q);
 const d=A.diagnostics(jaw.bands);assert(d.every((x,i)=>x.from.every((v,k)=>v===jd[i].from[k])&&x.to.every((v,k)=>Math.abs(v-rot(jd[i].to,q)[k])<1e-8)&&Number.isFinite(x.strain)));
 assert(A.vertices(jaw.bands).every(Number.isFinite));
}
console.log('PASS 8 bilateral TMJ ligament meshes, stationary cranial anchors and mandibular pose sweep 0..30 degrees');

const hipCenters=[[87.8,-78.9,811.2],[-87.4,-79,811.4]],hips=A.createHips(bones,v,anchor,hipCenters);
assert.deepEqual(hips.errors,[]);const hd=A.diagnostics(hips.bands);
assert.equal(hd.length,12);assert.equal(new Set(hd.map(x=>x.side+x.id)).size,12);
assert(hd.every(x=>x.registrationMm.every(d=>d<=25)&&x.restLengthMm>2));
assert.equal(A.vertices(hips.bands).length,12*260*18);
for(let angle=-20;angle<=110;angle+=5){
 const q={axis:[1,0,0],pivot:hipCenters[0],angle,shift:[0,0,0]};
 for(const a of byBone.get(74))a.now=rot(a.rest,q);
 const d=A.diagnostics(hips.bands);
 assert.deepEqual(d.filter(x=>x.side==='right'),hd.filter(x=>x.side==='right'));
 assert.deepEqual(d.find(x=>x.side==='left'&&x.id==='TAL'),hd.find(x=>x.side==='left'&&x.id==='TAL'));
 assert(d.every(x=>Number.isFinite(x.strain)));
 assert(A.vertices(hips.bands).every(Number.isFinite));
}
console.log('PASS 12 hip bands, femoral sweep, pelvis-fixed TAL, independent sides');

const footIds=[[25,26,27,28,31,62,64,66,68,70,71,73,79,81,84,93,105,106,107,110,119,123,124,127,140,141],[35,36,37,38,41,112,113,114,117,120,122,131,132,133,136,156,158,160,162,164,165,168,174,176,179,187]];
const ankles=A.createAnkles(bones,v,anchor,footIds);assert.deepEqual(ankles.errors,[]);
const ad=A.diagnostics(ankles.bands);assert.equal(ad.length,30);
assert.equal(new Set(ad.map(x=>x.side+x.id)).size,30);
assert(ad.every(x=>x.restLengthMm>2&&x.registrationMm.every(d=>d<=25)));
assert.equal(A.vertices(ankles.bands).length,30*260*18);
const close=(a,b)=>a.every((x,k)=>Math.abs(x-b[k])<1e-7);
for(const [axis,lo,hi] of [[[1,0,0],-35,20],[[0,1,0],-15,20]]){
 for(let angle=lo;angle<=hi;angle+=5){
  const q={axis,pivot:[70,-79,-3],angle,shift:[0,0,0]};
  for(const id of footIds[0])for(const a of byBone.get(id)||[])a.now=rot(a.rest,q);
  const d=A.diagnostics(ankles.bands);
  assert.deepEqual(d.filter(x=>x.side==='right'),ad.filter(x=>x.side==='right'));
  for(const x of d.filter(x=>x.side==='left')){
   const b=ad.find(y=>y.side===x.side&&y.id===x.id);
   assert(close(x.from,footIds[0].includes(x.bones[0])?rot(b.from,q):b.from));
   assert(close(x.to,footIds[0].includes(x.bones[1])?rot(b.to,q):b.to));
   if(footIds[0].includes(x.bones[0])===footIds[0].includes(x.bones[1]))assert(Math.abs(x.lengthMm-b.lengthMm)<1e-7);
   assert(Number.isFinite(x.strain));
  }
  assert(A.vertices(ankles.bands).every(Number.isFinite));
 }
}
console.log('PASS 30 ankle/hindfoot bands, two-axis sweep, fixed syndesmosis and rigid-foot invariants');

const handIds=[[29,30,32,33,34,61,63,65,67,69,72,76,82,89,91,96,97,98,103,108,109,111,125,126,128,129,130],[39,40,42,43,44,104,115,116,118,134,135,137,138,139,155,157,159,161,163,166,171,177,184,185,190,191,192]];
const fg=[];for(const side of ['left','right'])for(const [i,digit] of ['thumb','index','middle','ring','little'].entries()){
 const ids=['Proximal','Middle','Distal'].map(part=>bones.findIndex(b=>b[0]===part+' phalanx of '+side+' '+digit+(digit==='thumb'?'':' finger'))).filter(i=>i>=0);
 const met=bones.findIndex(b=>b[0]===(side==='left'?'Left':'Right')+' '+['first','second','third','fourth','fifth'][i]+' metacarpal bone');fg.push({side,ids,met});
}
const hands=A.createHands(bones,v,anchor,handIds,fg);assert.deepEqual(hands.errors,[]);
const handD=A.diagnostics(hands.bands);assert.equal(handD.length,80);assert.equal(new Set(handD.map(x=>x.side+x.id)).size,80);
assert(handD.every(x=>x.restLengthMm>.5&&x.registrationMm.every(d=>d<=25)));
assert.equal(A.vertices(hands.bands).length,80*260*18);
const handCenter=id=>bones[id][2].map((x,k)=>(x+bones[id][3][k])/2);
const norm=p=>{const n=Math.hypot(...p);return p.map(x=>x/n);};
const cross3=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
for(const g of fg.filter(g=>g.side==='left')){
 const chain=[g.met,...g.ids];
 for(let j=0;j<chain.length-1;j++){
  const a=handCenter(chain[j]),b=handCenter(chain[j+1]),pivot=a.map((x,k)=>(x+b[k])/2),axis=norm(cross3(norm(b.map((x,k)=>x-a[k])),[0,-1,0]));
  for(const angle of [0,20,45,65,80]){
   const q={axis,pivot,angle,shift:[0,0,0]},moving=chain.slice(j+1);
   for(const id of moving)for(const x of byBone.get(id)||[])x.now=rot(x.rest,q);
   const d=A.diagnostics(hands.bands);
   for(const x of d){const base=handD.find(y=>y.side===x.side&&y.id===x.id);assert(close(x.from,moving.includes(x.bones[0])?rot(base.from,q):base.from));assert(close(x.to,moving.includes(x.bones[1])?rot(base.to,q):base.to));assert(Number.isFinite(x.strain));}
   assert(A.vertices(hands.bands).every(Number.isFinite));
  }
  for(const id of chain)for(const x of byBone.get(id)||[])x.now=x.rest.slice();
 }
}
console.log('PASS 80 wrist/digital bands, independent finger motion and finite geometry');

const shoulders=A.createShoulders(bones,v,anchor);assert.deepEqual(shoulders.errors,[]);
const sd=A.diagnostics(shoulders.bands);assert.equal(sd.length,17);assert.equal(new Set(sd.map(x=>x.side+x.id)).size,17);
assert(sd.every(x=>x.restLengthMm>.5&&x.registrationMm.every(d=>d<=25)));
assert.equal(A.vertices(shoulders.bands).length,17*260*18);
for(const [id,pivot,axis] of [[60,[13,-139,1320],[0,-1,0]],[92,[139,-65,1332],[0,-1,0]],[167,[-13,-139,1320],[0,1,0]],[186,[-139,-65,1332],[0,1,0]]]){
 for(const angle of [0,5,15,30,45]){
  const q={axis,pivot,angle,shift:[0,0,0]};
  for(const a of byBone.get(id)||[])a.now=rot(a.rest,q);
  for(const x of A.diagnostics(shoulders.bands)){const b=sd.find(y=>y.side===x.side&&y.id===x.id);assert(close(x.from,x.bones[0]===id?rot(b.from,q):b.from));assert(close(x.to,x.bones[1]===id?rot(b.to,q):b.to));if(x.bones[0]===x.bones[1])assert(Math.abs(x.lengthMm-b.lengthMm)<1e-7);assert(Number.isFinite(x.strain));}
  assert(A.vertices(shoulders.bands).every(Number.isFinite));
 }
 for(const a of byBone.get(id)||[])a.now=a.rest.slice();
}
console.log('PASS 17 shoulder girdle bands, independent clavicle/scapula motion, fixed same-bone length');

const spinalChain=[24,8,11,14,17,19,5,7,10,13,16,18,20,21,22,1,2,3,4,6,9,12,15,195];
const spinal=A.createSpine(bones,v,anchor,spinalChain);assert.deepEqual(spinal.errors,[]);
const spd=A.diagnostics(spinal.bands);assert.equal(spd.length,164);assert.equal(new Set(spd.map(x=>x.id)).size,164);
assert(spd.every(x=>x.restLengthMm>.5&&x.registrationMm.every(d=>d<=25)));
assert.equal(A.vertices(spinal.bands).length,164*260*18);
for(const i of [1,5,10,17,22]){
 const id=spinalChain[i],pivot=handCenter(id);
 for(const axis of [[1,0,0],[0,1,0],[0,0,1]])for(const angle of [-8,0,8]){
  const q={axis,pivot,angle,shift:[0,0,0]};
  for(const a of byBone.get(id)||[])a.now=rot(a.rest,q);
  for(const x of A.diagnostics(spinal.bands)){const b=spd.find(y=>y.id===x.id);assert(close(x.from,x.bones[0]===id?rot(b.from,q):b.from));assert(close(x.to,x.bones[1]===id?rot(b.to,q):b.to));assert(Number.isFinite(x.strain));}
  assert(A.vertices(spinal.bands).every(Number.isFinite));
 }
 for(const a of byBone.get(id)||[])a.now=a.rest.slice();
}
console.log('PASS 164 spinal bands, separate vertebral anchors and three-axis geometry sweep');

const axial=A.createAxialEnds(bones,v,anchor);assert.deepEqual(axial.errors,[]);
const axd=A.diagnostics(axial.bands);assert.equal(axd.length,30);assert.equal(new Set(axd.map(x=>x.side+x.id)).size,30);
assert(axd.every(x=>x.restLengthMm>.5&&x.registrationMm.every(d=>d<=25)));
assert.equal(A.vertices(axial.bands).length,30*260*18);
for(const id of [23,24,195,199,101,0]){
 const pivot=handCenter(id);
 for(const angle of [-5,0,5]){
  const q={axis:[1,0,0],pivot,angle,shift:[0,0,0]};
  for(const a of byBone.get(id)||[])a.now=rot(a.rest,q);
  for(const x of A.diagnostics(axial.bands)){const b=axd.find(y=>y.side===x.side&&y.id===x.id);assert(close(x.from,x.bones[0]===id?rot(b.from,q):b.from));assert(close(x.to,x.bones[1]===id?rot(b.to,q):b.to));assert(Number.isFinite(x.strain));}
  assert(A.vertices(axial.bands).every(Number.isFinite));
 }
 for(const a of byBone.get(id)||[])a.now=a.rest.slice();
}
console.log('PASS 30 axial-end bands, independent anchors and finite geometry');

const cd=vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../cartilage-data.js'),'utf8')+'\n;cartilageData');
const chest=A.createThorax(bones,v,anchor,[5,7,10,13,16,18,20,21,22,1,2,3],cd);assert.deepEqual(chest.errors,[]);
const chd=A.diagnostics(chest.bands);assert.equal(chd.length,124);assert.equal(new Set(chd.map(x=>x.side+x.id)).size,124);
assert(chd.every(x=>x.registrationMm.every(d=>d<=25)&&x.restLengthMm>.5));
assert.equal(A.vertices(chest.bands).length,124*260*18);
const rib12Heads=chd.filter(x=>x.id==='R12-RAD');
assert.equal(rib12Heads.length,2);
for(const x of rib12Heads){
 const sign=x.side==='left'?1:-1,rib=x.bones[0];
 assert.equal(x.bones[1],3,'Rib 12 must attach to T12');
 const medial=sign>0?bones[rib][2][0]:-bones[rib][3][0],top=bones[rib][3][2];
 assert(sign*x.from[0]<=medial+12&&x.from[2]>=top-15,'Rib 12 anchor must remain on the medial superior head');
 assert(x.registrationMm.every(d=>d<=25),'Unchanged registration tolerance');
}

for(const id of [5,7,51,145,198]){
 const q={axis:[1,0,0],pivot:handCenter(id),angle:8,shift:[0,0,0]};
 for(const a of byBone.get(id)||[])a.now=rot(a.rest,q);
 for(const x of A.diagnostics(chest.bands)){
  const b=chd.find(y=>y.side===x.side&&y.id===x.id),model=chest.bands.find(y=>y.side===x.side&&y.id===x.id);
  assert(close(x.from,x.bones[0]===id?rot(b.from,q):b.from));
  const w=model.cartilageWeight;
  const to=w==null?(x.bones[1]===id?rot(b.to,q):b.to):b.to.map((v,k)=>v+(rot(b.to,q)[k]-v)*(id===198?w:id===x.bones[1]?1-w:0));
  assert(close(x.to,to));assert(Number.isFinite(x.strain));
 }
 assert(A.vertices(chest.bands).every(Number.isFinite));
 for(const a of byBone.get(id)||[])a.now=a.rest.slice();
}
console.log('PASS 124 thoracic bands including blended costal cartilage attachments');

// Stage 11: discrete audit sampling, unknown fields and attachment exclusions.
const sampleBand=l[0];
assert.deepEqual(A.vertices([]),new Float32Array(0));
assert.deepEqual(A.vertices([sampleBand]),Float32Array.from(A.mesh(sampleBand)));
const clear=A.auditBand(sampleBand,()=>2);
assert.equal(clear.sampled,100);assert.equal(clear.unknown,0);assert.equal(clear.penetrating,0);
const missing=A.auditBand(sampleBand,()=>null);
assert.equal(missing.sampled,0);assert.equal(missing.unknown,100);
const contact=A.auditBand(sampleBand,()=>-2);
assert.equal(contact.penetrating,100);assert.equal(contact.maxDepthMm,2);
assert.equal(A.auditBand(sampleBand,()=>-.25).penetrating,0);
assert.equal(A.auditBand(elbows.rings[0],()=>1,true).sampled,180);
assert.throws(()=>A.auditBand(sampleBand,()=>0,false,-1));
console.log('PASS packed geometry parity and discrete ligament penetration audit');

// Stage 12: deterministic synthetic collision, pinned caps and displacement bound.
const probe={id:'probe',side:'test',A:{now:[0,0,0]},B:{now:[0,0,24]},axis:{now:[1,0,0]},restLength:24,bow:0,width:.5,depth:.5};
const plane=p=>p[2]>4&&p[2]<20?p[0]-1:2;
const pushPlane=p=>plane(p)<0?[-plane(p),0,0]:null;
const probeBefore=A.mesh(probe),probeAfter=A.mesh(probe,12,10,pushPlane);
assert.deepEqual(A.mesh(probe,12,10,()=>null),probeBefore);
assert.deepEqual(probeAfter.slice(-360),probeBefore.slice(-360));
const auditBefore=A.auditBand(probe,plane),auditAfter=A.auditBand(probe,plane,false,.5,pushPlane);
assert(auditBefore.penetrating>0);assert.equal(auditAfter.penetrating,0);
assert.deepEqual(probe.A.now,[0,0,0]);assert.deepEqual(probe.B.now,[0,0,24]);
const capped=A.mesh(probe,12,10,()=>[100,0,0]);
assert.equal(capped.length,probeBefore.length);assert(capped.every(Number.isFinite));
for(let i=0;i<capped.length;i+=6){
 assert(Math.hypot(...capped.slice(i,i+3).map((x,k)=>x-probeBefore[i+k]))<=6+1e-8);
 assert(Math.abs(Math.hypot(...capped.slice(i+3,i+6))-1)<1e-8);
}
assert.deepEqual(capped.slice(-360),probeBefore.slice(-360));
assert.deepEqual(A.vertices([probe],()=>pushPlane),Float32Array.from(probeAfter));
console.log('PASS synthetic ligament correction, pinned attachment caps, 6 mm displacement bound and finite normals',JSON.stringify({before:auditBefore.penetrating,after:auditAfter.penetrating}));

// Stage 13: illustrative nonlinear tension law and visual area preservation.
assert.equal(A.tensionLaw(-.1),0);assert.equal(A.tensionLaw(0),0);
assert(Math.abs(A.tensionLaw(.06)-.03)<1e-12);
assert(Math.abs(A.tensionLaw(.06-1e-9)-A.tensionLaw(.06+1e-9))<1e-8);
let previous=0;
for(let i=0;i<=100;i++){const value=A.tensionLaw(i/100);assert(value>=previous);previous=value;}
const mProbe={...probe,A:{now:[0,0,0]},B:{now:[0,0,24]},axis:{now:[1,0,0]}};
const neutral=A.bandMechanics(mProbe);assert.equal(neutral.tensionIndex,0);assert.equal(neutral.crossSectionScale,1);
mProbe.B.now[2]=20;const slack=A.bandMechanics(mProbe);assert.equal(slack.phase,'slack');assert.equal(slack.tensionIndex,0);
mProbe.B.now[2]=24.72;assert.equal(A.bandMechanics(mProbe).phase,'toe');
mProbe.B.now[2]=28.8;const stretched=A.bandMechanics(mProbe);assert.equal(stretched.phase,'linear');assert(stretched.tensionIndex>0);
assert(Math.abs(stretched.crossSectionScale**2*stretched.pathLengthMm/stretched.referencePathMm-1)<1e-10);
const physMesh=A.mesh(mProbe,12,10,null,true);assert(physMesh.every(Number.isFinite));
assert.deepEqual(physMesh.slice(-360),A.mesh({...mProbe,restLength:28.8},12,10).slice(-360));
assert.deepEqual(A.vertices([mProbe],null,true),Float32Array.from(physMesh));
mProbe.B.now[2]=24;assert.deepEqual(A.bandMechanics(mProbe),neutral);
const mechanicalBands=[...l,...elbows.bands,...jaw.bands,...hips.bands,...ankles.bands,...hands.bands,...shoulders.bands,...spinal.bands,...axial.bands,...chest.bands];
assert.equal(mechanicalBands.length,481);
for(const b of mechanicalBands){const m=A.bandMechanics(b);assert(m.pathLengthMm>=0&&m.referencePathMm>0&&Number.isFinite(m.tensionIndex)&&m.tensionIndex>=0);assert(m.crossSectionScale>=.65&&m.crossSectionScale<=1.3);}
console.log('PASS 481 band tension diagnostics, slack/toe/linear phases, elastic recovery and bounded visual area scaling');

// Stage 14: individual diagnostic limits; synthetic values are NOT anatomical limits.
const lim={slackLengthMm:24,warningStrain:.1,limitStrain:.2,toeStrain:.04,source:'synthetic test',condition:'straight test band'};
assert.equal(A.limitState(mProbe).status,'uncalibrated');assert.equal(A.limitState(mProbe).tensionIndex,null);
assert.throws(()=>A.validateLimit({...lim,source:''}));assert.throws(()=>A.validateLimit({...lim,limitStrain:.05}));assert.throws(()=>A.validateLimit({...lim,slackLengthMm:0}));assert.throws(()=>A.validateLimit({...lim,toeStrain:NaN}));
const frozen=A.validateLimit(lim);assert(Object.isFrozen(frozen));
for(const [z,status] of [[22,'slack'],[25,'within-envelope'],[27,'warning'],[30,'over-limit']]){
 mProbe.B.now[2]=z;const result=A.limitState(mProbe,frozen);assert.equal(result.status,status);assert(Number.isFinite(result.calibratedStrain));assert.equal(result.clinicalValidated,false);
}
assert.equal(A.limitState(mProbe,{...lim,slackLengthMm:32}).status,'slack');
assert.deepEqual(mProbe.A.now,[0,0,0]);assert.deepEqual(mProbe.B.now,[0,0,30]);mProbe.B.now[2]=24;
assert(mechanicalBands.every(b=>A.limitState(b).status==='uncalibrated'));
console.log('PASS individual calibration validation, independent envelopes, four diagnostic states and 481 uncalibrated defaults');

// Stage 15: sampled surface proximity; does not prove triangle intersection.
const nearIndex=A.proximityIndex([
 {point:[-.1,0,0],kind:'muscle',mesh:'A'},
 {point:[2,0,0],kind:'tendon-region',mesh:'B'},
 {point:[NaN,0,0],kind:'muscle',mesh:'bad'}
],1);
assert.equal(nearIndex.indexed,2);
assert.equal(nearIndex.nearest([.1,0,0]).kind,'muscle');
assert.equal(nearIndex.nearest([2.4,0,0]).kind,'tendon-region');
assert.equal(nearIndex.nearest([4,0,0]),null);
assert.throws(()=>A.proximityIndex([],0));
const bandSurface=A.mesh(probe);
const samplePoint=bandSurface.slice(36*10*4,36*10*4+3);
const nearSurface=A.proximityIndex([{point:samplePoint,kind:'tendon-region',mesh:'fixture'}],.1);
const detected=A.bandProximity(probe,nearSurface);
assert.equal(detected.sampled,100);assert(detected.nearTendon>0);
assert.equal(detected.minDistanceMm,0);assert(detected.nearbyMeshes.includes('fixture'));
assert.equal(A.bandProximity(probe,A.proximityIndex([],2)).nearMuscle,0);
assert.equal(A.bandProximity(elbows.rings[0],A.proximityIndex([],2),true).sampled,180);
console.log('PASS muscle/tendon proximity index, cross-cell search, sample detection and empty coverage');

// Stage 16: packed cache parity, exact dirty ranges and filter-layout rebuild.
const pack=A.createPackedCache();
let builds=0;
const e=(key,signature,values)=>({key,signature,size:values.length,build:()=>{builds++;return values;}});
let r=pack.update([e('a','1',[1,2]),e('b','1',[3,4]),e('c','1',[5,6])]);
assert.equal(r.full,true);assert.equal(r.rebuilt,3);assert.deepEqual([...r.data],[1,2,3,4,5,6]);
const sameBuffer=r.data;
r=pack.update([e('a','1',[1,2]),e('b','2',[7,8]),e('c','1',[5,6])]);
assert.equal(r.data,sameBuffer);assert.equal(r.full,false);assert.equal(r.reused,2);assert.deepEqual(r.ranges,[{start:2,count:2}]);assert.deepEqual([...r.data],[1,2,7,8,5,6]);
r=pack.update([e('a','1',[1,2]),e('b','2',[7,8]),e('c','1',[5,6])]);assert.equal(r.rebuilt,0);assert.equal(r.ranges.length,0);assert.equal(builds,4);
r=pack.update([e('c','1',[5,6]),e('a','1',[1,2])]);assert.equal(r.full,true);assert.deepEqual([...r.data],[5,6,1,2]);
assert.throws(()=>pack.update([e('a','1',[1]),e('a','2',[2])]));
const actual=A.createPackedCache();
const entries=mechanicalBands.map((b,i)=>({key:String(i),size:260*18,signature:JSON.stringify([b.A.now,b.B.now,b.axis.now]),build:()=>A.mesh(b)}));
const packed=actual.update(entries);
assert.deepEqual(packed.data,A.vertices(mechanicalBands));
assert.equal(actual.update(entries).rebuilt,0);
console.log('PASS packed ligament cache parity, 481 bands, partial ranges, idle reuse, filter layout',JSON.stringify({bytes:packed.data.byteLength,models:entries.length}));

// Stage 17: geometry diagnostics on all procedural ligament surfaces.
const cleanTopo=A.auditTopology(A.mesh(probe));
assert.equal(cleanTopo.triangles,260);assert.equal(cleanTopo.invalid,0);assert.equal(cleanTopo.degenerate,0);assert(cleanTopo.closed);assert.equal(cleanTopo.reversedNormals,0);
const broken=A.mesh(probe).slice(18);
assert(A.auditTopology(broken).boundaryEdges>0);
const topologyReports=[...mechanicalBands.map(b=>({id:b.id,side:b.side,...A.auditTopology(A.mesh(b))})),...elbows.rings.map(b=>({id:b.id,side:b.side,...A.auditTopology(A.ringMesh(b))}))];
assert.equal(topologyReports.length,483);assert(topologyReports.every(x=>x.invalid===0));
console.log('LIGAMENT_TOPOLOGY '+JSON.stringify({models:topologyReports.length,closed:topologyReports.filter(x=>x.closed).length,flagged:topologyReports.filter(x=>!x.closed||x.reversedNormals||x.nonUnitNormals)}));

// Stage 18: targeted MCL residual search can recover when a local push stalls.
const medialProbe={...probe,id:'MCL'};
const stalled=p=>null;
stalled.penetration=p=>Math.max(0,1-p[0]-.5);
const medialPlane=p=>p[0]-1;
const medialBefore=A.auditBand(medialProbe,medialPlane);
const medialAfter=A.auditBand(medialProbe,medialPlane,false,.5,stalled);
assert(medialBefore.penetrating>0);assert.equal(medialAfter.penetrating,0);
const medialMesh=A.mesh(medialProbe,12,10,stalled);
assert.deepEqual(medialMesh.slice(-360),A.mesh(medialProbe).slice(-360));
assert(A.auditTopology(medialMesh).closed);
const baseMesh=A.mesh(medialProbe);
for(let i=0;i<medialMesh.length;i+=6)assert(Math.hypot(...medialMesh.slice(i,i+3).map((v,k)=>v-baseMesh[i+k]))<=6+1e-8);
console.log('PASS bounded medial collateral refinement with fixed attachments and stalled local push');

// Stage 19: locate the deepest contact and preserve legacy numeric samplers.
const tagged=A.auditBand(probe,p=>({distanceMm:p[0]<0?-2:-1,boneId:p[0]<0?7:9}));
assert.equal(tagged.penetrating,tagged.sampled);
assert.equal(tagged.deepestSample.depthMm,2);
assert.equal(tagged.deepestSample.boneId,7);
assert.equal(tagged.contactBones.reduce((n,r)=>n+r.samples,0),tagged.penetrating);
assert.equal(tagged.contactRings.length,10);
assert(tagged.deepestSample.ringIndex>=1&&tagged.deepestSample.ringIndex<=10);
const untagged=A.auditBand(probe,()=>-.75);
assert.equal(untagged.deepestSample.boneId,null);
assert.equal(untagged.contactBones.length,0);
assert.equal(A.auditBand(probe,()=>null).deepestSample,null);
console.log('PASS detailed ligament contact localization and numeric sampler compatibility');

// Stage 20: a smooth cruciate route can bypass a synthetic obstruction beyond 6 mm.
const cruciate={...probe,id:'ACL'};
const obstacle=p=>p[2]>8&&p[2]<16?p[0]-8:2;
const stalledCruciate=p=>null;
stalledCruciate.penetration=p=>Math.max(0,-obstacle(p)-.5);
const originalCruciate=A.mesh(cruciate),routedCruciate=A.mesh(cruciate,12,10,stalledCruciate);
const cruciateBefore=A.auditBand(cruciate,obstacle),cruciateAfter=A.auditBand(cruciate,obstacle,false,.5,stalledCruciate);
assert(cruciateBefore.penetrating>0);assert(cruciateAfter.maxDepthMm<cruciateBefore.maxDepthMm);
assert.deepEqual(routedCruciate.slice(-360),originalCruciate.slice(-360));
const routeTopo=A.auditTopology(routedCruciate);assert(routeTopo.closed);assert.equal(routeTopo.reversedNormals,0);
for(let i=0;i<routedCruciate.length;i+=6)assert(Math.hypot(...routedCruciate.slice(i,i+3).map((v,k)=>v-originalCruciate[i+k]))<=12+1e-8);
assert.deepEqual(A.mesh(cruciate,12,10,()=>null),originalCruciate);
assert.deepEqual(cruciate.A.now,[0,0,0]);assert.deepEqual(cruciate.B.now,[0,0,24]);
console.log('PASS smooth cruciate route, unchanged caps, topology acceptance and 12 mm bound');

// Stage 21: protect all audited mesh corrections against topology regressions.
const safeProbe={...probe,id:'safe-guard'};
const misleading=p=>[5,0,0];
misleading.penetration=()=>0;
assert.deepEqual(A.mesh(safeProbe,12,10,misleading),A.mesh(safeProbe));
const opposed=p=>p[2]<12?[0,0,6]:[0,0,-6];
opposed.penetration=p=>Math.max(0,1-p[0]);
const safeMesh=A.mesh(safeProbe,12,10,opposed);
const safeAudit=A.auditTopology(safeMesh),baseAudit=A.auditTopology(A.mesh(safeProbe));
for(const key of ['invalid','degenerate','boundaryEdges','nonmanifoldEdges','inconsistentEdges','nonUnitNormals','reversedNormals'])assert(safeAudit[key]<=baseAudit[key],key);
const safeBefore=A.auditBand(safeProbe,p=>p[0]-1.5);
const safeAfter=A.auditBand(safeProbe,p=>p[0]-1.5,false,.5,opposed);
assert(safeAfter.maxDepthMm<=safeBefore.maxDepthMm+1e-8);
assert.deepEqual(safeMesh.slice(-360),A.mesh(safeProbe).slice(-360));
console.log('PASS topology-safe correction, non-regression for clear meshes and fixed attachments');

// Stage 22: short axial correction must preserve topology and the attachment caps.
for(const id of ['SP8-LF-L','R5-CT']){
 const b={...probe,id,B:{now:[0,0,8]},restLength:8,width:1.5,depth:.8,bow:.4};
 const base=A.mesh(b);
 const surface=p=>p[2]>1&&p[2]<7?p[0]-1.2:2;
 const push=p=>surface(p)<-.5?[-surface(p),0,0]:null;
 push.penetration=p=>Math.max(0,-surface(p)-.5);
 const corrected=A.mesh(b,12,10,push);
 const before=A.auditTopology(base),after=A.auditTopology(corrected);
 for(const key of ['invalid','degenerate','boundaryEdges','nonmanifoldEdges','inconsistentEdges','nonUnitNormals','reversedNormals'])assert(after[key]<=before[key],id+':'+key);
 assert.deepEqual(corrected.slice(-360),base.slice(-360));
 assert(A.auditBand(b,surface,false,.5,push).maxDepthMm<=A.auditBand(b,surface).maxDepthMm+1e-8);
 assert.deepEqual(b.A.now,[0,0,0]);assert.deepEqual(b.B.now,[0,0,8]);
}
console.log('PASS short spinal and rib ligament correction safety and fixed attachments');

// Stage 23: owner-specific attachment exit samples; no anchor relocation.
const attachmentProbe={...probe,id:'SP8-LF-L',bones:[7,9],registrationMm:[.2,.3]};
const ownerSample=(id,p)=>id===7?p[2]-3:id===9?21-p[2]:null;
const exits=A.auditAttachment(attachmentProbe,ownerSample);
assert.equal(exits.attachments.length,2);
assert.deepEqual(exits.attachments.map(x=>x.boneId),[7,9]);
assert.deepEqual(exits.attachments.map(x=>x.surfaceDistanceMm),[-3,-3]);
assert.equal(exits.attachments[0].insideSamples,1);
assert.equal(exits.attachments[1].insideSamples,1);
assert.equal(A.auditAttachment(attachmentProbe,()=>null).attachments[0].unknownSamples,3);
const soft=A.auditAttachment({...attachmentProbe,cartilageWeight:.9},ownerSample);
assert.equal(soft.attachments[1].surfaceDistanceMm,null);
assert.equal(soft.attachments[1].softTissueEndpoint,true);
const guided=p=>null;
guided.penetration=p=>p[2]>4&&p[2]<20?Math.max(0,1.5-p[0]):0;
guided.attachmentNormal=()=>[1,0,0];
const guidedMesh=A.mesh(attachmentProbe,12,10,guided),baseAttachmentMesh=A.mesh(attachmentProbe);
assert.deepEqual(guidedMesh.slice(-360),baseAttachmentMesh.slice(-360));
assert(A.auditTopology(guidedMesh).closed);
assert.equal(A.auditTopology(guidedMesh).reversedNormals,0);
assert.deepEqual(attachmentProbe.A.now,[0,0,0]);
assert.deepEqual(attachmentProbe.B.now,[0,0,24]);
console.log('PASS attachment owner sampling, missing and soft fields, fixed caps and guided route safety');

// Stage 24: local refinement is opt-in and must preserve baseline topology.
const residualProbe={...probe,id:'individual-fixture'};
const residualSurface=p=>p[2]>8&&p[2]<16?p[0]-1:2;
const residualPush=p=>null;
residualPush.penetration=p=>Math.max(0,-residualSurface(p)-.5);
const residualBefore=A.auditBand(residualProbe,residualSurface,false,.5,residualPush);
residualPush.individual=true;
const residualAfter=A.auditBand(residualProbe,residualSurface,false,.5,residualPush);
assert(residualAfter.maxDepthMm<residualBefore.maxDepthMm);
const individualMesh=A.mesh(residualProbe,12,10,residualPush),individualBase=A.mesh(residualProbe);
assert.deepEqual(individualMesh.slice(-360),individualBase.slice(-360));
const individualTopo=A.auditTopology(individualMesh);
assert(individualTopo.closed);assert.equal(individualTopo.reversedNormals,0);
for(let i=0;i<individualMesh.length;i+=6)assert(Math.hypot(...individualMesh.slice(i,i+3).map((v,k)=>v-individualBase[i+k]))<=6+1e-8);
assert.deepEqual(residualProbe.A.now,[0,0,0]);assert.deepEqual(residualProbe.B.now,[0,0,24]);
console.log('PASS individual residual correction with fixed endpoints, topology and displacement guard');

// Stage 25: calculate actual path length after a known synthetic bend.
const measuredStraight=A.measuredMechanics(probe,A.mesh(probe));
assert(Math.abs(measuredStraight.pathLengthMm-24)<1e-8);
assert(Math.abs(measuredStraight.pathStrain)<1e-8);
const measuredBent=A.measuredMechanics(probe,A.mesh(probe,12,10,pushPlane));
assert(measuredBent.pathLengthMm>measuredStraight.pathLengthMm);
assert(measuredBent.routeLengthDeltaMm>0);
assert(measuredBent.includesCollisionPath&&measuredBent.measuredFromMesh);
assert(measuredBent.tensionIndex>0);
assert(measuredBent.crossSectionScale<1);
assert.equal(A.meshPath(probe,A.mesh(probe)).centers.length,13);
assert.throws(()=>A.meshPath(probe,[]));
const measuredLimit=A.limitState(probe,lim,measuredBent);
assert(Math.abs(measuredLimit.calibratedStrain-(measuredBent.pathLengthMm/lim.slackLengthMm-1))<1e-10);
const measuredRecovery=A.measuredMechanics(probe,A.mesh(probe));
assert.deepEqual(measuredRecovery,measuredStraight);
console.log('PASS geometry-derived path length, nonlinear tension, calibrated diagnostic and recovery');

// Stage 26: geometric volume restoration preserves the routed centerline and the caps.
const volumeFixture={...probe,id:'volume-fixture',B:{now:[0,0,36]}};
const clearVolume=()=>null;clearVolume.penetration=()=>0;
const volumeBase=A.mesh(volumeFixture,12,10,null,true);
const volumeAdjusted=A.mesh(volumeFixture,12,10,clearVolume,true);
const v0=A.volumeMechanics(volumeFixture,volumeBase),v1=A.volumeMechanics(volumeFixture,volumeAdjusted);
assert(v0.referenceVolumeMm3>0&&v1.volumeMm3>0);
assert(Math.abs(v1.volumeRatio-1)<Math.abs(v0.volumeRatio-1));
assert.deepEqual(volumeAdjusted.slice(-360),volumeBase.slice(-360));
const centers0=A.meshPath(volumeFixture,volumeBase).centers,centers1=A.meshPath(volumeFixture,volumeAdjusted).centers;
for(let i=0;i<centers0.length;i++)assert(Math.hypot(...centers0[i].map((x,k)=>x-centers1[i][k]))<1e-8);
assert(A.auditTopology(volumeAdjusted).closed);assert.equal(A.auditTopology(volumeAdjusted).reversedNormals,0);
const blockedVolume=()=>null;blockedVolume.penetration=p=>Math.max(0,Math.abs(p[0])-.01);
const blockedBase=A.mesh(volumeFixture,12,10,blockedVolume,false),blockedAdjusted=A.mesh(volumeFixture,12,10,blockedVolume,true);
assert(blockedAdjusted.every(Number.isFinite));assert(A.auditTopology(blockedAdjusted).closed);
assert.deepEqual(volumeFixture.B.now,[0,0,36]);
console.log('PASS routed volume correction, fixed caps and centerline',JSON.stringify({before:v0.volumeRatio,after:v1.volumeRatio}));

// Stage 27: surface distance detects a face even when every vertex is outside the radius.
const tissueTriangle={points:[[-10,-10,0],[10,-10,0],[0,10,0]],kind:'mixed-region',mesh:'test-tissue'};
const tissueSurface=A.triangleProximityIndex([tissueTriangle],2);
const tissueVertices=A.proximityIndex(tissueTriangle.points.map(point=>({point,kind:'muscle',mesh:'test-tissue'})),2);
assert.equal(tissueVertices.nearest([0,0,1]),null);
assert.equal(tissueSurface.nearest([0,0,1]).distanceMm,1);
assert.equal(tissueSurface.nearest([0,0,1]).kind,'mixed-region');
assert.equal(tissueSurface.nearest([0,0,3]),null);
assert.equal(A.pointTriangleDistance([1,1,0],[0,0,0],[2,0,0],[4,0,0]),1);
assert.equal(A.triangleProximityIndex([{...tissueTriangle,points:[[-100,-100,0],[100,-100,0],[0,100,0]]}],2).nearest([0,0,1]).distanceMm,1);
const faceContact=A.bandProximity(probe,A.triangleProximityIndex([{points:[[-50,-50,12],[50,-50,12],[0,50,12]],kind:'mixed-region',mesh:'fixture'}],2));
assert(faceContact.nearMixed>0);assert.equal(faceContact.vertexProximityOnly,false);
console.log('PASS triangle surface proximity, mixed regions, degenerate edges and large face fallback');

// Stage 28: unsigned tissue clearance is bounded and subordinate to bone contact.
const clearanceSurface=A.triangleProximityIndex([{points:[[-.2,-50,0],[-.2,50,0],[-.2,0,50]],kind:'muscle',mesh:'fixture'},{points:[[-.2,-50,0],[-.2,0,-50],[-.2,50,0]],kind:'muscle',mesh:'fixture'}],2);
const clearanceData=A.mesh(probe);
const clearance=A.tissueClearance(probe,clearanceData,clearanceSurface,()=>0,1);
assert(clearance.before.count>0);
assert(clearance.after.count<=clearance.before.count);
assert(clearance.after.worst<=clearance.before.worst+1e-8);
assert(clearance.after.sum<=clearance.before.sum+1e-8);
assert.deepEqual(clearance.data.slice(-360),clearanceData.slice(-360));
assert(A.auditTopology(clearance.data).closed);
for(let i=0;i<clearance.data.length;i+=6)assert(Math.hypot(...clearance.data.slice(i,i+3).map((x,k)=>x-clearanceData[i+k]))<=2+1e-8);
const unknownClearance=A.tissueClearance(probe,clearanceData,clearanceSurface,()=>null,1);
assert.equal(unknownClearance.status,'unavailable');assert.deepEqual(unknownClearance.data,clearanceData);
assert.throws(()=>A.tissueClearance(probe,clearanceData,clearanceSurface,()=>0,3));
console.log('PASS tissue clearance preview, fixed caps, bounded displacement and missing bone fields');

// Stage 29: bounded reusable index cache, exact revision keys and LRU eviction.
const tissueCache=A.createTissueIndexCache(2);
let indexBuilds=0;
const makeIndex=()=>({serial:++indexBuilds});
const cachedA=tissueCache.get('pose:0:surface:left',makeIndex);
assert.equal(tissueCache.get('pose:0:surface:left',makeIndex),cachedA);
const cachedB=tissueCache.get('pose:0:surface:right',makeIndex);
tissueCache.get('pose:0:surface:left',makeIndex);
tissueCache.get('pose:1:surface:left',makeIndex);
assert.equal(tissueCache.stats().entries,2);
assert.equal(tissueCache.stats().evictions,1);
assert.notEqual(tissueCache.get('pose:0:surface:right',makeIndex),cachedB);
tissueCache.clear();assert.equal(tissueCache.stats().entries,0);
assert.notEqual(tissueCache.get('pose:0:surface:left',makeIndex),cachedA);
assert.throws(()=>A.createTissueIndexCache(0));
console.log('PASS tissue proximity cache reuse, bounded eviction and revision invalidation');

// Stage 30: focused UCL-P search records rejected and accepted candidates.
const uclFixture={...probe,id:'UCL-P'};
const uclBase=A.mesh(uclFixture);
const uclPreview=A.tissueClearance(uclFixture,uclBase,clearanceSurface,()=>0,1);
assert(uclPreview.focusedSearch);
assert(uclPreview.attempts.evaluated>0);
assert.equal(uclPreview.attempts.evaluated,Object.entries(uclPreview.attempts).filter(([k])=>k!=='evaluated').reduce((n,[,v])=>n+v,0));
assert(uclPreview.after.count<=uclPreview.before.count);
assert(uclPreview.after.worst<=uclPreview.before.worst+1e-8);
assert.deepEqual(uclPreview.data.slice(-360),uclBase.slice(-360));
assert(A.auditTopology(uclPreview.data).closed);
for(let i=0;i<uclBase.length;i+=6)assert(Math.hypot(...uclPreview.data.slice(i,i+3).map((x,k)=>x-uclBase[i+k]))<=2+1e-8);
console.log('PASS focused UCL-P clearance and rejection accounting',JSON.stringify(uclPreview.attempts));

// Stage 31: frame-to-frame route offsets, volume changes and exact recovery.
const motionBase=A.mesh(probe);
const motionBent=A.mesh(probe,12,10,pushPlane);
const motion0=A.motionSnapshot(probe,motionBase,motionBase);
const motion1=A.motionSnapshot(probe,motionBase,motionBent);
const motionChange=A.motionDelta(motion0,motion1);
assert.equal(motion0.centerOffsets.length,13);
assert.equal(motion0.surfaceOffsets.length,120);
assert(motionChange.center.maxMm>0&&motionChange.surface.maxMm>0);
assert(Number.isFinite(motionChange.relativeVolumeChange));
assert.equal(A.motionDelta(motion1,motion1).surface.maxMm,0);
assert.equal(A.motionDelta(motion1,motion0).pathChangeMm,-motionChange.pathChangeMm);
assert.equal(A.motionDelta(motion0,A.motionSnapshot(probe,motionBase,A.mesh(probe))).center.maxMm,0);
assert.throws(()=>A.motionDelta(motion0,{...motion1,centerOffsets:[]}));
console.log('PASS motion offset diagnostics, volume deltas and exact deterministic recovery');

// Stage 32: optional stabilization never worsens sampled bone contacts or moves caps.
const stabilization=A.stabilizeMotion(probe,motionBase,motionBent,motion0,()=>0);
assert(stabilization.afterStepMm<=stabilization.beforeStepMm);
assert.deepEqual(stabilization.data.slice(-360),motionBent.slice(-360));
assert(A.auditTopology(stabilization.data).closed);
assert(Math.abs(A.bandVolume(stabilization.data)-A.bandVolume(motionBent))<=A.bandVolume(motionBent)*.01+1e-8);
const deniedStabilization=A.stabilizeMotion(probe,motionBase,motionBent,motion0,()=>null);
assert.equal(deniedStabilization.status,'unavailable-fields');
assert.deepEqual(deniedStabilization.data,motionBent);
assert.equal(A.stabilizeMotion(probe,motionBase,motionBent,null,()=>0).status,'no-history');
console.log('PASS guarded motion stabilization',JSON.stringify({status:stabilization.status,before:stabilization.beforeStepMm,after:stabilization.afterStepMm}));

// Stage 33: literature benchmark is directional only, not a clinical calibration.
const evidence=A.kneeEvidenceComparison('ACL',30,24);
assert.equal(evidence.expected,'shorten');assert(evidence.directionMatches);
assert.equal(evidence.slackLengthCalibrated,false);assert.equal(evidence.comparableLoading,false);
assert(A.kneeEvidenceComparison('PCL',30,36).directionMatches);
assert.equal(A.kneeEvidenceComparison('MCL',30,36).directionMatches,false);
assert.equal(A.kneeEvidenceComparison('LCL',30,30).observed,'unchanged');
assert.throws(()=>A.kneeEvidenceComparison('ACL',0,30));
console.log('PASS sourced knee directional benchmark without inferred slack length or clinical limits');

// Stage 34: isolated internal tibial rotation, mirror symmetry and no anchor mutation.
const rotationLeft={id:'ACL',side:'left',A:{now:[2,-3,1]},B:{now:[0,-4,0]}};
const rotationRight={id:'ACL',side:'right',A:{now:[-2,-3,1]},B:{now:[0,-4,0]}};
const rotationBefore=JSON.stringify([rotationLeft,rotationRight]);
const rotL=A.kneeRotationPreview(rotationLeft,[0,0,0],[0,0,-10],18),rotR=A.kneeRotationPreview(rotationRight,[0,0,0],[0,0,-10],18);
assert(rotL.previewTargetMm[0]<0&&rotR.previewTargetMm[0]>0);
assert(Math.abs(rotL.rotatedChordMm-rotR.rotatedChordMm)<1e-10);
assert(Math.abs(Math.hypot(...rotL.previewTargetMm)-4)<1e-10);
assert.equal(A.kneeRotationPreview(rotationLeft,[0,0,0],[0,0,-10],0).deltaMm,0);
assert.equal(JSON.stringify([rotationLeft,rotationRight]),rotationBefore);
assert.throws(()=>A.kneeRotationPreview(rotationLeft,[0,0,0],[0,0,0],18));
console.log('PASS isolated knee axial rotation sensitivity, bilateral symmetry and immutable anchors');

// Stage 35: compare rotation sensitivity against extension reference, not the flexed control.
const rotationEvidence=A.kneeRotationEvidence('PCL',32,[{id:'PCL',internalDeg:18,rotatedChordMm:33},{id:'PCL',internalDeg:0,rotatedChordMm:18}]);
assert(rotationEvidence.trendRecovered);
assert.equal(rotationEvidence.maxRotationEffectMm,15);
assert.deepEqual(rotationEvidence.matchingAngles,[18]);
assert.equal(rotationEvidence.baseline.directionMatches,false);
assert.equal(rotationEvidence.clinicalValidated,false);
assert.throws(()=>A.kneeRotationEvidence('PCL',32,[{id:'PCL',internalDeg:18,rotatedChordMm:33}]));
assert.throws(()=>A.kneeRotationEvidence('PCL',32,[{id:'ACL',internalDeg:0,rotatedChordMm:33}]));
console.log('PASS rotation sensitivity benchmark against extension chord');

// Stage 36: candidate footprints on actual bones, not in the production list.
const pclCandidate=A.createPclCandidates(bones,v,anchor);
assert.equal(pclCandidate.bands.length+pclCandidate.errors.length*2,4);
assert.equal(l.length,8);
for(const b of pclCandidate.bands){
 assert(b.candidateOnly);assert(b.separationMm.every(x=>x>=1));
 assert(b.registrationMm.every(x=>Number.isFinite(x)&&x<=25));
 assert(A.auditTopology(A.mesh(b)).closed);
}
const pclLeft=pclCandidate.bands.filter(b=>b.side==='left');
if(pclLeft.length===2){
 const unchanged=JSON.stringify(A.diagnostics(pclCandidate.bands.filter(b=>b.side==='right')));
 const beforeLeft=A.diagnostics(pclLeft);
 for(const b of pclLeft)b.B.now[1]+=5;
 assert(A.diagnostics(pclLeft).every((b,i)=>Math.abs(b.to[1]-beforeLeft[i].to[1]-5)<1e-8));
 assert.equal(JSON.stringify(A.diagnostics(pclCandidate.bands.filter(b=>b.side==='right'))),unchanged);
}
console.log('PCL_CANDIDATE_REGISTRATION '+JSON.stringify({models:pclCandidate.bands.length,errors:pclCandidate.errors,diagnostics:A.diagnostics(pclCandidate.bands)}));

// Stage 37: derive the same area-weighted femoral vertex normals as the renderer.
const pclIndices=new Uint16Array(Uint8Array.from(Buffer.from(vm.runInNewContext(s+'\n;ix'),'base64')).buffer);
const pclSurfaceVertices=v.slice();
for(const id of [74,169,95,189]){
 const bone=bones[id],end=(bones[id+1]?.[6]??v.length/6)*6;
 for(let i=bone[4];i<bone[4]+bone[5];i+=3){
  const [a,b,c]=[0,1,2].map(k=>(pclIndices[i+k]+bone[6])*6);
  const x=[0,1,2].map(k=>v[b+k]-v[a+k]),y=[0,1,2].map(k=>v[c+k]-v[a+k]);
  const n=[x[1]*y[2]-x[2]*y[1],x[2]*y[0]-x[0]*y[2],x[0]*y[1]-x[1]*y[0]];
  for(const j of [a,b,c])for(let k=0;k<3;k++)pclSurfaceVertices[j+3+k]+=n[k];
 }
 for(let i=bone[6]*6;i<end;i+=6){const n=Math.hypot(...pclSurfaceVertices.slice(i+3,i+6))||1;for(let k=3;k<6;k++)pclSurfaceVertices[i+k]/=n;}
}
const pclReviewBefore=JSON.stringify(A.diagnostics(pclCandidate.bands));
const pclReview=A.pclFemoralSurfaceReview(bones,pclSurfaceVertices,pclCandidate.bands,{left:[82,-82,373],right:[-82,-82,373]});
assert.equal(pclReview.reports.length,pclCandidate.bands.length);
for(const r of pclReview.reports){
 assert.equal(r.landmarksIdentified,false);
 if(r.candidate){assert(r.candidate.seedDistanceMm<=25);assert(r.screenedVertices>0);assert((r.side==='left'?1:-1)*r.candidate.pointMm[0]<=82);}
}
assert.equal(JSON.stringify(A.diagnostics(pclCandidate.bands)),pclReviewBefore);
console.log('PCL_FEMORAL_SURFACE_REVIEW '+JSON.stringify(pclReview));

// Stage 38: tibial paired footprint review; no forced reference dimensions.
const tibialReview=A.pclTibialSurfaceReview(bones,pclSurfaceVertices,pclCandidate.bands,{left:[82,-82,373],right:[-82,-82,373]});
assert.equal(tibialReview.reports.length,pclCandidate.bands.length);
for(const pair of tibialReview.pairs){
 if(pair.candidate){
  const {al,pm,separationMm}=pair.candidate;
  assert(al.pointMm[2]>pm.pointMm[2]&&al.pointMm[1]<=pm.pointMm[1]);
  assert(separationMm>=1&&pair.feasiblePairs>0);
  assert(al.seedDistanceMm<=15&&pm.seedDistanceMm<=15);
 }
}
assert.equal(JSON.stringify(A.diagnostics(pclCandidate.bands)),pclReviewBefore);
console.log('PCL_TIBIAL_SURFACE_REVIEW '+JSON.stringify({pairs:tibialReview.pairs,reports:tibialReview.reports.map(({id,side,originalPointMm,originalPasses,screenedVertices})=>({id,side,originalPointMm,originalPasses,screenedVertices})),references:tibialReview.references}));

// Stage 39: combine reviewed footprints without mutating original candidate anchors.
const reviewedPcl=A.createReviewedPclCandidates(bones,pclSurfaceVertices,pclCandidate.bands,{left:[82,-82,373],right:[-82,-82,373]},anchor);
assert.equal(reviewedPcl.bands.length+reviewedPcl.errors.length*2,4);
for(const b of reviewedPcl.bands){
 const original=pclCandidate.bands.find(r=>r.id===b.id&&r.side===b.side);
 assert.notEqual(b.A,original.A);assert.notEqual(b.B,original.B);
 assert(b.reviewedCandidate&&b.reviewShiftMm.every(Number.isFinite));
 assert(A.auditTopology(A.mesh(b)).closed);
}
assert.equal(JSON.stringify(A.diagnostics(pclCandidate.bands)),pclReviewBefore);
assert.equal(l.length,8);
console.log('PCL_REVIEWED_REGISTRATION '+JSON.stringify({models:reviewedPcl.bands.length,errors:reviewedPcl.errors,reports:reviewedPcl.bands.map(b=>({side:b.side,id:b.id,shiftMm:b.reviewShiftMm,separationMm:b.separationMm}))}));

// Stage 40: sample triangle interiors, then require a strict improvement in a
// synthetic known obstacle while preserving attachment caps and topology.
const denseProbe={...probe,id:'PCL-AL',candidateOnly:true};
const denseBase=A.mesh(denseProbe);
const densePlane=p=>p[2]>5&&p[2]<19?p[0]-1:2;
const densePush=p=>densePlane(p)<-.5?[-densePlane(p),0,0]:null;
densePush.penetration=p=>Math.max(0,-densePlane(p)-.5);
const denseInitial=A.pclPackedAudit(denseBase,densePlane);
assert.equal(denseInitial.sampled,1400);
assert.equal(A.pclPackedAudit(denseBase,densePlane,false).sampled,100);
assert(denseInitial.penetrating>0);
const denseResult=A.refinePclDenseRoute(denseProbe,denseBase,denseBase,densePush);
assert.equal(denseResult.status,'refined');
assert(A.pclAuditNonRegression(denseInitial,A.pclPackedAudit(denseResult.data,densePlane)));
assert(denseResult.after.sum<denseResult.before.sum);
assert.deepEqual(denseResult.data.slice(-360),denseBase.slice(-360));
assert(A.auditTopology(denseResult.data).closed);
console.log('PASS dense PCL triangle sampling and strict bounded route improvement');

// Stage 41: coupled path search, fixed caps and strict geometric non-regression.
const graphResult=A.graphPclRoute(denseProbe,denseBase,denseBase,densePush);
assert(graphResult.states>100&&graphResult.evaluated>0);
assert.equal(graphResult.status,'refined');
assert(A.pclAuditNonRegression(denseInitial,A.pclPackedAudit(graphResult.data,densePlane)));
assert(graphResult.after.sum<graphResult.before.sum);
assert.deepEqual(graphResult.data.slice(-360),denseBase.slice(-360));
assert(A.auditTopology(graphResult.data).closed);
console.log('PASS layered PCL route search, fixed caps and dense collision non-regression');

// Stage 42: source-derived motion increments, mirrored coupled preview, no mutation.
assert(Math.abs(A.kneeCoupledReference(120).meanFemoralAPMm+4.6)<1e-10);
assert(Math.abs(A.kneeCoupledReference(120).rotationDeg-14.9)<1e-10);
assert(Math.abs(A.kneeCoupledReference(15).rotationDeg-4.4)<1e-10);
assert.throws(()=>A.kneeCoupledReference(125));
const coupledFixture={id:'PCL-AL',side:'left',A:{now:[2,-3,1]},B:{now:[0,-4,0]}};
const coupledBefore=JSON.stringify(coupledFixture);
const coupledZero=A.kneeCoupledPreview(coupledFixture,[0,0,0],[0,0,-10],[0,-1,0],0);
assert.equal(coupledZero.deltaMm,0);
const coupledEnd=A.kneeCoupledPreview(coupledFixture,[0,0,0],[0,0,-10],[0,-1,0],120);
assert(Number.isFinite(coupledEnd.combinedChordMm));
assert(Math.abs(Math.hypot(...coupledEnd.shiftMm)-4.6)<1e-10);
assert.equal(JSON.stringify(coupledFixture),coupledBefore);
assert.equal(coupledEnd.fullJointPoseReconstructed,false);
assert.throws(()=>A.kneeCoupledPreview(coupledFixture,[0,0,0],[0,0,-10],[0,0,-1],120));
console.log('PASS source-based coupled knee sensitivity with immutable attachments');

// Stage 43: rigid forward/inverse map, shared frames and unsigned triangle proximity.
const transform=A.kneeCoupledTransform('left',[0,0,0],[0,0,-10],[0,-1,0],120);
const testPoint=[3,-4,-1],mapped=transform.point(testPoint);
assert(Math.hypot(...transform.inversePoint(mapped).map((x,i)=>x-testPoint[i]))<1e-10);
assert(Math.abs(Math.hypot(...transform.vector([1,2,3]))-Math.sqrt(14))<1e-10);
assert(Math.hypot(...transform.inverseVector(transform.vector([1,2,3])).map((x,i)=>x-[1,2,3][i]))<1e-10);
assert.equal(A.kneeCoupledTransform('left',[0,0,0],[0,0,-10],[0,-1,0],0).point(testPoint).join(','),testPoint.join(','));
const shared=A.kneeCoupledPreview(coupledFixture,[0,0,0],[0,0,-10],[0,-1,0],120);
assert.deepEqual(shared.previewTargetMm,transform.point(coupledFixture.B.now));
const tissueIndex=A.kneeSurfaceIndex([{id:'synthetic-meniscus',data:[0,-2,4,1,0,0,0,2,4,1,0,0,0,0,20,1,0,0]}],2);
const kneeNear=A.kneeSurfaceProximity(denseBase,tissueIndex);
assert(kneeNear.near>0&&kneeNear.nearby.includes('synthetic-meniscus'));
assert.equal(kneeNear.signed,false);assert.equal(kneeNear.sampled,100);
console.log('PASS shared knee rigid map, inverse consistency and packed tissue proximity');

// Stage 44: exhaustive actual-mesh validation of the corrected rendered knee axes.
// Original rest vertices and built-in SDFs are used, not synthetic capsule geometry.
{
 const lower=vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../lower-body-field-data.js'),'utf8')+'\n;lowerBodyFieldData');
 const sample=vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../colliders.js'),'utf8')+'\n;sdfSample');
 const ids=[74,95,88,75,169,189,183,170];
 const fields=new Map(lower.filter(x=>ids.includes(x[0])).map(([id,o,n,data])=>{const b=Buffer.from(data,'base64'),d=new Int16Array(b.length/2);for(let i=0;i<d.length;i++)d[i]=b.readInt16LE(i*2);return [id,{id,o,n,d}];}));
 const summaries=[];
 for(const [side,F,T,P,Fi] of [['left',74,95,88,75],['right',169,189,183,170]]){
  const pivot=[side==='left'?82:-82,-82,373],points=new Map([F,T,P,Fi].map(id=>{
   const out=[];for(let i=bones[id][6]*3;i<(bones[id+1]?.[6]??bytes.length/6)*3;i+=3){
    const p=[bytes.readInt16LE(i*2)/10,bytes.readInt16LE((i+1)*2)/10,bytes.readInt16LE((i+2)*2)/10];
    if(Math.hypot(...p.map((x,k)=>x-pivot[k]))<=65)out.push(p);
   }return [id,out];
  }));
  const pairs=[[F,T],[F,P],[F,Fi],[T,P],[T,Fi],[P,Fi]];
  function audit(deg,corrected){
   const g=A.kneeGeometryPose(side,pivot,deg,corrected),transforms=new Map([F,T,P,Fi].map(id=>{
    const t=id===F?0:id===P?g.patellaAngle:g.tibiaAngle,c=Math.cos(t),s=Math.sin(t),[,y0,z0]=id===P?g.patellaPivot:g.tibiaPivot;
    return [id,{to:([x,y,z])=>[x,y0+c*(y-y0)-s*(z-z0),z0+s*(y-y0)+c*(z-z0)],from:([x,y,z])=>[x,y0+c*(y-y0)+s*(z-z0),z0-s*(y-y0)+c*(z-z0)]}];
   }));
   return pairs.map(([a,b])=>{
    let min=Infinity,depth=0,count=0,n=0;
    for(const [i,j] of [[a,b],[b,a]])for(const p of points.get(i)){
     const q=transforms.get(j).from(transforms.get(i).to(p)),d=sample(fields.get(j),...q);assert(Number.isFinite(d));
     min=Math.min(min,d);if(d<-.5){depth=Math.max(depth,-d);count++;}n++;
    }return {pair:a+'-'+b,depth,count,n,gap:min===100?null:Math.max(0,min)};
   });
  }
  let checks=0,maxBefore=0,maxAfter=0,restResidual=0,maxTibiaGap=0,maxPatellaGap=0;const rows=[];
  for(let deg=0;deg<=125;deg++){
   const before=audit(deg,false),after=audit(deg,true);
   if(deg===0)assert.deepEqual(before,after);
   for(let i=0;i<after.length;i++){
    checks+=after[i].n;
    if(deg===0){restResidual=Math.max(restResidual,after[i].depth);assert(after[i].depth<=.51);}
    else assert.equal(after[i].count,0,JSON.stringify({side,deg,report:after[i]}));
    maxBefore=Math.max(maxBefore,before[i].depth);maxAfter=Math.max(maxAfter,after[i].depth);
   }
   assert(after[0].gap!==null&&after[0].gap<=2.1);
   assert(after[1].gap!==null&&after[1].gap<=2.1);
   maxTibiaGap=Math.max(maxTibiaGap,after[0].gap);maxPatellaGap=Math.max(maxPatellaGap,after[1].gap);
   if([0,30,60,90,120,125].includes(deg))rows.push({deg,before:before[0],after:after[0],patella:after[1]});
  }
  summaries.push({side,angles:126,checks,maxBefore,maxAfter,restResidual,maxTibiaGap,maxPatellaGap,rows});
 }
 console.log('KNEE_GEOMETRY_EXHAUSTIVE '+JSON.stringify(summaries));
}

 {
  const flat={width:6,depth:1.5},round={width:2,depth:2};
  for(const b of [flat,round]){assert.deepEqual(A.visualSection(b,0),{width:1,depth:1});assert.deepEqual(A.visualSection(b,1),{width:1,depth:1});
   for(let i=0;i<=12;i++){const p=A.visualSection(b,i/12);assert(p.width>0&&p.width<=1&&p.depth>0&&p.depth<=1);}}
  assert(A.visualSection(flat,.5).depth<A.visualSection(round,.5).depth);
  for(const [seg,sides,w,d,caps,legacy] of [[12,10,6,1.5,true,false],[20,10,3.1,1.15,true,false],[12,8,1.6,1.6,false,true]]){
   const uv=A.fibreCoordinates(seg,sides,w,d,caps,legacy);assert.equal(uv.length,(seg*sides*6+(caps?sides*6:0))*3);assert(uv.every(Number.isFinite));
   assert(uv.some(x=>x!==0));if(caps)assert(uv.slice(-sides*18).every(x=>x===0));
  }
  console.log('PASS collagen material layout, cap masks and bounded section profiles');
 }

{const b=axial.bands.find(b=>b.id==='NUCH');assert.equal(b.nuchalNodes.length,8);const before=A.mesh(b);assert.equal(before.length,260*18);assert(A.auditTopology(before).closed);const node=b.nuchalNodes[3],old=node.now.slice();try{node.now=[old[0],old[1]+3,old[2]];const after=A.mesh(b);assert.notDeepEqual(after,before);assert(after.every(Number.isFinite));assert(A.auditTopology(after).closed);}finally{node.now=old;}console.log('PASS nuchal septum responds to independent cervical anchors');}

{const b=axial.bands.find(b=>b.id==='NUCH');assert.equal(b.nuchalBackRefs.length,8);for(const [N,S] of [[12,10],[28,20]]){const g=A.mesh(b,N,S);assert.equal(g.length,2*(N+1)*S*18);assert(g.every(Number.isFinite));const q=A.auditTopology(g);assert(q.closed,JSON.stringify(q));assert.equal(q.reversedNormals,0);assert.equal(q.nonUnitNormals,0);}console.log('PASS nuchal two-component cross-section and detailed render topology');}

{const reg=[...spinal.bands,...chest.bands];assert.equal(reg.length,288);assert(reg.every(b=>b.surfaceProfile&&['widthA','widthB','depthA','depthB'].every(k=>Number.isFinite(b.surfaceProfile[k])&&b.surfaceProfile[k]>0)));for(const kind of ['ALL','PLL','SSL']){const list=spinal.bands.filter(b=>b.surfaceProfile.kind===kind);for(let i=1;i<list.length;i++){assert.equal(list[i-1].B,list[i].A);assert.equal(list[i-1].surfaceProfile.widthB,list[i].surfaceProfile.widthA);}}for(const b of reg){const q=A.auditTopology(A.mesh(b));assert(q.closed,JSON.stringify({id:b.id,side:b.side,...q}));}console.log('PASS 288 regional profiles and shared longitudinal anchors');}
