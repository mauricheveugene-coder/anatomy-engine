// Node.js: node tests/right-kidney-v147.cjs
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..'),S=require('../surface-audit-v120.js');
const B=new Function('AnatomySurfaceAuditV120',fs.readFileSync(path.join(root,'bone-audit-v141.js'),'utf8')+'\nreturn AnatomyBoneAuditV141;')(S);
const {bones,raw,ix}=new Function(fs.readFileSync(path.join(root,'skeleton-data.js'),'utf8')+'\nreturn {bones,raw,ix};')();
const decode=s=>Uint8Array.from(Buffer.from(s,'base64')).buffer;
const packed=new Int16Array(decode(raw)),indices=new Uint16Array(decode(ix)),pose=new Float32Array(packed.length*2);
for(let i=0;i<packed.length/3;i++)for(let j=0;j<3;j++)pose[i*6+j]=packed[i*3+j]/10;
const d=require('../studio/right-kidney-v147-study.json'),src=require('../studio/organs-v145-atlas.json').parts.find(p=>p.id===d.id);
assert.equal(d.vertices.length,6199);assert.equal(d.tri.length,12394*3);assert.deepEqual(d.tri,src.tri);
const g={vertices:d.vertices.map(v=>v.map((x,k)=>x+d.origin[k])),tri:d.tri};
for(let i=0;i<g.vertices.length;i++)for(let k=0;k<3;k++)assert(Math.abs(g.vertices[i][k]-src.vertices[i][k]-d.shiftMm[k])<=.00051);
const q=S.inspect(g).quality;for(const [k,v] of Object.entries(q))if(!['vertices','triangles'].includes(k))assert.equal(v,0,k);
const r=B.run([{id:d.id,system:'V147-study',geometry:g,...S.bounds(g.vertices)}],bones,pose,indices);
assert.equal(r.bones,206);assert.equal(r.boneTriangles,312029);assert.equal(r.contacts.length,0);assert.equal(r.unresolvedPairs.length,0);
console.log('PASS V147 right kidney neutral atlas topology and full-resolution skeletal surface audit');
