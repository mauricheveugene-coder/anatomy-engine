// Original experimental articular shell geometry, derived from BodyParts3D bone meshes.
// BodyParts3D, © The Database Center for Life Science, CC BY 4.0.
const fs=require('node:fs'),assert=require('node:assert/strict');
const {patches,rejected,counts}=JSON.parse(fs.readFileSync('articular-c16-candidates/patches.json','utf8'));
assert(patches.length>0&&patches.length%2===0);
// Assign any shared source triangle to the closest opposing surface only.
const owners=new Map();for(const [i,p] of patches.entries())for(const f of p.candidates){const k=p.id+':'+f.v.map(v=>v.map(x=>Math.round(x*1000)).join(',')).sort().join('|');const a=owners.get(k);if(!a||f.gap<a.gap)owners.set(k,{i,gap:f.gap});}
for(const [i,p] of patches.entries())p.candidates=p.candidates.filter(f=>owners.get(p.id+':'+f.v.map(v=>v.map(x=>Math.round(x*1000)).join(',')).sort().join('|')).i===i);
const sub=(a,b)=>a.map((v,k)=>v-b[k]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a.reduce((s,v,k)=>s+v*b[k],0),norm=a=>Math.hypot(...a),unit=a=>a.map(v=>v/(norm(a)||1));
const key=p=>p.map(x=>Math.round(x*1000)).join(',');
const groups=new Map();
for(const patch of patches){const k=[patch.region,patch.side,patch.joint,patch.id,patch.other].join(':');if(!groups.has(k))groups.set(k,{side:patch.side,joint:patch.joint,bone:patch.id,opponents:new Set(),faces:new Map()});const g=groups.get(k);g.opponents.add(patch.other);for(const f of patch.candidates){const k=f.v.map(key).sort().join('|');const old=g.faces.get(k);if(!old||f.gap<old.gap)g.faces.set(k,f);}}
const vm=require('node:vm');const {sdfSample}=vm.runInNewContext(fs.readFileSync('colliders.js','utf8')+'\n;({sdfSample})');
const manifest=JSON.parse(fs.readFileSync('sdf-regions/manifest.json','utf8')),fields=new Map();
for(const k of ['cranial','mandible','sternum','clavicles'])for(const [id,o,n,b64,step=2,quant=.125] of JSON.parse(fs.readFileSync('sdf-regions/'+manifest.regions[k].file,'utf8'))){const bytes=Buffer.from(b64,'base64'),d=new Int16Array(bytes.length/2);for(let i=0;i<d.length;i++)d[i]=bytes.readInt16LE(i*2);fields.set(id,{o,n,d,step,quant});}
const {lowerBodyFieldData}=vm.runInNewContext(fs.readFileSync('lower-body-field-data.js','utf8')+'\n;({lowerBodyFieldData})');
for(const [id,o,n,b64,step=2,quant=.125] of lowerBodyFieldData){if(id!==0&&id!==101)continue;const bytes=Buffer.from(b64,'base64'),d=new Int16Array(bytes.length/2);for(let i=0;i<d.length;i++)d[i]=bytes.readInt16LE(i*2);fields.set(id,{o,n,d,step,quant});}
function sample(id,p){const f=fields.get(id);assert(f);return p.some((v,i)=>v<f.o[i]||v>f.o[i]+(f.n[i]-1)*f.step)?100:sdfSample(f,...p);}
const result=[];const omitted=[];
for(const [id,g] of groups){try{
 const sourceCount=g.faces.size;const distance=p=>Math.min(...[...g.opponents].map(id=>sample(id,p)));
 for(const [k,f] of g.faces){if(f.v.some(p=>distance(p)<-.15))g.faces.delete(k);}
 if(!g.faces.size){omitted.push({id,reason:'no nonconflicting attachment faces',sourceCount});continue;}
 const points=[],lookup=new Map(),faces=[],normal=[],gaps=[];
 const get=p=>{const k=key(p);if(!lookup.has(k)){lookup.set(k,points.length);points.push(p);normal.push([0,0,0]);gaps.push(Infinity);}return lookup.get(k);};
 for(const f of g.faces.values()){const a=f.v.map(get);if(new Set(a).size!==3)continue;const n=cross(sub(points[a[1]],points[a[0]]),sub(points[a[2]],points[a[0]]));if(norm(n)<1e-8)continue;faces.push(a);for(const i of a){normal[i]=normal[i].map((x,k)=>x+n[k]);gaps[i]=Math.min(gaps[i],f.gap);}}
 // Remove ambiguous edge fans and inconsistent winding locally, then separate
 // disconnected vertex fans. Never silently accept a nonmanifold shell.
 let removed=0;
 function edges(fs){const out=new Map();for(let i=0;i<fs.length;i++){const f=fs[i];for(let k=0;k<3;k++){const a=f[k],b=f[(k+1)%3],key=[Math.min(a,b),Math.max(a,b)].join(':');if(!out.has(key))out.set(key,[]);out.get(key).push([a,b,i]);}}return out;}
 for(;;){const es=edges(faces),bad=new Set();for(const e of es.values()){if(e.length>2){const pair=e.flatMap((x,i)=>e.slice(i+1).filter(y=>x[0]===y[1]&&x[1]===y[0]).map(y=>[x,y]))[0];for(const x of e)if(!pair||!pair.includes(x))bad.add(x[2]);}else if(e.length===2&&e[0][0]===e[1][0])bad.add(e[1][2]);}if(!bad.size)break;removed+=bad.size;const kept=faces.filter((_,i)=>!bad.has(i));faces.splice(0,faces.length,...kept);}
 assert(faces.length>0&&removed<=g.faces.size*.15,'excessive repair '+id+' '+removed);
 const incident=points.map(()=>[]);faces.forEach((f,i)=>f.forEach(v=>incident[v].push(i)));
 for(let v=0;v<incident.length;v++){const pending=new Set(incident[v]);let first=true;while(pending.size){const seed=pending.values().next().value,fan=[seed];pending.delete(seed);for(let i=0;i<fan.length;i++){const a=faces[fan[i]];for(const j of [...pending])if(faces[j].some(x=>x!==v&&a.includes(x))){pending.delete(j);fan.push(j);}}if(first){first=false;continue;}const clone=points.length;points.push(points[v].slice());normal.push([0,0,0]);gaps.push(gaps[v]);for(const j of fan)faces[j]=faces[j].map(x=>x===v?clone:x);}}
 for(let i=0;i<normal.length;i++)normal[i]=[0,0,0];for(const [a,b,c] of faces){const n=cross(sub(points[b],points[a]),sub(points[c],points[a]));for(const i of [a,b,c])normal[i]=normal[i].map((x,k)=>x+n[k]);}
 const edgeMap=edges(faces);assert([...edgeMap.values()].every(e=>e.length<=2),'nonmanifold source '+id);
 assert([...edgeMap.values()].every(e=>e.length!==2||(e[0][0]===e[1][1]&&e[0][1]===e[1][0])),'source winding '+id);
 console.log(JSON.stringify({id,removedFaces:removed,sourceFaces:g.faces.size}));
 const boundary=[...edgeMap.values()].filter(e=>e.length===1).map(e=>e[0].slice(0,2)),boundaryVertices=new Set(boundary.flat());
 const neighbors=points.map(()=>new Set());for(const es of edgeMap.values()){const [a,b]=es[0];neighbors[a].add(b);neighbors[b].add(a);}
 const distances=points.map((_,i)=>boundaryVertices.has(i)?0:Infinity);let frontier=[...boundaryVertices];for(let layer=1;layer<=3;layer++){const next=[];for(const i of frontier)for(const j of neighbors[i])if(distances[j]===Infinity){distances[j]=layer;next.push(j);}frontier=next;}
 const nominal={temporomandibular:.8,sternoclavicular:1.2}[g.joint];assert(Number.isFinite(nominal));
 const thickness=points.map((_,i)=>Math.min(nominal,Math.max(.15,gaps[i]*.42))*(.2+.8*Math.min(1,distances[i]/3)));
 const count=points.length,vertices=points.concat(points.map((p,i)=>{const n=unit(normal[i]);let h=thickness[i];for(let j=0;j<12;j++){if(distance(p.map((x,k)=>x+n[k]*h))>=-.2)break;h*=.5;}thickness[i]=h;return p.map((x,k)=>x+n[k]*h);}));
 const active=new Set(faces.flat());let worst=0;for(const i of active){worst=Math.max(worst,-distance(vertices[i]),-distance(vertices[i+count]));}
 assert(worst<=.5,id+' residual '+worst);
 console.log(JSON.stringify({id,sourceCount,retainedFaces:faces.length,restResidualMm:worst}));
 const tri=[];for(const [a,b,c] of faces)tri.push(c,b,a,a+count,b+count,c+count);for(const [a,b] of boundary)tri.push(a,b,b+count,a,b+count,a+count);
 const check=new Map();let volume=0;const origin=vertices[0];for(let i=0;i<tri.length;i+=3){const f=tri.slice(i,i+3);for(let k=0;k<3;k++){const a=f[k],b=f[(k+1)%3],key=[Math.min(a,b),Math.max(a,b)].join(':');const e=check.get(key)||[0,0];e[0]++;e[1]+=a<b?1:-1;check.set(key,e);}const [a,b,c]=f.map(j=>sub(vertices[j],origin));volume+=dot(a,cross(b,c))/6;}
 assert([...check.values()].every(([n,w])=>n===2&&w===0),'shell edge audit '+id);assert(volume>0&&Number.isFinite(volume),'shell volume '+id);assert(vertices.flat().every(Number.isFinite));
 result.push({id,bone:g.bone,side:g.side,joint:g.joint,opponents:[...g.opponents],v:vertices.flat(),tri,baseVertexCount:count,thickness,restVolume:volume});
 console.log(JSON.stringify({id,vertices:vertices.length,triangles:tri.length/3,volumeMm3:volume,thicknessMm:[Math.min(...thickness),Math.max(...thickness)]}));
}catch(error){omitted.push({id,reason:error.message});}}
assert.equal(result.length+omitted.length,patches.length);console.log(JSON.stringify({accepted:result.length,omitted}));
fs.mkdirSync('articular-c16-shells',{recursive:true});fs.writeFileSync('articular-c16-shells/articular-data.json',JSON.stringify({method:'experimental gap-limited normal extrusion; topology audited, not anatomical segmentation',units:'mm',meshes:result,omitted,rejected,counts}));
fs.writeFileSync('articular-c16-shells/ATTRIBUTION.txt','BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International. https://creativecommons.org/licenses/by/4.0/\nModified: contact patch extraction, shell extrusion and thickness estimation.\n');

console.log('C16_BUILD '+JSON.stringify({accepted:result.length,omitted,rejectedPairs:rejected.length}));assert(result.length>0);
