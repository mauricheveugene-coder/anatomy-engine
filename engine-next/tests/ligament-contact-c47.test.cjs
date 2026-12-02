// C47: circumferential edge-only contact, with no vertex or centroid penetration.
const assert=require('node:assert/strict');
const L=require('../ligament-engine.js');
const anchor=p=>({rest:p.slice(),now:p.slice()}),band={id:'TEST',A:anchor([0,0,0]),B:anchor([0,0,24]),axis:anchor([1,0,0]),restLength:24,bow:0,width:2,depth:1,bones:[0,1]};
for(const [N,S] of [[12,8],[12,10],[28,20],[40,40]]){
 const data=new Float32Array(L.mesh(band,N,S)),idx=Math.floor(N/2)*S*36,p=Array.from(data.slice(idx,idx+3)),q=Array.from(data.slice(idx+6,idx+9)),center=p.map((v,k)=>(v+q[k])/2);
 const radius=Math.min(.12,Math.hypot(...p.map((v,k)=>v-q[k]))*.22,24/N*.12),axis=[center[0],center[1],0],len=Math.hypot(...axis),dir=axis.map(v=>v/len);
 let calls=0;const pen=p=>Math.max(0,radius-Math.hypot(...p.map((x,k)=>x-center[k])));const push=p=>dir.map(x=>x*pen(p)*1.5);push.penetration=p=>{calls++;return pen(p)};
 const report={},out=L.autoContactPacked(data,N,S,push,report),q0=L.auditTopology(data),quality=L.auditTopology(out);
 const actual=d=>pen(Array.from(d.slice(idx,idx+3)).map((v,k)=>(v+d[idx+6+k])/2));
 assert(actual(data)>0);assert.equal(actual(out),0);assert.equal(report.after.penetratingSamples,0);assert(report.before.penetratingSamples>0);
 assert.equal(report.queries,calls);assert.deepEqual(out.slice(N*S*36),data.slice(N*S*36));
 for(const k of ['invalid','degenerate','boundaryEdges','nonmanifoldEdges','inconsistentEdges','nonUnitNormals','reversedNormals'])assert(quality[k]<=q0[k],k);
}
console.log('4/4 circumferential edge-only contacts cleared');
