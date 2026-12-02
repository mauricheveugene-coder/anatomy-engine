const assert=require('node:assert/strict'),A=require('../ligament-engine.js');
const make=(norms,scale=1)=>new Float32Array([0,0,0,...norms[0],scale,0,0,...norms[1],0,scale,0,...norms[2]]);
let checks=0,repaired=0;
for(const scale of [.01,1,100])for(const n of [[0,0,1],[0,0,-1],[1,0,-.5],[0,0,0],[0,0,2],[NaN,0,1]]){
 const q=make([n,n,n],scale),before=q.slice(),r=A.repairRenderNormals(q);
 assert.equal(r.data,q);assert.equal(r.skipped,0);assert.equal(r.repaired,n[2]===1&&Number.isFinite(n[0])?0:3);
 for(let i=0;i<q.length;i++)if(i%6<3)assert.equal(q[i],before[i]);
 const audit=A.auditTopology(q);assert.equal(audit.reversedNormals,0);assert.equal(audit.nonUnitNormals,0);
 assert.equal(audit.boundaryEdges,3);assert.equal(A.repairRenderNormals(q).repaired,0);
 repaired+=r.repaired;checks++;
}
const deg=make([[0,0,-1],[0,0,-1],[0,0,-1]],0),copy=deg.slice();assert.equal(A.repairRenderNormals(deg).skipped,1);assert.deepEqual(deg,copy);
const b={id:'synthetic',side:'left',A:{now:[0,0,0]},B:{now:[0,0,35]},axis:{now:[10,0,0]},restLength:35,width:3,depth:1,bow:2};const raw=A.mesh(b),positions=raw.filter((_,i)=>i%6<3),before=A.auditTopology(raw);const r=A.repairRenderNormals(raw);assert.deepEqual(raw.filter((_,i)=>i%6<3),positions);const after=A.auditTopology(raw);for(const k of ['closed','boundaryEdges','nonmanifoldEdges','inconsistentEdges','degenerate'])assert.equal(after[k],before[k]);assert.equal(after.reversedNormals,0);assert.equal(after.nonUnitNormals,0);console.log('LIGAMENT_NORMAL_PREVIEW '+JSON.stringify({checks,repaired,geometryUnchanged:true,degenerateUnchanged:true,syntheticMesh:true}));
