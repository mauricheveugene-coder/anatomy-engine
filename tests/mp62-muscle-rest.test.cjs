'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const engine=fs.readFileSync(path.join(__dirname,'..','engine.js'),'utf8'),source=fs.readFileSync(path.join(__dirname,'..','renderer.js'),'utf8');
new Function(engine);new Function(source);
const extract=(a,b)=>{const i=engine.indexOf(a),j=engine.indexOf(b,i);assert(i>=0&&j>i,'missing '+a);return engine.slice(i,j);};
const make=new Function(extract('function mp62MuscleRestCache(','const mp62RestEnabled=')+';return mp62MuscleRestCache;')();
const compare=new Function(extract('function mp62PackedCompare(','const mp62Compare=')+';return mp62PackedCompare;')();
const renderer=new Function(source+';return AnatomyRenderer;')();
let checks=0;const ck=(c,m)=>{assert(c,m);checks++;};
const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);},cache=make();
for(let j=0;j<40;j++){
 const P=[j*.1,-3,4],Q=[10,-5,20+j],m={bic:j%2===0,points:Float32Array.from({length:4000},(_,i)=>Math.sin(i*.37+j)*20)};
 const a=cache.get(m,P,Q);ck(cache.get(m,P,Q)===a,'reuse');const dx=Q[0]-P[0],dy=Q[1]-P[1],dz=Q[2]-P[2],ll=dx*dx+dy*dy+dz*dz;
 for(let i=0,k=0;i<m.points.length;i+=4,k+=8){
  const p=m.points,t=((p[i]-P[0])*dx+(p[i+1]-P[1])*dy+(p[i+2]-P[2])*dz)/ll,q=smooth((t-.03)/.94);
  const vals=[t,Math.max(0,Math.min(1,p[i+3])),smooth((t-.06)/.22),smooth((.98-t)/.22),smooth(t/.10),smooth((1-t)/.12),m.bic?Math.pow(1-q,2.1):0,m.bic?Math.pow(q,2.6):0];
  ck(vals.every((v,n)=>Object.is(v,a[k+n])),'exact rest terms');
  for(const activity of [0,.5,1])ck(Object.is(activity*a[k+2]*a[k+3]*.65,activity*smooth((t-.06)/.22)*smooth((.98-t)/.22)*.65),'multiplication order');
 }
 ck(cache.get(m,[P[0]+1,P[1],P[2]],Q)!==a,'frame invalidates');
}
const small=make(64),m0={points:new Float32Array(4)},m1={points:new Float32Array(4)};
small.get(m0,[0,0,0],[1,0,0]);small.get(m1,[0,0,0],[1,0,0]);ck(small.stats().evictions===1&&small.stats().bytes===64,'LRU eviction');
ck(small.get({points:new Float32Array(8)},[0,0,0],[1,0,0])===null,'oversize fallback');
ck(small.get({del:true,points:new Float32Array(4)},[0,0,0],[1,0,0])===null,'deltoid bypass');
const c=compare(),m={pos:Float32Array.from({length:900},(_,i)=>Math.sin(i)),faces:Uint32Array.from({length:5400},(_,i)=>i%300)},out=new Float32Array(m.faces.length*6+18);
renderer.packMuscleTriangles(m.pos,m.faces,out,18);
ck(c.matches(m,out,18,renderer.musclePackedMatches),'initial');
for(let j=0;j<300;j++){const k=j*3,old=m.pos[k];m.pos[k]=old+1;ck(c.matches(m,out,18,renderer.musclePackedMatches)===renderer.musclePackedMatches(m.pos,m.faces,out,18),'detect mismatch');m.pos[k]=old;}
ck(c.matches(m,out,18,renderer.musclePackedMatches),'restored');
ck(c.stats().bytes<=2*1024*1024&&cache.stats().bytes<=8*1024*1024,'memory budget');cache.clear();c.clear();ck(cache.stats().bytes===0&&c.stats().bytes===0,'clear');
console.log('MP62 muscle rest/packing:',checks,'assertions passed');
