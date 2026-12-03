const assert=require('node:assert/strict'),fs=require('node:fs');
const source=fs.readFileSync('engine.js','utf8');
const a=source.indexOf('const t=m.tri,out=entry.packed'),b=source.indexOf('if(profile)profile.packingMs',a);
assert(a>=0&&b>a);const snippet=source.slice(a,b).trim();
assert(snippet.includes('const snx=nx/l,sny=ny/l,snz=nz/l;'));
const original=snippet.replace('const snx=nx/l,sny=ny/l,snz=nz/l;','').replace('out[o++]=snx;out[o++]=sny;out[o++]=snz;','out[o++]=nx/l;out[o++]=ny/l;out[o++]=nz/l;');
const build=src=>new Function('m','entry','w',src+'\nreturn entry.packed;');
const current=build(snippet),reference=build(original);
let seed=12345678,checks=0;const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
for(let k=0;k<200;k++){const w=Float32Array.from({length:300},()=>Math.fround((rand()-.5)*1000)),tri=Uint16Array.from({length:180},()=>Math.floor(rand()*100));if(k%2===0)tri[2]=tri[1];const x=current({tri},{},w),y=reference({tri},{},w);assert.equal(x.length,y.length);for(let j=0;j<x.length;j++){assert(Object.is(x[j],y[j]));checks++;}}
console.log('MP87 cartilage normal packing: '+checks+' exact Float32 component comparisons across 200 cases');
