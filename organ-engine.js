// Anatomy Engine 2.3.16 - independent organ cartilage layer. Original geometry, experimental registration.
const AnatomyOrgans=Object.freeze((()=>{
 const paths=Array.from({length:9},(_,i)=>'./organ-airway-v8-'+i+'.txt');
 const roles=new Set(['thyroid','cricoid','tracheal-cartilage']);
 const pivot=[0,-102,1387.2];
 function decode(s,scale,stride,length){
  if(typeof s!=='string'||!Number.isSafeInteger(length)||length<0||length>1800000)throw Error('Invalid organ pack');
  const bytes=atob(s),last=Array(stride).fill(0),out=new Float64Array(length);
  let n=0,f=1,i=0;
  for(let j=0;j<bytes.length;j++){const b=bytes.charCodeAt(j);n+=(b&127)*f;
   if(b&128){f*=128;if(f>2**49)throw Error('Invalid organ varint');continue;}
   if(i>=length)throw Error('Organ pack overflow');const k=i%stride;
   last[k]+=n%2?-(n+1)/2:n/2;out[i++]=last[k]/scale;n=0;f=1;
  }
  if(i!==length||f!==1)throw Error('Truncated organ pack');return out;
 }
 function prepare(d){
  if(d.format!=='anatomy-organ-mesh-v1'||d.units!=='mm'||d.scale!==1e7||!Array.isArray(d.anchor)||d.anchor.join(',')!==pivot.join(',')||!Array.isArray(d.meshes)||d.meshes.length!==15)throw Error('Organ inventory');
  if(new Set(d.meshes.map(m=>m.id)).size!==15||d.meshes.filter(m=>m.role==='thyroid').length!==1||d.meshes.filter(m=>m.role==='cricoid').length!==1||d.meshes.filter(m=>m.role==='tracheal-cartilage').length!==13)throw Error('Organ roles');
  for(const m of d.meshes)if(!roles.has(m.role)||!Number.isInteger(m.nv)||m.nv<3||m.nv>=65536||!Number.isInteger(m.nt)||m.nt<1||m.nt>200000)throw Error('Organ mesh bounds');
  const nv=d.meshes.reduce((s,m)=>s+m.nv,0),nt=d.meshes.reduce((s,m)=>s+m.nt,0);
  if(nv!==80446||nt!==160840)throw Error('Unexpected organ mesh size');
  const rest=new Float32Array(nv*6),idx=new Uint16Array(nt*3),parts=[];
  let vo=0,io=0;
  for(const m of d.meshes){
   const v=decode(m.v,d.scale,3,m.nv*3),tri=decode(m.tri,1,1,m.nt*3);
   for(let i=0;i<m.nv;i++)for(let k=0;k<3;k++){
    const x=v[i*3+k];if(!Number.isFinite(x)||Math.abs(x)>200)throw Error('Organ vertex bounds');rest[(vo+i)*6+k]=x;
   }
   for(let i=0;i<tri.length;i+=3){
    const a=tri[i],b=tri[i+1],c=tri[i+2];
    if(![a,b,c].every(x=>Number.isInteger(x)&&x>=0&&x<m.nv)||a===b||b===c||a===c)throw Error('Organ triangle indices');
    idx[io+i]=a;idx[io+i+1]=b;idx[io+i+2]=c;
    const A=(vo+a)*6,B=(vo+b)*6,C=(vo+c)*6,ux=rest[B]-rest[A],uy=rest[B+1]-rest[A+1],uz=rest[B+2]-rest[A+2],vx=rest[C]-rest[A],vy=rest[C+1]-rest[A+1],vz=rest[C+2]-rest[A+2];
    const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;
    for(const j of [A,B,C]){rest[j+3]+=nx;rest[j+4]+=ny;rest[j+5]+=nz;}
   }
   parts.push({id:m.id,role:m.role,base:vo,offset:io,count:tri.length});vo+=m.nv;io+=tri.length;
  }
  for(let i=0;i<rest.length;i+=6){const l=Math.hypot(rest[i+3],rest[i+4],rest[i+5]);if(l>1e-20){rest[i+3]/=l;rest[i+4]/=l;rest[i+5]/=l;}else{rest[i+5]=1;}}
  return {rest,idx,parts,nv,nt};
 }

 function prepareBronch(airway,d){
  if(d.format!=='anatomy-sculpt-mesh-v1'||d.units!=='mm'||d.meshes?.length!==1)throw Error('Bronchial inventory');
  const m=d.meshes[0],origin=[0,-105,1279.6],nv=58320,nt=115200;
  if(m.id!=='bronchial-cartilage-v04-fit-draft'||m.role!=='bronchial cartilage'||m.anchor?.join(',')!==origin.join(',')||m.v?.length!==nv*3||m.tri?.length!==nt*3)throw Error('Bronchial mesh metadata');
  const rest=new Float32Array((airway.nv+nv)*6),idx=new Uint16Array((airway.nt+nt)*3),base=airway.nv,offset=airway.idx.length;
  rest.set(airway.rest);idx.set(airway.idx);
  for(let i=0;i<nv;i++)for(let k=0;k<3;k++){
   const x=m.v[i*3+k];if(!Number.isFinite(x)||Math.abs(x)>200)throw Error('Bronchial vertex bounds');rest[(base+i)*6+k]=x;
  }
  for(let i=0;i<m.tri.length;i+=3){
   const a=m.tri[i],b=m.tri[i+1],c=m.tri[i+2];if(![a,b,c].every(x=>Number.isInteger(x)&&x>=0&&x<nv)||a===b||b===c||a===c)throw Error('Bronchial index');
   idx[offset+i]=a;idx[offset+i+1]=b;idx[offset+i+2]=c;
   const A=(base+a)*6,B=(base+b)*6,C=(base+c)*6,ux=rest[B]-rest[A],uy=rest[B+1]-rest[A+1],uz=rest[B+2]-rest[A+2],vx=rest[C]-rest[A],vy=rest[C+1]-rest[A+1],vz=rest[C+2]-rest[A+2];
   const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;
   for(const j of [A,B,C]){rest[j+3]+=nx;rest[j+4]+=ny;rest[j+5]+=nz;}
  }
  for(let i=base*6;i<rest.length;i+=6){const l=Math.hypot(rest[i+3],rest[i+4],rest[i+5]);if(l>1e-20){rest[i+3]/=l;rest[i+4]/=l;rest[i+5]/=l;}else{rest[i+5]=1;}}
  return {rest,idx,parts:[...airway.parts,{id:m.id,role:'bronchial-cartilage',base,offset,count:m.tri.length}],nv:base+nv,nt:airway.nt+nt,bronchStart:base};
 }

 // C19 V13: original Studio Float32 coordinates, local Uint16 batches.
 function prepareV13(d){
  if(d.format!=='anatomy-airway-v13'||d.units!=='mm'||d.sourceSHA256!=='94b9bd6312165a37406267aea40a8cce13f0b8386a37044cd1d5fd7e2c5986f8'||d.meshes?.length!==19)throw Error('V13 inventory');
  const nv=d.meshes.reduce((s,m)=>s+m.nv,0),nt=d.meshes.reduce((s,m)=>s+m.nt,0);
  if(nv!==175899||nt!==350310||new Set(d.meshes.map(m=>m.id)).size!==19)throw Error('V13 mesh counts');
  const rest=new Float32Array(nv*6),idx=new Uint16Array(nt*3),parts=[],vertexFrame=new Uint8Array(nv);
  let vo=0,io=0;
  for(const m of d.meshes){
   if(!Number.isInteger(m.nv)||m.nv<3||m.nv>=65536||!Number.isInteger(m.nt)||m.nt<1||m.nt>200000||![0,1,2].includes(m.frame))throw Error('V13 mesh metadata');
   const bytes=Uint8Array.from(atob(m.v),c=>c.charCodeAt(0));
   if(bytes.length!==m.nv*12)throw Error('V13 vertex length');
   const v=new Float32Array(bytes.buffer),tri=decode(m.tri,1,1,m.nt*3);
   let h=2166136261;for(const a of [v,new Uint32Array(tri)])for(const x of new Uint8Array(a.buffer))h=Math.imul(h^x,16777619);
   if((h>>>0).toString(16).padStart(8,'0')!==m.fingerprint)throw Error('V13 mesh fingerprint '+m.id);
   for(let i=0;i<v.length;i++){if(!Number.isFinite(v[i])||Math.abs(v[i])>200)throw Error('V13 vertex bounds');rest[(vo+Math.floor(i/3))*6+i%3]=v[i];}
   vertexFrame.fill(m.frame,vo,vo+m.nv);
   for(let i=0;i<tri.length;i+=3){
    const a=tri[i],b=tri[i+1],c=tri[i+2];
    if(![a,b,c].every(x=>Number.isInteger(x)&&x>=0&&x<m.nv)||a===b||b===c||a===c)throw Error('V13 triangle');
    idx[io+i]=a;idx[io+i+1]=b;idx[io+i+2]=c;
    const A=(vo+a)*6,B=(vo+b)*6,C=(vo+c)*6,ux=rest[B]-rest[A],uy=rest[B+1]-rest[A+1],uz=rest[B+2]-rest[A+2],vx=rest[C]-rest[A],vy=rest[C+1]-rest[A+1],vz=rest[C+2]-rest[A+2];
    const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;
    for(const j of [A,B,C]){rest[j+3]+=nx;rest[j+4]+=ny;rest[j+5]+=nz;}
   }
   parts.push({id:m.id,role:m.role,base:vo,offset:io,count:tri.length,frame:m.frame});vo+=m.nv;io+=tri.length;
  }
  for(let i=0;i<rest.length;i+=6){const l=Math.hypot(rest[i+3],rest[i+4],rest[i+5]);if(l>1e-20){rest[i+3]/=l;rest[i+4]/=l;rest[i+5]/=l;}else rest[i+5]=1;}
  return {rest,idx,parts,nv,nt,vertexFrame,version:'V13',bronchStart:107838,components:378};
 }
 // V14 kinematics on the existing V13 meshes. Local ring frames interpolate
 // between the cervical and thoracic supports; soft wall alone stretches.
 // Angles/weights are illustrative, not measured joint motion.
 function smooth01(x){x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);}
 // V15: shared tangent-aligned cervical airway curve. Keep the existing mesh
 // inventory and the thoracic frame; no anatomical mesh is silently deleted.
 function airwayCurve(upper,lower,lift=0){
  const top=-3,bottom=-104.31,L=top-bottom,offset=[0,3,107.6];
  const add=(a,b)=>a.map((x,k)=>x+b[k]),mul=(a,s)=>a.map(x=>x*s),sub=(a,b)=>a.map((x,k)=>x-b[k]),dot=(a,b)=>a.reduce((s,x,k)=>s+x*b[k],0),unit=a=>mul(a,1/(Math.hypot(...a)||1)),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const at=(f,x,y,z)=>[0,1,2].map(k=>f.o[k]+x*f.axes[0][k]+y*f.axes[1][k]+z*f.axes[2][k]);
  const A=at(upper,0,0,top-2*lift),B=at(lower,0,offset[1],bottom+offset[2]),D0=mul(upper.axes[2],-L),D1=mul(lower.axes[2],-L);
  function section(z){
   if(z>=top)return {c:at(upper,0,0,z-2*lift),axes:upper.axes};
   if(z<=bottom)return {c:at(lower,0,offset[1],z+offset[2]),axes:lower.axes};
   const t=(top-z)/L,t2=t*t,t3=t2*t;
   const c=[0,1,2].map(k=>(2*t3-3*t2+1)*A[k]+(t3-2*t2+t)*D0[k]+(-2*t3+3*t2)*B[k]+(t3-t2)*D1[k]);
   const d=[0,1,2].map(k=>(6*t2-6*t)*A[k]+(3*t2-4*t+1)*D0[k]+(-6*t2+6*t)*B[k]+(3*t2-2*t)*D1[k]);
   const Z=unit(mul(d,-1)),ref=add(mul(upper.axes[0],1-t),mul(lower.axes[0],t));
   let X=sub(ref,mul(Z,dot(ref,Z)));if(Math.hypot(...X)<1e-7)X=cross(upper.axes[1],Z);X=unit(X);
   const Y=unit(cross(Z,X));return {c,axes:[X,Y,Z]};
  }
  return {section,top,bottom};
 }
 // Larynx1: preserve the packed cricotracheal mesh and use the actual
 // cricoid and first tracheal ring frames as its two rigid attachment zones.
 // Rest rim planes are approximately z=0 and z=-1.5 mm in the V13 mesh.
 function cricotrachealWeight(z){return smooth01(-z/1.5);}
 function poseV13(g,world,transforms,state={}){
  const upper=transforms[0],nativeLower=transforms[1],r=g.rest,breath=Number.isFinite(state.breath)?Math.max(0,Math.min(1,state.breath)):0,lower=breath?{...nativeLower,o:nativeLower.o.map((v,k)=>v-3*breath*nativeLower.axes[2][k])}:nativeLower;
  const lift=Number.isFinite(state.lift)?Math.max(0,Math.min(1,state.lift)):0,closure=Number.isFinite(state.closure)?Math.max(0,Math.min(1,state.closure)):0;
  const angle=(2*lift+3*closure)*Math.PI/180,co=Math.cos(angle),si=Math.sin(angle),curve=airwayCurve(upper,lower,lift);
  // Cache cross sections at 0.25 mm increments; interpolate the soft wall on
  // the same centerline as the rigid cartilage. No per-vertex vector allocations.
  const bins=512,sections=Array.from({length:bins+1},(_,i)=>curve.section(curve.top+(curve.bottom-curve.top)*i/bins));
  const firstRingIndex=g.parts.findIndex(p=>p.id==='tracheal-ring-01');
  let firstRingFrame=null,firstRingZ=0;
  if(firstRingIndex>=0){
   const start=g.parts[firstRingIndex].base*6,end=(g.parts[firstRingIndex+1]?.base??g.nv)*6;
   for(let i=start;i<end;i+=6)firstRingZ+=r[i+2];
   firstRingZ/=(end-start)/6;firstRingFrame=curve.section(firstRingZ);
  }
  for(let pi=0;pi<g.parts.length;pi++){
   const part=g.parts[pi],start=part.base*6,end=(g.parts[pi+1]?.base??g.nv)*6,ring=part.role==='tracheal-cartilage',thyroid=part.role==='thyroid',cricoid=part.role==='cricoid',lig=part.id==='cricotracheal-ligament'&&firstRingFrame;
   const membrane=breath&&g.trachealExterior&&part.id==='tracheal-soft-wall';let cz=0;if(ring){for(let i=start;i<end;i+=6)cz+=r[i+2];cz/=(end-start)/6;}
   const rigid=ring&&!(g.airwayV18&&part.id.includes('compound'))?curve.section(cz):null;
   for(let i=start;i<end;i+=6){
    let x=r[i],y=r[i+1],z=r[i+2],nx=r[i+3],ny=r[i+4],nz=r[i+5];
    if(membrane){const local=(i-start)/6,row=Math.floor(local/128),j=local%128,u=row/72,axial=smooth01(u/.14)*smooth01((1-u)/.14),rear=smooth01((Math.cos(2*Math.PI*(j-64)/128)-.70)/.30);y+=.45*breath*axial*rear;}
    if(thyroid){const py=y-5,pz=z-12;y=5+py*co-pz*si;z=12+py*si+pz*co;const yn=ny*co-nz*si;nz=ny*si+nz*co;ny=yn;}
    if(lig){
     // Rigid ends follow their respective cartilages. Only the free span
     // interpolates; no arbitrary scaling of the original ring.
     const t=cricotrachealWeight(z),A=upper.axes,B=firstRingFrame.axes;
     for(let k=0;k<3;k++){
      const a=upper.o[k]+x*A[0][k]+y*A[1][k]+(z-2*lift)*A[2][k];
      const b=firstRingFrame.c[k]+x*B[0][k]+y*B[1][k]+(z-firstRingZ)*B[2][k];
      world[i+k]=a+(b-a)*t;
      const na=nx*A[0][k]+ny*A[1][k]+nz*A[2][k],nb=nx*B[0][k]+ny*B[1][k]+nz*B[2][k];
      world[i+3+k]=na+(nb-na)*t;
     }
    }else if(part.frame===1||thyroid||cricoid){
     const f=part.frame===1?lower:upper;if(cricoid)z-=2*lift;
     for(let k=0;k<3;k++){const a=f.axes;world[i+k]=f.o[k]+x*a[0][k]+y*a[1][k]+z*a[2][k];world[i+3+k]=nx*a[0][k]+ny*a[1][k]+nz*a[2][k];}
    }else if(rigid){
     const a=rigid.axes;for(let k=0;k<3;k++){world[i+k]=rigid.c[k]+x*a[0][k]+y*a[1][k]+(z-cz)*a[2][k];world[i+3+k]=nx*a[0][k]+ny*a[1][k]+nz*a[2][k];}
    }else{
     let p,q,f;
     if(z>=curve.top||z<=curve.bottom){p=q=curve.section(z);f=0;}
     else{const u=(curve.top-z)/(curve.top-curve.bottom)*bins,j=Math.min(bins-1,Math.floor(u));p=sections[j];q=sections[j+1];f=u-j;}
     for(let k=0;k<3;k++){
      const A=p.axes,B=q.axes;
      world[i+k]=(1-f)*(p.c[k]+x*A[0][k]+y*A[1][k])+f*(q.c[k]+x*B[0][k]+y*B[1][k]);
      world[i+3+k]=(1-f)*(nx*A[0][k]+ny*A[1][k]+nz*A[2][k])+f*(nx*B[0][k]+ny*B[1][k]+nz*B[2][k]);
     }
    }
    const n=Math.hypot(world[i+3],world[i+4],world[i+5])||1;for(let k=3;k<6;k++)world[i+k]/=n;
   }
   if(membrane||lig)refreshNormals(world,g.idx,part,end/6);
  }
  return world;
 }
 // V16: original hollow soft-wall lofts fitted to the actual V13 main bronchial
 // cartilage ring centers. Radius fit is geometric, not a CT segmentation.
 // Source plate topology and coordinates remain unchanged.
 function addPrimaryBronchialWalls(g,{exteriorOnly=false}={}){
  if(g.version!=='V13'||g.nv!==175899)throw Error('Unexpected primary wall source');
  const source=g.parts.find(p=>p.role==='bronchial-cartilage');
  if(!source)throw Error('Missing bronchial cartilage');
  const next=g.parts[g.parts.indexOf(source)+1]?.base??g.nv;
  if(next-source.base!==360*162)throw Error('Unexpected bronchial component layout');
  const add=(a,b)=>a.map((x,k)=>x+b[k]),sub=(a,b)=>a.map((x,k)=>x-b[k]),mul=(a,s)=>a.map(x=>x*s),dot=(a,b)=>a.reduce((s,x,k)=>s+x*b[k],0),unit=a=>mul(a,1/(Math.hypot(...a)||1)),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const pts=i=>Array.from({length:162},(_,j)=>Array.from(g.rest.slice((source.base+i*162+j)*6,(source.base+i*162+j)*6+3)));
  const mean=ps=>mul(ps.reduce(add,[0,0,0]),1/ps.length);
  const added=[];
  for(const [side,ids] of [['right',[0,1,2,3]],['left',[62,63,64,65,66,67,68,69,70]]]){
   const rings=ids.map(pts),centers=rings.map(mean);
   const fit=rings.map((ps,k)=>{
    const c=centers[k],Z=unit(sub(centers[Math.min(k+1,centers.length-1)],centers[Math.max(0,k-1)])),X=unit(cross([0,1,0],Z)),Y=unit(cross(Z,X)),uv=ps.map(p=>{const q=sub(p,c);return [dot(q,X),dot(q,Y)];});
    let xx=0,xy=0,yy=0,xr=0,yr=0;for(const [x,y] of uv){const r=x*x+y*y;xx+=x*x;xy+=x*y;yy+=y*y;xr+=x*r*.5;yr+=y*r*.5;}
    const det=xx*yy-xy*xy;if(det<1e-8)throw Error('Degenerate bronchial ring fit');
    const u=(xr*yy-yr*xy)/det,v=(yr*xx-xr*xy)/det,center=add(c,add(mul(X,u),mul(Y,v))),rr=uv.map(([x,y])=>Math.hypot(x-u,y-v)).sort((a,b)=>a-b);
    // Outer radius just inside the inner cartilage margin; wall is hollow.
    const outer=rr[0]+.12,inner=outer-Math.min(1.05,outer*.15);
    if(!(inner>3&&outer<12))throw Error('Bronchial wall fit out of bounds');
    return {center,Z,X,Y,inner,outer,component:ids[k]};
   });
   const profiles=[{...fit[0],center:add(fit[0].center,mul(fit[0].Z,-1.2))}];
   for(let k=0;k<fit.length-1;k++){
    const a=fit[k],b=fit[k+1];for(let j=0;j<4;j++){
     const t=j/4,Z=unit(add(mul(a.Z,1-t),mul(b.Z,t))),X=unit(cross([0,1,0],Z)),Y=unit(cross(Z,X));
     profiles.push({center:add(mul(a.center,1-t),mul(b.center,t)),X,Y,Z,inner:a.inner*(1-t)+b.inner*t,outer:a.outer*(1-t)+b.outer*t});
    }
   }
   profiles.push(fit.at(-1),{...fit.at(-1),center:add(fit.at(-1).center,mul(fit.at(-1).Z,1.2))});
   const N=32,rows=profiles.length,vertices=new Float32Array(rows*N*(exteriorOnly?1:2)*6),idx=[];
   for(let layer=0;layer<(exteriorOnly?1:2);layer++)for(let i=0;i<rows;i++)for(let j=0;j<N;j++){
    const q=profiles[i],a=2*Math.PI*j/N,rad=add(mul(q.X,Math.cos(a)),mul(q.Y,Math.sin(a))),p=add(q.center,mul(rad,layer?q.inner:q.outer)),n=mul(rad,layer?-1:1),off=((layer*rows+i)*N+j)*6;vertices.set([...p,...n],off);
   }
   const at=(l,i,j)=>(l*rows+i)*N+(j+N)%N;
   for(let i=0;i<rows-1;i++)for(let j=0;j<N;j++){const a=at(0,i,j),b=at(0,i,j+1),c=at(0,i+1,j),d=at(0,i+1,j+1);idx.push(a,b,c,b,d,c);if(!exteriorOnly){const e=at(1,i,j),f=at(1,i,j+1),h=at(1,i+1,j),q=at(1,i+1,j+1);idx.push(e,h,f,f,h,q);}}
   // Annular end faces close the tissue shell without sealing the airway lumen.
   if(!exteriorOnly)for(const i of [0,rows-1])for(let j=0;j<N;j++){const a=at(0,i,j),b=at(0,i,j+1),c=at(1,i,j),d=at(1,i,j+1);if(i===0)idx.push(a,c,b,b,c,d);else idx.push(a,b,c,b,d,c);}
   added.push({id:side+'-main-bronchus-wall-v16',role:'bronchial-soft-wall',frame:1,vertices,idx:new Uint16Array(idx),fit:fit.map(q=>({component:q.component,center:q.center,inner:q.inner,outer:q.outer}))});
  }
  const nv=g.nv+added.reduce((n,p)=>n+p.vertices.length/6,0),nt=g.nt+added.reduce((n,p)=>n+p.idx.length/3,0),rest=new Float32Array(nv*6),idx=new Uint16Array(nt*3),vertexFrame=new Uint8Array(nv);rest.set(g.rest);idx.set(g.idx);vertexFrame.set(g.vertexFrame);
  const parts=g.parts.slice();let vo=g.nv,io=g.idx.length;
  for(const p of added){rest.set(p.vertices,vo*6);idx.set(p.idx,io);vertexFrame.fill(1,vo,vo+p.vertices.length/6);parts.push({id:p.id,role:p.role,frame:1,base:vo,offset:io,count:p.idx.length});vo+=p.vertices.length/6;io+=p.idx.length;}
  return {...g,sourceNv:g.nv,sourceNt:g.nt,sourceParts:g.parts.length,rest,idx,vertexFrame,parts,nv,nt,primaryWallExteriorOnly:exteriorOnly,primaryWalls:added.map(p=>({id:p.id,vertices:p.vertices.length/6,triangles:p.idx.length/3,fit:p.fit}))};
 }
 // V17 lower airway fit in native millimetres. Original packed data remain immutable.
 // Positive Y is posterior. Offset is local, not a population CT target.
 function lowerAirwayOffset(x,y,z){
  const down=-z,u=Math.max(0,Math.min(1,(down-62)/64)),rise=u*u*(3-2*u);
  const a=Math.max(0,Math.min(1,(down-113)/13)),plateau=a*a*(3-2*a);
  const distance=Math.hypot(x,y-1,z+119),v=Math.max(0,Math.min(1,(distance-24)/65)),fade=1-v*v*(3-2*v);
  // Before the bifurcation, do not attenuate according to lateral surface position.
  // Beyond it, the same smooth field fades to zero at peripheral branches.
  return 12*rise*(1-plateau*(1-fade));
 }
 function registerLowerAirway(g){
  if(g.version!=='V13'||!g.primaryWalls||g.lowerRegistration)throw Error('V17 expects original V13 with fitted walls');
  const r=g.rest,rest=r.slice(),parts=g.parts,stats={peakOffsetMm:0,bronchialComponents:0,sourceVertices:g.nv};
  const move=(i,d)=>{rest[i+1]+=d;stats.peakOffsetMm=Math.max(stats.peakOffsetMm,d);};
  for(let pi=0;pi<parts.length;pi++){
   const p=parts[pi],start=p.base,end=parts[pi+1]?.base??g.nv;
   if(p.role==='thyroid'||p.role==='cricoid'||p.role==='ligament')continue;
   if(p.role==='bronchial-cartilage'){
    if(end-start!==360*162)throw Error('V17 bronchial component inventory');
    for(let a=start;a<end;a+=162){
     let x=0,y=0,z=0;for(let i=a;i<a+162;i++){x+=r[i*6]/162;y+=r[i*6+1]/162;z+=r[i*6+2]/162;}
     const d=lowerAirwayOffset(x,y-3,z-107.6);
     for(let i=a;i<a+162;i++)move(i*6,d);stats.bronchialComponents++;
    }
   }else if(p.role==='tracheal-cartilage'){
    let x=0,y=0,z=0,n=end-start;for(let i=start;i<end;i++){x+=r[i*6]/n;y+=r[i*6+1]/n;z+=r[i*6+2]/n;}
    const d=lowerAirwayOffset(x,y,z);for(let i=start;i<end;i++)move(i*6,d);
   }else{
    for(let i=start*6;i<end*6;i+=6){
     const x=r[i],y=r[i+1]-(p.frame===1?3:0),z=r[i+2]-(p.frame===1?107.6:0);
     const d=lowerAirwayOffset(x,y,z),h=.05;
     move(i,d);
     // Inverse-transpose normal transform for y'=y+d(x,y,z).
     const dx=(lowerAirwayOffset(x+h,y,z)-lowerAirwayOffset(x-h,y,z))/(2*h),dy=(lowerAirwayOffset(x,y+h,z)-lowerAirwayOffset(x,y-h,z))/(2*h),dz=(lowerAirwayOffset(x,y,z+h)-lowerAirwayOffset(x,y,z-h))/(2*h),ny=r[i+4]/(1+dy);
     const n=[r[i+3]-dx*ny,ny,r[i+5]-dz*ny],len=Math.hypot(...n)||1;for(let k=0;k<3;k++)rest[i+3+k]=n[k]/len;
    }
   }
  }
  const walls=g.primaryWalls.map(p=>({...p,fit:p.fit.map(f=>({...f,center:[f.center[0],f.center[1]+lowerAirwayOffset(f.center[0],f.center[1]-3,f.center[2]-107.6),f.center[2]]}))}));
  return {...g,rest,primaryWalls:walls,lowerRegistration:stats};
 }

// V18: source-fitted carinal support and smooth, pose-aware vertebral clearance.
function refreshNormals(w,idx,p,end){
 for(let i=p.base*6;i<end*6;i+=6)w.fill(0,i+3,i+6);
 for(let i=p.offset;i<p.offset+p.count;i+=3){const a=(p.base+idx[i])*6,b=(p.base+idx[i+1])*6,c=(p.base+idx[i+2])*6,ux=w[b]-w[a],uy=w[b+1]-w[a+1],uz=w[b+2]-w[a+2],vx=w[c]-w[a],vy=w[c+1]-w[a+1],vz=w[c+2]-w[a+2],nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;for(const j of [a,b,c]){w[j+3]+=nx;w[j+4]+=ny;w[j+5]+=nz;}}
 for(let i=p.base*6;i<end*6;i+=6){const n=Math.hypot(w[i+3],w[i+4],w[i+5]);if(n>1e-12){w[i+3]/=n;w[i+4]/=n;w[i+5]/=n;}else w[i+5]=1;}
}
function addCarinalCartilage(g){
 const wall=g.parts.find(p=>p.id==='carina-soft-wall-v12-preview'),last=g.parts.find(p=>p.id==='tracheal-ring-19');if(!wall||!last)throw Error('Carinal fit inventory');
 const end=p=>g.parts[g.parts.indexOf(p)+1]?.base??g.nv;
 let low=Infinity;for(let i=last.base;i<end(last);i++)low=Math.min(low,g.rest[i*6+2]);
 const start=Math.min(-105.4,low+.9),finish=-116.2,R=13,C=13,pts=[],tris=[];
 function anterior(x,z){const near=[];for(let i=wall.base;i<end(wall);i++){const j=i*6,dx=g.rest[j]-x,dz=g.rest[j+2]-z,d=dx*dx+dz*dz;if(d<9)near.push([g.rest[j+1],d]);}if(!near.length)throw Error('Carinal fit outside source wall');near.sort((a,b)=>a[0]-b[0]);const a=near.slice(0,Math.max(3,Math.ceil(near.length*.15)));let w=0,y=0;for(const p of a){const q=1/(.4+p[1]);w+=q;y+=p[0]*q;}return y/w;}
 for(let l=0;l<2;l++)for(let r=0;r<R;r++)for(let c=0;c<C;c++){const t=r/(R-1),u=2*c/(C-1)-1,x=(7.1*(1-t)+.65*t)*u,z=start+(finish-start)*t+.8*u*u*(1-t),y=anterior(x,z)-.65+1.65*t*t+(l?1.65:0);pts.push([x,y,z]);}
 const at=(l,r,c)=>l*R*C+r*C+c,quad=(a,b,c,d)=>tris.push(a,b,c,a,c,d);
 for(let r=0;r<R-1;r++)for(let c=0;c<C-1;c++){quad(at(0,r,c),at(0,r+1,c),at(0,r+1,c+1),at(0,r,c+1));quad(at(1,r,c),at(1,r,c+1),at(1,r+1,c+1),at(1,r+1,c));}
 for(let c=0;c<C-1;c++){quad(at(0,0,c),at(0,0,c+1),at(1,0,c+1),at(1,0,c));quad(at(0,R-1,c+1),at(0,R-1,c),at(1,R-1,c),at(1,R-1,c+1));}
 for(let r=0;r<R-1;r++){quad(at(0,r+1,0),at(0,r,0),at(1,r,0),at(1,r+1,0));quad(at(0,r,C-1),at(0,r+1,C-1),at(1,r+1,C-1),at(1,r,C-1));}
 const nv=g.nv+pts.length,nt=g.nt+tris.length/3,rest=new Float32Array(nv*6),idx=new Uint16Array(nt*3),vertexFrame=new Uint8Array(nv);rest.set(g.rest);idx.set(g.idx);vertexFrame.set(g.vertexFrame);vertexFrame.fill(2,g.nv);
 let vol=0;for(let i=0;i<tris.length;i+=3){const a=pts[tris[i]],b=pts[tris[i+1]],c=pts[tris[i+2]];vol+=(a[0]*(b[1]*c[2]-b[2]*c[1])+a[1]*(b[2]*c[0]-b[0]*c[2])+a[2]*(b[0]*c[1]-b[1]*c[0]))/6;}if(Math.abs(vol)<1)throw Error('Carinal plate volume');if(vol<0)for(let i=0;i<tris.length;i+=3)[tris[i+1],tris[i+2]]=[tris[i+2],tris[i+1]];
 pts.forEach((p,i)=>rest.set(p,(g.nv+i)*6));idx.set(tris,g.idx.length);const p={id:'carinal-cartilage-v18',role:'carinal-cartilage',frame:2,base:g.nv,offset:g.idx.length,count:tris.length};refreshNormals(rest,idx,p,nv);
 return {...g,rest,idx,vertexFrame,nv,nt,parts:[...g.parts,p],airwayV18:true,carinalCartilage:{vertices:pts.length,triangles:tris.length/3,volumeMm3:Math.abs(vol),startZ:start,endZ:finish}};
}
// Conservative anterior envelope from current posed vertebral surface vertices.
// Approximation in the T4 local frame; not exact triangle-triangle intersection.
function boneEnvelope(pose,bones,ids,lower){
 const step=3,z0=-65,N=101,minY=new Float64Array(N).fill(Infinity),minX=new Float64Array(N).fill(Infinity),maxX=new Float64Array(N).fill(-Infinity),o=lower.o,a=lower.axes,proj=(x,y,z,k)=>(x-o[0])*a[k][0]+(y-o[1])*a[k][1]+(z-o[2])*a[k][2];
 for(const id of ids){const start=bones[id][6]*6,end=(id+1<bones.length?bones[id+1][6]*6:pose.length);for(let i=start;i<end;i+=6){const x=pose[i],y=pose[i+1],z=pose[i+2],b=Math.floor((proj(x,y,z,2)-z0)/step);if(b<0||b>=N)continue;const X=proj(x,y,z,0),Y=proj(x,y,z,1);minY[b]=Math.min(minY[b],Y);minX[b]=Math.min(minX[b],X);maxX[b]=Math.max(maxX[b],X);}}
 return (x,y,z)=>{const X=proj(x,y,z,0),Y=proj(x,y,z,1),b=Math.floor((proj(x,y,z,2)-z0)/step);let f=Infinity;for(let i=Math.max(0,b-1);i<=Math.min(N-1,b+1);i++)if(X>=minX[i]-2&&X<=maxX[i]+2)f=Math.min(f,minY[i]);return Number.isFinite(f)?Math.max(0,Y-f+1.5):0;};
}
function applyAirwayClearance(g,world,lower,query,extraDemand=0){
 const z0=-160,step=2,N=79,demand=new Float64Array(N),shift=new Float64Array(N),r=g.rest,nativeZ=(i,p)=>p.role==='thyroid'||p.role==='cricoid'?-4:Math.min(-4,r[i+2]-(p.frame===1?107.6:0)),knot=z=>Math.max(0,Math.min(N-1,(z-z0)/step));
 const isRigid=p=>p.role==='thyroid'||p.role==='cricoid'||(p.role==='tracheal-cartilage'&&!p.id.includes('compound'));
 const bands=[],locked=new Uint8Array(N-1);
 let samples=0,penetrating=0;
 for(let pi=0;pi<g.parts.length;pi++){
  const p=g.parts[pi],end=g.parts[pi+1]?.base??g.nv;
  let lo=Infinity,hi=-Infinity;
  for(let i=p.base*6;i<end*6;i+=6){
   const z=nativeZ(i,p);lo=Math.min(lo,z);hi=Math.max(hi,z);
   if(z<z0)continue;
   const d=query(world[i],world[i+1],world[i+2]);samples++;
   if(!(d>0))continue;
   penetrating++;const u=knot(z),a=Math.floor(u),b=Math.ceil(u);
   demand[a]=Math.max(demand[a],d);demand[b]=Math.max(demand[b],d);
  }
  if(isRigid(p)&&hi>=z0){const a=Math.floor(knot(lo)),b=Math.ceil(knot(hi));bands.push([a,b]);for(let j=a;j<b;j++)locked[j]=1;}
 }
 demand[N-1]=Math.max(demand[N-1],extraDemand||0);
 for(let i=0;i<N;i++)for(let j=Math.max(0,i-12);j<=Math.min(N-1,i+12);j++)shift[i]=Math.max(shift[i],demand[j]*(.5+.5*Math.cos(Math.PI*Math.abs(i-j)/12)));
 // A cartilage ring and its surrounding soft wall must share the same clearance.
 // Zero-slope edges form rigid bands; the remaining edges limit axial variation.
 // Two sweeps yield the minimal majorant of the initial field for these edge bounds.
 const maxStep=.65*step;
 for(let j=1;j<N;j++)shift[j]=Math.max(shift[j],shift[j-1]-(locked[j-1]?0:maxStep));
 for(let j=N-2;j>=0;j--)shift[j]=Math.max(shift[j],shift[j+1]-(locked[j]?0:maxStep));
 const at=z=>{if(z<z0)return shift[0]*smooth01((z-z0+24)/24);const u=knot(z),i=Math.floor(u),t=smooth01(u-i);return shift[i]*(1-t)+shift[Math.min(i+1,N-1)]*t;},axis=lower.axes[1],offset=axis.map(x=>-x*shift[N-1]);
 let maxResidual=0,maxBandMismatch=0;
 for(let pi=0;pi<g.parts.length;pi++){
  const p=g.parts[pi],end=g.parts[pi+1]?.base??g.nv;let min=Infinity,max=0;
  const rigid=isRigid(p);let fixed=0;
  if(rigid)for(let i=p.base*6;i<end*6;i+=6)fixed=Math.max(fixed,at(nativeZ(i,p)));
  for(let i=p.base*6;i<end*6;i+=6){
   const field=at(nativeZ(i,p)),d=rigid?fixed:field;
   if(rigid&&nativeZ(i,p)>=z0)maxBandMismatch=Math.max(maxBandMismatch,Math.abs(d-field));
   min=Math.min(min,d);max=Math.max(max,d);for(let k=0;k<3;k++)world[i+k]-=d*axis[k];
  }
  if(max-min>.0001)refreshNormals(world,g.idx,p,end);
  for(let i=p.base*6;i<end*6;i+=6)if(nativeZ(i,p)>=z0)maxResidual=Math.max(maxResidual,query(world[i],world[i+1],world[i+2]));
 }
 return {samples,penetrating,maxCorrectionMm:Math.max(...shift),maxResidualMm:maxResidual,larynxOffset:offset,larynxExtraResidualMm:Math.max(0,extraDemand-shift[N-1]),rigidBands:bands.length,maxBandMismatchMm:maxBandMismatch,method:'V20 continuous shared cartilage-wall clearance; conservative posed vertebral envelope'};
}

 // V28: preserve packed mesh and registration; retain only the exterior
 // 128 samples per section. Posterior contour correction is provisional.
 function refineTrachealExterior(g){
  if(g.version!=='V13'||!g.lowerRegistration||g.trachealExterior)throw Error('V28 requires registered V13');
  const pi=g.parts.findIndex(p=>p.id==='tracheal-soft-wall'),p=g.parts[pi],end=g.parts[pi+1]?.base??g.nv;
  const rows=73,N=128,stride=256,oldN=rows*stride,newN=rows*N;
  if(!p||end-p.base!==oldN||p.count!==37376*3)throw Error('V28 tracheal inventory');
  const map=i=>Math.floor(i/stride)*N+i%stride,outer=i=>i%stride<N,tri=[];
  for(let i=p.offset;i<p.offset+p.count;i+=3){const q=Array.from(g.idx.subarray(i,i+3));if(q.every(outer))tri.push(...q.map(map));}
  if(tri.length!==18432*3)throw Error('V28 exterior topology');
  const rest=new Float32Array((g.nv-newN)*6),idx=new Uint16Array(g.idx.length-p.count+tri.length),vertexFrame=new Uint8Array(g.nv-newN);
  rest.set(g.rest.subarray(0,p.base*6));vertexFrame.set(g.vertexFrame.subarray(0,p.base));let maxDisplacement=0;
  for(let row=0;row<rows;row++)for(let j=0;j<N;j++){
   const src=(p.base+row*stride+j)*6,dst=(p.base+row*N+j)*6;
   rest.set(g.rest.subarray(src,src+6),dst);
   // +Y posterior. Preserve junction sections and anterior/lateral arcs.
   const u=row/(rows-1),axial=smooth01(u/.14)*smooth01((1-u)/.14),rear=smooth01((Math.cos(2*Math.PI*(j-N/2)/N)-.70)/.30);
   const shift=.35*axial*rear;rest[dst+1]-=shift;maxDisplacement=Math.max(maxDisplacement,shift);
  }
  rest.set(g.rest.subarray(end*6),(p.base+newN)*6);vertexFrame.fill(p.frame,p.base,p.base+newN);vertexFrame.set(g.vertexFrame.subarray(end),p.base+newN);
  idx.set(g.idx.subarray(0,p.offset));idx.set(tri,p.offset);idx.set(g.idx.subarray(p.offset+p.count),p.offset+tri.length);
  const delta=p.count-tri.length,parts=g.parts.map((q,i)=>i<pi?q:i===pi?{...q,count:tri.length}:{...q,base:q.base-newN,offset:q.offset-delta});
  refreshNormals(rest,idx,parts[pi],p.base+newN);
  return {...g,rest,idx,vertexFrame,parts,nv:g.nv-newN,nt:g.nt-delta/3,bronchStart:g.bronchStart>=end?g.bronchStart-newN:g.bronchStart,sourceNv:g.sourceNv??g.nv,sourceNt:g.sourceNt??g.nt,trachealExterior:{verticesRemoved:newN,trianglesRemoved:delta/3,outerVertices:newN,outerTriangles:tri.length/3,maxPosteriorCorrectionMm:maxDisplacement,endSectionsUnchanged:true}};
 }
 // V29: fit three exterior boundary rings to the existing carinal surface.
 // Rest-space local registration; no welding and no added triangles.
 function fitCarinalSeams(g){
  if(!g.trachealExterior||g.carinalSeams)throw Error('V29 requires V28');
  const car=g.parts.find(p=>p.id==='carina-soft-wall-v12-preview'),r=g.rest,rest=r.slice(),reports=[],bindings=[];
  const xyz=(p,i)=>{const a=(p.base+i)*6;return [r[a],r[a+1]-(p.frame===1?3:0),r[a+2]-(p.frame===1?107.6:0)]};
  const normal=(p,i)=>Array.from(r.subarray((p.base+i)*6+3,(p.base+i)*6+6));
  const sub=(a,b)=>a.map((v,k)=>v-b[k]),add=(a,b)=>a.map((v,k)=>v+b[k]),mul=(a,k)=>a.map(v=>v*k),dot=(a,b)=>a.reduce((z,v,k)=>z+v*b[k],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>mul(a,1/(Math.hypot(...a)||1));
  function closest(p,a,b,c){
   const ab=sub(b,a),ac=sub(c,a),ap=sub(p,a),d1=dot(ab,ap),d2=dot(ac,ap);if(d1<=0&&d2<=0)return a;
   const bp=sub(p,b),d3=dot(ab,bp),d4=dot(ac,bp);if(d3>=0&&d4<=d3)return b;
   const vc=d1*d4-d3*d2;if(vc<=0&&d1>=0&&d3<=0)return add(a,mul(ab,d1/(d1-d3)));
   const cp=sub(p,c),d5=dot(ab,cp),d6=dot(ac,cp);if(d6>=0&&d5<=d6)return c;
   const vb=d5*d2-d1*d6;if(vb<=0&&d2>=0&&d6<=0)return add(a,mul(ac,d2/(d2-d6)));
   const va=d3*d6-d5*d4;if(va<=0&&d4-d3>=0&&d5-d6>=0)return add(b,mul(sub(c,b),(d4-d3)/(d4-d3+d5-d6)));
   const den=va+vb+vc;if(Math.abs(den)<1e-12)return a;return add(a,add(mul(ab,vb/den),mul(ac,vc/den)));
  }
  const faces=[];
  for(let i=car.offset;i<car.offset+car.count;i+=3){const q=Array.from(g.idx.subarray(i,i+3)),[a,b,c]=q.map(i=>xyz(car,i)),n=unit(cross(sub(b,a),sub(c,a)));faces.push({q,a,b,c,n,lo:a.map((v,k)=>Math.min(v,b[k],c[k])),hi:a.map((v,k)=>Math.max(v,b[k],c[k]))});}
  const nearest=(v,n)=>{let best=Infinity,point=null,face=null;for(const f of faces){if(dot(f.n,n)<.15)continue;let box=0;for(let k=0;k<3;k++)box+=Math.max(0,f.lo[k]-v[k],v[k]-f.hi[k])**2;if(box>=best)continue;const q=closest(v,f.a,f.b,f.c),d=dot(sub(q,v),sub(q,v));if(d<best){best=d;point=q;face=f;}}return {point,face,d:Math.sqrt(best)};};
  for(const [id,N,terminal] of [['tracheal-soft-wall',128,true],['right-main-bronchus-wall-v16',32,false],['left-main-bronchus-wall-v16',32,false]]){
   const pi=g.parts.findIndex(p=>p.id===id),p=g.parts[pi],end=g.parts[pi+1]?.base??g.nv,rows=(end-p.base)/N;if(!Number.isInteger(rows)||rows<6)throw Error('V29 section inventory');
   const boundary=terminal?rows-1:0,delta=[],before=[],links=[];
   for(let j=0;j<N;j++){const i=boundary*N+j,v=xyz(p,i),q=nearest(v,normal(p,i));if(!q.point||q.d>2)throw Error('V29 seam fit '+id+' '+q.d);before.push(q.d);delta.push(sub(q.point,v));const f=q.face,ab=sub(f.b,f.a),ac=sub(f.c,f.a),ap=sub(q.point,f.a),aa=dot(ab,ab),bb=dot(ac,ac),abac=dot(ab,ac),den=aa*bb-abac*abac;if(!(den>1e-14))throw Error('V30 degenerate seam target');const b=(bb*dot(ap,ab)-abac*dot(ap,ac))/den,c=(aa*dot(ap,ac)-abac*dot(ap,ab))/den;links.push({target:f.q.map(i=>(car.base+i)*6),weights:[1-b-c,b,c]});}
   // Taper over six sections; end vertices exactly contact a normal-compatible face.
   for(let k=0;k<6;k++){const row=terminal?boundary-k:k,w=1-smooth01(k/5);for(let j=0;j<N;j++){const i=(p.base+row*N+j)*6;for(let axis=0;axis<3;axis++)rest[i+axis]+=delta[j][axis]*w;}}
   let minRatio=Infinity,minDot=1;
   for(let i=p.offset;i<p.offset+p.count;i+=3){const ids=Array.from(g.idx.subarray(i,i+3)).map(j=>(p.base+j)*6),vec=(a,b,buf)=>[0,1,2].map(k=>buf[b+k]-buf[a+k]),old=cross(vec(ids[0],ids[1],r),vec(ids[0],ids[2],r)),now=cross(vec(ids[0],ids[1],rest),vec(ids[0],ids[2],rest)),ratio=Math.hypot(...now)/Math.hypot(...old),alignment=dot(unit(old),unit(now));minRatio=Math.min(minRatio,ratio);minDot=Math.min(minDot,alignment);}
   if(!(minRatio>.08&&minDot>0))throw Error('V29 folded triangle '+id+' '+minRatio+' '+minDot);
   refreshNormals(rest,g.idx,p,end);
   let after=0;for(let j=0;j<N;j++){const i=(p.base+boundary*N+j)*6,v=[rest[i],rest[i+1]-(p.frame===1?3:0),rest[i+2]-(p.frame===1?107.6:0)],q=nearest(v,normal(p,boundary*N+j));after=Math.max(after,q.d);}
   bindings.push({id,base:p.base,rows,N,terminal,links});reports.push({id,samples:N,beforeMaxMm:Math.max(...before),beforeMeanMm:before.reduce((a,b)=>a+b,0)/N,afterMaxMm:after,minAreaRatio:minRatio,minNormalDot:minDot});
  }
  return {...g,rest,carinalBindings:bindings,carinalSeams:{reports,addedVertices:0,addedTriangles:0,method:'V29 normal-compatible triangle projection with six-section taper; not welded'}};
 }
 // V30: barycentric material attachments follow the deformed carina.
 // Only 192 boundary links; no nearest-surface queries during animation.
 function enforceCarinalSeams(g,world,query=null){
  if(!g.carinalBindings)return null;
  let beforeMaxMm=0,afterMaxMm=0,maxCorrectionMm=0,maxBoneDemandMm=0,corrected=0;
  const reports=[];
  for(const band of g.carinalBindings){
   const {base,rows,N,terminal,links}=band,boundary=terminal?rows-1:0,part=g.parts.find(p=>p.id===band.id),delta=new Float64Array(N*3),target=new Float64Array(N*3);let before=0,after=0;
   for(let j=0;j<N;j++){
    const l=links[j],i=(base+boundary*N+j)*6;for(let k=0;k<3;k++){const a=l.target;target[j*3+k]=l.weights[0]*world[a[0]+k]+l.weights[1]*world[a[1]+k]+l.weights[2]*world[a[2]+k];delta[j*3+k]=target[j*3+k]-world[i+k];}
    before=Math.max(before,Math.hypot(delta[j*3],delta[j*3+1],delta[j*3+2]));
   }
   beforeMaxMm=Math.max(beforeMaxMm,before);
   if(before>1e-7){
    const steps=Math.min(6,rows);
    for(let k=0;k<steps;k++){const row=terminal?boundary-k:k,w=1-smooth01(k/(steps-1));if(!w)continue;for(let j=0;j<N;j++){const i=(base+row*N+j)*6;for(let a=0;a<3;a++)world[i+a]+=w*delta[j*3+a];corrected++;if(query)maxBoneDemandMm=Math.max(maxBoneDemandMm,query(world[i],world[i+1],world[i+2]));}}
    refreshNormals(world,g.idx,part,base+rows*N);
   }
   for(let j=0;j<N;j++){const i=(base+boundary*N+j)*6;after=Math.max(after,Math.hypot(world[i]-target[j*3],world[i+1]-target[j*3+1],world[i+2]-target[j*3+2]));}
   afterMaxMm=Math.max(afterMaxMm,after);maxCorrectionMm=Math.max(maxCorrectionMm,before);reports.push({id:band.id,beforeMaxMm:before,afterMaxMm:after});
  }
  return {links:g.carinalBindings.reduce((n,b)=>n+b.N,0),beforeMaxMm,afterMaxMm,maxCorrectionMm,maxBoneDemandMm,corrected,reports};
 }
 function airwayLayer(role){if(role==='airway-soft-wall'||role==='bronchial-soft-wall')return 'organs';if(role==='ligament')return 'ligaments';return ['thyroid','cricoid','tracheal-cartilage','bronchial-cartilage','carinal-cartilage'].includes(role)?'cartilage':null;}
 function create({poseDependency=null,breathingEnabled=true,gl,frame,bronchFrame,primaryWalls=false,lowerFit=false,airwayV18=false,clearance=null,larynxDemand=null,swallowState=()=>({lift:0,closure:0}),bindOffset,restore,tint,render,button=null,status,initialVisible=false,useV13=false,label='Дыхательные пути'}){
  let visible=button?button.getAttribute('aria-pressed')==='true':initialVisible,geometry=null,loading=null,error='',dirty=true,vertexBuffer=null,indexBuffer=null,world=null,uploads=0,drawCalls=0,wallDraws=0,fetches=0,contact=null,seamMotion=null,breath=0,layers=null,layerDraws={cartilage:0,organs:0,ligaments:0};
  let uploadedDependency=null,dependencyReuses=0,dependencyRebuilds=0;
  function ui(){button?.setAttribute('aria-pressed',String(visible));button?.setAttribute('aria-busy',String(!!loading));if(status){status.hidden=!error;status.textContent=error?label+': '+error:'';}}
  function fail(e){error=String(e?.message||e);visible=false;drawCalls=0;ui();console.warn('Anatomy organs:',error);}
  function load(){
   if(geometry||loading)return loading;
   error='';fetches++;
   const legacy=()=>Promise.all(paths.map(p=>fetch(p).then(r=>{if(!r.ok)throw Error('Не удалось загрузить модель ('+r.status+')');return r.text();}))).then(parts=>{
    const airway=prepare(JSON.parse(parts.join('')));return fetch('./sculpt-bronchial-fitted-v04.json').then(r=>{if(!r.ok)throw Error('Бронхи: '+r.status);return r.json();}).then(d=>{geometry=prepareBronch(airway,d);dirty=true;}).catch(e=>{geometry=airway;dirty=true;error=String(e?.message||e);console.warn('Anatomy bronchi:',error);});
   });

   const newer=()=>Promise.all(Array.from({length:16},(_,i)=>fetch('./airway-v13/pack-'+i+'.txt').then(r=>{if(!r.ok)throw Error('V13 HTTP '+r.status);return r.text();}))).then(p=>{geometry=prepareV13(JSON.parse(p.join('')));if(primaryWalls)geometry=addPrimaryBronchialWalls(geometry,{exteriorOnly:true});if(airwayV18)geometry=addCarinalCartilage(geometry);if(lowerFit){geometry=registerLowerAirway(geometry);geometry=refineTrachealExterior(geometry);geometry=fitCarinalSeams(geometry);}dirty=true;});
   loading=(useV13?newer().catch(e=>{error='V13 недоступна · резерв V8: '+String(e?.message||e);return legacy();}):legacy()).catch(fail).finally(()=>{loading=null;ui();render();});ui();return loading;
  }
  function setVisible(v){layers=null;visible=!!v;drawCalls=0;wallDraws=0;if(visible){if(!geometry)error='';load();}ui();render();}
  if(button)button.onclick=()=>setVisible(!visible);
  function invalidatePose(){dirty=true;}
  function setBreath(value){if(!breathingEnabled||!Number.isFinite(value))return false;const next=Math.round(Math.max(0,Math.min(1,value))*50)/50;if(next!==breath){breath=next;dirty=true;}return true;}
  function draw(selection=null){
   drawCalls=0;wallDraws=0;layerDraws={cartilage:0,organs:0,ligaments:0};if(selection){const next=!!(selection.cartilage||selection.organs||selection.ligaments);const was=layers?Object.values(layers).some(Boolean):visible;if(next&&!was){error='';load();}visible=next;layers={cartilage:!!selection.cartilage,organs:!!selection.organs,ligaments:!!selection.ligaments};}if(!visible||!geometry)return;
   try{
    if(!vertexBuffer){vertexBuffer=gl.createBuffer();indexBuffer=gl.createBuffer();if(!vertexBuffer||!indexBuffer)throw Error('WebGL buffer');world=new Float32Array(geometry.rest.length);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,indexBuffer);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,geometry.idx,gl.STATIC_DRAW);dirty=true;}
    gl.bindBuffer(gl.ARRAY_BUFFER,vertexBuffer);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,indexBuffer);
    let dependency=null;
    if(dirty&&poseDependency){const key=poseDependency();if(Array.isArray(key)){dependency=[...key,breath];if(uploadedDependency&&dependency.length===uploadedDependency.length&&dependency.every((x,i)=>Object.is(x,uploadedDependency[i]))){dirty=false;dependencyReuses++;}}}
    if(dirty){
     const transforms=[frame,bronchFrame].map(f=>{const o=f[0].now;return {o,axes:f.slice(1).map(a=>a.now.map((x,k)=>(x-o[k])/10))};}),r=geometry.rest;
     if(geometry.version==='V13'){const state={...swallowState(),breath};poseV13(geometry,world,transforms,state);if(geometry.airwayV18&&clearance){const query=clearance(transforms[1]);contact=applyAirwayClearance(geometry,world,transforms[1],query,larynxDemand?larynxDemand(query,transforms[0],state):0);seamMotion=enforceCarinalSeams(geometry,world,query);}else seamMotion=enforceCarinalSeams(geometry,world);}else{
     for(let i=0;i<r.length;i+=6){const kind=geometry.vertexFrame?geometry.vertexFrame[i/6]:(geometry.bronchStart!=null&&i>=geometry.bronchStart*6?1:0);const {o,axes}=transforms[kind===1?1:0];const x=r[i],y=r[i+1],z=r[i+2],nx=r[i+3],ny=r[i+4],nz=r[i+5];for(let k=0;k<3;k++){world[i+k]=o[k]+x*axes[0][k]+y*axes[1][k]+z*axes[2][k];world[i+3+k]=nx*axes[0][k]+ny*axes[1][k]+nz*axes[2][k];}if(kind===2){const u=Math.max(0,Math.min(1,(-z-104.31)/21.58553)),w=u*u*(3-2*u),b=transforms[1];for(let k=0;k<3;k++){const a=b.axes;world[i+k]=(1-w)*world[i+k]+w*(b.o[k]+x*a[0][k]+(y+3)*a[1][k]+(z+107.6)*a[2][k]);world[i+3+k]=(1-w)*world[i+3+k]+w*(nx*a[0][k]+ny*a[1][k]+nz*a[2][k]);}const l=Math.hypot(world[i+3],world[i+4],world[i+5])||1;for(let k=3;k<6;k++)world[i+k]/=l;}}
     }
     if(uploads===0)gl.bufferData(gl.ARRAY_BUFFER,world,gl.DYNAMIC_DRAW);else gl.bufferSubData(gl.ARRAY_BUFFER,0,world);uploads++;dirty=false;uploadedDependency=dependency;dependencyRebuilds++;if(typeof AnatomyRenderer!=='undefined'&&typeof AnatomyRenderer.indexedBounds==='function')for(const p of geometry.parts)p.cameraBounds=AnatomyRenderer.indexedBounds(world,geometry.idx,p.offset,p.count,p.base);
    }
    gl.uniform3f(tint,.25,.68,.82);
    for(const p of geometry.parts){const layer=airwayLayer(p.role);if(layers&&(!layer||!layers[layer]))continue;if(typeof AnatomyRenderer!=='undefined'&&typeof AnatomyRenderer.cameraVisible==='function'&&!AnatomyRenderer.cameraVisible(gl,p.cameraBounds,p.count/3))continue;if(layer)layerDraws[layer]++;if(geometry.version==='V13'){const soft=p.role==='airway-soft-wall'||p.role==='bronchial-soft-wall';gl.uniform3f(tint,...(p.role==='ligament'?[.86,.80,.69]:soft?[.66,.47,.38]:[.25,.68,.82]));}bindOffset(p.base);gl.drawElements(gl.TRIANGLES,p.count,gl.UNSIGNED_SHORT,p.offset*2);if(p.role==='bronchial-soft-wall')wallDraws++;else drawCalls++;}
   }catch(e){fail(e);}finally{restore();}
  }
  function diagnostics(){return {visible,layers:layers?{...layers}:null,layerDraws:{...layerDraws},layerMeshes:geometry?Object.fromEntries(['cartilage','organs','ligaments'].map(k=>[k,geometry.parts.filter(p=>airwayLayer(p.role)===k).map(p=>p.id)])):null,loading:!!loading,loaded:!!geometry,error,meshes:geometry?.parts.slice(0,geometry?.sourceParts??geometry?.parts.length).map(p=>p.id)||[],vertices:geometry?.sourceNv??geometry?.nv??0,triangles:geometry?.sourceNt??geometry?.nt??0,drawCalls,wallDraws,totalDrawCalls:drawCalls+wallDraws,carinalSeams:geometry?.carinalSeams||null,seamMotion,respiration:{phase:breath,caudalTravelMm:3*breath,posteriorExpansionMm:.45*breath,model:'V31 illustrative shared respiratory motion'},trachealExterior:geometry?.trachealExterior||null,primaryWallExteriorOnly:geometry?.primaryWallExteriorOnly??false,primaryWalls:geometry?.primaryWalls||[],lowerRegistration:geometry?.lowerRegistration||null,carinalCartilage:geometry?.carinalCartilage||null,contact,totalVertices:geometry?.nv||0,totalTriangles:geometry?.nt||0,uploads,fetches,poseDependencies:{reuses:dependencyReuses,rebuilds:dependencyRebuilds},bronchLoaded:geometry?.bronchStart!=null,version:geometry?.version||'V8',components:geometry?.components||null,rig:geometry?.airwayV18?'V20 shared continuous cartilage-wall clearance and continuous compound deformation':geometry?.version==='V13'?'V17 lower airway registration with V15 shared tangent-aligned curve; unvalidated seams':'temporary rigid hyoid / T4 bronchial frames; dynamic airway continuity not validated'};}
  ui();return {load,draw,invalidatePose,setBreath,setVisible,diagnostics,larynxOffset:()=>contact?.larynxOffset||[0,0,0]};
 }
 return {create,airwayLayer,cricotrachealWeight,enforceCarinalSeams,fitCarinalSeams,refineTrachealExterior,prepare,prepareBronch,prepareV13,decode,poseV13,airwayCurve,addPrimaryBronchialWalls,lowerAirwayOffset,registerLowerAirway,addCarinalCartilage,boneEnvelope,applyAirwayClearance};
})());
if(typeof module!=='undefined')module.exports=AnatomyOrgans;
