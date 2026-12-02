// M39. Real GLB pre-fit coefficients from bounded shared-joint optimization. Experimental only.
// MyoSuite / BodyParts3D, CC BY 4.0; modified registration. Source: https://huggingface.co/datasets/myohub/myosuite-assets
// sourceCenters must be inverse-bind world positions in original GLB metres, targetBones current engine metadata.
const AnatomyM39Prefit=(function createPrefit(d){
 const g=new Map();for(const [ids,s,R] of d.groups)for(const id of ids)g.set(id,{s,R});
 const rows=new Map(d.rows.map(([id,bone,...shift])=>[id,{bone,shift,...g.get(id)}]));
 const allow=new Set(d.accepted);
 const xyz=p=>[1000*p[0],-1000*p[2],1000*p[1]];
 function prepare({sha256,id,positions,joints,weights,indices,sourceCenters,targetBones}){
  if(sha256!==d.sourceSha256||!allow.has(id))throw Error("Unapproved M39 source or mesh ID");
  const n=positions.length/3;if(!Number.isInteger(n)||n<3||joints.length!==n*4||weights.length!==n*4||indices.length%3)throw Error("Invalid buffers");
  const out=new Float64Array(positions.length),skin=[];
  for(let i=0;i<n;i++){
   const p=xyz(Array.from(positions.slice(i*3,i*3+3)));if(!p.every(Number.isFinite))throw Error("Invalid vertex");
   let sum=0;const local=[];
   for(let k=0;k<4;k++){
    const slot=i*4+k,w=weights[slot];if(!Number.isFinite(w)||w<0)throw Error("Invalid weight");if(!w)continue;
    const j=joints[slot],r=rows.get(j),b=r&&targetBones[r.bone],src=sourceCenters[j];if(!b||!r.R||!src||!b[2]||!b[3])throw Error("Unmapped bone");
    const a=xyz(src),t=b[2].map((x,z)=>(x+b[3][z])/2),v=p.map((x,z)=>x-a[z]),q=r.R.map((x,z)=>r.s*x.reduce((s,f,l)=>s+f*v[l],0)+t[z]+r.shift[z]);
    if(!q.every(Number.isFinite))throw Error("Invalid target coordinate");local.push({bone:r.bone,weight:w,p:q});sum+=w;
   }
   if(Math.abs(sum-1)>.02)throw Error("Invalid weight sum");
   for(const a of local){a.weight/=sum;for(let k=0;k<3;k++)out[i*3+k]+=a.weight*a.p[k];}skin.push(local);
  }
  for(const ix of indices)if(!Number.isInteger(ix)||ix<0||ix>=n)throw Error("Invalid index");
  return {id,positions:out,indices:Uint32Array.from(indices),influences:skin,status:d.status};
 }
 return Object.freeze({data:d,prepare});
})({"sourceSha256":"11303157ba7bae54a865c58966e7e0a45b0dc07dccb7ca323a1b2f4a5748068b","status":"experimental-pre-fit-not-production-approved","groups":[[[0,5,6,7,13,14,15,16,17,22,23,24,25,30,31,32,33,36,45,56,61,66,72,73,79,81,83],1.02809522,[[0.071084,0.9922792,0.1016316],[-0.9109217,0.0230645,0.4119341],[0.4064095,-0.1218604,0.9055282]]],[[1,2,3,4,8,9,10,11,12,18,19,20,21,26,27,28,29,37,44,55,60,65,71,74,78,80,82],1.02603358,[[0.0762186,-0.9922391,-0.0982463],[0.9091442,0.0286959,0.4154916],[-0.4094478,-0.1209882,0.9042756]]],[[38,48,67],0.95315265,[[0.8584072,-0.4459125,-0.2535727],[0.5024612,0.8304494,0.2405961],[0.1032945,-0.3339398,0.9369175]]],[[39,49,68],0.94968963,[[0.8616705,0.442971,0.2475897],[-0.4973238,0.8341854,0.2383353],[-0.1009601,-0.3284988,0.939093]]],[[62,84],0.92839363,[[0.9524481,-0.2982879,-0.0621842],[0.3025179,0.9501075,0.0760173],[0.0364066,-0.0912143,0.9951656]]],[[63,85],0.92891363,[[0.9475864,0.3137582,0.0602978],[-0.3178241,0.9449807,0.0774555],[-0.0326779,-0.0925598,0.9951708]]]],"rows":[[0,40,-4,-0.57689,-2.85161],[1,29,-2.28265,4,-4],[2,32,0.3277,4,-4],[3,33,-0.15099,4,-4],[4,30,4,-0.59705,-2.55892],[5,39,2.47529,4,-4],[6,42,-0.1932,4,-4],[7,43,0.27528,4,-4],[8,61,-2.28275,-2.04969,-0.92825],[9,63,-0.38988,-0.16518,4],[10,65,0.36583,0.024,0.69237],[11,67,-0.54541,-0.37164,-4],[12,69,1.60135,-1.56821,-1.16866],[13,155,2.78206,-1.80297,-1.03884],[14,157,0.90009,-0.66671,4],[15,159,0.08117,-0.37073,0.77021],[16,161,0.86646,-0.40161,-4],[17,163,-1.25567,-1.73465,-1.1078],[18,108,-3.3656,0.10917,-0.94771],[19,111,-0.25006,4,-2.61016],[20,103,-1.00668,4,-3.27906],[21,109,4,-4,-1.72857],[22,115,3.61201,-0.15606,-0.86278],[23,118,0.50742,4,-2.59326],[24,104,1.26465,4,-3.47666],[25,116,-4,-4,-1.97168],[26,125,-2.28732,-2.3195,4],[27,128,-0.39451,0.166,0.72709],[28,129,0.76894,-2.25989,-1.65363],[29,126,4,-4,0.25476],[30,134,2.65891,-3.57198,4],[31,137,0.78586,-0.09829,0.81945],[32,138,-0.39007,-2.21128,-0.78325],[33,135,-3.88005,-4,0.08307],[36,166,0.17064,3.78304,-1.86814],[37,72,0.16649,3.69647,-1.78583],[38,60,4,0.3286,-4],[39,167,-4,0.44976,-4],[44,76,-0.85848,3.95605,-2.33388],[45,171,1.11901,3.91759,-2.28355],[48,77,-4,4,-4],[49,172,4,4,-4],[55,82,4,4,1.00749],[56,177,-4,4,1.0726],[60,89,4,4,-4],[61,184,-4,4,-4],[62,90,2.26985,-4,-4],[63,154,-0.72046,-4,-4],[65,91,1.44437,4,-1.46328],[66,185,-0.93249,4,-1.48741],[67,92,-4,4,4],[68,186,4,4,4],[71,34,1.5042,-4,4],[72,44,-1.40949,-4,4],[73,139,1.82751,-4,3.37386],[74,130,-1.56987,-4,3.66017],[78,96,-1.97764,1.7059,-4],[79,190,2.52052,2.01444,-4],[80,97,-1.77502,2.94825,-0.68596],[81,191,2.13058,2.91217,-0.63497],[82,98,0,0,0],[83,192,0,0,0],[84,99,1.19895,-4,4],[85,193,-0.09352,-4,4]],"accepted":["FJ1466M","FJ1466","FJ1467M","FJ1467","FJ1470M","FJ1470","FJ1474M","FJ1483M","FJ1488M","FJ1490M","FJ1517M","FJ1492M","FJ1494M","FJ1495M","FJ1499M","FJ1469M","FJ1498M","FJ1500M","FJ1501M","FJ1504M","FJ1506M","FJ1507M","FJ1508M","FJ1479","FJ1480","FJ1481M","FJ1481","FJ1482M","FJ1482","FJ1483","FJ1486","FJ1487","FJ1488","FJ1490","FJ1517","FJ1492","FJ1494","FJ1495","FJ1499","FJ1469","FJ1498","FJ1500","FJ1501","FJ1504","FJ1506","FJ1507","FJ1508","FJ1509M","FJ1509","FJ1510M","FJ1510","FJ1511M","FJ1511","FJ1512M","FJ1512","FJ1513M","FJ1513","FJ1514M","FJ1514","FJ1515M","FJ1515","FJ1518M","FJ1518"],"audit":{"sourceMeshes":416,"candidateBefore":51,"candidateAfter":63,"edgeRejected":49,"legReview":6,"regionalRequired":298,"maxCorrectionMm":6.928203230275503,"warning":"Rounded target centers, static edge tests only; actual bone surfaces, tendon attachments and joint movement unverified. Do not enable by default."}});
if(typeof module!=='undefined')module.exports=AnatomyM39Prefit;
