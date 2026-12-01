// Anatomy Engine 2.3.21 — experimental knee ligament geometry, mm.
// Original procedural geometry. Bone-surface nearest vertices refine anatomical seed landmarks.
// Not a clinical ligament reconstruction or a collision/force solver.
const AnatomyLigaments=Object.freeze((()=>{
 const add=(a,b)=>a.map((x,k)=>x+b[k]),sub=(a,b)=>a.map((x,k)=>x-b[k]),mul=(a,s)=>a.map(x=>x*s),dot=(a,b)=>a.reduce((s,x,k)=>s+x*b[k],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],length=a=>Math.hypot(...a),unit=a=>{const n=length(a);return n>1e-8?mul(a,1/n):[0,0,1]};
 const specs=[
  {id:'ACL',name:'Передняя крестообразная',from:[91,-70,391],to:[73,-96,372],target:'tibia',width:4.2,depth:2.4,bow:0,sign:1},
  {id:'PCL',name:'Задняя крестообразная',from:[68,-91,390],to:[75,-62,365],target:'tibia',width:4.8,depth:3,bow:0,sign:-1},
  {id:'MCL',name:'Большеберцовая коллатеральная',from:[43,-82,401],to:[42,-84,311],target:'tibia',width:7.2,depth:1.55,bow:5,sign:-1},
  {id:'LCL',name:'Малоберцовая коллатеральная',from:[121,-75,399],to:[108,-67,343],target:'fibula',width:2.5,depth:2.2,bow:4,sign:1}
 ];
 function nearest(bones,vertices,id,target){
  const first=bones[id][6]*6,last=(bones[id+1]?.[6]??vertices.length/6)*6;let best=Infinity,point=null;
  for(let i=first;i<last;i+=6){const p=[vertices[i],vertices[i+1],vertices[i+2]],d=dot(sub(p,target),sub(p,target));if(d<best){point=p;best=d;}}
  if(!point||!point.every(Number.isFinite)||Math.sqrt(best)>25)throw Error('Knee ligament landmark '+id);
  return {point,distance:Math.sqrt(best)};
 }
 function create(bones,vertices,anchor){
  const list=[];
  for(const side of [{name:'left',s:1,femur:74,tibia:95,fibula:75},{name:'right',s:-1,femur:169,tibia:189,fibula:170}]){
   if(!/femur/i.test(bones[side.femur][0])||!/tibia/i.test(bones[side.tibia][0])||!/fibula/i.test(bones[side.fibula][0]))throw Error('Knee bone mapping');
   for(const spec of specs){const target=side[spec.target],mirror=p=>[p[0]*side.s,p[1],p[2]],a=nearest(bones,vertices,side.femur,mirror(spec.from)),b=nearest(bones,vertices,target,mirror(spec.to)),A=anchor(side.femur,a.point),B=anchor(target,b.point),axis=anchor(side.femur,add(a.point,[side.s*spec.sign*10,0,0]));
    list.push({...spec,side:side.name,A,B,axis,bones:[side.femur,target],registrationMm:[a.distance,b.distance],restLength:length(sub(b.point,a.point))});
   }
  }return list;
 }
 function state(b){const a=b.A.now,z=b.B.now,d=sub(z,a),L=length(d),u=unit(d),ref=unit(sub(b.axis.now,a)),trans=sub(ref,mul(u,dot(ref,u))),v=length(trans)>1e-6?unit(trans):unit(cross(u,Math.abs(u[2])<.9?[0,0,1]:[0,1,0]));return {a,z,d,L,u,v,strain:L/b.restLength-1};}
 function mesh(b,segments=12,sides=10){
  const s=state(b),q=Math.max(.65,Math.min(1.3,Math.sqrt(b.restLength/Math.max(s.L,1)))),bow=b.bow*Math.max(.2,Math.min(1.3,1-s.strain)),rings=[];
  for(let i=0;i<=segments;i++){const t=i/segments,center=add(add(s.a,mul(s.d,t)),mul(s.v,bow*Math.sin(Math.PI*t))),tangent=unit(add(s.d,mul(s.v,bow*Math.PI*Math.cos(Math.PI*t)))),v=unit(sub(s.v,mul(tangent,dot(s.v,tangent)))),w=unit(cross(tangent,v)),flare=(.62+.38*Math.sin(Math.PI*t))*(.92+.08*Math.cos(2*Math.PI*t)),width=b.width*q*flare,depth=b.depth*q*flare;
   rings.push(Array.from({length:sides},(_,j)=>{const a=2*Math.PI*j/sides,x=Math.cos(a),y=Math.sin(a),pos=add(center,add(mul(v,depth*x),mul(w,width*y))),normal=unit(add(mul(v,x/depth),mul(w,y/width)));return [...pos,...normal];}));
  }
  const out=[];for(let i=0;i<segments;i++)for(let j=0;j<sides;j++){const k=(j+1)%sides,A=rings[i][j],B=rings[i+1][j],C=rings[i+1][k],D=rings[i][k];out.push(...A,...D,...B,...D,...C,...B);}
  for(let j=0;j<sides;j++){const k=(j+1)%sides;const a=[...s.a,...mul(s.u,-1)],z=[...s.z,...s.u],A=[...rings[0][j].slice(0,3),...mul(s.u,-1)],D=[...rings[0][k].slice(0,3),...mul(s.u,-1)],B=[...rings[segments][j].slice(0,3),...s.u],C=[...rings[segments][k].slice(0,3),...s.u];out.push(...a,...D,...A,...z,...B,...C);}
  return out;
 }
 function vertices(list){const data=[];for(const b of list)data.push(...mesh(b));return new Float32Array(data);}
 function diagnostics(list){return list.map(b=>{const s=state(b);return {id:b.id,name:b.name,side:b.side,bones:b.bones,from:b.A.now.slice(),to:b.B.now.slice(),restLengthMm:b.restLength,lengthMm:s.L,strain:s.strain,registrationMm:b.registrationMm};});}
 return {create,vertices,diagnostics,mesh};
})());
if(typeof module!=='undefined')module.exports=AnatomyLigaments;
