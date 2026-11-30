const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),Jaw=require('../jaw-kinematics.js'),Muscle=require('../jaw-muscle-engine.js');
const {muscles}=JSON.parse(fs.readFileSync('jaw-fibre-candidates.json','utf8'));
const {sdfSample}=vm.runInNewContext(fs.readFileSync('colliders.js','utf8')+'\n;({sdfSample})');
const manifest=JSON.parse(fs.readFileSync('sdf-regions/manifest.json','utf8')),fields=new Map();
for(const k of ['cranial','mandible','hyoid'])for(const [id,o,n,b64,step=2,quant=.125] of JSON.parse(fs.readFileSync('sdf-regions/'+manifest.regions[k].file,'utf8'))){const bytes=Buffer.from(b64,'base64'),d=new Int16Array(bytes.length/2);for(let i=0;i<d.length;i++)d[i]=bytes.readInt16LE(i*2);fields.set(id,{o,n,d,step,quant});}
assert(fields.has(102)&&fields.has(47));
const sub=(a,b)=>a.map((v,k)=>v-b[k]),dot=(a,b)=>a.reduce((s,v,k)=>s+v*b[k],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function rot(p,o,axis,t){const r=sub(p,o),c=Math.cos(t),s=Math.sin(t),n=cross(axis,r),d=dot(axis,r);return o.map((x,k)=>x+r[k]*c+n[k]*s+axis[k]*d*(1-c));}

const Envelope=require('../jaw-muscle-envelope.js'),{routes}=JSON.parse(fs.readFileSync('jaw-wrapped-fibres.json','utf8')),report=[],restMeshes=[];
for(const m of muscles){
 const r=routes.find(r=>r.id===m.id);assert(r&&r.frames.length===61);
 const rest=Envelope.mesh(r.frames[0].points,m.role);restMeshes.push({id:m.id,role:m.role,mesh:rest});
 let worst=0,volumeError=0,failed=0,contactBones=new Set(),maxVertices=0;
 const edges=new Map();for(let i=0;i<rest.tri.length;i+=3)for(let k=0;k<3;k++){const a=rest.tri[i+k],b=rest.tri[i+(k+1)%3],key=Math.min(a,b)+':'+Math.max(a,b),e=edges.get(key)||[0,0];e[0]++;e[1]+=a<b?1:-1;edges.set(key,e);}
 assert([...edges.values()].every(e=>e[0]===2&&e[1]===0),'closed topology '+m.id);
 for(const frame of r.frames){const q=Jaw.pose(frame.angle),mesh=Envelope.mesh(frame.points,m.role,rest.volume);maxVertices=Math.max(maxVertices,mesh.v.length/3);volumeError=Math.max(volumeError,Math.abs(mesh.volume/rest.volume-1));let max=0;
 function check(p,t){for(const [id,f] of fields){if(id===m.a.bone&&t*mesh.lengthMm<2||id===m.b.bone&&(1-t)*mesh.lengthMm<2)continue;const local=id===102?rot(sub(p,q.shift),q.pivot,q.axis,-q.angle*Math.PI/180):id===47?rot(p,q.pivot,q.axis,-q.angle*.12*Math.PI/180):p;const d=-sdfSample(f,...local);if(d>max)max=d;if(d>.3)contactBones.add(id);}}
 const count=mesh.v.length/3,parameter=i=>i===count-2?0:i===count-1?1:(Math.floor(i/mesh.sides)+1)/(mesh.nodeCount-1);
 for(let i=0;i<count;i++)check(mesh.v.slice(i*3,i*3+3),parameter(i));
 for(let i=0;i<mesh.tri.length;i+=3){const ids=mesh.tri.slice(i,i+3),p=[0,1,2].map(k=>ids.reduce((s,j)=>s+mesh.v[j*3+k],0)/3);check(p,ids.reduce((s,j)=>s+parameter(j),0)/3);}
 worst=Math.max(worst,max);if(max>.3)failed++;
 }
 const item={id:m.id,restVolumeMm3:rest.volume,maxVertices,worst,volumeError,failedPoses:failed,contactBones:[...contactBones]};report.push(item);console.log('C16_ENVELOPE '+JSON.stringify(item));
}
fs.writeFileSync('jaw-envelope-audit.json',JSON.stringify({method:'experimental anisotropic tapered tube envelope; sampled bone SDF, not anatomical segmentation',report,restMeshes}));
assert.equal(report.length,12);assert(report.every(r=>r.volumeError<.02),'volume tolerance');assert(report.every(r=>r.failedPoses===0),'surface clearance requires correction');
