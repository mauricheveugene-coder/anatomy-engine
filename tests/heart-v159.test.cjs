'use strict';
const assert=require('node:assert/strict'),T=require('../thoracic-v70.js');
const L={heart:[19,-120,1200]},old=T.legacyHeart(L,0),m=T.heartDetailed(L,0);
assert(m.exteriorOnly);assert.equal(m.structures.length,33);assert(m.vertices.length<20000);
assert(m.tri.every(i=>i<m.vertices.length));assert(m.vertices.every(p=>p.every(Number.isFinite)));assert(m.normals.every(p=>p.every(Number.isFinite)));
assert(m.body.volume>old.volume);assert(m.body.volume<old.volume*2.6);
let total=0;for(const r of m.ranges){assert.equal(r.first,total);total+=r.count;assert(r.count%3===0);}assert.equal(total,m.tri.length);
const owner=new Int16Array(m.vertices.length);for(let n=0;n<m.structures.length;n++){const s=m.structures[n];owner.fill(n,s.first,s.first+s.vertices);assert(s.exteriorOnly);if(n){assert.equal(s.vertices,(s.segments+1)*s.sides+2);assert.equal(s.triangles,2*s.segments*s.sides+2*s.sides);}}
const edges=new Map(),euler=m.structures.map(()=>0),faces=m.structures.map(()=>0);let minimumArea=Infinity;
for(let i=0;i<m.tri.length;i+=3){const a=m.tri[i],b=m.tri[i+1],c=m.tri[i+2],n=owner[a];assert.equal(owner[b],n);assert.equal(owner[c],n);faces[n]++;const u=m.vertices[b].map((x,k)=>x-m.vertices[a][k]),v=m.vertices[c].map((x,k)=>x-m.vertices[a][k]);const area=.5*Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]);assert(area>1e-9);minimumArea=Math.min(minimumArea,area);for(const [x,y] of [[a,b],[b,c],[c,a]]){const key=Math.min(x,y)+':'+Math.max(x,y);const e=edges.get(key)||{count:0,winding:0,n};e.count++;e.winding+=x<y?1:-1;edges.set(key,e);}}
for(const e of edges.values()){assert.equal(e.count,2,'open edge');assert.equal(e.winding,0,'inconsistent winding');euler[e.n]++;}
for(let n=0;n<m.structures.length;n++){const s=m.structures[n];assert.equal(faces[n],s.triangles);assert.equal(s.vertices-euler[n]+faces[n],2,'each surface must be genus zero, no through hole');}
for(const p of m.vertices.filter(p=>p[2]>L.heart[2]+54))assert.deepEqual(T.cardiacDeform(p,L,0,1),p);
const b=T.heartDetailed(L,1);assert.deepEqual(b.tri,m.tri);for(let i=0;i<m.vertices.length;i++){assert(Math.abs(m.vertices[i][0]-b.vertices[i][0])<1e-8);assert(Math.abs(m.vertices[i][1]-b.vertices[i][1])<1e-8);assert(Math.abs(m.vertices[i][2]-b.vertices[i][2]-2)<1e-8);}
console.log('HEART_V159 '+JSON.stringify({vertices:m.vertices.length,triangles:m.tri.length/3,structures:m.structures.length,groups:m.ranges.length,exteriorOnly:true,openEdges:0,throughHoles:0,minimumArea,bodyMl:m.body.volume/1000,legacyMl:old.volume/1000,bufferBytes:m.vertices.length*24+m.tri.byteLength}));
