// Bounded on-demand surface contact diagnostics; read-only geometry views.
(()=>{'use strict';
function descriptor(id,system,data,stride,indices=null,start=0,end=data.length){
 if(!Number.isInteger(stride)||stride<3||start<0||end>data.length||(end-start)%stride)throw Error('Invalid tissue layout');
 const count=(end-start)/stride,triangles=indices?indices.length/3:count/3;
 if(!Number.isInteger(triangles))throw Error('Invalid triangle count');
 const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];let valid=true;
 for(let i=start;i<end;i+=stride)for(let k=0;k<3;k++){const x=data[i+k];if(!Number.isFinite(x))valid=false;lo[k]=Math.min(lo[k],x);hi[k]=Math.max(hi[k],x);}
 return {id,system,data,stride,indices,start,end,count,triangles,lo,hi,valid};
}
const overlaps=(a,b)=>a.lo.every((x,k)=>x<=b.hi[k]+1e-7&&b.lo[k]<=a.hi[k]+1e-7);
function auditPair(a,b,api,{maxTriangles=12000,maxWork=30000}={}){
 if(!Number.isInteger(maxTriangles)||maxTriangles<1||maxTriangles>24000||!Number.isInteger(maxWork)||maxWork<0||maxWork>120000)throw Error('Invalid audit limits');
 const result={a:a.id,b:b.id,triangles:a.triangles+b.triangles,readOnly:true};
 if(!a.valid||!b.valid)return {...result,status:'invalid-geometry'};
 if(!overlaps(a,b))return {...result,status:'separate-bounds'};
 if(result.triangles>maxTriangles||a.count+b.count>maxTriangles*3)return {...result,status:'budget-exceeded'};
 function expand(d){const vertices=[];for(let i=d.start;i<d.end;i+=d.stride)vertices.push([d.data[i],d.data[i+1],d.data[i+2]]);return {id:d.id,system:d.system,lo:d.lo,hi:d.hi,geometry:{vertices,tri:d.indices||Uint32Array.from({length:d.count},(_,i)=>i)}};}
 const r=api.audit([expand(a),expand(b)],{maxWork,maxPairs:1,includeWithinSystem:true});
 return {...result,status:r.results[0]?.status||'unresolved',work:r.work,quality:r.quality,scope:'surface intersection only; intended interfaces and containment not classified'};
}
// Shared total budgets, not one full budget for every pair.
function auditMany(a,others,api,{maxPairs=4,maxTriangles=12000,maxWork=30000}={}){
 if(!Number.isInteger(maxPairs)||maxPairs<1||maxPairs>8||!Number.isInteger(maxTriangles)||maxTriangles<1||maxTriangles>24000||!Number.isInteger(maxWork)||maxWork<0||maxWork>120000)throw Error('Invalid batch limits');
 let work=0,triangles=0,checked=0;const results=[];
 for(const b of others){if(!a.valid||!b.valid){results.push({a:a.id,b:b.id,status:'invalid-geometry'});continue;}if(!overlaps(a,b)){results.push({a:a.id,b:b.id,status:'separate-bounds'});continue;}
 if(checked>=maxPairs||work>=maxWork||triangles+a.triangles+b.triangles>maxTriangles){results.push({a:a.id,b:b.id,status:'budget-exceeded'});continue;}
 const r=auditPair(a,b,api,{maxTriangles:maxTriangles-triangles,maxWork:maxWork-work});checked++;triangles+=r.triangles;work+=r.work||0;results.push(r);}
 const counts={};for(const r of results)counts[r.status]=(counts[r.status]||0)+1;
 return {status:'batch',checkedPairs:checked,work,triangles,counts,results,complete:results.every(r=>['surface-contact','no-surface-contact','separate-bounds'].includes(r.status)),scope:'sampled endpoint surface audit; no containment classification'};
}
// A conservative final gate for the existing experimental clearance preview.
function guardBand(before,after,N,S,bonePenalty,volume,{maxVolumeChange=.05,maxShift=2}={}){
 if(before.length!==after.length||before.length!==2*(N+1)*S*18)return {ok:false,reason:'layout'};
 if(!before.every(Number.isFinite)||!after.every(Number.isFinite))return {ok:false,reason:'nonfinite'};
 const cap=N*S*36,baseVolume=volume(before),nextVolume=volume(after);
 if(!Number.isFinite(baseVolume)||!Number.isFinite(nextVolume)||baseVolume<=0||Math.abs(nextVolume/baseVolume-1)>maxVolumeChange)return {ok:false,reason:'volume',baseVolume,nextVolume};
 for(let i=cap;i<before.length;i++)if(before[i]!==after[i])return {ok:false,reason:'attachment-caps'};
 // Side triangles also contain attachment rings; require their positions to stay fixed.
 for(let ring=0;ring<N;ring++)for(let j=0;j<S;j++){const k=(ring*S+j)*36;if(ring===0){for(const off of [0,6,18])for(let q=0;q<3;q++)if(before[k+off+q]!==after[k+off+q])return {ok:false,reason:'attachment-ring'};}if(ring===N-1){for(const off of [12,24,30])for(let q=0;q<3;q++)if(before[k+off+q]!==after[k+off+q])return {ok:false,reason:'attachment-ring'};}}
 let samples=0;
 for(let i=0;i<cap;i+=18){for(let j=0;j<18;j+=6){if(Math.hypot(after[i+j]-before[i+j],after[i+j+1]-before[i+j+1],after[i+j+2]-before[i+j+2])>maxShift+1e-5)return {ok:false,reason:'displacement'};}
 for(const w of [[1,0,0],[0,1,0],[0,0,1],[.5,.5,0],[.5,0,.5],[0,.5,.5],[1/3,1/3,1/3]]){const p=d=>[0,1,2].map(k=>w[0]*d[i+k]+w[1]*d[i+6+k]+w[2]*d[i+12+k]);const x=bonePenalty(p(before)),y=bonePenalty(p(after));samples++;if(!Number.isFinite(x)||!Number.isFinite(y))return {ok:false,reason:'unknown-bone-coverage',samples};if(y>x+1e-6)return {ok:false,reason:'bone-contact',samples};}}
 return {ok:true,baseVolume,nextVolume,samples};
}
const api=Object.freeze({descriptor,overlaps,auditPair,auditMany,guardBand});if(typeof window!=='undefined')window.AnatomyTissueAudit=api;if(typeof module!=='undefined')module.exports=api;
})();
