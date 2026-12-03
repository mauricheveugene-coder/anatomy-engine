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
return {run(target,context=null,initial=null){mp28SolveIK({h,x:target[0],y:target[1]},context,initial);return {angles:h.m.map(m=>m.value),position:h.a.now.slice(),accepted:mp76IkStats.accepted,rejected:mp76IkStats.rejected,trials:mp76IkStats.trials};},stats:()=>({probes,commits,...mp77Stats})};`);
const old=make(false),fast=make(true);
let checks=0;
for(let i=0;i<200;i++){
 const goal=[Math.sin(i*.27)*140,Math.cos(i*.19)*100];
 assert.deepEqual(fast.run(goal),old.run(goal),'reuse changes solve result at '+i);checks++;
}
const a=old.stats(),b=fast.stats();
assert.equal(a.probes-b.probes,b.baseProbesSaved);assert(b.baseProbesSaved>0);assert.equal(a.commits,b.commits);assert.equal(b.planBuilds,1);assert.equal(b.planHits,199);
console.log('MP77 IK equivalence:',checks,'target sequences;',a.probes,'->',b.probes,'kinematic probes; exact final angles, projected points and trial counts (synthetic)');

 // MP87: the original solver still accepts a single argument; an explicit scoped
 // context can avoid only unchanged commits, not accepted motion.
const reference=make(true),candidate=make(true),noop={eligible:0,skippedCommits:0,changedCommits:0};
let current=reference.run([55,15]);assert.deepEqual(candidate.run([55,15]),current);
for(let i=0;i<80;i++){
 const goal=i%2===0?current.position.slice():[Math.sin(i*.27)*140,Math.cos(i*.19)*100];
 const beforeRef=reference.stats(),beforeFast=candidate.stats(),skips=noop.skippedCommits;
 current=reference.run(goal);
 assert.deepEqual(candidate.run(goal,noop),current,'MP87 exact solver state '+i);
 assert.equal(reference.stats().probes-beforeRef.probes,candidate.stats().probes-beforeFast.probes);
 if(i%2===0){assert.equal(candidate.stats().commits-beforeFast.commits,0);assert.equal(noop.skippedCommits-skips,1);}
 else assert.equal(candidate.stats().commits-beforeFast.commits,1-(noop.skippedCommits-skips));
}
assert.equal(noop.eligible,80);assert(noop.changedCommits>0);assert(noop.skippedCommits>=40);
console.log('MP87 optional solver context: 80 exact sequences; '+noop.skippedCommits+' skipped commits, '+noop.changedCommits+' full commits (synthetic)');

const freshRef=make(true),freshFast=make(true),initial={initialReuses:0};
assert.deepEqual(freshFast.run([55,15]),freshRef.run([55,15]));
for(let i=0;i<200;i++){
 const goal=[Math.sin(i*.27)*140,Math.cos(i*.19)*100],a=freshRef.stats(),b=freshFast.stats();
 assert.deepEqual(freshFast.run(goal,null,initial),freshRef.run(goal),'MP87.2 initial projection exact state '+i);
 assert.equal(freshRef.stats().probes-a.probes,freshFast.stats().probes-b.probes+1);
 assert.equal(freshRef.stats().commits-a.commits,freshFast.stats().commits-b.commits);
}
assert.equal(initial.initialReuses,200);
const same=new Function(cut('function mp872SamePose(','function mp872Fresh(')+';return mp872SamePose;')();
const stamp={revision:12,inputs:[1,-0,3,null,true]};
assert(same(stamp,12,[1,-0,3,null,true]));assert(!same(null,12,stamp.inputs));assert(!same(stamp,13,stamp.inputs));assert(!same(stamp,12,[1,0,3,null,true]));assert(!same(stamp,12,[1,-0,4,null,true]));assert(!same(stamp,12,[1,-0,3,null,true,0]));
console.log('MP87.2 exact initial projection: 200/200 synthetic sequences, 200 probes saved; 6 freshness checks passed');

const live=new Function(cut('function mp872MatchLive(','function mp872Fresh(')+';return mp872MatchLive;')();
const target=new Function(cut('function mp79FrameTarget(','function mp12Fps(')+';return mp79FrameTarget;')();
let liveChecks=0;
for(let n=0;n<200;n++){
 const joints=[{m:[{value:n/7},{value:-0}]},{m:[{value:NaN}]}],shift=[n,0,-0],tail=[0,null,n/11,true,false],revision=n;
 const snap={revision,inputs:[...joints.flatMap(j=>j.m.map(m=>m.value)),...shift,...tail]};
 const check=()=>{const input=[...joints.flatMap(j=>j.m.map(m=>m.value)),...shift,...tail];assert.equal(live(snap,revision,joints,shift,...tail),same(snap,revision,input));liveChecks++;};
 check();joints[0].m[1].value=0;check();joints[0].m[1].value=-0;shift[2]=0;check();shift[2]=-0;tail[4]=true;check();tail[4]=false;check();
 assert.equal(live(snap,revision+1,joints,shift,...tail),false);
}
assert.equal(target(true,false,true,false,true),60);assert.equal(target(true,false,true,true,false),60);assert.equal(target(true,false,true,false,false),30);assert.equal(target(true,true,true,false,true),30);assert.equal(target(false,false,true,false,true),0);
console.log('MP873_LIVE_FRESHNESS '+liveChecks+' exact live-input comparisons; normal joint scenes keep 60 FPS target, explicit economy unchanged');
