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
 function poseV13(g,world,transforms,state={}){
  const upper=transforms[0],lower=transforms[1],r=g.rest;
  const lift=Number.isFinite(state.lift)?Math.max(0,Math.min(1,state.lift)):0;
  const closure=Number.isFinite(state.closure)?Math.max(0,Math.min(1,state.closure)):0;
  const angle=(2*lift+3*closure)*Math.PI/180,co=Math.cos(angle),si=Math.sin(angle);
  const local=(t,x,y,z,k)=>t.o[k]+x*t.axes[0][k]+y*t.axes[1][k]+z*t.axes[2][k];
  const normal=(t,x,y,z,k)=>x*t.axes[0][k]+y*t.axes[1][k]+z*t.axes[2][k];
  const dot=(a,b)=>a.reduce((s,x,k)=>s+x*b[k],0),unit=a=>{const d=Math.hypot(...a)||1;return a.map(x=>x/d)},cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const blendFrame=w=>{
   const axes=upper.axes.map((a,i)=>a.map((x,k)=>x*(1-w)+lower.axes[i][k]*w)),X=unit(axes[0]),Y=unit(axes[1].map((x,k)=>x-X[k]*dot(axes[1],X))),Z=unit(cross(X,Y));
   return [X,Y,Z];
  };
  const lowerOrigin=[0,3,107.6];
  for(let pi=0;pi<g.parts.length;pi++){
   const part=g.parts[pi],start=part.base*6,end=(g.parts[pi+1]?.base??g.nv)*6;
   let cz=0,cy=0;
   for(let i=start;i<end;i+=6){cz+=r[i+2];cy+=r[i+1];}
   cz/=(end-start)/6;cy/=(end-start)/6;
   const ring=part.role==='tracheal-cartilage',thyroid=part.role==='thyroid',cricoid=part.role==='cricoid',lig=part.role==='ligament';
   const weight=z=>smooth01((-z-3)/101.31);
   // One orthonormal transform per ring or existing compound mesh.
   const w0=ring?weight(cz):0,axes0=ring?blendFrame(w0):null;
   const shift=cricoid||lig?-2*lift:0;
   for(let i=start;i<end;i+=6){
    let x=r[i],y=r[i+1],z=r[i+2],nx=r[i+3],ny=r[i+4],nz=r[i+5];
    if(thyroid){const py=y-5,pz=z-12; y=5+py*co-pz*si;z=12+py*si+pz*co;const yn=ny*co-nz*si;nz=ny*si+nz*co;ny=yn;}
    if(cricoid||lig)z+=shift;
    let w=part.frame===1?1:part.frame===2?smooth01((-z-104.31)/21.58553):part.role==='airway-soft-wall'?weight(z):ring?w0:0;
    for(let k=0;k<3;k++){
     if(part.frame===1){world[i+k]=local(lower,x,y,z,k);world[i+3+k]=normal(lower,nx,ny,nz,k);}
     else if(ring){
      const center=(1-w)*local(upper,0,cy,cz,k)+w*local(lower,0,cy+3,cz+107.6,k);
      world[i+k]=center+x*axes0[0][k]+(y-cy)*axes0[1][k]+(z-cz)*axes0[2][k];
      world[i+3+k]=nx*axes0[0][k]+ny*axes0[1][k]+nz*axes0[2][k];
     }else{
      world[i+k]=(1-w)*local(upper,x,y,z,k)+w*local(lower,x+lowerOrigin[0],y+lowerOrigin[1],z+lowerOrigin[2],k);
      world[i+3+k]=(1-w)*normal(upper,nx,ny,nz,k)+w*normal(lower,nx,ny,nz,k);
     }
    }
    const n=Math.hypot(world[i+3],world[i+4],world[i+5])||1;for(let k=3;k<6;k++)world[i+k]/=n;
   }
  }
  return world;
 }
 function create({gl,frame,bronchFrame,swallowState=()=>({lift:0,closure:0}),bindOffset,restore,tint,render,button=null,status,initialVisible=false,useV13=false,label='Хрящи дыхательных путей'}){
  let visible=button?button.getAttribute('aria-pressed')==='true':initialVisible,geometry=null,loading=null,error='',dirty=true,vertexBuffer=null,indexBuffer=null,world=null,uploads=0,drawCalls=0,fetches=0;
  function ui(){button?.setAttribute('aria-pressed',String(visible));button?.setAttribute('aria-busy',String(!!loading));if(status){status.hidden=!error;status.textContent=error?label+': '+error:'';}}
  function fail(e){error=String(e?.message||e);visible=false;drawCalls=0;ui();console.warn('Anatomy organs:',error);}
  function load(){
   if(geometry||loading)return loading;
   error='';fetches++;
   const legacy=()=>Promise.all(paths.map(p=>fetch(p).then(r=>{if(!r.ok)throw Error('Не удалось загрузить модель ('+r.status+')');return r.text();}))).then(parts=>{
    const airway=prepare(JSON.parse(parts.join('')));return fetch('./sculpt-bronchial-fitted-v04.json').then(r=>{if(!r.ok)throw Error('Бронхи: '+r.status);return r.json();}).then(d=>{geometry=prepareBronch(airway,d);dirty=true;}).catch(e=>{geometry=airway;dirty=true;error=String(e?.message||e);console.warn('Anatomy bronchi:',error);});
   });

   const newer=()=>Promise.all(Array.from({length:16},(_,i)=>fetch('./airway-v13/pack-'+i+'.txt').then(r=>{if(!r.ok)throw Error('V13 HTTP '+r.status);return r.text();}))).then(p=>{geometry=prepareV13(JSON.parse(p.join('')));dirty=true;});
   loading=(useV13?newer().catch(e=>{error='V13 недоступна · резерв V8: '+String(e?.message||e);return legacy();}):legacy()).catch(fail).finally(()=>{loading=null;ui();render();});ui();return loading;
  }
  function setVisible(v){visible=!!v;drawCalls=0;if(visible){if(!geometry)error='';load();}ui();render();}
  if(button)button.onclick=()=>setVisible(!visible);
  function invalidatePose(){dirty=true;}
  function draw(){
   drawCalls=0;if(!visible||!geometry)return;
   try{
    if(!vertexBuffer){vertexBuffer=gl.createBuffer();indexBuffer=gl.createBuffer();if(!vertexBuffer||!indexBuffer)throw Error('WebGL buffer');world=new Float32Array(geometry.rest.length);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,indexBuffer);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,geometry.idx,gl.STATIC_DRAW);dirty=true;}
    gl.bindBuffer(gl.ARRAY_BUFFER,vertexBuffer);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,indexBuffer);
    if(dirty){
     const transforms=[frame,bronchFrame].map(f=>{const o=f[0].now;return {o,axes:f.slice(1).map(a=>a.now.map((x,k)=>(x-o[k])/10))};}),r=geometry.rest;
     if(geometry.version==='V13')poseV13(geometry,world,transforms,swallowState());else{
     for(let i=0;i<r.length;i+=6){const kind=geometry.vertexFrame?geometry.vertexFrame[i/6]:(geometry.bronchStart!=null&&i>=geometry.bronchStart*6?1:0);const {o,axes}=transforms[kind===1?1:0];const x=r[i],y=r[i+1],z=r[i+2],nx=r[i+3],ny=r[i+4],nz=r[i+5];for(let k=0;k<3;k++){world[i+k]=o[k]+x*axes[0][k]+y*axes[1][k]+z*axes[2][k];world[i+3+k]=nx*axes[0][k]+ny*axes[1][k]+nz*axes[2][k];}if(kind===2){const u=Math.max(0,Math.min(1,(-z-104.31)/21.58553)),w=u*u*(3-2*u),b=transforms[1];for(let k=0;k<3;k++){const a=b.axes;world[i+k]=(1-w)*world[i+k]+w*(b.o[k]+x*a[0][k]+(y+3)*a[1][k]+(z+107.6)*a[2][k]);world[i+3+k]=(1-w)*world[i+3+k]+w*(nx*a[0][k]+ny*a[1][k]+nz*a[2][k]);}const l=Math.hypot(world[i+3],world[i+4],world[i+5])||1;for(let k=3;k<6;k++)world[i+k]/=l;}}
     }
     if(uploads===0)gl.bufferData(gl.ARRAY_BUFFER,world,gl.DYNAMIC_DRAW);else gl.bufferSubData(gl.ARRAY_BUFFER,0,world);uploads++;dirty=false;
    }
    gl.uniform3f(tint,.25,.68,.82);
    for(const p of geometry.parts){if(geometry.version==='V13'){const soft=p.role==='airway-soft-wall'||p.role==='ligament';gl.uniform3f(tint,...(soft?[.66,.47,.38]:[.25,.68,.82]));}bindOffset(p.base);gl.drawElements(gl.TRIANGLES,p.count,gl.UNSIGNED_SHORT,p.offset*2);drawCalls++;}
   }catch(e){fail(e);}finally{restore();}
  }
  function diagnostics(){return {visible,loading:!!loading,loaded:!!geometry,error,meshes:geometry?.parts.map(p=>p.id)||[],vertices:geometry?.nv||0,triangles:geometry?.nt||0,drawCalls,uploads,fetches,bronchLoaded:geometry?.bronchStart!=null,version:geometry?.version||'V8',components:geometry?.components||null,rig:geometry?.version==='V13'?'V14 segmented tracheal frames and independent thyroid/cricoid motion; illustrative, unvalidated seams':'temporary rigid hyoid / T4 bronchial frames; dynamic airway continuity not validated'};}
  ui();return {load,draw,invalidatePose,setVisible,diagnostics};
 }
 return {create,prepare,prepareBronch,prepareV13,decode,poseV13};
})());
if(typeof module!=='undefined')module.exports=AnatomyOrgans;
