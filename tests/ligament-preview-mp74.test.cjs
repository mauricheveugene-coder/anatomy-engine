const assert=require('node:assert/strict'),L=require('../ligament-engine.js');
function verify(L,assert){
 const c=L.createPackedCache();let calls=0,solved=null,shape=1;
 const make=(key,sig)=>({key,size:18,signature:sig,build:()=>solved,preview:()=>{calls++;return new Float32Array(18).fill(shape);}});
 const opt={clock:()=>0,immutablePlan:true,skipWaiting:true,allowPreview:true};
 const a=[make('a','poseA')];let q=c.update(a,opt);assert.equal(q.readyTriangles,0);assert.equal(q.previewTriangles,1);assert.equal(q.displayedTriangles,1);assert.equal(q.pending,1);assert.equal(q.data[0],1);assert(!c.isCurrent('a',18,'poseA'));
 q=c.update(a,opt);assert.equal(calls,1);assert.equal(q.ranges.length,0);
 shape=2;const b=[make('a','poseB')];q=c.update(b,opt);assert.equal(q.data[0],2);assert.equal(q.readyTriangles,0);assert.equal(q.previewTriangles,1);assert.equal(calls,2);
 q=c.update(b,{...opt,allowPreview:false});assert.equal(q.displayedTriangles,0);assert.equal(q.previewTriangles,0);
 q=c.update(b,opt);assert.equal(q.displayedTriangles,1);assert.equal(calls,2);
 solved=new Float32Array(18).fill(3);q=c.update(b,opt);assert.equal(q.readyTriangles,1);assert.equal(q.previewTriangles,0);assert.equal(q.pending,0);assert.equal(q.data[0],3);assert(c.isCurrent('a',18,'poseB'));
 solved=null;shape=4;const multi=[make('a','poseC'),make('b','poseC')];q=c.update(multi,opt);assert.equal(q.displayedTriangles,0);assert.equal(calls,2);
 c.clear();assert.equal(c.stats().displayedTriangles,0);assert.equal(c.stats().previewTriangles,0);
 const strict=L.createPackedCache();q=strict.update([make('a','poseA')],{clock:()=>0});assert.equal(q.displayedTriangles,0);assert.equal(calls,2);
}
verify(L,assert);console.log('PASS current-pose provisional range, exact replacement, strict default, disabled and multi-entry exclusion');
