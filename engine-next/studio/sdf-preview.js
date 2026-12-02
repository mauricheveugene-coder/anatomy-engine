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
   if(!Number.isFinite(w)||Math.abs(w-n)>1e-5||n>1)throw Error('Ambiguous winding');
   signed=n===1?-d:d;if(n===1)inside++;else outside++;
  }
  const q=Math.round(signed/quantizationMm);
  if(!Number.isSafeInteger(q)||q<-32767||q>32767)throw Error('Field quantization overflow');
  if(q===0&&signed!==0)throw Error('Sign lost in quantization; use finer resolution');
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
if(typeof module!=='undefined'&&module.exports)module.exports={rebuildSdfPreview,rebuildAdaptiveSdfPreview};else globalThis.AnatomySdfPreview={rebuildSdfPreview,rebuildAdaptiveSdfPreview};
