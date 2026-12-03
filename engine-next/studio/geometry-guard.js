// Shared offline geometry guard. mm coordinates. No external dependencies.
function createGeometryGuard(vertices,tri,options={}){
  const {maxVertexMoveMm=.3,maxVolumeChangeFraction=.005,pins=[]}=options;
  if(!Number.isFinite(maxVertexMoveMm)||maxVertexMoveMm<=0||!Number.isFinite(maxVolumeChangeFraction)||maxVolumeChangeFraction<0)throw Error('Invalid guard limits');
  const valid=v=>Array.isArray(v)&&v.length===vertices.length&&v.every(p=>p.length===3&&p.every(Number.isFinite));
  if(!vertices.length||!valid(vertices)||!tri.length||tri.length%3)throw Error('Invalid mesh');
  const base=vertices.map(p=>Array.from(p)),f=Array.from(tri),locked=new Set(pins);
  for(const i of locked)if(!Number.isInteger(i)||i<0||i>=base.length)throw Error('Invalid landmark index');
  const parent=Int32Array.from(base,(_,i)=>i),root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i]}return i;};
  const union=(a,b)=>{a=root(a);b=root(b);if(a!==b)parent[b]=a;};
  const edges=new Map(),used=new Uint8Array(base.length),faceSet=new Set();
  const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const normal=(v,a,b,c)=>cross(sub(v[b],v[a]),sub(v[c],v[a]));
  for(let k=0;k<f.length;k+=3){const a=f[k],b=f[k+1],c=f[k+2];if(![a,b,c].every(i=>Number.isInteger(i)&&i>=0&&i<base.length)||new Set([a,b,c]).size!==3||Math.hypot(...normal(base,a,b,c))<=1e-10)throw Error('Invalid baseline triangle');const face=[a,b,c].sort((x,y)=>x-y).join(':');if(faceSet.has(face))throw Error('Duplicate face');faceSet.add(face);union(a,b);union(a,c);used[a]=used[b]=used[c]=1;for(const [i,j] of [[a,b],[b,c],[c,a]]){const key=Math.min(i,j)+':'+Math.max(i,j),e=edges.get(key)||[0,0];e[0]++;e[1]+=i<j?1:-1;edges.set(key,e);}}
  if(used.some(v=>!v)||Array.from(edges.values()).some(([n,d])=>n!==2||d!==0))throw Error('Guard requires closed consistently oriented mesh without unused vertices');
  const groups=new Map();for(let k=0;k<f.length;k+=3){const id=root(f[k]);if(!groups.has(id))groups.set(id,[]);groups.get(id).push(k);}
  const components=Array.from(groups.values()),componentByVertex=new Int32Array(base.length);for(let i=0;i<components.length;i++)for(const k of components[i]){componentByVertex[f[k]]=componentByVertex[f[k+1]]=componentByVertex[f[k+2]]=i;}
  const volume=(v,ks)=>{const origin=v[f[ks[0]]];let vol=0;for(const k of ks)vol+=dot(sub(v[f[k]],origin),cross(sub(v[f[k+1]],origin),sub(v[f[k+2]],origin)))/6;return vol;};const volumes=v=>components.map(ks=>volume(v,ks));
  const changed=new Uint8Array(base.length),dirtyComponents=new Uint8Array(components.length),work={checks:0,facesChecked:0,facesReused:0,componentsChecked:0,componentsReused:0};
  const baselineNormals=new Float64Array(f.length),baselineAreas=new Float64Array(f.length/3);for(let k=0;k<f.length;k+=3){const n=normal(base,f[k],f[k+1],f[k+2]);baselineNormals.set(n,k);baselineAreas[k/3]=Math.hypot(...n);}
  const baselineVolumes=volumes(base);if(baselineVolumes.some(x=>!Number.isFinite(x)||Math.abs(x)<1e-12))throw Error('Invalid baseline component volume');
  function check(candidate){
    if(!valid(candidate))return {ok:false,reason:'invalid-vertices'};
    let maxMove=0;work.checks++;changed.fill(0);dirtyComponents.fill(0);
    for(let i=0;i<base.length;i++){const p=candidate[i],q=base[i];if(Object.is(p[0],q[0])&&Object.is(p[1],q[1])&&Object.is(p[2],q[2]))continue;changed[i]=1;dirtyComponents[componentByVertex[i]]=1;const d=Math.hypot(...sub(p,q));maxMove=Math.max(maxMove,d);if(locked.has(i)&&d>1e-10)return {ok:false,reason:'landmark-moved',vertex:i};}
    if(maxMove>maxVertexMoveMm+1e-10)return {ok:false,reason:'cumulative-displacement',maxMoveMm:maxMove};
    for(let k=0;k<f.length;k+=3){const a=f[k],b=f[k+1],c=f[k+2];if(!changed[a]&&!changed[b]&&!changed[c]){work.facesReused++;continue;}work.facesChecked++;const m=normal(candidate,a,b,c);if(baselineNormals[k]*m[0]+baselineNormals[k+1]*m[1]+baselineNormals[k+2]*m[2]<=0||Math.hypot(...m)<.6*baselineAreas[k/3])return {ok:false,reason:'face-orientation-or-area',face:k/3};}
    let maxVolumeChange=0;
    for(let i=0;i<components.length;i++){if(!dirtyComponents[i]){work.componentsReused++;continue;}work.componentsChecked++;const vv=volume(candidate,components[i]),d=Math.abs((vv-baselineVolumes[i])/baselineVolumes[i]);maxVolumeChange=Math.max(maxVolumeChange,d);if(!Number.isFinite(d)||Math.sign(vv)!==Math.sign(baselineVolumes[i])||d>maxVolumeChangeFraction+1e-10)return {ok:false,reason:'component-volume',component:i,volumeChangeFraction:d};}
    return {ok:true,maxMoveMm:maxMove,maxVolumeChangeFraction:maxVolumeChange,components:components.length,selfIntersectionsVerified:false};
  }
  return {check,components:components.length,workStats:()=>({...work})};
}
function createSculptSession(fit,vertices,tri,options={}){
  const guard=createGeometryGuard(vertices,tri,options),faces=Array.from(tri),locked=new Set(options.pins||[]),pins=vertices.map((_,i)=>locked.has(i));
  let current=vertices.map(p=>Array.from(p));
  return {get vertices(){return current.map(p=>p.slice());},step(maxMove=.1){const result=fit.step(current.map(p=>p.slice()),faces.slice(),{maxMove,pins:pins.slice(),acceptCandidate:v=>guard.check(v).ok});if(!result.ok)return {ok:false,reason:'surface-fit-rejected'};const report=guard.check(result.vertices);if(!report.ok)return report;current=result.vertices.map(p=>Array.from(p));return {...report,fitBefore:result.before.symmetricRms,fitAfter:result.after.symmetricRms,after:result.after};}};
}
function runSculptBatch(jobs,{maxSteps=5,maxMove=.1,minImprovement=1e-6}={}){
 if(!Array.isArray(jobs)||!Number.isInteger(maxSteps)||maxSteps<1||maxSteps>100||!Number.isFinite(maxMove)||maxMove<=0||maxMove>2||!Number.isFinite(minImprovement)||minImprovement<0)throw Error('Invalid batch settings');
 const seen=new Set();for(const job of jobs){if(!job||typeof job.id!=='string'||!job.id||seen.has(job.id))throw Error('Invalid or duplicate job ID');seen.add(job.id);}
 return jobs.map(job=>{try{const session=createSculptSession(job.fit,job.vertices,job.tri,job.options);const steps=[];let stop='step-limit';for(let i=0;i<maxSteps;i++){const r=session.step(maxMove);if(!r.ok){stop=r.reason;break;}const {after,...summary}=r;steps.push(summary);if(r.fitBefore-r.fitAfter<=minImprovement){stop='converged';break;}}return {id:job.id,vertices:session.vertices,steps,stop,selfIntersectionsVerified:false};}catch(error){return {id:job.id,steps:[],stop:'invalid-job',error:String(error.message||error),selfIntersectionsVerified:false};}});
}
if(typeof module!=='undefined'&&module.exports)module.exports={createGeometryGuard,createSculptSession,runSculptBatch};else globalThis.AnatomyGeometryGuard={createGeometryGuard,createSculptSession,runSculptBatch};
