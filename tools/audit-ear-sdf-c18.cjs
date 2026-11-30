const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {bones}=vm.runInNewContext(fs.readFileSync('skeleton-data.js','utf8')+'\n;({bones})',{atob:s=>Buffer.from(s,'base64').toString('binary')});
const {sdfSample}=vm.runInNewContext(fs.readFileSync('colliders.js','utf8')+'\n;({sdfSample})');
const jaw=require('../jaw-kinematics.js'),manifest=JSON.parse(fs.readFileSync('sdf-regions/manifest.json','utf8')),fields=new Map();
for(const name of ['cranial','mandible','ossicles','hyoid']){const region=manifest.regions[name];assert(region,name);for(const [id,o,n,b64,step=2,quant=.125] of JSON.parse(fs.readFileSync('sdf-regions/'+region.file,'utf8'))){const bytes=Buffer.from(b64,'base64'),d=new Int16Array(bytes.length/2);for(let i=0;i<d.length;i++)d[i]=bytes.readInt16LE(i*2);fields.set(id,{o,n,d,step,quant});}}
const inverse=(p,pose)=>{const a=pose.axis,t=-pose.angle*Math.PI/180,q=p.map((v,k)=>v-pose.pivot[k]-pose.shift[k]),c=Math.cos(t),s=Math.sin(t),dot=q.reduce((u,v,k)=>u+v*a[k],0),cross=[a[1]*q[2]-a[2]*q[1],a[2]*q[0]-a[0]*q[2],a[0]*q[1]-a[1]*q[0]];return q.map((v,k)=>v*c+cross[k]*s+a[k]*dot*(1-c)+pose.pivot[k]);};
const out=[];
for(const side of ['left','right']){
 const v=[],tri=[];for(const line of fs.readFileSync('ear-strict/'+side+'.obj','utf8').split(/\r?\n/)){const q=line.trim().split(/\s+/);if(q[0]==='v')v.push(q.slice(1,4).map(Number));if(q[0]==='f'){const ids=q.slice(1).map(s=>Number(s.split('/')[0])-1);assert.equal(ids.length,3);tri.push(ids);}}
 assert(v.length&&tri.length&&v.flat().every(Number.isFinite));
 // All vertices, all triangle centroids and all edge midpoints.
 const pts=v.slice(),edges=new Set();for(const t of tri){pts.push([0,1,2].map(k=>t.reduce((s,j)=>s+v[j][k],0)/3));for(let i=0;i<3;i++){const a=t[i],b=t[(i+1)%3],key=Math.min(a,b)+':'+Math.max(a,b);if(edges.has(key))continue;edges.add(key);pts.push(v[a].map((x,k)=>(x+v[b][k])/2));}}
 const measure=(id,angle=0)=>{const f=fields.get(id),pose=id===102&&angle?jaw.pose(angle):null;let min=Infinity,below=0,worst=null;for(const p of pts){const local=pose?inverse(p,pose):p,d=sdfSample(f,...local);if(d<min){min=d;worst=p;}if(d<-.3)below++;}return {id,name:bones[id][0],angle,minMm:min,penetratingSamples:below,worst,gridMm:f.step};};
 const contacts=[...fields.keys()].filter(id=>id!==102).map(id=>measure(id));
 const jawContacts=Array.from({length:61},(_,i)=>measure(102,i*.5));
 const rec={side,vertices:v.length,faces:tri.length,samples:pts.length,contacts,jawContacts};out.push(rec);
 console.log('C18_SDF '+JSON.stringify({side,vertices:v.length,faces:tri.length,samples:pts.length,contacts:contacts.filter(c=>c.minMm<5),worstJaw:jawContacts.reduce((a,b)=>a.minMm<b.minMm?a:b)}));
}
fs.writeFileSync('ear-contact-audit.json',JSON.stringify({method:'sampled engine SDF; rest skull and 61 jaw positions; no continuous collision guarantee',meshes:out},null,2));
assert(out.every(m=>[...m.contacts,...m.jawContacts].every(c=>c.minMm>=-.3)),'C18 bone intersections exceed diagnostic 0.3 mm threshold');
