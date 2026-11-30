// Calibrate a bilateral opening trajectory from existing articular geometry.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {patches}=JSON.parse(fs.readFileSync('articular-c16-candidates/patches.json','utf8'));
const {sdfSample}=vm.runInNewContext(fs.readFileSync('colliders.js','utf8')+'\n;({sdfSample})');
const manifest=JSON.parse(fs.readFileSync('sdf-regions/manifest.json','utf8')),fields=new Map();
for(const k of ['cranial','mandible'])for(const [id,o,n,b64,step=2,quant=.125] of JSON.parse(fs.readFileSync('sdf-regions/'+manifest.regions[k].file,'utf8'))){
 if(![94,188,102].includes(id))continue;
 const bytes=Buffer.from(b64,'base64'),d=new Int16Array(bytes.length/2);
 for(let i=0;i<d.length;i++)d[i]=bytes.readInt16LE(i*2);
 fields.set(id,{o,n,d,step,quant});
}
assert.equal(fields.size,3);
const sub=(a,b)=>a.map((v,k)=>v-b[k]),dot=(a,b)=>a.reduce((s,v,k)=>s+v*b[k],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const points=p=>[...new Map(p.candidates.flatMap(f=>f.v).map(v=>[v.join(','),v])).values()];
const samples=['right','left'].map((side,i)=>{
 const id=i===0?188:94,lower=points(patches.find(p=>p.joint==='temporomandibular'&&p.id===102&&p.side===side)),upper=points(patches.find(p=>p.joint==='temporomandibular'&&p.id===id));
 const zmax=Math.max(...lower.map(p=>p[2])),top=lower.filter(p=>p[2]>=zmax-6);assert(top.length>=3);
 return {id,lower,upper,center:[0,1,2].map(k=>top.reduce((s,p)=>s+p[k],0)/top.length)};
});
const pivot=samples[0].center.map((x,k)=>(x+samples[1].center[k])/2),delta=sub(samples[1].center,samples[0].center),axis=delta.map(x=>x/Math.hypot(...delta));
function rotate(p,t){const r=sub(p,pivot),c=Math.cos(t),s=Math.sin(t),n=cross(axis,r),d=dot(axis,r);return pivot.map((x,k)=>x+r[k]*c+n[k]*s+axis[k]*d*(1-c));}
function score(angle,y,z){const t=angle*Math.PI/180,shift=[0,-y,-z];let max=0,energy=0,count=0;
 const record=d=>{const p=Math.max(0,-d);max=Math.max(max,p);energy+=p*p;count++;};
 for(const a of samples){for(const p of a.lower)record(sdfSample(fields.get(a.id),...rotate(p,t).map((v,k)=>v+shift[k])));for(const p of a.upper)record(sdfSample(fields.get(102),...rotate(sub(p,shift),-t)));}
 return {max,rms:Math.sqrt(energy/count)};}
const rest=score(0,0,0),path=[{angle:0,shift:[0,0,0],...rest}];
for(let angle=2;angle<=30;angle+=2){
 const last=path.at(-1),py=-last.shift[1],pz=-last.shift[2],u=angle/30,targetY=11*u*u*(3-2*u),targetZ=5*u;let best=null;
 for(let y=py;y<=Math.min(14,py+2.5)+1e-8;y+=.5)for(let z=Math.max(0,pz-.5);z<=Math.min(14,pz+2.5)+1e-8;z+=.5){
 const a=score(angle,y,z),cost=18*Math.max(0,a.max-rest.max-.15)**2+5*a.rms*a.rms+.12*(y-targetY)**2+.1*(z-targetZ)**2;
 if(!best||cost<best.cost)best={angle,shift:[0,-y,-z],...a,cost};}
 assert(best);path.push(best);}
const midpointChecks=[];for(let i=1;i<path.length;i++){const a=path[i-1],b=path[i];midpointChecks.push({angle:(a.angle+b.angle)/2,...score((a.angle+b.angle)/2,-(a.shift[1]+b.shift[1])/2,-(a.shift[2]+b.shift[2])/2)});}
const max=Math.max(...path.map(x=>x.max),...midpointChecks.map(x=>x.max));const out={method:'bilateral condyle surface centroids and sampled bone SDF, experimental',pivot,axis,centers:samples.map(c=>c.center),path,rest,max,midpointChecks};
fs.writeFileSync('jaw-path.json',JSON.stringify(out));console.log('C16_JAW '+JSON.stringify(out));assert(path.at(-1).shift[1]<-4,'insufficient anterior travel');assert(max<=rest.max+.5,'joint residual increased '+max+' baseline '+rest.max);
