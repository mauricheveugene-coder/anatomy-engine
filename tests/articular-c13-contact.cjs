const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),A=require('../articular-engine.js'),C=require('../articular-contact.js');
const {sdfSample}=vm.runInNewContext(fs.readFileSync('colliders.js','utf8')+'\n;({sdfSample})');
const {meshes}=JSON.parse(fs.readFileSync('articular-c13-shells/articular-data.json','utf8'));assert.equal(meshes.length,268);
const manifest=JSON.parse(fs.readFileSync('sdf-regions/manifest.json','utf8')),fields=new Map();
for(const key of ['handLeft','handRight','footLeft','footRight']){const region=manifest.regions[key];assert(region,key);const rows=JSON.parse(fs.readFileSync('sdf-regions/'+region.file,'utf8'));assert.equal(rows.length,region.ids.length);for(const [id,o,n,b64,step=manifest.stepMm,quant=manifest.quantizationMm] of rows){const bytes=Buffer.from(b64,'base64'),d=new Int16Array(bytes.length/2);for(let i=0;i<d.length;i++)d[i]=bytes.readInt16LE(i*2);assert.equal(d.length,n.reduce((a,b)=>a*b,1));fields.set(id,{o,n,d,step,quant});}}
assert.equal(fields.size,106);
let residualMax=0,penetrating=0,contacts=0;for(const m of meshes){assert(m.opponents.every(id=>fields.has(id)),m.id+' missing opposing field');const s=A.create(m),c=C.create(s);
const sample=(id,p)=>{const f=fields.get(id);if(!f)return null;if(p.some((v,i)=>v<f.o[i]||v>f.o[i]+(f.n[i]-1)*f.step))return 100;return sdfSample(f,...p);};
let q;for(let i=0;i<30;i++)q=C.update(c,{toWorld:(id,p)=>p,sample,dt:.05});assert(q.complete&&Number.isFinite(q.residualMm)&&s.pos.every(Number.isFinite),m.id);assert(s.strain.every(x=>x>=0&&x<=.220001));for(let i=0;i<m.baseVertexCount*3;i++)assert(Math.abs(s.pos[i]-m.v[i])<.001);assert(A.volume(s)>0,m.id+' positive deformed volume');residualMax=Math.max(residualMax,q.residualMm);penetrating+=q.penetrating;contacts+=q.contacts;
console.log(JSON.stringify({id:m.id,residualMm:q.residualMm,contacts:q.contacts,penetrating:q.penetrating}));}
console.log(JSON.stringify({checked:meshes.length,residualMaxMm:residualMax,penetrating,contacts,scope:'native rest pose; residual intersections reported, not certified absent'}));
