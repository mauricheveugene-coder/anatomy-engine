// Original Intestine V2 exterior meshes. Units mm, +Y posterior, +Z superior.
// Experimental rigid sacral registration. No peristalsis or validated organ contact model.
const AnatomyIntestineV2=(()=>{
 const spec=[
  {id:'colon',aliases:['colon','rectum'],nv:27092,nt:54180,color:[.72,.38,.31]},
  {id:'small-intestine',aliases:['small-intestine','duodenum'],nv:37002,nt:74000,color:[.79,.45,.39]},
  {id:'appendix',aliases:['appendix'],nv:994,nt:1984,color:[.72,.38,.31]}
 ];
 const size=spec.reduce((n,p)=>n+p.nv*24+p.nt*6,0), chunkSize=262144,origin=[0,-100,900];
 function decode(data){
  if(!(data instanceof ArrayBuffer)||data.byteLength!==size)throw Error('Intestine V2: неверный размер');
  let off=0;
  return spec.map(p=>{
   const view=new Float32Array(data,off,p.nv*6),rest=p.id==="colon"?view.slice():view;off+=p.nv*24;
   const tri=new Uint16Array(data,off,p.nt*3);off+=p.nt*6;
   for(let i=0;i<rest.length;i+=6){
    if(!Number.isFinite(rest[i])||Math.abs(rest[i])>180||!Number.isFinite(rest[i+1])||rest[i+1]<-300||rest[i+1]>20||!Number.isFinite(rest[i+2])||rest[i+2]<700||rest[i+2]>1150||Math.abs(Math.hypot(rest[i+3],rest[i+4],rest[i+5])-1)>.002)throw Error('Intestine V2: вершина');
   }
   for(let i=0;i<tri.length;i+=3)if(tri[i]>=p.nv||tri[i+1]>=p.nv||tri[i+2]>=p.nv||tri[i]===tri[i+1]||tri[i]===tri[i+2]||tri[i+1]===tri[i+2])throw Error('Intestine V2: индекс');
   // Move only the pelvic bend posteriorly. Inverse transpose transports normals.
   if(p.id==='colon'){
    for(let i=0;i<rest.length;i+=6){
     const u=Math.max(0,Math.min(1,(rest[i+2]-764)/115));
     const w=16*u*u*(1-u)*(1-u),dw=32*u*(1-u)*(1-2*u)/115;
     rest[i+1]+=19*w;
     rest[i+5]-=19*dw*rest[i+4];
     const len=Math.hypot(rest[i+3],rest[i+4],rest[i+5]);
     for(let j=3;j<6;j++)rest[i+j]/=len;
    }
   }
   return {...p,rest,tri,vbo:null,ebo:null,geometry:null,key:null,dirty:true};
  });
 }
 function create(opts){
  const anchors=[origin,...[0,1,2].map(k=>origin.map((v,i)=>v+(k===i?10:0)))].map(p=>opts.anchor(195,p.slice()));
  const enabled=opts.intestineV2!==false&&(typeof location==='undefined'||new URLSearchParams(location.search).get('bowelV2')!=='0');
  let parts=[],loading=null,error='',loaded=false,requests=0;
  function load(){
   if(!enabled||loaded||loading||error)return loading;
   requests++;
   const fetcher=opts.intestineFetch||fetch;
   loading=Promise.all(Array.from({length:Math.ceil(size/chunkSize)},(_,i)=>Promise.resolve(fetcher('./intestine-v2-'+i+'.bin')).then(r=>{if(!r.ok)throw Error('Intestine V2 HTTP '+r.status);return r.arrayBuffer();}).then(a=>{if(a.byteLength!==Math.min(chunkSize,size-i*chunkSize))throw Error('Intestine V2: размер части');return a;}))).then(chunks=>{
    const bytes=new Uint8Array(size);chunks.forEach((a,i)=>bytes.set(new Uint8Array(a),i*chunkSize));
    parts=decode(bytes.buffer);loaded=true;
   }).catch(e=>{error=String(e?.message||e);}).finally(()=>{loading=null;opts.render();});
   return loading;
  }
  function update(p){
   const f=anchors.map(a=>a.now),key=f.flat().join(',');
   if(p.key===key)return;
   const o=f[0],x=f[1].map((v,k)=>(v-o[k])/10),y=f[2].map((v,k)=>(v-o[k])/10),z=f[3].map((v,k)=>(v-o[k])/10),r=p.rest;
   const vertices=new Array(p.nv),normals=new Array(p.nv);
   for(let i=0;i<p.nv;i++){
    const j=i*6,a=r[j]-origin[0],b=r[j+1]-origin[1],c=r[j+2]-origin[2],d=r[j+3],e=r[j+4],h=r[j+5];
    vertices[i]=[o[0]+a*x[0]+b*y[0]+c*z[0],o[1]+a*x[1]+b*y[1]+c*z[1],o[2]+a*x[2]+b*y[2]+c*z[2]];
    const nx=d*x[0]+e*y[0]+h*z[0],ny=d*x[1]+e*y[1]+h*z[1],nz=d*x[2]+e*y[2]+h*z[2],l=Math.hypot(nx,ny,nz)||1;
    normals[i]=[nx/l,ny/l,nz/l];
   }
   p.geometry={vertices,normals,tri:p.tri};p.key=key;p.dirty=true;
  }
  // One static upload per mesh. Audit positions are evaluated only on demand.
  function auditElastic(p){
   const data=opts.bend.positions(p.rest);
   return {tri:p.tri,vertices:Array.from({length:p.nv},(_,i)=>[data[i*6],data[i*6+1],data[i*6+2]])};
  }
  function drawElastic(p){
   const {gl,bend,bindOffset,tint}=opts;
   try{
    bend.begin();
    if(AnatomyRenderer.cameraVisible&&!AnatomyRenderer.cameraVisible(gl,bend.bounds(p),p.nt))return 0;
    if(!p.vbo){
     p.vbo=gl.createBuffer();p.ebo=gl.createBuffer();
     if(!p.vbo||!p.ebo){release();throw Error('Intestine V2: buffers');}
     gl.bindBuffer(gl.ARRAY_BUFFER,p.vbo);gl.bufferData(gl.ARRAY_BUFFER,p.rest,gl.STATIC_DRAW);
     gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,p.ebo);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,p.tri,gl.STATIC_DRAW);
    }else{
     gl.bindBuffer(gl.ARRAY_BUFFER,p.vbo);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,p.ebo);
    }
    bindOffset(0);gl.uniform3fv(tint,p.color);
    AnatomyRenderer.drawOrganSurface(gl,p.id,()=>gl.drawElements(gl.TRIANGLES,p.tri.length,gl.UNSIGNED_SHORT,0));
    return 1;
   }finally{bend.end();}
  }
  function selected(p,ids){return !ids.size||p.aliases.some(id=>ids.has(id));}
  function release(){for(const p of parts){if(p.vbo)opts.gl.deleteBuffer(p.vbo);if(p.ebo)opts.gl.deleteBuffer(p.ebo);p.vbo=p.ebo=null;p.geometry=null;p.key=null;p.dirty=true;}}
  return {enabled,load,update,selected,release,drawElastic,auditElastic,parts:()=>parts,ready:()=>loaded,diagnostics:()=>({enabled,loaded,loading:!!loading,error,requests,triangles:parts.reduce((n,p)=>n+p.nt,0),registration:opts.bend?'V165 shared spinal bend':'Rigid sacral frame; experimental combined colon/rectum and small bowel/duodenum; remaining soft tissue contacts unverified'})};
 }
 return {create,decode,size,chunkSize,spec};
})();
if(typeof module!=='undefined')module.exports=AnatomyIntestineV2;
