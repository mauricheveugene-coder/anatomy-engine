const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {bones}=vm.runInNewContext(fs.readFileSync('skeleton-data.js','utf8')+'\n;({bones})',{atob:s=>Buffer.from(s,'base64').toString('binary')});
const {sdfSample}=vm.runInNewContext(fs.readFileSync('colliders.js','utf8')+'\n;({sdfSample})');
const manifest=JSON.parse(fs.readFileSync('sdf-regions/manifest.json','utf8')),fields=new Map();
for(const [id,o,n,b64,step=2,quant=.125] of JSON.parse(fs.readFileSync('sdf-regions/'+manifest.regions.cranial.file,'utf8'))){const bytes=Buffer.from(b64,'base64'),d=new Int16Array(bytes.length/2);for(let i=0;i<d.length;i++)d[i]=bytes.readInt16LE(i*2);fields.set(id,{o,n,d,step,quant});}
const sources=JSON.parse(fs.readFileSync('nasal-source/manifest.json','utf8')).meshes;
const targets=bones.map((b,id)=>({name:b[0],id,bounds:b.slice(2,4)})).filter(b=>/nasal bone|maxilla|vomer|ethmoid/i.test(b.name));assert(targets.length>=5);
const result=[];
for(const m of sources){
 const v=[],tri=[];for(const line of fs.readFileSync('nasal-source/'+m.id+'.obj','utf8').split(/\r?\n/)){const q=line.trim().split(/\s+/);if(q[0]==='v')v.push(q.slice(1,4).map(Number));if(q[0]==='f'){const ids=q.slice(1).map(s=>Number(s.split('/')[0])-1);for(let i=1;i<ids.length-1;i++)tri.push([ids[0],ids[i],ids[i+1]]);}}
 assert.equal(v.length,m.vertices);assert(v.flat().every(Number.isFinite)&&tri.flat().every(i=>i>=0&&i<v.length));
 const edges=new Map();for(const t of tri)for(let k=0;k<3;k++){const a=t[k],b=t[(k+1)%3],key=Math.min(a,b)+':'+Math.max(a,b);edges.set(key,(edges.get(key)||0)+1);}
 const contacts=[];const pts=v.concat(tri.map(t=>[0,1,2].map(k=>t.reduce((s,j)=>s+v[j][k],0)/3)));
 for(const b of targets){const f=fields.get(b.id);if(!f)continue;let min=Infinity,penetration=0;for(const p of pts){const d=sdfSample(f,...p);min=Math.min(min,d);if(d<-.3)penetration++;}contacts.push({bone:b.id,name:b.name,minMm:min,penetratingSamples:penetration});}
 const box=m.bounds,center=box.map(([a,b])=>(a+b)/2);const registered=Math.abs(center[0])<40&&center[1]<-110&&center[1]>-220&&center[2]>1430&&center[2]<1610;
 const sub=(a,b)=>a.map((x,k)=>x-b[k]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a.reduce((s,x,k)=>s+x*b[k],0);
 const volume=Math.abs(tri.reduce((sum,t)=>sum+dot(sub(v[t[0]],center),cross(sub(v[t[1]],center),sub(v[t[2]],center)))/6,0));
 result.push({id:m.id,names:m.names,v:v.flat(),tri:tri.flat(),bounds:box,registered,openEdges:[...edges.values()].filter(x=>x===1).length,nonManifoldEdges:[...edges.values()].filter(x=>x>2).length,volumeMm3:volume,contacts});
 console.log('C17_MESH '+JSON.stringify({...result.at(-1),v:undefined,tri:undefined}));
}
fs.writeFileSync('nasal-source/audit.json',JSON.stringify({targets,meshes:result}));
assert(result.every(m=>m.registered),'Source coordinate alignment requires review');
