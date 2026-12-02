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
const api=Object.freeze({descriptor,overlaps,auditPair});if(typeof window!=='undefined')window.AnatomyTissueAudit=api;if(typeof module!=='undefined')module.exports=api;
})();
