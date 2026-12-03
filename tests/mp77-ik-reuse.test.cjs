'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const engine=fs.readFileSync(path.join(__dirname,'..','engine.js'),'utf8'),ik=fs.readFileSync(path.join(__dirname,'..','ik.js'),'utf8');
const cut=(a,b)=>{const i=engine.indexOf(a),j=engine.indexOf(b,i);assert(i>=0&&j>i);return engine.slice(i,j);};
const helpers=cut('function mp77IkPlan(','const mp77Plans=')+cut('function mp76TryStep(','const mp76IkStats=')+cut('function mp75Probe(','function mp75ModeAudit(');
const solver=cut('function mp28SolveIK(t){',';(()=>{');
const make=new Function('enabled',helpers+ik+`
let ikProbe=false,probes=0,commits=0;
const mp77Reuse=enabled,mp77Plans=new WeakMap(),mp77Stats={planHits:0,planBuilds:0,baseProbesSaved:0},mp76IkStats={accepted:0,rejected:0,trials:0};
const mode=(lo,hi)=>{let v=0;return {lo,hi,get value(){return v},set value(x){v=Math.max(lo,Math.min(hi,x));}}};
const joints=Array.from({length:7},()=>({m:[mode(-30,180),mode(-20,180),mode(-45,45)]}));
const [f,a,w]=joints[0].m,fd=Object.getOwnPropertyDescriptor(f,'value'),ad=Object.getOwnPropertyDescriptor(a,'value');
Object.defineProperty(f,'hi',{get(){return a.value<=0?180:a.value<90?180-124*a.value/90:56;}});
Object.defineProperty(f,'value',{get:fd.get,set(v){fd.set.call(f,Math.min(v,f.hi));}});
Object.defineProperty(a,'value',{get:ad.get,set(v){ad.set.call(a,v);if(f.value>f.hi)f.value=f.hi;}});
const elbow=mode(0,140),h={m:[f,a,w,elbow],a:{now:[0,0]}},pelvisHandle={},footLocks=[];
function applyPose(){if(ikProbe)probes++;else commits++;const r=Math.PI/180,u=f.value*r,v=a.value*r,z=(f.value+elbow.value)*r;h.a.now=[Math.cos(u)*50+Math.cos(z)*30+Math.sin(v)*20,Math.sin(u)*50+Math.sin(z)*30+Math.sin(w.value*r)*10];}
const ikView=()=>null,projectIK=p=>p.slice(),syncJoint=()=>{};
`+solver+`
return {run(target){mp28SolveIK({h,x:target[0],y:target[1]});return {angles:h.m.map(m=>m.value),position:h.a.now.slice(),accepted:mp76IkStats.accepted,rejected:mp76IkStats.rejected,trials:mp76IkStats.trials};},stats:()=>({probes,commits,...mp77Stats})};`);
const old=make(false),fast=make(true);
let checks=0;
for(let i=0;i<200;i++){
 const goal=[Math.sin(i*.27)*140,Math.cos(i*.19)*100];
 assert.deepEqual(fast.run(goal),old.run(goal),'reuse changes solve result at '+i);checks++;
}
const a=old.stats(),b=fast.stats();
assert.equal(a.probes-b.probes,b.baseProbesSaved);assert(b.baseProbesSaved>0);assert.equal(a.commits,b.commits);assert.equal(b.planBuilds,1);assert.equal(b.planHits,199);
console.log('MP77 IK equivalence:',checks,'target sequences;',a.probes,'->',b.probes,'kinematic probes; exact final angles, projected points and trial counts (synthetic)');
