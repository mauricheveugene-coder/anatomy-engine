// Original V4 lung lobes and static external heart, registered in native skeleton mm.
// +X is the subject's left, +Y posterior. The existing airway layer owns the bronchi.
// Each part contains float32 XYZ, signed normalized byte normals, RGB and 16-bit
// index ranges. A base vertex per range preserves all triangles on WebGL 1.
const AnatomyThoraxV161=(()=>{
 const spec=[{"id": "right-lung", "n": 53716, "volume": 1217335.4, "ranges": [[0, 322260]]}, {"id": "left-lung", "n": 41004, "volume": 1064390.2, "ranges": [[0, 246000]]}, {"id": "heart", "n": 226765, "volume": 681434.3, "ranges": [[0, 240945], [40000, 378225], [103217, 380970], [166762, 359790]]}];
 const {size,block,crc}={"size": 9643112, "block": 524288, "crc": [587726958, 871163078, 2628337146, 3860598291, 3891123748, 3357891225, 2368761945, 2668082877, 1061846995, 210173586, 2018720117, 2413231924, 213196504, 2713674598, 4237921049, 194637662, 2184315647, 1994238552, 2825930777]};
 const table=Uint32Array.from({length:256},(_,c)=>{
  for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);
  return c;
 });
 function verify(bytes,i,asset={size,block,crc}){
  if(bytes.length!==Math.min(asset.block,asset.size-i*asset.block))throw Error('Thorax V161: chunk length '+i);
  let hash=-1;
  for(let j=0;j<bytes.length;j++)hash=(hash>>>8)^table[(hash^bytes[j])&255];
  if((~hash>>>0)!==asset.crc[i])throw Error('Thorax V161: checksum '+i);
 }
 function decode(buffer,asset={size,spec}){
  if(buffer.byteLength!==asset.size)throw Error('Thorax V161: asset length');
  let off=0;
  return asset.spec.map(item=>{
   const {n,ranges}=item, count=ranges.reduce((s,r)=>s+r[1],0);
   const positions=new Float32Array(buffer,off,n*3);off+=12*n;
   const normals=new Int8Array(buffer,off,n*3);off+=3*n;
   const rgb=new Uint8Array(buffer,off,n*3);off+=3*n;
   const tri=new Uint16Array(buffer,off,count);off=(off+count*2+3)&~3;
   // The existing binder expects position and normal with a stride of 24 bytes.
   // Append colour in the same allocation to keep one vertex buffer per organ.
   const bytes=new Uint8Array(n*27),rest=new Float32Array(bytes.buffer,0,n*6);
   bytes.set(rgb,n*24);
   for(let i=0,j=0;i<positions.length;i+=3,j+=6){
    const l=1/Math.hypot(normals[i],normals[i+1],normals[i+2]);
    for(let k=0;k<3;k++){
     rest[j+k]=positions[i+k];rest[j+3+k]=normals[i+k]*l;
    }
   }
   return {...item,bytes,rest,tri:tri.slice(),vbo:null,ebo:null,poseKey:null};
  });
 }
 // One thoracic frame for the lobes, myocardial surface, coronary tree and great
 // vessels. Anchor positions are read after each pose, including when re-enabled.
 function matrix(frame,origin){
  const o=frame[0].now,m=new Float32Array(16);
  for(let k=0;k<3;k++){
   let t=o[k];
   for(let j=0;j<3;j++){
    const a=(frame[j+1].now[k]-o[k])/32;
    m[4*j+k]=a;t-=a*origin[j];
   }
   m[12+k]=t;
  }
  m[15]=1;return m;
 }
 function transform(src,dst,m){
  for(let i=0;i<src.length;i+=6){
   for(let j=0;j<=3;j+=3){
    const x=src[i+j],y=src[i+j+1],z=src[i+j+2];
    for(let k=0;k<3;k++)dst[i+j+k]=x*m[k]+y*m[4+k]+z*m[8+k]+(j?0:m[12+k]);
   }
  }
  return dst;
 }
 function geometry(p,m,bend){
  const v=bend?bend.positions(p.rest):transform(p.rest,new Float32Array(p.rest.length),m);
  const vertices=Array.from({length:p.n},(_,i)=>[v[6*i],v[6*i+1],v[6*i+2]]);
  const tri=new Uint32Array(p.tri.length);let i=0;
  for(const [base,count] of p.ranges)for(const end=i+count;i<end;i++)tri[i]=base+p.tri[i];
  return {vertices,tri,volume:p.volume};
 }
 function create(opts,L){
  const {gl,anchor,thoracic,render,bindOffset,bend}=opts;
  const origin=[0,-105,1279.6].map((x,i)=>x+L.cageShift[i]);
  const frame=[origin,...[0,1,2].map(j=>origin.map((x,k)=>x+(j===k?32:0)))].map(p=>anchor(thoracic[3],p));
  const pose=()=>{
   const m=matrix(frame,origin);
   for(let k=0;k<3;k++)for(let j=0;j<3;j++)m[12+k]+=m[j*4+k]*L.cageShift[j];
   return m;
  };
  let parts=[],loading=null,error='',requests=0,uploads=0,bindings=null,active=false;
  async function fetchAll(){
   const data=new Uint8Array(size);
   let next=0;
   async function worker(){
    while(next<crc.length){
     const i=next++,url='./thorax-v161-'+String(i).padStart(2,'0')+'.bin';
     const response=await (opts.thoraxFetch||fetch)(url);
     if(!response.ok)throw Error('Thorax V161: HTTP '+response.status);
     const bytes=new Uint8Array(await response.arrayBuffer());
     verify(bytes,i);data.set(bytes,i*block);
    }
   }
   await Promise.all([worker(),worker(),worker()]);
   const decoded=decode(data.buffer);
   if(bend&&L.cageShift.some(x=>Math.abs(x)>1e-8)){
    for(const p of decoded)for(let i=0;i<p.rest.length;i+=6)for(let k=0;k<3;k++)p.rest[i+k]+=L.cageShift[k];
   }
   return decoded;
  }
  function show(visible,selected){
   active=visible&&(!selected.size||spec.some(p=>selected.has(p.id)));
   if(!active){release();error='';return;}
   if(!parts.length&&!loading&&!error){
    requests++;
    loading=fetchAll().then(result=>{parts=result;error='';}).catch(e=>{
     if(active)error=String(e?.message||e);
    }).finally(()=>{loading=null;if(active)render();});
   }
   return loading;
  }
  function release(){
   for(const p of parts){
    if(p.vbo)gl.deleteBuffer(p.vbo);
    if(p.ebo)gl.deleteBuffer(p.ebo);
    p.vbo=p.ebo=p.poseKey=p.cpu=null;
   }
  }
  function locate(){
   const program=gl.getParameter(gl.CURRENT_PROGRAM);
   const color=gl.getAttribLocation(program,'fibreCoord');
   const enabled=gl.getUniformLocation(program,'rigidEnabled');
   const matrix=gl.getUniformLocation(program,'rigidMatrix');
   const painted=gl.getUniformLocation(program,'organVertexColor');
   if(color<0||painted==null)throw Error('Thorax V161: colour binding');
   return {color,enabled,matrix,painted,gpu:enabled!=null&&matrix!=null};
  }
  function draw(selected){
   const b=bindings||(bindings=locate()),m=bend?null:pose(),key=b.gpu||bend?null:m.join(',');
   let calls=0;
   try{
    if(bend)bend.begin();
    else if(b.gpu){gl.uniform1i(b.enabled,1);gl.uniformMatrix4fv(b.matrix,false,m);}
    gl.uniform1i(b.painted,1);
    gl.enableVertexAttribArray(b.color);
    for(const p of parts){
     if(selected.size&&!selected.has(p.id))continue;
     if(!p.vbo){
      p.vbo=gl.createBuffer();p.ebo=gl.createBuffer();
      if(!p.vbo||!p.ebo)throw Error('Thorax V161: buffers');
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,p.ebo);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,p.tri,gl.STATIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER,p.vbo);
      gl.bufferData(gl.ARRAY_BUFFER,p.bytes,b.gpu||bend?gl.STATIC_DRAW:gl.DYNAMIC_DRAW);
      uploads++;
     }
     gl.bindBuffer(gl.ARRAY_BUFFER,p.vbo);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,p.ebo);
     if(!bend&&!b.gpu&&p.poseKey!==key){
      p.cpu=p.cpu||new Float32Array(p.rest.length);
      gl.bufferSubData(gl.ARRAY_BUFFER,0,transform(p.rest,p.cpu,m));
      p.poseKey=key;uploads++;
     }
     AnatomyRenderer.drawOrganSurface(gl,p.id,()=>{
      let off=0;
      for(const [base,count] of p.ranges){
       bindOffset(base);
       gl.vertexAttribPointer(b.color,3,gl.UNSIGNED_BYTE,true,0,p.n*24+3*base);
       gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_SHORT,off);
       off+=2*count;calls++;
      }
     });
    }
   }finally{
    bend?.end();
    gl.disableVertexAttribArray(b.color);gl.vertexAttrib3f(b.color,0,0,0);
    gl.uniform1i(b.painted,0);
    if(b.gpu)gl.uniform1i(b.enabled,0);
   }
   return calls;
  }
  function audit(selected){
   const m=pose();
   return parts.filter(p=>!selected.size||selected.has(p.id)).map(p=>({id:p.id,geometry:geometry(p,m,bend)}));
  }
  function diagnostics(){
   return {loaded:parts.length===spec.length,loading:!!loading,requests,error,uploads,
    active:active&&!!parts.length,gpu:!!bend||bindings?.gpu,residentBytes:parts.reduce((s,p)=>s+(p.vbo?p.bytes.byteLength+p.tri.byteLength:0),0),
    triangles:parts.reduce((s,p)=>s+p.tri.length/3,0)};
  }
  return {show,draw,audit,release,pose,diagnostics,ready:()=>!!parts.length,parts:()=>parts};
 }
 return {create,decode,verify,geometry,transform,matrix,spec,size,block};
})();
if(typeof module!=='undefined')module.exports=AnatomyThoraxV161;
