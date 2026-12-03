/* Local forefoot contact preview. Original implementation; no external assets.
 * Cylinder is carried with the forefoot in reference-skeleton coordinates.
 * Vertex clearance is a kinematic guard, not a plantar pressure or dynamics model.
 */
(function(root){
 'use strict';
 const sub=(a,b)=>a.map((v,i)=>v-b[i]);
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const unit=a=>{const n=Math.hypot(...a);if(!(n>1e-9))throw Error('Degenerate toe axis');return a.map(v=>v/n);};
 const center=b=>b[2].map((x,i)=>(x+b[3][i])/2);
 const midpoint=(a,b)=>a.map((v,i)=>(v+b[i])/2);
 function rotation(p,axis,radians){
  const [a,b,c]=axis,co=Math.cos(radians),si=Math.sin(radians),q=1-co;
  return {p,m:[co+a*a*q,a*b*q-c*si,a*c*q+b*si,b*a*q+c*si,co+b*b*q,b*c*q-a*si,c*a*q-b*si,c*b*q+a*si,co+c*c*q]};
 }
 function transform(v,{p,m}){
  const x=v[0]-p[0],y=v[1]-p[1],z=v[2]-p[2];
  return [m[0]*x+m[1]*y+m[2]*z+p[0],m[3]*x+m[4]*y+m[5]*z+p[1],m[6]*x+m[7]*y+m[8]*z+p[2]];
 }
 function vertices(bones,rest,id){
  if(!Number.isInteger(id)||id<0||id>=bones.length)throw Error('Invalid toe bone');
  const start=bones[id][6]*6,end=id+1<bones.length?bones[id+1][6]*6:rest.length;
  if(!Number.isInteger(start)||start<0||end>rest.length||end<=start||(end-start)%6)throw Error('Invalid bone mesh range');
  const result=[],seen=new Set();
  for(let i=start;i<end;i+=6){
   const p=[rest[i],rest[i+1],rest[i+2]];
   if(!p.every(Number.isFinite))throw Error('Nonfinite toe mesh');
   const key=p.join(',');if(!seen.has(key)){seen.add(key);result.push(p);}
  }
  return result;
 }
 function prepare(bones,rest,groups,radius=80){
  if(!Number.isFinite(radius)||radius<25||radius>150)throw RangeError('Cylinder radius must be 25–150 reference mm');
  if(groups.length!==5||groups.some(g=>g.met<0||g.ids.length<2||g.ids.length>3))throw Error('Incomplete forefoot');
  const chains=groups.map(g=>{
   const segments=g.ids.map((id,n)=>{
    const a=center(bones[n?g.ids[n-1]:g.met]),b=center(bones[id]);
    return {points:vertices(bones,rest,id),pivot:midpoint(a,b),axis:unit(cross(unit(sub(b,a)),[0,0,-1])),weight:n?.65:1};
   });
   return {segments,met:vertices(bones,rest,g.met),maxDeg:Math.min(45,g.m.hi)};
  });
  let floor=Infinity;
  for(const g of chains)for(const p of [...g.met,...g.segments.flatMap(s=>s.points)])floor=Math.min(floor,p[2]);
  const y=chains.reduce((v,g)=>v+g.segments[0].pivot[1],0)/chains.length;
  const support={y,z:floor-1-radius,radius};
  function clearance(chain,angle){
   const transforms=chain.segments.map(s=>rotation(s.pivot,s.axis,angle*Math.PI/180*s.weight));
   let min=Infinity;
   for(let n=0;n<chain.segments.length;n++)for(const p of chain.segments[n].points){
    let v=p;for(let k=n;k>=0;k--)v=transform(v,transforms[k]);
    min=Math.min(min,Math.hypot(v[1]-support.y,v[2]-support.z)-radius);
   }
   return min;
  }
  const limits=chains.map(chain=>{
   // Use a connected interval from neutral. Do not jump over a blocked angle.
   // Fixed 0.5-degree samples, with a 0.25 mm vertex safety margin.
   let cap=0,minClearance=clearance(chain,0),samples=1;
   for(let i=1;i<=Math.floor(chain.maxDeg*2);i++){
    const angle=i/2,gap=clearance(chain,angle);samples++;
    if(gap<.25)break;
    cap=angle;minClearance=Math.min(minClearance,gap);
   }
   return {cap,minClearance,samples,vertices:chain.segments.reduce((n,s)=>n+s.points.length,0)};
  });
  return {support,limits,clearance:(digit,angle)=>clearance(chains[digit],angle)};
 }
 const api={prepare,effective:(angle,limit)=>angle>0?Math.min(angle,limit.cap):angle};
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.AnatomyFootContact=api;
})(typeof globalThis!=='undefined'?globalThis:this);
