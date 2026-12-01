// C18.20 isolated smooth rib pose module. Synthetic transform only.
const S=require('./costal-c18-sdf-audit.js');
const LIMIT=3;
function relativeDegrees(angle){if(!Number.isFinite(angle))throw Error('invalid synthetic pose coordinate');return -LIMIT*Math.tanh(1.5*angle/LIMIT);}
function create(pivot){
 if(!Array.isArray(pivot)||pivot.length!==3||!pivot.every(Number.isFinite))throw Error('invalid pivot');
 const center=pivot.slice();
 function transform(angle,id,p,inverse=false){
  if(id!==50)return S.poseTransform(angle,id,p,inverse);
  const a=relativeDegrees(angle)*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
  const rot=(v,rev)=>{const [x,y,z]=v.map((q,k)=>q-center[k]),ss=rev?-s:s;return [x,y*c-z*ss,y*ss+z*c].map((q,k)=>q+center[k]);};
  return inverse?rot(S.poseTransform(angle,3,p,true),true):S.poseTransform(angle,3,rot(p,false));
 }
 return {transform,relativeDegrees};
}
module.exports={create,relativeDegrees,LIMIT};
