// C18.16 diagnostic relative-pose guard for the synthetic left 11/12 rib case.
// This is NOT a physiological respiratory joint model or a production constraint.
// Both bone and cartilage must use the same guarded rigid bone transform.
const S=require('./costal-c18-sdf-audit.js');
function frame(angle,id,blend){
 const a=angle*Math.PI/180*((id%5)-2)/2,dy=angle*(id%3)/10;
 if(id!==50)return [a,dy];
 const b=angle*Math.PI/180*((49%5)-2)/2,by=angle*(49%3)/10;
 return [b+(a-b)*blend,by+(dy-by)*blend];
}
function transform(angle,id,p,inverse,blend=1){
 const [a,dy]=frame(angle,id,blend),c=Math.cos(a),s=Math.sin(a);
 if(inverse){const y=p[1]+150-dy,z=p[2]-1100;return [p[0],-150+y*c+z*s,1100-y*s+z*c];}
 return [p[0],-150+(p[1]+150)*c-(p[2]-1100)*s+dy,1100+(p[1]+150)*s+(p[2]-1100)*c];
}
function directed(points,from,to,field,angle,blend){
 let covered=0,deep=0,min=null;
 for(const p of points){
  const q=transform(angle,from,p,false,blend),v=S.sample(field,transform(angle,to,q,true,blend));
  if(v===null)continue;covered++;if(v<-.5)deep++;min=min===null?v:Math.min(min,v);
 }
 return {covered,unknown:points.length-covered,deep,min};
}
function pair(points11,points12,f11,f12,angle,blend){
 return [directed(points12,50,49,f11,angle,blend),directed(points11,49,50,f12,angle,blend)];
}
function guard(points11,points12,f11,f12,angle,margin=.25){
 const evaluate=t=>pair(points11,points12,f11,f12,angle,t);
 const clear=r=>r.every(x=>x.covered>0&&x.min>=margin);
 const baseline=evaluate(1);
 if(clear(baseline))return {blend:1,baseline,after:baseline,accepted:true};
 const rest=evaluate(0);
 if(!clear(rest))return {blend:0,baseline,after:rest,accepted:false};
 // Search safe prefix from the shared rigid transform; do not assume globally monotonic clearance.
 let lo=0,hi=1,after=rest;
 for(let j=1;j<=16;j++){let t=j/16,r=evaluate(t);if(!clear(r)){hi=t;break;}lo=t;after=r;}
 for(let i=0;i<14&&hi-lo>1e-5;i++){let t=(lo+hi)/2,r=evaluate(t);if(clear(r)){lo=t;after=r;}else hi=t;}
 return {blend:lo,baseline,after,accepted:true};
}
module.exports={transform,directed,pair,guard};
