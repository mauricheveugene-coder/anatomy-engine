// V163. Original exterior surfaces, millimetres in the neutral skeleton frame.
// One stomach/oesophagus shell, two disjoint index ranges for independent filters.
// Pairing the split ranges to one VBO also keeps the junction watertight in poses.
const AnatomyVisceraV163=(()=>{
 const codec=typeof AnatomyThoraxV161!=='undefined'?AnatomyThoraxV161:require('./thorax-v161.js');
 const manifest={
 "size": 8124000,
 "block": 524288,
 "spec": [
  {
   "id": "liver",
   "n": 51502,
   "count": 309000,
   "volume": 1282546.1,
   "es": 0
  },
  {
   "id": "gallbladder",
   "n": 5952,
   "count": 35700,
   "volume": 38188.96,
   "es": 0
  },
  {
   "id": "cystic-duct-stump",
   "n": 1106,
   "count": 6624,
   "volume": 401.23,
   "es": 0
  },
  {
   "id": "falciform",
   "n": 3177,
   "count": 19050,
   "volume": 3813.91,
   "es": 0
  },
  {
   "id": "round-ligament",
   "n": 1241,
   "count": 7434,
   "volume": 1152.26,
   "es": 0
  },
  {
   "id": "pancreas",
   "n": 25652,
   "count": 153900,
   "volume": 67341.78,
   "es": 0
  },
  {
   "id": "spleen",
   "n": 12852,
   "count": 77100,
   "volume": 162589.34,
   "es": 0
  },
  {
   "id": "diaphragm",
   "n": 58997,
   "count": 353994,
   "volume": 155147.45,
   "es": 0
  },
  {
   "id": "right-kidney",
   "n": 12252,
   "count": 73500,
   "volume": 152275.99,
   "es": 0
  },
  {
   "id": "right-adrenal",
   "n": 3052,
   "count": 18300,
   "volume": 9824.61,
   "es": 0
  },
  {
   "id": "right-ureter",
   "n": 5260,
   "count": 31548,
   "volume": 7055.7,
   "es": 0
  },
  {
   "id": "left-kidney",
   "n": 12252,
   "count": 73500,
   "volume": 145220.62,
   "es": 0
  },
  {
   "id": "left-adrenal",
   "n": 3052,
   "count": 18300,
   "volume": 9598.35,
   "es": 0
  },
  {
   "id": "left-ureter",
   "n": 5260,
   "count": 31548,
   "volume": 7374.63,
   "es": 0
  },
  {
   "id": "bladder",
   "n": 10702,
   "count": 64200,
   "volume": 161700.24,
   "es": 0
  },
  {
   "id": "stomach",
   "n": 58502,
   "count": 351000,
   "volume": 566783.76,
   "es": 138711
  }
 ],
 "crc": [
  3633537217,
  3769704964,
  2148325787,
  273493365,
  600545561,
  2697991368,
  4015761070,
  1807694904,
  998818603,
  6857535,
  2802856547,
  797136626,
  2089379449,
  886912950,
  627837402,
  2835235716
 ]
};
 const {size,block,crc,spec}=manifest;
 for(const p of spec)p.ranges=[[0,p.count]];
 const verify=(bytes,i)=>codec.verify(bytes,i,manifest);
 function decode(buffer){
  return codec.decode(buffer,manifest).map(p=>{
   p.layer=p.id==='diaphragm'?'thorax':'abdominal';
   p.parent=['gallbladder','falciform','round-ligament','cystic-duct-stump'].includes(p.id)?'liver':null;
   return p;
  });
 }
 function smooth(x){x=Math.min(1,Math.max(0,x));return x*x*(3-2*x);}
 function create(opts){
  const {gl,anchor,lumbar,thoracic,bones,bindOffset,render,bend}=opts;
  const T=thoracic.at(-1),K=lumbar[0],S=195;
  const cervical=bones.findIndex(b=>/^sixth cervical vertebra$/i.test(b[0]));
  const frames=new Map();
  function frame(id){
   if(!frames.has(id)){
    const o=opts.center(id);
    const a=[o,...[0,1,2].map(j=>o.map((v,k)=>v+(k===j?32:0)))].map(p=>anchor(id,p));
    frames.set(id,{o,a});
   }
   return id;
  }
  const bonesFor=id=>{
   if(id==='stomach')return [T,thoracic[3],cervical<0?thoracic[0]:cervical,S];
   if(id.endsWith('-ureter'))return [K,lumbar[2],S];
   if(id.endsWith('-kidney')||id.endsWith('-adrenal'))return [K];
   if(id==='diaphragm')return [thoracic[9]];
   if(id==='pancreas')return [lumbar[1]];
   return [id==='bladder'?S:T];
  };
  // Anchors must exist before the first skeleton update, even on a cold load.
  const routes=bend?null:new Map(spec.map(p=>[p.id,bonesFor(p.id).map(frame)]));
  const pose=id=>{const f=frames.get(id);return codec.matrix(f.a,f.o);};
  function rig(p){
   p.route=routes.get(p.id);
   if(p.route.length===1)return;
   const blend=p.blend=new Float32Array(p.n),pair=p.pair=new Uint8Array(p.n);
   for(let i=0;i<p.n;i++){
    const x=p.rest[6*i],z=p.rest[6*i+2];
    // Match the sacral frame of Intestine V2 at the pylorus and of the
    // bladder at the two distal ureter ends. The cardia follows T12.
    if(p.id==='stomach'){
     if(z>1280){pair[i]=1;blend[i]=smooth((z-1280)/116);}
     else if(z>1155)blend[i]=smooth((z-1155)/125);
     else{pair[i]=3;blend[i]=smooth((15-x)/24)*smooth((1110-z)/30);}
    }else if(z>941)blend[i]=smooth((990-z)/49);
    else{pair[i]=1;blend[i]=smooth((941-z)/96);}
   }
  }
  function skin(p,matrices){
   const out=p.cpu||(p.cpu=new Float32Array(p.rest.length)),r=p.rest;
   if(matrices.length===1)return codec.transform(r,out,matrices[0]);
   for(let i=0;i<p.n;i++){
    const pair=p.pair[i],weight=p.blend[i],j=i*6;
    const a=matrices[pair===3?0:pair],b=matrices[pair===3?3:pair+1];
    for(let k=0;k<3;k++){
     const x=a[k]+weight*(b[k]-a[k]),y=a[4+k]+weight*(b[4+k]-a[4+k]),z=a[8+k]+weight*(b[8+k]-a[8+k]);
     out[j+k]=r[j]*x+r[j+1]*y+r[j+2]*z+a[12+k]+weight*(b[12+k]-a[12+k]);
     out[j+k+3]=r[j+3]*x+r[j+4]*y+r[j+5]*z;
    }
    const l=1/(Math.sqrt(out[j+3]**2+out[j+4]**2+out[j+5]**2)||1);
    for(let k=3;k<6;k++)out[j+k]*=l;
   }
   return out;
  }
  let parts=[],loading=null,error='',bindings=null,requests=0,uploads=0;
  const active=new Set(),handlers=new Set();
  async function fetchAll(){
   const bytes=new Uint8Array(size);
   let next=0;
   async function worker(){
    while(next<crc.length){
     const i=next++;
     try{
      const response=await (opts.visceraFetch||fetch)('./viscera-v163-'+String(i).padStart(2,'0')+'.bin');
      if(!response.ok)throw Error('V163 HTTP '+response.status);
      const chunk=new Uint8Array(await response.arrayBuffer());
      verify(chunk,i);bytes.set(chunk,i*block);
     }catch(e){next=crc.length;throw e;}
    }
   }
   await Promise.all([worker(),worker(),worker()]);
   const items=decode(bytes.buffer);
   if(!bend)items.forEach(rig);
   return items;
  }
  function release(p){
   if(p.vbo)gl.deleteBuffer(p.vbo);
   if(p.ebo)gl.deleteBuffer(p.ebo);
   p.vbo=p.ebo=p.cpu=p.poseKey=null;
  }
  function show(layer,visible,ids){
   const relevant=!ids.size||spec.some(p=>ids.has(p.id)&&(p.id==='diaphragm'?'thorax':'abdominal')===layer)||
     (layer==='digestive'&&ids.has('esophagus'));
   if(!visible||!relevant){
    active.delete(layer);
    for(const p of parts){
     if(!active.has(p.layer)&&!(p.es&&active.has('digestive')))release(p);
    }
    if(!active.size)error='';
    return;
   }
   active.add(layer);
   if(!parts.length&&!loading&&!error){
    requests++;
    loading=fetchAll().then(result=>{parts=result;}).catch(e=>{
     if(active.size)error=String(e.message||e);
    }).finally(()=>{
     loading=null;
     if(active.size){for(const sync of handlers)sync();render();}
    });
   }
   return loading;
  }
  function selected(layer,ids,fn){
   for(const p of parts){
    const es=layer==='digestive';
    if(es?!p.es:p.layer!==layer)continue;
    const id=es?'esophagus':p.id;
    if(ids.size&&!ids.has(id)&&!(p.parent&&ids.has(p.parent)))continue;
    fn(p,id,es?p.count-p.es:0,es?p.es:p.count-p.es);
   }
  }
  function locate(){
   const prog=gl.getParameter(gl.CURRENT_PROGRAM);
   const color=gl.getAttribLocation(prog,'fibreCoord');
   const u=name=>gl.getUniformLocation(prog,name);
   const matrix=u('rigidMatrix'),enabled=u('rigidEnabled'),painted=u('organVertexColor');
   if(color<0||painted==null)throw Error('V163: colour binding');
   return {color,matrix,enabled,painted,gpu:enabled!=null&&matrix!=null};
  }
  function draw(layer,ids){
   if(!active.has(layer)||!parts.length)return 0;
   const b=bindings||(bindings=locate());
   let calls=0;
   try{
    bend?.begin();
    gl.uniform1i(b.painted,1);
    gl.enableVertexAttribArray(b.color);
    selected(layer,ids,(p,id,start,count)=>{
     const rigid=!bend&&b.gpu&&p.route.length===1;
     const m=bend?null:p.route.map(pose);
     if(!p.vbo){
      p.vbo=gl.createBuffer();p.ebo=gl.createBuffer();
      if(!p.vbo||!p.ebo){release(p);throw Error('V163: buffers');}
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,p.ebo);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,p.tri,gl.STATIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER,p.vbo);
      gl.bufferData(gl.ARRAY_BUFFER,p.bytes,rigid||bend?gl.STATIC_DRAW:gl.DYNAMIC_DRAW);
      uploads++;
     }
     gl.bindBuffer(gl.ARRAY_BUFFER,p.vbo);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,p.ebo);
     if(b.gpu)gl.uniform1i(b.enabled,rigid?1:0);
     if(rigid)gl.uniformMatrix4fv(b.matrix,false,m[0]);
     else if(!bend){
      const key=m.join('|');
      if(p.poseKey!==key){
       gl.bufferSubData(gl.ARRAY_BUFFER,0,skin(p,m));p.poseKey=key;uploads++;
      }
     }
     AnatomyRenderer.drawOrganSurface(gl,id,()=>{
      bindOffset(0);gl.vertexAttribPointer(b.color,3,gl.UNSIGNED_BYTE,true,0,p.n*24);
      gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_SHORT,2*start);calls++;
     });
    });
   }finally{
    bend?.end();
    gl.disableVertexAttribArray(b.color);gl.vertexAttrib3f(b.color,0,0,0);
    gl.uniform1i(b.painted,0);
    if(b.gpu)gl.uniform1i(b.enabled,0);
   }
   return calls;
  }
  function audit(layer,ids){
   const result=[];
   selected(layer,ids,(p,id,start,count)=>{
    // Compact the shared shell by index range so fit bounds stay independent.
    const out=bend?bend.positions(p.rest):skin(p,p.route.map(pose)),vertices=[],tri=new Uint16Array(count);
    const map=new Int32Array(p.n).fill(-1);
    for(let j=0;j<count;j++){
     const i=p.tri[start+j];
     if(map[i]<0){map[i]=vertices.length;vertices.push([out[6*i],out[6*i+1],out[6*i+2]]);}
     tri[j]=map[i];
    }
    result.push({id,geometry:{vertices,tri,volume:p.es||bend?undefined:p.volume}});
   });
   return result;
  }
  function info(id){
   const p=parts.find(p=>p.id===(id==='esophagus'?'stomach':id));
   if(!p)return null;
   const item={id,triangles:(id==='esophagus'?p.es:p.count-p.es)/3,bone:bend?bonesFor(p.id)[0]:p.route[0]};
   if(!p.es){item.volume=item.restVolume=p.volume;if(!bend)item.posedVolume=p.volume;}
   return item;
  }
  function diagnostics(){
   return {loaded:!!parts.length,loading:!!loading,requests,error,uploads,elastic:!!bend,gpu:!!bend||bindings?.gpu,
    active:[...active],triangles:parts.reduce((s,p)=>s+p.count/3,0),
    residentBytes:parts.reduce((s,p)=>s+(p.vbo?p.bytes.byteLength+p.tri.byteLength:0),0)};
  }
  return {show,draw,audit,info,diagnostics,elastic:!!bend,ready:()=>!!parts.length,onChange:fn=>handlers.add(fn)};
 }
 return {create,decode,verify,spec,size,block};
})();
if(typeof module!=='undefined')module.exports=AnatomyVisceraV163;
