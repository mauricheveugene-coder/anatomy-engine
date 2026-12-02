const assert=require('node:assert/strict'),S=require('../skin-core.js'),F=require('../fat-core.js');
const top={v:new Float32Array([0,0,1461,10,0,1461,0,10,1461]),f:new Uint16Array([0,1,2]),edges:[{a:0,b:3,len:10},{a:0,b:6,len:10},{a:3,b:6,len:Math.sqrt(200)}],mobility:new Float32Array([0,.5,1])};
const p=new Float32Array([0,0,1461,22,0,1461,0,10,1461]);const r=S.relaxSkin(top,p);assert(r.accepted);assert(r.after.max<r.before.max);assert.deepEqual([...p.slice(0,3)],[0,0,1461]);assert(S.faceCross(p,0,3,6)[2]>0);
const fat=F.create({rest:[0,0,0,10,0,0,0,10,0,0,0,5],tets:[0,1,2,3],invMass:[0,0,0,1]});
for(let i=0;i<20;i++){const r=fat.step([{i:0,p:[0,0,0]},{i:1,p:[10+i*.1,0,0]},{i:2,p:[0,10,0]}]);assert(r.ok);assert(r.maxRelativeVolumeError<=.03);assert.equal(r.inverted,0);}
const d=fat.diagnostics();assert.equal(d.accepted,20);const prev=fat.positions();const rejected=fat.step([{i:0,p:[0,0,0]},{i:1,p:[0,0,0]},{i:2,p:[0,0,0]}]);assert(!rejected.ok);assert.deepEqual([...fat.positions()],[...prev]);assert.equal(fat.diagnostics().rejected,1);
console.log('PASS skin relaxation, fixed points and passive adipose volume/rollback');