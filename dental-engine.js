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
 transform(frame,p,normal=false){const o=frame[0].now,u=frame.slice(1).map(a=>a.now.map((v,k)=>v-o[k]));return [0,1,2].map(k=>(normal?0:o[k])+p[0]*u[0][k]+p[1]*u[1][k]+p[2]*u[2][k]);},
 rigidBatch(state){const packed=new Float32Array(state.vertexCount*6),ranges=[];let offset=0;for(const [parent,group] of state.groups){const first=offset/6;for(const tooth of group){packed.set(tooth.rest,offset);offset+=tooth.rest.length;}ranges.push({parent,frame:group[0].frame,first,count:offset/6-first});}return {packed,ranges};},
 // CPU fallback: preserve exact packed vertices and only recompute changed rigid frames.
 verticesCached(state,cache={}){const length=state.vertexCount*6,reset=!(cache.packed instanceof Float32Array)||cache.packed.length!==length||cache.state!==state;
 if(reset){cache.state=state;cache.packed=new Float32Array(length);cache.frames=new Map();}
 const out=cache.packed,ranges=[];let off=0,transformed=0,reused=0;
 for(const [parent,group] of state.groups){const frame=group[0].frame,o=frame[0].now,u=frame.slice(1).map(a=>a.now.map((v,k)=>v-o[k])),start=off,signature=[...o,...u[0],...u[1],...u[2]],prior=cache.frames.get(parent);
 const same=prior&&signature.every((v,k)=>Object.is(v,prior[k]));
 for(const t of group){const a=t.rest;if(same){off+=a.length;reused+=a.length/6;continue;}for(let i=0;i<a.length;i+=6){for(let k=0;k<3;k++){out[off+k]=o[k]+u[0][k]*a[i]+u[1][k]*a[i+1]+u[2][k]*a[i+2];out[off+3+k]=u[0][k]*a[i+3]+u[1][k]*a[i+4]+u[2][k]*a[i+5];}off+=6;transformed++;}}
 if(!same){cache.frames.set(parent,signature);ranges.push({start,end:off});}}
 return {packed:out,ranges,transformed,reused,reset};},
 vertices(state){const out=new Float32Array(state.vertexCount*6);let off=0;for(const group of state.groups.values()){const frame=group[0].frame,o=frame[0].now,u=frame.slice(1).map(a=>a.now.map((v,k)=>v-o[k]));for(const t of group){const a=t.rest;for(let i=0;i<a.length;i+=6){for(let k=0;k<3;k++){out[off+k]=o[k]+u[0][k]*a[i]+u[1][k]*a[i+1]+u[2][k]*a[i+2];out[off+3+k]=u[0][k]*a[i+3]+u[1][k]*a[i+4]+u[2][k]*a[i+5];}off+=6;}}}return out;}
});
