const {smartRelax}=require('../studio/smart-relax.js');
const {createGeometryGuard}=require('../studio/geometry-guard.js');
function runTests(relax,createGuard){
 const v=[[0.4,0.2,1],[0,0,-1],[1,0,0],[0,1,0],[-1,0,0],[0,-1,0]],f=[0,2,3,0,3,4,0,4,5,0,5,2,1,3,2,1,4,3,1,5,4,1,2,5],original=JSON.stringify([v,f]);
 let count=0;const check=(condition,label)=>{if(!condition)throw Error(label);count++;};
 const settings={createGuard,maxVolumeChangeFraction:.02,passes:8};
 const r=relax(v,f,settings);
 check(r.acceptedSteps>0,'accepted step');check(r.after.min>=r.before.min-1e-10&&r.after.mean>r.before.mean,'quality');check(r.maxMoveMm<=.15+1e-10,'movement bound');check(r.maxVolumeChangeFraction<=.02+1e-10,'volume bound');check(JSON.stringify([v,f])===original&&JSON.stringify(r.tri)===JSON.stringify(f),'immutable topology');
 const p=relax(v,f,{...settings,pins:[0]});check([0,2,3,4,5].every(i=>JSON.stringify(p.vertices[i])===JSON.stringify(v[i])),'pin neighborhood');
 const blocked=relax(v,f,{...settings,acceptCandidate:()=>false});check(blocked.acceptedSteps===0&&blocked.externalVetoes>0&&JSON.stringify(blocked.vertices)===JSON.stringify(v),'external veto rollback');
 check(r.selfIntersectionsVerified===false,'no false claim');
 let threw=false;try{relax(v,f.slice(3),settings)}catch(e){threw=true;}check(threw,'open mesh rejected');
 return {count,before:r.before,after:r.after,steps:r.acceptedSteps,maxMoveMm:r.maxMoveMm,volumeFraction:r.maxVolumeChangeFraction};
}
console.log(JSON.stringify(runTests(smartRelax,createGeometryGuard)));
