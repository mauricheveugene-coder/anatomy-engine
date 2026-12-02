// Experimental offline SDF, mm, x-fastest Int16 samples. Not a runtime field format.
function rebuildSdfPreview(mesh,F,G,{stepMm=2,quantizationMm=.125,paddingMm=4,maxSamples=100000,maxSignWork=5000000}={}){
 if(!mesh||typeof mesh.revision!=='string'||!mesh.revision||!Array.isArray(mesh.vertices)||!Array.isArray(mesh.tri)||!mesh.vertices.length||!mesh.tri.length||mesh.tri.length%3||mesh.tri.length>600000||mesh.vertices.length>300000)throw Error('Invalid mesh');
 if(![stepMm,quantizationMm,paddingMm].every(Number.isFinite)||stepMm<=0||quantizationMm<=0||paddingMm<stepMm||!Number.isSafeInteger(maxSamples)||maxSamples<1||maxSamples>1000000||!Number.isSafeInteger(maxSignWork)||maxSignWork<1||maxSignWork>20000000)throw Error('Invalid field settings');
 const v=mesh.vertices.map(p=>Array.from(p)),tri=mesh.tri.slice();
 G.createGeometryGuard(v,tri); // closed, oriented, nondegenerate; not a self-intersection proof
 const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
 for(const p of v)for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],p[k]);hi[k]=Math.max(hi[k],p[k]);}
 const origin=lo.map(x=>Math.floor((x-paddingMm)/stepMm)*stepMm),dims=hi.map((x,k)=>Math.ceil((x+paddingMm-origin[k])/stepMm)+1),count=dims.reduce((a,b)=>a*b,1);
 if(!origin.every(Number.isFinite)||!dims.every(x=>Number.isSafeInteger(x)&&x>=3)||!Number.isSafeInteger(count)||count>maxSamples)throw Error('Field work budget exceeded');
 const fit=F.createSurfaceFit(v,tri),samples=new Int16Array(count);
 const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],sub=(a,b)=>a.map((x,k)=>x-b[k]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 let inside=0,outside=0,surface=0,maxQuantizationErrorMm=0,windingSamples=0,boundsSkipped=0,signWork=0;
 for(let z=0,i=0;z<dims[2];z++)for(let y=0;y<dims[1];y++)for(let x=0;x<dims[0];x++,i++){
  const p=[origin[0]+x*stepMm,origin[1]+y*stepMm,origin[2]+z*stepMm],d=fit.nearest(p).distance;
  if(!Number.isFinite(d))throw Error('Invalid distance');
  let signed=0;
  if(d<=1e-9)surface++;
  else if(p.some((x,k)=>x<lo[k]||x>hi[k])){signed=d;outside++;boundsSkipped++;}
  else{
   if(signWork+tri.length/3>maxSignWork)throw Error('Field sign work budget exceeded');
   signWork+=tri.length/3;windingSamples++;
   let angle=0;
   for(let j=0;j<tri.length;j+=3){const a=sub(v[tri[j]],p),b=sub(v[tri[j+1]],p),c=sub(v[tri[j+2]],p),la=Math.hypot(...a),lb=Math.hypot(...b),lc=Math.hypot(...c);
    angle+=2*Math.atan2(dot(a,cross(b,c)),la*lb*lc+dot(a,b)*lc+dot(b,c)*la+dot(c,a)*lb);}
   const w=Math.abs(angle)/(4*Math.PI),n=Math.round(w);
   if(!Number.isFinite(w)||Math.abs(w-n)>1e-5||n>1)throw Object.assign(Error('Ambiguous winding'),{code:'ambiguous-winding',point:p,winding:Number.isFinite(w)?w:null,signWork,processedSamples:i+1});
   signed=n===1?-d:d;if(n===1)inside++;else outside++;
  }
  const q=Math.round(signed/quantizationMm);
  if(!Number.isSafeInteger(q)||q<-32767||q>32767)throw Error('Field quantization overflow');
  if(q===0&&signed!==0)throw Object.assign(Error('Sign lost in quantization; use finer resolution'),{code:'quantization-sign-loss',point:p,distanceMm:signed,signWork,processedSamples:i+1});
  samples[i]=q;maxQuantizationErrorMm=Math.max(maxQuantizationErrorMm,Math.abs(q*quantizationMm-signed));
 }
 return {ok:true,previewOnly:true,readyForCommit:false,sourceRevision:mesh.revision,origin,dims,stepMm,quantizationMm,samples,inside,outside,surface,windingSamples,boundsSkipped,signWork,maxQuantizationErrorMm,selfIntersectionsVerified:false};
}
// Offline per-bone refinement. Interior detection is a necessary condition, not a feature-coverage certificate.
function rebuildAdaptiveSdfPreview(mesh,F,G,{stepMm=2,minStepMm=.25,minInside=1,quantizationMm=.001,paddingMm=4,maxSamples=100000,maxSignWork=5000000}={}){
 if(![stepMm,minStepMm,quantizationMm,paddingMm].every(Number.isFinite)||minStepMm<=0||stepMm<minStepMm||stepMm/minStepMm>64||quantizationMm<=0||paddingMm<stepMm||!Number.isSafeInteger(minInside)||minInside<1||!Number.isSafeInteger(maxSamples)||maxSamples<1||maxSamples>1000000||!Number.isSafeInteger(maxSignWork)||maxSignWork<1||maxSignWork>20000000)throw Error('Invalid adaptive field settings');
 const attempts=[];let totalSamples=0,totalSignWork=0,step=stepMm;
 while(true){
  if(totalSamples>=maxSamples||totalSignWork>=maxSignWork)throw Error('Adaptive field work budget exceeded');
  const field=rebuildSdfPreview(mesh,F,G,{stepMm:step,quantizationMm,paddingMm,maxSamples:maxSamples-totalSamples,maxSignWork:maxSignWork-totalSignWork});
  totalSamples+=field.samples.length;totalSignWork+=field.signWork;
  attempts.push({stepMm:step,samples:field.samples.length,inside:field.inside,signWork:field.signWork});
  if(field.inside>=minInside)return {...field,adaptive:true,attempts,totalSamples,totalSignWork,coverageVerified:false};
  if(step===minStepMm)return {ok:false,reason:'under-resolved',previewOnly:true,readyForCommit:false,sourceRevision:mesh.revision,attempts,totalSamples,totalSignWork,coverageVerified:false};
  step=Math.max(minStepMm,step/2);
 }
}
// Offline interpolation audit: surface residuals and exact signed off-grid probes.
// A finite set of probes cannot certify topology, holes, or collision clearance.
function auditSdfInterpolation(mesh,field,F,G,{probeOffsetMm=.2,maxProbes=100000,maxSignWork=5000000,signToleranceMm=.001}={}){
 if(!mesh||!Array.isArray(mesh.vertices)||!Array.isArray(mesh.tri)||!mesh.tri.length||mesh.tri.length%3||mesh.tri.length>600000||!mesh.vertices.length||mesh.vertices.length>300000)throw Error('Invalid audit mesh');
 if(!field||field.ok!==true||field.sourceRevision!==mesh.revision||!(field.samples instanceof Int16Array)||!Array.isArray(field.origin)||field.origin.length!==3||!field.origin.every(Number.isFinite)||!Array.isArray(field.dims)||field.dims.length!==3||!field.dims.every(n=>Number.isSafeInteger(n)&&n>=2)||field.dims.reduce((a,b)=>a*b,1)!==field.samples.length||!Number.isFinite(field.stepMm)||field.stepMm<=0||!Number.isFinite(field.quantizationMm)||field.quantizationMm<=0)throw Error('Invalid audit field');
 if(!Number.isFinite(probeOffsetMm)||probeOffsetMm<=0||!Number.isFinite(signToleranceMm)||signToleranceMm<0||!Number.isSafeInteger(maxProbes)||maxProbes<1||maxProbes>1000000||!Number.isSafeInteger(maxSignWork)||maxSignWork<1||maxSignWork>20000000)throw Error('Invalid audit settings');
 const v=mesh.vertices.map(p=>Array.from(p)),tri=mesh.tri.slice(),faces=tri.length/3;
 if(v.length+6*faces>maxProbes||2*faces*faces>maxSignWork)throw Error('Audit work budget exceeded');
 G.createGeometryGuard(v,tri);
 const fit=F.createSurfaceFit(v,tri),[nx,ny,nz]=field.dims,h=field.stepMm,q=field.quantizationMm;
 const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],sub=(a,b)=>a.map((x,k)=>x-b[k]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 let probes=0,surfaceProbes=0,signedProbes=0,signMismatches=0,signWork=0,maxSurfaceErrorMm=0,maxSignedErrorMm=0,sumSquared=0,nearSurfaceProbes=0,ambiguousProbes=0,validSignedProbes=0;
 const ambiguousExamples=[];
 function sample(p){
  const u=p.map((x,k)=>(x-field.origin[k])/h);
  if(u.some((x,k)=>!Number.isFinite(x)||x<0||x>field.dims[k]-1))throw Error('Audit probe outside field');
  const i=u.map((x,k)=>Math.min(Math.floor(x),field.dims[k]-2)),t=u.map((x,k)=>x-i[k]);let d=0;
  for(let z=0;z<2;z++)for(let y=0;y<2;y++)for(let x=0;x<2;x++)d+=field.samples[(i[0]+x)+nx*((i[1]+y)+ny*(i[2]+z))]*q*(x?t[0]:1-t[0])*(y?t[1]:1-t[1])*(z?t[2]:1-t[2]);
  return d;
 }
 function exact(p,face,side){
  const d=fit.nearest(p).distance;if(!Number.isFinite(d))throw Error('Invalid audit distance');if(d<=1e-9)return 0;
  signWork+=faces;let angle=0;
  for(let j=0;j<tri.length;j+=3){const a=sub(v[tri[j]],p),b=sub(v[tri[j+1]],p),c=sub(v[tri[j+2]],p),la=Math.hypot(...a),lb=Math.hypot(...b),lc=Math.hypot(...c);
   angle+=2*Math.atan2(dot(a,cross(b,c)),la*lb*lc+dot(a,b)*lc+dot(b,c)*la+dot(c,a)*lb);}
  const w=Math.abs(angle)/(4*Math.PI),n=Math.round(w);if(!Number.isFinite(w)||Math.abs(w-n)>1e-5||n>1){ambiguousProbes++;if(ambiguousExamples.length<32)ambiguousExamples.push({face,side,point:p.slice(),winding:Number.isFinite(w)?w:null,unsignedDistanceMm:d});return null;}return n===1?-d:d;
 }
 function surface(p){const e=Math.abs(sample(p));probes++;surfaceProbes++;maxSurfaceErrorMm=Math.max(maxSurfaceErrorMm,e);}
 function signed(p,face,side){const s=sample(p),d=exact(p,face,side);probes++;signedProbes++;if(d===null)return;validSignedProbes++;const e=Math.abs(s-d);maxSignedErrorMm=Math.max(maxSignedErrorMm,e);sumSquared+=e*e;
  if(Math.abs(d)<=signToleranceMm)nearSurfaceProbes++;else if(d*s<=0)signMismatches++;
 }
 const midpoint=(a,b)=>a.map((x,k)=>(x+b[k])/2);
 for(const p of v)surface(p);
 for(let j=0;j<tri.length;j+=3){const a=v[tri[j]],b=v[tri[j+1]],c=v[tri[j+2]],center=a.map((x,k)=>(x+b[k]+c[k])/3),normal=cross(sub(b,a),sub(c,a)),length=Math.hypot(...normal);
  if(!Number.isFinite(length)||length<=0)throw Error('Invalid audit face');
  surface(center);surface(midpoint(a,b));surface(midpoint(b,c));surface(midpoint(c,a));
  for(const sign of [-1,1])signed(center.map((x,k)=>x+sign*probeOffsetMm*normal[k]/length),j/3,sign);
 }
 return {ok:ambiguousProbes===0,reason:ambiguousProbes?'ambiguous-reference':null,previewOnly:true,readyForCommit:false,coverageVerified:false,sourceRevision:mesh.revision,stepMm:h,probeOffsetMm,signToleranceMm,probes,surfaceProbes,signedProbes,validSignedProbes,ambiguousProbes,ambiguousExamples,nearSurfaceProbes,signMismatches,signWork,maxSurfaceErrorMm,maxSignedErrorMm:validSignedProbes?maxSignedErrorMm:null,rmsSignedErrorMm:validSignedProbes?Math.sqrt(sumSquared/validSignedProbes):null};
}
// Select the coarsest tested grid meeting explicit finite-probe quality limits.
function rebuildQualitySdfPreview(mesh,F,G,{stepMm=2,minStepMm=.25,quantizationMm=.001,paddingMm=2,minInside=1,maxErrorMm=.25,maxSignMismatches=0,probeOffsetMm=.2,maxSamples=100000,maxProbes=100000,maxSignWork=5000000}={}){
 if(![stepMm,minStepMm,quantizationMm,paddingMm,maxErrorMm,probeOffsetMm].every(Number.isFinite)||minStepMm<=0||stepMm<minStepMm||stepMm/minStepMm>64||quantizationMm<=0||paddingMm<Math.max(stepMm,probeOffsetMm)||probeOffsetMm<=0||maxErrorMm<0||!Number.isSafeInteger(minInside)||minInside<1||!Number.isSafeInteger(maxSignMismatches)||maxSignMismatches<0||!Number.isSafeInteger(maxSamples)||maxSamples<1||maxSamples>1000000||!Number.isSafeInteger(maxProbes)||maxProbes<1||maxProbes>1000000||!Number.isSafeInteger(maxSignWork)||maxSignWork<1||maxSignWork>20000000)throw Error('Invalid quality settings');
 const attempts=[];let totalSamples=0,totalProbes=0,totalSignWork=0,step=stepMm;
 const reject=(reason,diagnostic=null)=>({ok:false,reason,diagnostic,previewOnly:true,readyForCommit:false,coverageVerified:false,sourceRevision:mesh.revision,attempts,totalSamples,totalProbes,totalSignWork});
 while(true){
  if(totalSamples>=maxSamples||totalProbes>=maxProbes||totalSignWork>=maxSignWork)return reject('quality-budget-exhausted');
  let field;
  try{field=rebuildSdfPreview(mesh,F,G,{stepMm:step,quantizationMm,paddingMm,maxSamples:maxSamples-totalSamples,maxSignWork:maxSignWork-totalSignWork});}
  catch(e){if(e.code==='ambiguous-winding'||e.code==='quantization-sign-loss'){totalSignWork+=e.signWork;totalSamples+=e.processedSamples;return reject(e.code,{stepMm:step,point:e.point,winding:e.winding,distanceMm:e.distanceMm});}throw e;}
  totalSamples+=field.samples.length;totalSignWork+=field.signWork;
  const probes=mesh.vertices.length+2*mesh.tri.length,work=2*(mesh.tri.length/3)**2;
  if(totalProbes+probes>maxProbes||totalSignWork+work>maxSignWork)return reject('quality-budget-exhausted');
  const audit=auditSdfInterpolation(mesh,field,F,G,{probeOffsetMm,maxProbes:maxProbes-totalProbes,maxSignWork:maxSignWork-totalSignWork});
  totalProbes+=audit.probes;totalSignWork+=audit.signWork;
  attempts.push({stepMm:step,samples:field.samples.length,inside:field.inside,audit});
  if(!audit.ok)return reject('ambiguous-reference',audit);
  if(field.inside>=minInside&&audit.validSignedProbes>audit.nearSurfaceProbes&&audit.signMismatches<=maxSignMismatches&&audit.maxSurfaceErrorMm<=maxErrorMm&&audit.maxSignedErrorMm<=maxErrorMm)return {...field,qualityPassed:true,coverageVerified:false,attempts,totalSamples,totalProbes,totalSignWork};
  if(step===minStepMm)return reject('quality-not-met');
  step=Math.max(minStepMm,step/2);
 }
}
if(typeof module!=='undefined'&&module.exports)module.exports={rebuildSdfPreview,rebuildAdaptiveSdfPreview,auditSdfInterpolation,rebuildQualitySdfPreview};else globalThis.AnatomySdfPreview={rebuildSdfPreview,rebuildAdaptiveSdfPreview,auditSdfInterpolation,rebuildQualitySdfPreview};
