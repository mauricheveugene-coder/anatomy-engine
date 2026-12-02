const DentalCore=typeof module!=='undefined'?require('./dental-core.js'):AnatomyDentalCore;
// Rigid dentition, attached to native jaw frames. Source geometry: BodyParts3D, CC BY 4.0.
const AnatomyDental=Object.freeze({
 create(data,anchor){const frames=new Map(),groups=new Map(),fields=[],teeth=[];
 for(const m of data){
  if(!frames.has(m.parent))frames.set(m.parent,[[0,0,0],[1,0,0],[0,1,0],[0,0,1]].map(p=>anchor(m.parent,p)));
  const frame=frames.get(m.parent),[o,n,b64,step,quant]=m.sdf,bytes=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
  fields.push({id:m.id,o,n,step,quant,d:new Int16Array(bytes.buffer),frame});
  const v=m.v,normal=new Float32Array(v.length);
  for(let i=0;i<m.tri.length;i+=3){const [a,b,c]=m.tri.slice(i,i+3).map(j=>j*3);const u=[v[b]-v[a],v[b+1]-v[a+1],v[b+2]-v[a+2]],w=[v[c]-v[a],v[c+1]-v[a+1],v[c+2]-v[a+2]],q=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]];for(const j of [a,b,c])for(let k=0;k<3;k++)normal[j+k]+=q[k];}
  for(let i=0;i<normal.length;i+=3){const len=Math.hypot(normal[i],normal[i+1],normal[i+2])||1;for(let k=0;k<3;k++)normal[i+k]/=len;}
  if(!groups.has(m.parent))groups.set(m.parent,[]);
  const rest=new Float32Array(m.tri.length*6);for(let i=0;i<m.tri.length;i++){const j=m.tri[i]*3;rest.set(v.slice(j,j+3),i*6);rest.set(normal.subarray(j,j+3),i*6+3);}
  const center=[0,0,0];for(let i=0;i<v.length;i++)center[i%3]+=v[i]/(v.length/3);
  const t={id:m.id,parent:m.parent,name:m.name,frame,rest,center};teeth.push(t);groups.get(m.parent).push(t);
 }
 return {fields,teeth,groups,vertexCount:teeth.reduce((n,t)=>n+t.rest.length/6,0)};
 },
 transform: DentalCore.transform,
 createCache: DentalCore.createCache,
 vertices(state){return DentalCore.createCache(state).update().data;}
});

if(typeof module!=='undefined')module.exports=AnatomyDental;
