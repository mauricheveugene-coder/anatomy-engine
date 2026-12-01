// Anatomy Engine 2.3.16 - independent organ cartilage layer. Original geometry, experimental registration.
const AnatomyOrgans=Object.freeze((()=>{
 const paths=Array.from({length:9},(_,i)=>'./organ-airway-v8-'+i+'.txt');
 const roles=new Set(['thyroid','cricoid','tracheal-cartilage']);
 const pivot=[0,-102,1387.2],bronchPivot=[0,-105,1279.6];
 const v13Paths=Array.from({length:14},(_,i)=>'./organ-airway-v13-'+i+'.txt');
 const v13Expected=[["thyroid-original-v3.2","thyroid",9922,19840,"d19de3c3"],["cricoid-original-v10","cricoid",3456,6912,"c17a0215"],["tracheal-ring-01","tracheal-cartilage",2022,4040,"1b2bf17d"],["tracheal-ring-02","tracheal-cartilage",2022,4040,"d64b8c8f"],["tracheal-compound-3-4","tracheal-cartilage",9269,18538,"5aa552f2"],["tracheal-ring-05","tracheal-cartilage",2022,4040,"1af0642e"],["tracheal-compound-6-7","tracheal-cartilage",9332,18660,"d5d710d3"],["tracheal-ring-08","tracheal-cartilage",2022,4040,"5656554f"],["tracheal-compound-9-10","tracheal-cartilage",9565,19126,"f45e47b8"],["tracheal-compound-11-12-13","tracheal-cartilage",13413,26822,"accd198c"],["tracheal-ring-14","tracheal-cartilage",2022,4040,"8e1a9d86"],["tracheal-compound-15-16","tracheal-cartilage",9313,18622,"5bef114e"],["tracheal-ring-17","tracheal-cartilage",2022,4040,"eee35843"],["tracheal-ring-18","tracheal-cartilage",2022,4040,"fbd26708"],["tracheal-ring-19","tracheal-cartilage",2022,4040,"d2d2709b"],["cricotracheal-ligament-v8","airway-ligament",8704,17408,"e1468572"],["tracheal-soft-wall","airway-soft-wall",18688,37376,"88702d55"],["carina-soft-wall-v13","airway-soft-wall",9741,19486,"55e5edfd"],["bronchial-cartilage-v04-fit-draft","bronchial-cartilage",58320,115200,"e6c065de"]];
 function fingerprint(v,t){let h=2166136261;for(const a of [new Float32Array(v),new Uint16Array(t)])for(const b of new Uint8Array(a.buffer))h=Math.imul(h^b,16777619);return (h>>>0).toString(16).padStart(8,'0')}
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
 function prepare(d,v13=false){
  if(v13){
   if(d.format!=='anatomy-airway-v13-f32-v1'||d.units!=='mm'||d.anchor?.join(',')!==pivot.join(',')||d.bronchAnchor?.join(',')!==bronchPivot.join(',')||d.meshes?.length!==v13Expected.length)throw Error('V13 inventory');
   for(let i=0;i<v13Expected.length;i++){const m=d.meshes[i],e=v13Expected[i];if([m.id,m.role,m.nv,m.nt,m.fingerprint].some((x,k)=>x!==e[k]))throw Error('V13 component manifest');}
  }else{
  if(d.format!=='anatomy-organ-mesh-v1'||d.units!=='mm'||d.scale!==1e7||!Array.isArray(d.anchor)||d.anchor.join(',')!==pivot.join(',')||!Array.isArray(d.meshes)||d.meshes.length!==15)throw Error('Organ inventory');
  if(new Set(d.meshes.map(m=>m.id)).size!==15||d.meshes.filter(m=>m.role==='thyroid').length!==1||d.meshes.filter(m=>m.role==='cricoid').length!==1||d.meshes.filter(m=>m.role==='tracheal-cartilage').length!==13)throw Error('Organ roles');
  for(const m of d.meshes)if(!roles.has(m.role)||!Number.isInteger(m.nv)||m.nv<3||m.nv>=65536||!Number.isInteger(m.nt)||m.nt<1||m.nt>200000)throw Error('Organ mesh bounds');
    }
  const nv=d.meshes.reduce((s,m)=>s+m.nv,0),nt=d.meshes.reduce((s,m)=>s+m.nt,0);
  if(v13?(nv!==175899||nt!==350310):(nv!==80446||nt!==160840))throw Error('Unexpected organ mesh size');
  const rest=new Float32Array(nv*6),idx=new Uint16Array(nt*3),parts=[];
  let vo=0,io=0;
  for(const m of d.meshes){
   const v=v13?new Float32Array(Int32Array.from(decode(m.v,1,3,m.nv*3)).buffer):decode(m.v,d.scale,3,m.nv*3),tri=decode(m.tri,1,1,m.nt*3);
   if(v13&&fingerprint(v,tri)!==m.fingerprint)throw Error('V13 geometry fingerprint: '+m.id);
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
  return {rest,idx,parts,nv,nt,...(v13?{previewV13:true,bronchStart:nv-58320}:{})};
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
 function create({gl,frame,bronchFrame,bindOffset,restore,tint,render,button=null,status,initialVisible=false,previewV13=false,label='Хрящи дыхательных путей'}){
  let visible=button?button.getAttribute('aria-pressed')==='true':initialVisible,geometry=null,loading=null,error='',dirty=true,vertexBuffer=null,indexBuffer=null,world=null,uploads=0,drawCalls=0,fetches=0;
  function ui(){button?.setAttribute('aria-pressed',String(visible));button?.setAttribute('aria-busy',String(!!loading));if(status){status.hidden=!error;status.textContent=error?label+': '+error:'';}}
  function fail(e){error=String(e?.message||e);visible=false;drawCalls=0;ui();console.warn('Anatomy organs:',error);}
  function loadV8(){
   return Promise.all(paths.map(p=>fetch(p).then(r=>{if(!r.ok)throw Error('Не удалось загрузить модель ('+r.status+')');return r.text();}))).then(parts=>{
    const airway=prepare(JSON.parse(parts.join('')));return fetch('./sculpt-bronchial-fitted-v04.json').then(r=>{if(!r.ok)throw Error('Бронхи: '+r.status);return r.json();}).then(d=>{geometry=prepareBronch(airway,d);dirty=true;}).catch(e=>{geometry=airway;dirty=true;error=String(e?.message||e);console.warn('Anatomy bronchi:',error);});
   });
  }
  function load(){
   if(geometry||loading)return loading;
   error='';fetches++;
   const task=previewV13?Promise.all(v13Paths.map(p=>fetch(p).then(r=>{if(!r.ok)throw Error('V13 HTTP '+r.status);return r.text();}))).then(p=>{geometry=prepare(JSON.parse(p.join('')),true);dirty=true;}).catch(async e=>{const message='V13 unavailable: '+String(e.message||e);await loadV8();error=message+(error?' · '+error:'');}):loadV8();
   loading=task.catch(fail).finally(()=>{loading=null;ui();render();});ui();return loading;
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
     if(geometry.previewV13){const {o,axes}=transforms[0],delta=bronchPivot.map((x,k)=>x-pivot[k]);transforms[1]={o:o.map((x,k)=>x+delta.reduce((a,d,i)=>a+d*axes[i][k],0)),axes};}
     for(let i=0;i<r.length;i+=6){const {o,axes}=transforms[geometry.bronchStart!=null&&i>=geometry.bronchStart*6?1:0];const x=r[i],y=r[i+1],z=r[i+2],nx=r[i+3],ny=r[i+4],nz=r[i+5];for(let k=0;k<3;k++){world[i+k]=o[k]+x*axes[0][k]+y*axes[1][k]+z*axes[2][k];world[i+3+k]=nx*axes[0][k]+ny*axes[1][k]+nz*axes[2][k];}}
     if(uploads===0)gl.bufferData(gl.ARRAY_BUFFER,world,gl.DYNAMIC_DRAW);else gl.bufferSubData(gl.ARRAY_BUFFER,0,world);uploads++;dirty=false;
    }
    gl.uniform3f(tint,.25,.68,.82);
    for(const p of geometry.parts){if(geometry.previewV13){const rgb=p.id==='carina-soft-wall-v13'?[.30,.72,.49]:p.role==='airway-soft-wall'||p.role==='airway-ligament'?[.73,.58,.41]:[.25,.68,.82];gl.uniform3f(tint,...rgb);}bindOffset(p.base);gl.drawElements(gl.TRIANGLES,p.count,gl.UNSIGNED_SHORT,p.offset*2);drawCalls++;}
   }catch(e){fail(e);}finally{restore();}
  }
  function diagnostics(){return {visible,loading:!!loading,loaded:!!geometry,error,meshes:geometry?.parts.map(p=>p.id)||[],vertices:geometry?.nv||0,triangles:geometry?.nt||0,drawCalls,uploads,fetches,bronchLoaded:geometry?.bronchStart!=null,previewRequested:previewV13,previewV13:!!geometry?.previewV13,rig:geometry?.previewV13?'C19 V13 rigid whole-airway preview; seam and physiological motion not validated':'temporary rigid hyoid / T4 bronchial frames; dynamic airway continuity not validated'};}
  ui();return {load,draw,invalidatePose,setVisible,diagnostics};
 }
 return {create,prepare,prepareBronch,prepareV13:d=>prepare(d,true),decode};
})());
if(typeof module!=='undefined')module.exports=AnatomyOrgans;
