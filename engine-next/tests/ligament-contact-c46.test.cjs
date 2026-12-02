// C46 regression: guarded residual volume recovery; dependency-free Node test.
const assert=require('node:assert/strict');
const L=require('../ligament-engine.js');
const anchor=p=>({rest:p.slice(),now:p.slice()});
const band={id:'TEST',A:anchor([0,0,0]),B:anchor([0,0,24]),axis:anchor([1,0,0]),restLength:24,bow:0,width:2,depth:1,bones:[0,1]};
let cases=0,remaining=0,pruned=0,rejected=0,accepted=0,samples=0,recovered=0,volumeErrorBefore=0,volumeErrorAfter=0;
for(const [N,S] of [[12,8],[12,10],[28,20],[40,40]])for(const [half,gap,angle] of [[2.6,.82,0],[4.1,.82,0],[2.6,.7,.25],[4.1,.65,.5],[2.6,.95,.8],[2.6,3,0]]){
 const data=new Float32Array(L.mesh(band,N,S)),x=Math.cos(angle),y=Math.sin(angle),proj=p=>p[0]*x+p[1]*y,active=p=>Math.abs(p[2]-12)<half;
 let calls=0;const push=p=>{const d=proj(p),v=Math.max(0,Math.abs(d)-gap);return active(p)?[-Math.sign(d)*v*x,-Math.sign(d)*v*y,0]:[0,0,0];};
 push.penetration=p=>{calls++;return active(p)?Math.max(0,Math.abs(proj(p))-gap):0;};
 const report={},out=L.autoContactPacked(data,N,S,push,report),q=L.auditTopology(out),base=L.auditTopology(data);
 assert.equal(out.length,data.length);
 assert(out.every(Number.isFinite));
 assert.equal(report.queries,calls);
 assert.deepEqual(out.slice(N*S*36),data.slice(N*S*36));
 assert(report.after.maxDepthMm<=report.before.maxDepthMm+1e-6);
 for(const key of ['invalid','degenerate','boundaryEdges','nonmanifoldEdges','inconsistentEdges','nonUnitNormals','reversedNormals'])assert(q[key]<=base[key],key);
 if(gap===3)assert.equal(out,data);
 if(angle===0)assert.equal(report.after.penetratingSamples,0);
 if(report.after.penetratingSamples)remaining++;
 samples+=report.after.penetratingSamples;
 if(report.residualCorrection?.accepted){accepted++;assert(report.residualCorrection.finalVolumeMm3>=report.residualCorrection.beforeVolumeMm3*.8);}
 if(report.residualVolumeRecovery){const v=report.residualVolumeRecovery;assert(v.finalMm3>=v.beforeMm3-1e-8);assert(v.finalMm3<=v.targetMm3+1e-8);if(v.accepted)recovered++;volumeErrorBefore+=v.targetMm3-v.beforeMm3;volumeErrorAfter+=v.targetMm3-v.finalMm3;}
 if(angle!==0&&!(N>=28&&angle===.5))assert.equal(report.after.penetratingSamples,0);
 pruned+=report.candidatePruning?.prunedCandidates||0;rejected+=report.candidatePruning?.rejectedEarly||0;
 cases++;
}
assert.equal(cases,24);assert(pruned>0);assert(rejected>0);
assert.equal(remaining,0);assert.equal(samples,0);assert(accepted>=10);
assert(recovered>=10);assert(volumeErrorAfter<volumeErrorBefore*.3);
console.log({cases,remaining,pruned,rejected,accepted,samples,recovered,volumeErrorBefore,volumeErrorAfter});
