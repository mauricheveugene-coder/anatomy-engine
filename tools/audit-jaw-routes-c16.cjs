const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),Jaw=require('../jaw-kinematics.js'),Muscle=require('../jaw-muscle-engine.js');
const {muscles}=JSON.parse(fs.readFileSync('jaw-fibre-candidates.json','utf8'));
const {sdfSample}=vm.runInNewContext(fs.readFileSync('colliders.js','utf8')+'\n;({sdfSample})');
const manifest=JSON.parse(fs.readFileSync('sdf-regions/manifest.json','utf8')),fields=new Map();
for(const k of ['cranial','mandible','hyoid'])for(const [id,o,n,b64,step=2,quant=.125] of JSON.parse(fs.readFileSync('sdf-regions/'+manifest.regions[k].file,'utf8'))){const bytes=Buffer.from(b64,'base64'),d=new Int16Array(bytes.length/2);for(let i=0;i<d.length;i++)d[i]=bytes.readInt16LE(i*2);fields.set(id,{o,n,d,step,quant});}
assert(fields.has(102)&&fields.has(47));
const sub=(a,b)=>a.map((v,k)=>v-b[k]),dot=(a,b)=>a.reduce((s,v,k)=>s+v*b[k],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function rot(p,o,axis,t){const r=sub(p,o),c=Math.cos(t),s=Math.sin(t),n=cross(axis,r),d=dot(axis,r);return o.map((x,k)=>x+r[k]*c+n[k]*s+axis[k]*d*(1-c));}
const report=[];
for(const m of muscles){let worst=0,volumeError=0,minLength=Infinity,maxLength=0,activationOpening=0,activationClosing=0;const collisions=[];
 for(let angle=0;angle<=30;angle+=.5){const q=Jaw.pose(angle),x=Muscle.step(m,angle,30,.1,.06,.7),y=Muscle.step(m,angle,-30,.1,.06,.7);assert(x.activation>=0&&x.activation<=1);volumeError=Math.max(volumeError,Math.abs(x.relativeVolume-1));minLength=Math.min(minLength,x.lengthMm);maxLength=Math.max(maxLength,x.lengthMm);activationOpening=x.activation;activationClosing=y.activation;let depth=0,hit=null;
  const n=Math.max(2,Math.ceil(x.lengthMm/.5));for(let j=1;j<n;j++){const t=j/n,p=x.origin.map((v,k)=>v+(x.insertion[k]-v)*t);for(const [id,f] of fields){if((id===m.a.bone&&j*.5<2)||(id===m.b.bone&&(n-j)*.5<2))continue;const local=id===102?rot(sub(p,q.shift),q.pivot,q.axis,-angle*Math.PI/180):id===47?rot(p,q.pivot,q.axis,-angle*.12*Math.PI/180):p;const d=-sdfSample(f,...local);if(d>depth){depth=d;hit=id;}}}
  worst=Math.max(worst,depth);if(depth>.3)collisions.push({angle,depth,bone:hit});
 }
 assert(volumeError<1e-10);if(m.action==='open')assert(activationOpening>activationClosing);if(m.action==='close')assert(activationClosing>activationOpening);
 const item={id:m.id,action:m.action,minLength,maxLength,volumeError,activationOpening,activationClosing,worst,collisionPoses:collisions.length,collisions};report.push(item);console.log('C16_MUSCLE_ROUTE '+JSON.stringify({...item,collisions:undefined}));
}
assert.equal(report.length,12);fs.writeFileSync('jaw-muscle-route-audit.json',JSON.stringify({method:'sampled centreline SDF audit; muscle radius and surface not yet tested',fields:fields.size,report}));
