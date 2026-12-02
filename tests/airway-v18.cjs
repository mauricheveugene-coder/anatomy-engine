const assert=require('node:assert/strict'),fs=require('node:fs'),A=require('../organ-engine.js');
const raw=JSON.parse(Array.from({length:16},(_,i)=>fs.readFileSync('airway-v13/pack-'+i+'.txt','utf8')).join(''));
const source=A.prepareV13(raw),g=A.registerLowerAirway(A.addCarinalCartilage(A.addPrimaryBronchialWalls(source)));
const p=g.parts.find(p=>p.role==='carinal-cartilage'),e=new Map();
for(let i=p.offset;i<p.offset+p.count;i+=3){const t=Array.from(g.idx.slice(i,i+3));assert(t.every(x=>x<g.nv-p.base));for(let j=0;j<3;j++){const a=t[j],b=t[(j+1)%3],k=Math.min(a,b)+':'+Math.max(a,b),v=e.get(k)||[0,0];v[0]++;v[1]+=a<b?1:-1;e.set(k,v);}}
assert([...e.values()].every(v=>v[0]===2&&v[1]===0));
const T=(o,a)=>({o,axes:[[1,0,0],[0,Math.cos(a),Math.sin(a)],[0,-Math.sin(a),Math.cos(a)]]}),lower=T([0,-105,1279.6],0),world=new Float32Array(g.rest.length);
let tested=0,contacts=0,maxResidual=0;
for(const a of [-45,-30,-15,0,15,30,45])for(const lift of [0,.5,1]){const U=T([0,-102+a*.12,1387.2+lift*8],a*Math.PI/180);A.poseV13(g,world,[U,lower],{lift,closure:lift});const query=(x,y,z)=>Math.abs(x)<18&&z>1330&&z<1420?Math.max(0,y+92-.5):0,d=A.applyAirwayClearance(g,world,lower,query,0);assert(world.every(Number.isFinite));assert(d.maxResidualMm<.002);for(let i=3;i<world.length;i+=6)assert(Math.abs(Math.hypot(world[i],world[i+1],world[i+2])-1)<.0002);tested++;contacts+=d.penetrating;maxResidual=Math.max(maxResidual,d.maxResidualMm);}
assert(contacts>0);console.log('AIRWAY_V18',JSON.stringify({tested,contacts,maxResidual,carinal:g.carinalCartilage,closedTopology:true}));