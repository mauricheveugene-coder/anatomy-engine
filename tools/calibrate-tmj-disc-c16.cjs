// Fit volume-preserving TMJ disc motion to calibrated jaw poses and sampled bone SDF.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),Jaw=require('../jaw-kinematics.js');
const {meshes}=JSON.parse(fs.readFileSync('articular-c16-shells/joint-discs.json','utf8'));
const {sdfSample}=vm.runInNewContext(fs.readFileSync('colliders.js','utf8')+'\n;({sdfSample})');
const manifest=JSON.parse(fs.readFileSync('sdf-regions/manifest.json','utf8')),fields=new Map();
for(const k of ['cranial','mandible'])for(const [id,o,n,b64,step=2,quant=.125] of JSON.parse(fs.readFileSync('sdf-regions/'+manifest.regions[k].file,'utf8'))){if(![94,188,102].includes(id))continue;const bytes=Buffer.from(b64,'base64'),d=new Int16Array(bytes.length/2);for(let i=0;i<d.length;i++)d[i]=bytes.readInt16LE(i*2);fields.set(id,{o,n,d,step,quant});}
assert.equal(fields.size,3);
const sub=(a,b)=>a.map((v,k)=>v-b[k]),add=(a,b)=>a.map((v,k)=>v+b[k]),dot=(a,b)=>a.reduce((s,v,k)=>s+v*b[k],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const pivot=Jaw.data.pivot,axis=Jaw.data.axis;
function rot(p,o,t){const r=sub(p,o),c=Math.cos(t),s=Math.sin(t),n=cross(axis,r),d=dot(axis,r);return o.map((x,k)=>x+r[k]*c+n[k]*s+axis[k]*d*(1-c));}
const result=[];
for(const m of meshes.filter(m=>m.joint==='temporomandibular')){
 const verts=Array.from({length:m.v.length/3},(_,i)=>m.v.slice(i*3,i*3+3)),centroid=[0,1,2].map(k=>verts.reduce((s,p)=>s+p[k],0)/verts.length),samples=verts.concat(Array.from({length:m.tri.length/3},(_,i)=>[0,1,2].map(k=>(verts[m.tri[i*3]][k]+verts[m.tri[i*3+1]][k]+verts[m.tri[i*3+2]][k])/3)));
 function score(q,d,t,pts){let max=0,sum=0;for(const p of pts){const v=add(rot(p,centroid,t),d),lo=rot(sub(v,q.shift),pivot,-q.angle*Math.PI/180),a=Math.max(0,-sdfSample(fields.get(m.other),...v),-sdfSample(fields.get(102),...lo));max=Math.max(max,a);sum+=a*a;}return {max,rms:Math.sqrt(sum/pts.length)};}
 const base=score(Jaw.pose(0),[0,0,0],0,samples),path=[{angle:0,shift:[0,0,0],pitch:0,...base}];
 for(let angle=1;angle<=30;angle++){
  const q=Jaw.pose(angle),last=path.at(-1),moving=add(rot(centroid,pivot,angle*Math.PI/180),q.shift),delta=sub(moving,centroid),target=delta.map(x=>.85*x),pitch=angle*.35;
  let best=null;
  function trial(d,p){const a=score(q,d,p*Math.PI/180,verts),motion=sub(d,last.shift),bias=sub(d,target);const cost=30*Math.max(0,a.max-.25)**2+5*a.rms*a.rms+.08*dot(bias,bias)+.06*dot(motion,motion)+.003*(p-pitch)**2;if(!best||cost<best.cost)best={angle,shift:d,pitch:p,cost,...a};}
  for(const f of [.55,.7,.85,1,1.15])for(const z of [-1,-.5,0,.5,1])for(const p of [angle*.15,angle*.35,angle*.55])trial([target[0],delta[1]*f,delta[2]*f+z],p);
  for(const h of [.4,.15]){const old=best;for(const y of [-h,0,h])for(const z of [-h,0,h])for(const p of [-2,0,2])trial(add(old.shift,[0,y,z]),old.pitch+p);}
  const full=score(q,best.shift,best.pitch*Math.PI/180,samples);path.push({...best,...full});
 }
 const worst=Math.max(...path.map(p=>p.max));console.log('C16_DISC_MOTION '+JSON.stringify({id:m.id,rest:base,worst,at30:path.at(-1),aboveTolerance:path.filter(p=>p.max>.3).map(p=>p.angle)}));result.push({id:m.id,center:centroid,axis,path,worst});
}
assert.equal(result.length,2);fs.writeFileSync('tmj-disc-motion.json',JSON.stringify({method:'rigid sliding disc fit; volume preserved by rigid transform; SDF sample audit',units:'mm',meshes:result}));
