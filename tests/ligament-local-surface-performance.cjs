const assert=require('node:assert/strict'),A=require('../ligament-engine.js');const N=12,S=10,b={id:'synthetic',side:'left',A:{now:[0,0,0]},B:{now:[0,0,35]},axis:{now:[10,0,0]},restLength:35,width:3,depth:1,bow:0};
const before=A.mesh(b),candidate=before.slice();for(let i=0;i<candidate.length;i+=6)candidate[i]+=1;
const sample=p=>p[2]<17.5?p[0]-1:-p[0]-1;
const global=A.selectSafeSurface(before,candidate,N,S,sample);assert(!global.accepted);assert.equal(global.attempts,5);
const local=A.selectSafeSurface(before,candidate,N,S,sample,.5,true);assert(local.accepted);assert(local.localWindow);assert.equal(local.attempts,14);assert(local.review.nonRegression&&local.review.anchorsUnchanged);assert(local.review.improved>0);assert.equal(local.review.worsened,0);assert.equal(A.auditTopology(local.data).closed,true);
const unknown=A.selectSafeSurface(before,candidate,N,S,()=>null,.5,true);assert(!unknown.accepted);assert.equal(unknown.data,before);assert.equal(unknown.attempts,14);
const simple=A.selectSafeSurface(before,candidate,N,S,p=>p[0]-1,.5,true);assert(simple.accepted);assert.equal(simple.attempts,5);assert(!simple.localWindow);
console.log('LOCAL_SURFACE_V13_12 '+JSON.stringify({globalRejected:true,localAccepted:true,attempts:local.attempts,improved:local.review.improved,window:local.localWindow,unknownRejected:true}));
