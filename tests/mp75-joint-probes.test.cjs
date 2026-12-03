'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const engine=fs.readFileSync(path.join(__dirname,'..','engine.js'),'utf8'),math=fs.readFileSync(path.join(__dirname,'..','joint-math.js'),'utf8');
new Function(engine);new Function(math);
const a=engine.indexOf('function mp75Probe('),b=engine.indexOf('function mp28SolveIK(',a),c=engine.indexOf('const mode=(name,lo,hi,axis,ids,p)=>'),d=engine.indexOf('for(let k=0;k<12;k++)',c);
assert(a>=0&&b>a&&c>=0&&d>c);
const make=new Function(math+'\n'+engine.slice(c,d)+'\n'+engine.slice(a,b)+'\nreturn {mode,shoulderFlexMax,probe:mp75Probe,audit:mp75ModeAudit};')();
const joints=Array.from({length:21},()=>({m:[make.mode('flex',-30,150,[1,0,0]),make.mode('abd',-20,180,[0,1,0]),make.mode('twist',-45,45,[0,0,1])]}));
for(const j of [0,6]){
 const [f,a]=joints[j].m,fd=Object.getOwnPropertyDescriptor(f,'value'),ad=Object.getOwnPropertyDescriptor(a,'value');
 Object.defineProperty(f,'hi',{get(){return make.shoulderFlexMax(a.value)},configurable:true});
 Object.defineProperty(f,'value',{get:fd.get,set(v){fd.set.call(f,Math.min(v,f.hi))},configurable:true});
 Object.defineProperty(a,'value',{get:ad.get,set(v){ad.set.call(a,v);if(f.value>f.hi)f.value=f.hi},configurable:true});
 a.value=89.5;f.value=f.hi;
}
const audit=make.audit(joints);assert.deepEqual(audit.issues,[]);
let count=0;
for(const j of [0,6])for(let i=0;i<180;i++){
 const group=joints[j].m,[f,a]=group;a.value=i+.2;f.value=f.hi;const before=group.map(m=>m.value);
 const q=make.probe(a,group,[1,0,2],()=>group.map(m=>m.value));assert(q&&q.delta!==0);assert.deepEqual(group.map(m=>m.value),before);count++;
}
const m=make.mode('single',0,10,[1,0,0]);m.value=5;assert.throws(()=>make.probe(m,[m],[0],()=>{throw Error('probe failed')}),/probe failed/);assert.equal(m.value,5);
console.log('MP75 joint probes: '+audit.checks+' scalar checks, '+count+' coupled probes, exception restoration passed');
