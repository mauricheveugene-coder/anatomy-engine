const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {bones}=vm.runInNewContext(fs.readFileSync('skeleton-data.js','utf8')+'\n;({bones})',{atob:s=>Buffer.from(s,'base64').toString('binary')});
const {sdfSample}=vm.runInNewContext(fs.readFileSync('colliders.js','utf8')+'\n;({sdfSample})');
const manifest=JSON.parse(fs.readFileSync('sdf-regions/manifest.json','utf8')),fields=new Map();
for(const [id,o,n,b64,step=2,quant=.125] of JSON.parse(fs.readFileSync('sdf-regions/'+manifest.regions.cranial.file,'utf8'))){const bytes=Buffer.from(b64,'base64'),d=new Int16Array(bytes.length/2);for(let i=0;i<d.length;i++)d[i]=bytes.readInt16LE(i*2);fields.set(id,{o,n,d,step,quant});}
const sources=JSON.parse(fs.readFileSync('auricle-source/manifest.json','utf8')).meshes;
const out=[];
for(const m of sources){
 const raw=[],faces=[];for(const line of fs.readFileSync('auricle-source/'+m.id+'.obj','utf8').split(/\r?\n/)){const q=line.trim().split(/\s+/);if(q[0]==='v')raw.push(q.slice(1,4).map(Number));if(q[0]==='f'){const ids=q.slice(1).map(s=>Number(s.split('/')[0])-1);for(let i=1;i<ids.length-1;i++)faces.push([ids[0],ids[i],ids[i+1]]);}}
 assert.equal(raw.length,m.vertices);assert(raw.flat().every(Number.isFinite)&&faces.flat().every(i=>i>=0&&i<raw.length));
 const center=m.bounds.map(([a,b])=>(a+b)/2),side=center[0]>0?'left':'right',parent=side==='left'?94:188;
 assert(Math.abs(center[0])>45&&Math.abs(center[0])<130&&center[1]>-150&&center[1]<40&&center[2]>1420&&center[2]<1600,JSON.stringify({id:m.id,center}));
 const map=new Map(),v=[],remap=[];for(const p of raw){const key=p.map(x=>Math.round(x*10000)).join(',');if(!map.has(key)){map.set(key,v.length/3);v.push(...p);}remap.push(map.get(key));}
 const tri=[];for(const f of faces){const t=f.map(i=>remap[i]);if(new Set(t).size===3)tri.push(...t);}
 const edges=new Map();for(let i=0;i<tri.length;i+=3)for(let k=0;k<3;k++){const a=tri[i+k],b=tri[i+(k+1)%3],key=Math.min(a,b)+':'+Math.max(a,b),e=edges.get(key)||[0,0];e[0]++;e[1]+=a<b?1:-1;edges.set(key,e);}
 const topology={openEdges:[...edges.values()].filter(e=>e[0]===1).length,nonManifoldEdges:[...edges.values()].filter(e=>e[0]>2).length,inconsistentEdges:[...edges.values()].filter(e=>e[0]===2&&e[1]!==0).length};
 const pts=Array.from({length:v.length/3},(_,i)=>v.slice(i*3,i*3+3));for(let i=0;i<tri.length;i+=3)pts.push([0,1,2].map(k=>(v[tri[i]*3+k]+v[tri[i+1]*3+k]+v[tri[i+2]*3+k])/3));
 const contacts=[];for(const id of [94,188,87,182,100,194]){const field=fields.get(id);assert(field,id);let min=Infinity,penetrating=0;for(const p of pts){const d=sdfSample(field,...p);min=Math.min(min,d);if(d<-.3)penetrating++;}contacts.push({id,minMm:min,penetrating});}
 const result={id:m.id,names:m.names,side,parent,v,tri,topology,contacts,bounds:m.bounds};
 console.log('C18_MESH '+JSON.stringify({...result,v:undefined,tri:undefined,vertices:v.length/3,faces:tri.length/3}));
 out.push(result);
}
fs.writeFileSync('auricle-audit.json',JSON.stringify({meshes:out}));assert.equal(out.length,2,'Expected two separate auricular cartilage meshes; review source inventory if different');assert.equal(new Set(out.map(m=>m.side)).size,2);assert(out.every(m=>!m.topology.openEdges&&!m.topology.nonManifoldEdges&&!m.topology.inconsistentEdges),'Source topology needs correction');assert(out.every(m=>m.contacts.every(c=>c.minMm>=-.3)),'Source bone contacts need correction');
fs.writeFileSync('auricle-data.json',JSON.stringify({units:'mm',source:'BodyParts3D CC BY 4.0',method:'coincident vertex welding; rigid skull attachment',meshes:out}));fs.writeFileSync('ATTRIBUTION-C18.txt',fs.readFileSync('auricle-source/ATTRIBUTION.txt','utf8')+'Modified: indexed surface conversion, coincident vertex welding and skull-frame rendering. No claim of elastic ear mechanics.\n');
