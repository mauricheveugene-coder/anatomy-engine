const assert=require('node:assert/strict'),A=require('../ligament-engine.js');const N=12,S=10,b={id:'synthetic',side:'left',A:{now:[0,0,0]},B:{now:[0,0,35]},axis:{now:[10,0,0]},restLength:35,width:3,depth:1,bow:0};
const before=A.mesh(b),candidate=before.slice();for(let i=0;i<candidate.length;i+=6)candidate[i]+=1;
const sample=p=>Math.abs(p[2]-17.5)<=35/12+1e-6?p[0]-1:-p[0]-1;
const wide=A.selectSafeSurface(before,candidate,N,S,sample,.5,true);assert(!wide.accepted);assert.equal(wide.attempts,14);
const exact=A.selectSafeSurface(before,candidate,N,S,sample,.5,true,true);assert(exact.accepted);assert(exact.localWindow.precision);assert.equal(exact.attempts,36);assert(exact.review.nonRegression&&exact.review.anchorsUnchanged&&exact.review.improved>0);assert.equal(exact.review.worsened,0);assert.equal(A.auditTopology(exact.data).closed,true);
const normal=A.selectSafeSurface(before,candidate,N,S,p=>p[0]-1,.5,true,true);assert(normal.accepted);assert.equal(normal.attempts,5);
const unknown=A.selectSafeSurface(before,candidate,N,S,()=>null,.5,true,true);assert(!unknown.accepted);assert.equal(unknown.attempts,36);assert.equal(unknown.data,before);
console.log('PRECISION_SURFACE_V13_14 '+JSON.stringify({wideRejected:true,precisionAccepted:true,attempts:exact.attempts,improved:exact.review.improved,window:exact.localWindow,unknownRejected:true}));
