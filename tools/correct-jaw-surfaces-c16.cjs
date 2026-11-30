const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),Jaw=require('../jaw-kinematics.js'),Muscle=require('../jaw-muscle-engine.js');
const {muscles}=JSON.parse(fs.readFileSync('jaw-fibre-candidates.json','utf8'));
const {sdfSample}=vm.runInNewContext(fs.readFileSync('colliders.js','utf8')+'\n;({sdfSample})');
const manifest=JSON.parse(fs.readFileSync('sdf-regions/manifest.json','utf8')),fields=new Map();
for(const k of ['cranial','mandible','hyoid'])for(const [id,o,n,b64,step=2,quant=.125] of JSON.parse(fs.readFileSync('sdf-regions/'+manifest.regions[k].file,'utf8'))){const bytes=Buffer.from(b64,'base64'),d=new Int16Array(bytes.length/2);for(let i=0;i<d.length;i++)d[i]=bytes.readInt16LE(i*2);fields.set(id,{o,n,d,step,quant});}
assert(fields.has(102)&&fields.has(47));
const sub=(a,b)=>a.map((v,k)=>v-b[k]),dot=(a,b)=>a.reduce((s,v,k)=>s+v*b[k],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function rot(p,o,axis,t){const r=sub(p,o),c=Math.cos(t),s=Math.sin(t),n=cross(axis,r),d=dot(axis,r);return o.map((x,k)=>x+r[k]*c+n[k]*s+axis[k]*d*(1-c));}


const Envelope=require('../jaw-muscle-envelope.js'),Surface=require('../jaw-muscle-surface.js'),{routes}=JSON.parse(fs.readFileSync('jaw-wrapped-fibres.json','utf8')),report=[],restMeshes=[];
const selected=process.argv[2];const active=selected?muscles.filter(m=>m.id===selected):muscles;assert(active.length=== (selected?1:12));const motionMeshes=[];
for(const m of active){
 const r=routes.find(r=>r.id===m.id);assert(r&&r.frames.length===61);
 const rest=Envelope.mesh(r.frames[0].points,m.role);let worst=0,volumeError=0,failed=0,flips=0;const failures=[],poses=[];
 for(const frame of r.frames){const q=Jaw.pose(frame.angle),mesh=Envelope.mesh(frame.points,m.role,rest.volume);
 const local=(id,p)=>id===102?rot(sub(p,q.shift),q.pivot,q.axis,-q.angle*Math.PI/180):id===47?rot(p,q.pivot,q.axis,-q.angle*.12*Math.PI/180):p;
 function query(p,t){let d=100,id=null;for(const [key,f] of fields){if(key===m.a.bone&&t*mesh.lengthMm<2||key===m.b.bone&&(1-t)*mesh.lengthMm<2)continue;const x=sdfSample(f,...local(key,p));if(x<d){d=x;id=key;}}return {d,id,gradient:id===null?null:()=>[0,1,2].map(k=>{const a=p.slice(),b=p.slice();a[k]+=.12;b[k]-=.12;return (sdfSample(fields.get(id),...local(id,a))-sdfSample(fields.get(id),...local(id,b)))/.24;})};}
 const fit=Surface.solve(mesh,rest.volume,query);
 poses.push({angle:frame.angle,positions:fit.v.map(x=>Math.round(x*10000)/10000),ratio:fit.ratio,residualMm:fit.residual,flips:fit.flips});
 if(frame.angle===0)restMeshes.push({id:m.id,role:m.role,v:fit.v,tri:mesh.tri,targetVolume:rest.volume});
 worst=Math.max(worst,fit.residual);volumeError=Math.max(volumeError,Math.abs(fit.ratio-1));flips=Math.max(flips,fit.flips);
 if(fit.residual>.3||Math.abs(fit.ratio-1)>.02||fit.flips){failed++;failures.push({angle:frame.angle,residual:fit.residual,ratio:fit.ratio,flips:fit.flips});}
 }
 const item={id:m.id,restVolumeMm3:rest.volume,worst,volumeError,flips,failedPoses:failed,failures};motionMeshes.push({id:m.id,role:m.role,tri:rest.tri,targetVolume:rest.volume,poses});report.push(item);console.log('C16_SURFACE '+JSON.stringify({...item,failures:undefined}));
}
fs.writeFileSync('jaw-surface-audit.json',JSON.stringify({method:'experimental fixed-volume SDF surface projection with topology orientation audit',report,restMeshes,motionMeshes}));
assert.equal(report.length,active.length);assert(report.every(r=>!r.failedPoses),'surface correction exceeds tolerance');
