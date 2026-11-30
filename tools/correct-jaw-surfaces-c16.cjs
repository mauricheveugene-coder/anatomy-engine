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
 let previousOptions=null;const optionsLog=[];
 for(const frame of r.frames){const q=Jaw.pose(frame.angle);let mesh=Envelope.mesh(frame.points,m.role,rest.volume);
 const local=(id,p)=>id===102?rot(sub(p,q.shift),q.pivot,q.axis,-q.angle*Math.PI/180):id===47?rot(p,q.pivot,q.axis,-q.angle*.12*Math.PI/180):p;
 function query(p,t){let d=100,id=null;for(const [key,f] of fields){if(key===m.a.bone&&t*mesh.lengthMm<2||key===m.b.bone&&(1-t)*mesh.lengthMm<2)continue;const x=sdfSample(f,...local(key,p));if(x<d){d=x;id=key;}}return {d,id,gradient:id===null?null:()=>[0,1,2].map(k=>{const a=p.slice(),b=p.slice();a[k]+=.12;b[k]-=.12;return (sdfSample(fields.get(id),...local(id,a))-sdfSample(fields.get(id),...local(id,b)))/.24;})};}
 // Score full surface, including triangle centres. Candidate cross-sections
 // preserve the same target volume and the same two attachment endpoints.
 function preflight(candidate){let max=0,sum=0;const n=candidate.v.length/3,parameter=i=>i===n-2?0:i===n-1?1:(Math.floor(i/candidate.sides)+1)/(candidate.nodeCount-1);
 const check=(p,t)=>{const d=Math.max(0,-query(p,t).d);max=Math.max(max,d);sum+=d*d;};
 for(let i=0;i<n;i++)check(candidate.v.slice(3*i,3*i+3),parameter(i));
 for(let i=0;i<candidate.tri.length;i+=3){const a=candidate.tri.slice(i,i+3);check([0,1,2].map(k=>a.reduce((s,j)=>s+candidate.v[j*3+k],0)/3),a.reduce((s,j)=>s+parameter(j),0)/3);}
 return {max,score:max*max+sum/n};}
 let fit=Surface.solve(mesh,rest.volume,query),chosen={aspect:1,twist:0,smooth:0,taper:.8};
 const valid=f=>f.residual<=.3&&Math.abs(f.ratio-1)<=.02&&!f.flips;
 const rank=f=>1000*Math.max(0,f.residual-.22)**2+3000*Math.max(0,Math.abs(f.ratio-1)-.012)**2+100*f.flips;
 if(!valid(fit)){
  const candidates=[],parameters=previousOptions?[previousOptions]:[];
  for(const aspect of [.45,.65,.85,1.3,1.7])for(const twist of [0,Math.PI/4,Math.PI/2])parameters.push({aspect,twist,smooth:m.role==='temporalis'?12:4,taper:1.3});
  for(const options of parameters){const candidate=Envelope.mesh(frame.points,m.role,rest.volume,options);const q=preflight(candidate);candidates.push({candidate,options,...q});}
  candidates.sort((a,b)=>a.score-b.score);
  for(const c of candidates.slice(0,3)){const f=Surface.solve(c.candidate,rest.volume,query);if(valid(f)||rank(f)<rank(fit)){mesh=c.candidate;fit=f;chosen=c.options;}if(valid(fit))break;}
 }
 previousOptions=chosen;optionsLog.push({angle:frame.angle,...chosen});
 poses.push({angle:frame.angle,positions:fit.v.map(x=>Math.round(x*10000)/10000),ratio:fit.ratio,residualMm:fit.residual,flips:fit.flips});
 if(frame.angle===0)restMeshes.push({id:m.id,role:m.role,v:fit.v,tri:mesh.tri,targetVolume:rest.volume});
 worst=Math.max(worst,fit.residual);volumeError=Math.max(volumeError,Math.abs(fit.ratio-1));flips=Math.max(flips,fit.flips);
 if(fit.residual>.3||Math.abs(fit.ratio-1)>.02||fit.flips){failed++;failures.push({angle:frame.angle,residual:fit.residual,ratio:fit.ratio,flips:fit.flips});}
 }
 const item={id:m.id,restVolumeMm3:rest.volume,worst,volumeError,flips,failedPoses:failed,failures,optionsLog};motionMeshes.push({id:m.id,role:m.role,tri:rest.tri,targetVolume:rest.volume,poses});report.push(item);console.log('C16_SURFACE '+JSON.stringify({...item,failures:undefined,optionsLog:undefined}));
}
fs.writeFileSync('jaw-surface-audit.json',JSON.stringify({method:'experimental fixed-volume SDF surface projection with topology orientation audit',report,restMeshes,motionMeshes}));
assert.equal(report.length,active.length);assert(report.every(r=>!r.failedPoses),'surface correction exceeds tolerance');
