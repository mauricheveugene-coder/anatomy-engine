// J1: audit joint constraints against current rig; no runtime behavior changes.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const ctx=vm.createContext({});vm.runInContext(fs.readFileSync('joint-math.js','utf8'),ctx);
const check=(expr)=>vm.runInContext(expr,ctx);
const source=fs.readFileSync('engine.js','utf8');
const match=source.match(/const joints=(\[.*?\]);const rest=/s);
assert(match,'joint inventory');
const joints=JSON.parse(match[1]);
assert.equal(joints.length,12);
const {bones}=vm.runInNewContext(fs.readFileSync('skeleton-data.js','utf8')+'\n;({bones})',{atob:s=>Buffer.from(s,'base64').toString('binary')});
for(const j of joints){assert(j.p.length===3&&j.p.every(Number.isFinite));assert(j.lo<=0&&j.hi>=0);assert(j.ids.every(i=>Number.isInteger(i)&&i>=0&&i<bones.length));assert.equal(new Set(j.ids).size,j.ids.length);}
for(let i=0;i<6;i++){const a=joints[i],b=joints[i+6];assert.equal(a.lo,b.lo);assert.equal(a.hi,b.hi);assert.equal(a.ids.length,b.ids.length);assert(Math.abs(a.p[0]+b.p[0])<1&&Math.abs(a.p[1]-b.p[1])<1&&Math.abs(a.p[2]-b.p[2])<1);}
let samples=0;for(let a=-20;a<=180;a++){const hi=check('shoulderFlexMax('+a+')');assert(Number.isFinite(hi)&&hi>=56&&hi<=180);if(a>=90)assert.equal(hi,56);for(let f=-180;f<=240;f+=5){const x=check('boundedAngle('+f+',-30,'+hi+')');assert(x>=-30&&x<=hi);samples++;}}
for(const x of ['NaN','Infinity','-Infinity'])assert.equal(check('boundedAngle('+x+',-30,180)'),0);
console.log(JSON.stringify({majorJoints:joints.length,bilateralPairs:6,shoulderConstraintSamples:samples,scope:'static rig inventory and scalar limits; no dynamic/anatomical validation'}));
