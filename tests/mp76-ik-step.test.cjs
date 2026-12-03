'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const engine=fs.readFileSync(path.join(__dirname,'..','engine.js'),'utf8');
const a=engine.indexOf('function mp76TryStep('),b=engine.indexOf('const mp76IkStats=',a);
assert(a>=0&&b>a);const solve=new Function(engine.slice(a,b)+';return mp76TryStep;')();
let checks=0;const ck=(c,m)=>{assert(c,m);checks++;};
const mode=(lo,hi,initial=0)=>{let v=initial;return {lo,hi,get value(){return v},set value(x){v=Math.max(lo,Math.min(hi,x));}}};
for(let i=1;i<=200;i++){const m=mode(-180,180),goal=i*.1,error=()=>Math.abs(goal-m.value);let q=solve([m],[0],[goal*3],error(),error);ck(q.accepted&&q.trials===2&&error()<goal,'backtrack');const old=m.value;q=solve([m],[0],[20],error(),()=>Infinity);ck(!q.accepted&&m.value===old,'rollback');}
const m=mode(-1,1,1);ck(solve([m],[0],[1],1,()=>{throw Error('no movement')}).trials===0,'saturated');
const x=mode(-10,10,2);try{solve([x],[0],[3],5,()=>{throw Error('probe');});}catch{}ck(x.value===2,'exception rollback');ck(!solve([x],[0],[NaN],5,()=>0).accepted&&x.value===2,'nonfinite');
let aValue=20,fValue=90;const f={get value(){return fValue},set value(x){fValue=Math.min(x,180-aValue);}},ab={get value(){return aValue},set value(x){aValue=x;f.value=f.value;}};
const before=[f.value,ab.value];const q=solve([f,ab],[1,0],[0,100],10,()=>Infinity);ck(!q.accepted&&f.value===before[0]&&ab.value===before[1],'coupled rollback');
console.log('MP76 IK step acceptance:',checks,'assertions passed');
