const {createCollisionGuard}=require('../studio/smart-collision.js');
const {smartRelax}=require('../studio/smart-relax.js');
const {createGeometryGuard}=require('../studio/geometry-guard.js');
function tests(createCollisionGuard,smartRelax,createGuard){
 const a=[[0,0,0],[2,0,0],[0,2,0]],t=[0,1,2];
 const check=(v,tri=t,obs=[],options={})=>createCollisionGuard(tri,obs,options).check(v);
 let n=0;const eq=(x,label)=>{if(!x)throw Error(label);n++;};
 const cross=[[.5,.5,-1],[.5,.5,1],[1,.5,0]];
 eq(!check(a,t,[{vertices:cross,tri:t}]).ok,'crossing obstacle');
 eq(!check(a.concat(cross),[0,1,2,3,4,5]).ok,'self crossing');
 eq(check(a,t,[{vertices:a.map(p=>[p[0],p[1],p[2]+1]),tri:t}]).ok,'parallel separated');
 eq(!check(a,t,[{vertices:[[.2,.2,0],[.5,.2,0],[.2,.5,0]],tri:t}]).ok,'coplanar overlap');
 eq(check(a,t,[{vertices:[[1.5,1.5,0],[2,1.5,0],[1.5,2,0]],tri:t}]).ok,'coplanar separated AABBs overlap');
 eq(!check(a,t,[{vertices:[[2,0,0],[3,0,0],[2,1,0]],tri:t}]).ok,'touch');
 eq(check(a.concat([[2,2,0]]),[0,1,2,1,3,2]).ok,'adjacent allowed');
 let bad=false;try{check(a,[0,0,1]);}catch(e){bad=true;}eq(bad,'degenerate rejected');
 const budget=check(a,t,[{vertices:[[1.5,1.5,0],[2,1.5,0],[1.5,2,0]],tri:t},{vertices:[[1.5,1.5,0],[2,1.5,0],[1.5,2,0]],tri:t}],{maxPairs:1});eq(!budget.ok&&budget.reason==='pair-budget','budget fail closed');
 const v=[[.4,.2,1],[0,0,-1],[1,0,0],[0,1,0],[-1,0,0],[0,-1,0]],f=[0,2,3,0,3,4,0,4,5,0,5,2,1,3,2,1,4,3,1,5,4,1,2,5];
 const cg=createCollisionGuard(f),r=smartRelax(v,f,{createGuard,acceptCandidate:p=>cg.check(p).ok,maxVolumeChangeFraction:.02,passes:8});
 eq(r.acceptedSteps>0&&cg.check(r.vertices).ok,'relax valid');
 const moving=createCollisionGuard(t,[{vertices:cross,tri:t}]);eq(moving.check(a.map(p=>[p[0],p[1],p[2]+3])).ok&&!moving.check(a).ok,'candidate veto');
 eq(!cg.check(v).containmentVerified&&!cg.check(v).sweptVerified,'no false certification');
 return {assertions:n,relaxSteps:r.acceptedSteps};
}
console.log(JSON.stringify(tests(createCollisionGuard,smartRelax,createGeometryGuard)));

const rv=[[.4,.2,1],[0,0,-1],[1,0,0],[0,1,0],[-1,0,0],[0,-1,0]],rf=[0,2,3,0,3,4,0,4,5,0,5,2,1,3,2,1,4,3,1,5,4,1,2,5];
let rejected=false;try{smartRelax(rv,rf,{obstacles:[{vertices:[[0,0,0],[2,0,0],[0,2,0]],tri:[0,1,2]}]});}catch(e){rejected=String(e).includes('Unsafe baseline');}
if(!rejected)throw Error('Unsafe baseline not rejected');
const injected=smartRelax(rv,rf,{maxVolumeChangeFraction:.02,createCollision:()=>{let calls=0;return {check:()=>++calls===1?{ok:true}:{ok:false,reason:'test-veto'}};}});
if(injected.acceptedSteps!==0||injected.collisionVetoes===0||JSON.stringify(injected.vertices)!==JSON.stringify(rv))throw Error('Collision veto did not roll back');
console.log('PASS collision guard integrated by default; unsafe baseline and candidate rollback');
