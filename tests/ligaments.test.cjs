const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const A=require('../ligament-engine.js');
const s=fs.readFileSync(path.join(__dirname,'../skeleton-data.js'),'utf8'),{bones,raw}=vm.runInNewContext(s+'\n;({bones,raw})');
const bytes=Buffer.from(raw,'base64'),v=new Float32Array(bytes.length);
for(let i=0;i<bytes.length/6;i++)for(let k=0;k<3;k++)v[i*6+k]=bytes.readInt16LE(i*6+k*2)/10;
const byBone=new Map(),anchor=(id,p)=>{const a={now:p.slice(),rest:p.slice()};if(!byBone.has(id))byBone.set(id,[]);byBone.get(id).push(a);return a;};
const l=A.create(bones,v,anchor),before=A.diagnostics(l);assert.equal(l.length,8);assert.equal(new Set(before.map(x=>x.side+x.id)).size,8);assert(before.every(x=>x.restLengthMm>10&&x.registrationMm.every(d=>d<25)));
const data=A.vertices(l);assert.equal(data.length,8*260*18);assert(data.every(Number.isFinite));
for(const a of byBone.get(95))a.now[1]+=10;const after=A.diagnostics(l);assert(after.filter(x=>x.side==='left'&&x.bones[1]===95).every(x=>x.to[1]===before.find(b=>b.side===x.side&&b.id===x.id).to[1]+10));assert.deepEqual(after.filter(x=>x.side==='right'),before.filter(x=>x.side==='right'));assert(A.vertices(l).every(Number.isFinite));console.log('PASS 8 knee ligaments, actual bone vertices, topology and independent anchor motion');
