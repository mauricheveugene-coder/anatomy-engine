// Anatomy Engine • original V166 external vascular model. Native skeleton millimetres.
// Eight welded surfaces; named cuts are sealed only at isolated selection boundaries.
// No pulse, lumen, per-frame mesh rebuilding or new animation loop.
const AnatomyVesselsV166=(()=>{
 const spec={"ids":["ascending-aorta","aortic-arch","thoracic-aorta","abdominal-aorta","brachiocephalic-trunk","right-common-carotid","right-subclavian-artery","left-common-carotid","left-subclavian-artery","superior-vena-cava","inferior-vena-cava","pulmonary-trunk","right-pulmonary-artery","right-pulmonary-vein-upper","right-pulmonary-vein-lower","right-renal-artery","right-renal-vein","right-iliac-artery","right-iliac-vein","left-pulmonary-artery","left-pulmonary-vein-upper","left-pulmonary-vein-lower","left-renal-artery","left-renal-vein","left-iliac-artery","left-iliac-vein","celiac-trunk","common-hepatic-artery","splenic-artery","left-gastric-artery","superior-mesenteric-artery","inferior-mesenteric-artery","hepatic-vein","basilar-artery","right-common-carotid-cervical","right-internal-carotid","right-external-carotid","right-facial-artery","right-superficial-temporal","right-vertebral-artery","right-internal-jugular","right-brachiocephalic-vein","right-axillary-artery","right-brachial-artery","right-radial-artery","right-ulnar-artery","right-palmar-arch","right-forearm-deep-vein","right-brachial-vein","right-axillary-vein","right-subclavian-vein","right-external-iliac-artery","right-femoral-artery","right-popliteal-artery","right-anterior-tibial-artery","right-dorsalis-pedis","right-posterior-tibial-artery","right-plantar-artery","right-fibular-artery","right-tibial-deep-vein","right-popliteal-vein","right-femoral-vein","right-external-iliac-vein","left-common-carotid-cervical","left-internal-carotid","left-external-carotid","left-facial-artery","left-superficial-temporal","left-vertebral-artery","left-internal-jugular","left-brachiocephalic-vein","left-axillary-artery","left-brachial-artery","left-radial-artery","left-ulnar-artery","left-palmar-arch","left-forearm-deep-vein","left-brachial-vein","left-axillary-vein","left-subclavian-vein","left-external-iliac-artery","left-femoral-artery","left-popliteal-artery","left-anterior-tibial-artery","left-dorsalis-pedis","left-posterior-tibial-artery","left-plantar-artery","left-fibular-artery","left-tibial-deep-vein","left-popliteal-vein","left-femoral-vein","left-external-iliac-vein"],"hidden":[0,1,9,11,12,13,14,19,20,21],"parts":[{"n":38116,"bones":[],"ranges":[[2,-1,9564],[3,-1,6204],[4,-1,1485],[5,-1,846],[6,-1,2304],[7,-1,2136],[8,-1,3000],[10,-1,17115],[15,-1,3714],[16,-1,3090],[17,-1,4878],[18,-1,3360],[22,-1,2850],[23,-1,5652],[24,-1,4767],[25,-1,4062],[26,-1,1149],[27,-1,3060],[28,-1,5574],[29,-1,2922],[30,-1,5415],[31,-1,3297],[32,-1,2895],[39,-1,1098],[40,-1,1446],[41,-1,2001],[50,-1,2058],[51,-1,1377],[62,-1,1641],[68,-1,870],[69,-1,1410],[70,-1,6648],[79,-1,2190],[80,-1,1440],[91,-1,1674],[92,-1,1668],[0,-1,4338],[1,-1,4494],[9,-1,5046],[11,-1,17541],[12,-1,17859],[13,-1,12750],[14,-1,12750],[19,-1,7311],[20,-1,10083],[21,-1,10323],[2,1,81],[2,3,93],[3,2,93],[3,15,54],[3,17,18],[3,22,42],[3,24,30],[3,26,63],[3,30,69],[3,31,33],[4,1,60],[4,5,21],[4,6,36],[5,4,21],[5,6,42],[6,4,36],[6,5,42],[6,39,54],[7,1,45],[8,1,48],[8,68,27],[10,16,60],[10,18,30],[10,23,72],[10,25,30],[10,32,45],[15,3,54],[16,10,60],[17,3,18],[17,24,18],[17,51,60],[18,10,30],[18,25,24],[18,62,66],[22,3,42],[23,10,72],[24,3,30],[24,17,18],[24,80,63],[25,10,30],[25,18,24],[25,91,60],[26,3,63],[26,27,33],[26,28,33],[26,29,12],[27,26,33],[27,29,3],[28,26,33],[28,29,21],[29,26,12],[29,27,3],[29,28,21],[30,3,69],[31,3,33],[32,10,45],[39,6,54],[40,41,42],[40,50,21],[41,9,36],[41,40,42],[41,50,39],[41,70,12],[50,40,21],[50,41,39],[51,17,60],[62,18,66],[68,8,27],[69,70,36],[69,79,30],[70,9,84],[70,41,12],[70,69,36],[70,79,30],[79,69,30],[79,70,30],[80,24,63],[91,25,60],[0,1,102],[1,0,102],[1,2,81],[1,4,60],[1,7,45],[1,8,48],[9,41,36],[9,70,84],[11,12,69],[11,19,114],[12,11,69],[12,19,42],[19,11,114],[19,12,42]]},{"n":15833,"bones":[17,11,24,46],"ranges":[[5,-1,684],[7,-1,660],[33,-1,1671],[34,-1,2565],[35,-1,5334],[36,-1,3318],[37,-1,6399],[38,-1,6105],[39,-1,10629],[40,-1,11301],[63,-1,2721],[64,-1,5328],[65,-1,3192],[66,-1,6342],[67,-1,6510],[68,-1,10713],[69,-1,11154],[5,34,63],[7,63,63],[33,39,12],[33,68,21],[34,5,63],[34,35,30],[34,36,12],[35,34,30],[35,36,18],[36,34,12],[36,35,18],[36,37,27],[36,38,39],[37,36,27],[38,36,39],[39,33,12],[39,68,9],[63,7,63],[63,64,21],[63,65,15],[64,63,21],[64,65,9],[65,63,15],[65,64,9],[65,66,24],[65,67,42],[66,65,24],[67,65,42],[68,33,21],[68,39,9]]},{"n":16665,"bones":[167,172,154,166],"ranges":[[6,-1,2067],[42,-1,4593],[43,-1,12660],[44,-1,13761],[45,-1,13512],[46,-1,3141],[47,-1,20907],[48,-1,20340],[49,-1,5211],[50,-1,3636],[6,42,63],[42,6,63],[42,43,48],[43,42,48],[43,44,18],[43,45,12],[44,43,18],[44,45,39],[44,46,24],[45,43,12],[45,44,39],[45,46,33],[46,44,24],[46,45,33],[47,48,63],[48,47,63],[48,49,87],[49,48,87],[49,50,72],[50,49,72]]},{"n":18077,"bones":[60,77,90,72],"ranges":[[8,-1,2004],[71,-1,4602],[72,-1,12609],[73,-1,13815],[74,-1,13317],[75,-1,3054],[76,-1,21066],[77,-1,20280],[78,-1,4824],[79,-1,3414],[19,-1,3789],[20,-1,2667],[21,-1,2427],[8,71,51],[71,8,51],[71,72,51],[72,71,51],[72,73,18],[72,74,12],[73,72,18],[73,74,15],[73,75,30],[74,72,12],[74,73,15],[74,75,36],[75,73,30],[75,74,36],[76,77,60],[77,76,60],[77,78,78],[78,77,78],[78,79,66],[79,78,66]]},{"n":27360,"bones":[169,189,187],"ranges":[[51,-1,2634],[52,-1,19221],[53,-1,6624],[54,-1,20373],[55,-1,5079],[56,-1,19530],[57,-1,7620],[58,-1,17676],[59,-1,31485],[60,-1,7614],[61,-1,23145],[62,-1,2967],[51,52,63],[52,51,63],[52,53,54],[53,52,54],[53,54,9],[53,56,33],[54,53,9],[54,55,27],[54,56,39],[55,54,27],[56,53,33],[56,54,39],[56,57,24],[56,58,36],[57,56,24],[58,56,36],[59,60,57],[60,59,57],[60,61,69],[61,60,69],[61,62,72],[62,61,72]]},{"n":27623,"bones":[74,95,93],"ranges":[[80,-1,2364],[81,-1,19629],[82,-1,6723],[83,-1,20715],[84,-1,4860],[85,-1,20100],[86,-1,7545],[87,-1,18219],[88,-1,31695],[89,-1,7989],[90,-1,22746],[91,-1,2970],[80,81,57],[81,80,57],[81,82,48],[82,81,48],[82,83,9],[82,85,24],[83,82,9],[83,84,30],[83,85,36],[84,83,30],[85,82,24],[85,83,36],[85,86,33],[85,87,51],[86,85,33],[87,85,51],[88,89,57],[89,88,57],[89,90,60],[90,89,60],[90,91,72],[91,90,72]]}],"chunk":524288,"triangles":286400,"vertices":143210,"namedCount":92,"size":4896612,"crc":[2148101527,1732002505,3245669990,3085406100,2468583880,1432240214,4159116548,2871003524,3185804681,4139694118]};
 // Both exterior layers share the program, but keep their own buffers, selections and loader.
 function makeLayer(spec,{key,prefix,version,material,fetchKey}){
 const enabled=typeof location==='undefined'||new URLSearchParams(location.search).get(key)!=='0';
 const hidden=new Set(spec.hidden);
 const layerIndex=i=>key==='vessels'&&i===92?9:i; // superior vena cava beyond the V161 cap
 const shaderCode=`
 attribute vec4 vesselWeights;
 uniform mat4 vesselFrame[4];
 uniform bool vesselOn;
 void skinVessel(inout vec3 P,inout vec3 N){
  mat4 f=vesselWeights.x*vesselFrame[0]+vesselWeights.y*vesselFrame[1]
        +vesselWeights.z*vesselFrame[2]+vesselWeights.w*vesselFrame[3];
  float trunk=clamp(1.0-dot(vesselWeights,vec4(1.0)),0.0,1.0);
  P=P*trunk+(f*vec4(pos,1.)).xyz;
  vec3 q=N*trunk+mat3(f)*norm;
  N=q*inversesqrt(max(dot(q,q),1.e-12));
 }
 `;
 function shader(source){
  const at=source.indexOf('void main(){'),before='fibreShade=fibreCoord;';
  if(at<0||!source.includes(before))throw Error(version+' vertex shader entry');
  return source.slice(0,at)+shaderCode+source.slice(at).replace(before,'if(vesselOn){skinVessel(P,N);}'+before);
 }
 const lut=Uint32Array.from({length:256},(_,v)=>{
  for(let i=0;i<8;i++)v=(v>>>1)^((v&1)?0xedb88320:0);
  return v;
 });
 function verify(data,index){
  if(data.length!==Math.min(spec.chunk,spec.size-index*spec.chunk))throw Error(version+' chunk size '+index);
  let hash=-1;
  for(let i=0;i<data.length;i++)hash=lut[(hash^data[i])&255]^(hash>>>8);
  if((~hash>>>0)!==spec.crc[index])throw Error(version+' checksum '+index);
 }
 function decode(buffer){
  if(buffer.byteLength!==spec.size)throw Error(version+' asset size');
  let off=0;
  const parts=spec.parts.map(({n,bones,ranges})=>{
   const pos=new Float32Array(buffer,off,n*3);off+=12*n;
   const norm=new Int8Array(buffer,off,n*3);off+=3*n;
   const bytes=new Uint8Array(n*31),rest=new Float32Array(bytes.buffer,0,n*6);
   bytes.set(new Uint8Array(buffer,off,n*7),n*24);off+=7*n;
   for(let i=0,j=0;i<pos.length;i+=3,j+=6){
    const len=Math.hypot(norm[i],norm[i+1],norm[i+2]);
    for(let k=0;k<3;k++){
     rest[j+k]=pos[i+k];rest[j+3+k]=norm[i+k]/len;
    }
   }
   const count=ranges.reduce((a,r)=>a+r[2],0);
   const tri=new Uint16Array(buffer,off,count).slice();off=(off+count*2+3)&~3;
   return {n,bones,ranges,bytes,rest,tri,vbo:null,ebo:null};
  });
  if(off!==spec.size)throw Error(version+' range layout');
  return parts;
 }
 // Draw contiguous ranges as one batch. Closing triangles only span an exposed
 // seam, never the interior of a full network. V161 already has the great vessels.
 function plan(parts,selection,heart,omit=null){
  const selected=selection.size>0;
  // A replacement exposes the same seam as an isolated filter. Keep the
  // closing triangles on the retained side, even in a whole-body view.
  const excluded=i=>omit?.has(spec.ids[layerIndex(i)]);
  const include=i=>!excluded(i)&&(selected?selection.has(spec.ids[layerIndex(i)]):!(heart&&hidden.has(i)));
  const triangles=new Uint32Array(spec.namedCount);
  let count=0;
  const batches=parts.map(p=>{
   const spans=[],byId=[];let start=0;
   for(const [id,other,n] of p.ranges){
    if(include(id)&&(other<0||excluded(other)||(selected&&!include(other)))){
     const prev=spans.at(-1);
     if(prev&&prev[0]+prev[1]===start)prev[1]+=n;
     else spans.push([start,n]);
     const idx=layerIndex(id);
     byId.push([idx,start,n]);triangles[idx]+=n/3;count+=n/3;
    }
    start+=n;
   }
   return {spans,byId};
  });
  return {batches,triangles,count};
 }
 function frames(ids,{anchor,center}){
  const controls=ids.map(id=>{
   const o=center(id);
   return {o,a:[o,...[0,1,2].map(k=>o.map((v,j)=>v+(k===j?32:0)))].map(p=>anchor(id,p))};
  });
  const matrix=new Float32Array(64);
  const update=()=>{
   for(let j=0;j<controls.length;j++){
    const {o,a}=controls[j],p=a[0].now,d=j*16;
    for(let k=0;k<3;k++){
     let shift=p[k];
     for(let i=0;i<3;i++){
      const m=(a[i+1].now[k]-p[k])/32;
      matrix[d+i*4+k]=m;shift-=o[i]*m;
     }
     matrix[d+12+k]=shift;
    }
    matrix[d+15]=1;
   }
   return matrix;
  };
  return update;
 }
 // CPU reference, requested by the fit audit only.
 function positions(part,bend,m){
  const out=bend.positions(part.rest),v=part.rest,w=part.bytes;
  for(let i=0,k=0;i<part.n;i++,k+=6){
   const start=27*part.n+4*i;
   let sum=0;
   for(let j=0;j<4;j++)sum+=w[start+j];
   if(!sum)continue;
   for(let a=0;a<3;a++){
    let q=(255-sum)*out[k+a];
    for(let j=0;j<4;j++){
     const off=16*j+a;
     if(w[start+j])q+=w[start+j]*(v[k]*m[off]+v[k+1]*m[off+4]+v[k+2]*m[off+8]+m[off+12]);
    }
    out[k+a]=q/255;
   }
  }
  return out;
 }
 function create(opts,edges,bend){
  if(!enabled||!bend||edges.length!==spec.namedCount||edges.some((p,i)=>p.id!==spec.ids[i]))return null;
  const {gl,render,bindOffset}=opts;
  const prog=gl.getParameter(gl.CURRENT_PROGRAM);
  const loc=n=>gl.getUniformLocation(prog,n);
  const skin=loc('vesselOn'),matrix=loc('vesselFrame[0]'),painted=loc('organVertexColor');
  const wc=gl.getAttribLocation(prog,'vesselWeights'),rgb=gl.getAttribLocation(prog,'fibreCoord');
  if(skin==null||matrix==null||painted==null||wc<0||rgb<0||wc===rgb)return null;
  const banks=spec.parts.map(p=>frames(p.bones,opts));
  let shown=false,parts=[],pending=null,requests=0,uploads=0,error='',view=null,ids=null,combined=false,omitted=null;
  function release(){
   for(const p of parts){
    if(p.vbo)gl.deleteBuffer(p.vbo);
    if(p.ebo)gl.deleteBuffer(p.ebo);
   }
   parts=[];view=null;ids=null;
  }
  async function load(){
   const data=new Uint8Array(spec.size);
   let next=0;
   async function worker(){
    while(shown&&next<spec.crc.length){
     const i=next++;
     requests++;
     const f='./'+prefix+String(i).padStart(2,'0')+'.bin';
     const response=await (opts[fetchKey]||fetch)(f);
     if(!response.ok)throw Error(version+' asset '+i);
     const block=new Uint8Array(await response.arrayBuffer());
     verify(block,i);data.set(block,i*spec.chunk);
    }
   }
   // Finish in-flight requests before allowing a retry. Never publish a partial mesh.
   let failed;
   await Promise.all([0,1,2].map(()=>worker().catch(e=>{failed=e;next=spec.crc.length;})));
   if(failed)throw failed;
   if(shown&&next===spec.crc.length)parts=decode(data.buffer);
  }
  function show(v){
   shown=v;
   if(!shown){release();error='';return;}
   if(parts.length||pending)return;
   error='';
   pending=load().catch(e=>{if(shown)error=String(e.message||e);}).finally(()=>{
    pending=null;
    if(shown)render();
   });
  }
  function draw(selection,heart,omit=null){
   if(!parts.length)return null;
   if(!view||ids!==selection||combined!==heart||omitted!==omit){
    view=plan(parts,selection,heart,omit);omitted=omit;ids=selection;combined=heart;
   }
   let calls=0;
   try{
    bend.begin();
    gl.uniform1i(painted,1);
    gl.enableVertexAttribArray(rgb);gl.enableVertexAttribArray(wc);
    AnatomyRenderer.drawOrganSurface(gl,material,()=>{
     for(let i=0;i<parts.length;i++){
      const p=parts[i],spans=view.batches[i].spans;
      if(!spans.length)continue;
      if(!p.vbo){
       p.vbo=gl.createBuffer();p.ebo=gl.createBuffer();
       if(!p.vbo||!p.ebo)throw Error(version+' buffers');
       gl.bindBuffer(gl.ARRAY_BUFFER,p.vbo);gl.bufferData(gl.ARRAY_BUFFER,p.bytes,gl.STATIC_DRAW);
       gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,p.ebo);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,p.tri,gl.STATIC_DRAW);
       uploads++;
      }else{
       gl.bindBuffer(gl.ARRAY_BUFFER,p.vbo);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,p.ebo);
      }
      bindOffset(0);
      gl.vertexAttribPointer(rgb,3,gl.UNSIGNED_BYTE,true,0,p.n*24);
      gl.vertexAttribPointer(wc,4,gl.UNSIGNED_BYTE,true,0,p.n*27);
      gl.uniform1i(skin,p.bones.length?1:0);
      if(p.bones.length)gl.uniformMatrix4fv(matrix,false,banks[i]());
      for(const [start,count] of spans){
       gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_SHORT,start*2);calls++;
      }
     }
    });
    return calls;
   }catch(e){error=String(e.message||e);release();return null;}
   finally{
    gl.uniform1i(skin,0);gl.uniform1i(painted,0);
    gl.disableVertexAttribArray(rgb);gl.vertexAttrib3f(rgb,0,0,0);
    gl.disableVertexAttribArray(wc);gl.vertexAttrib4f(wc,0,0,0,0);
    bend.end();
   }
  }
  function audit(selection,heart,omit=null){
   const selected=plan(parts,selection,heart,omit);
   const rows=new Map();
   parts.forEach((p,i)=>{
    const groups=selected.batches[i].byId;
    if(!groups.length)return;
    const out=positions(p,bend,banks[i]());
    for(const [id,start,count] of groups){
     if(!rows.has(id))rows.set(id,{id:spec.ids[id],geometry:{vertices:[],tri:[]}});
     const {vertices,tri}=rows.get(id).geometry,map=new Map();
     for(let j=start;j<start+count;j++){
      const a=p.tri[j];
      if(!map.has(a)){
       map.set(a,vertices.length);
       vertices.push([out[6*a],out[6*a+1],out[6*a+2]]);
      }
      tri.push(map.get(a));
     }
    }
   });
   return Array.from(rows.values());
  }
  function stats(){
   return {loaded:parts.length>0,loading:!!pending,error,requests,uploads,combined:!!view&&combined,
    residentBytes:parts.reduce((s,p)=>s+(p.vbo?p.bytes.length+p.tri.byteLength:0),0),
    triangles:view?.count||0,vertices:spec.vertices};
  }
  return {draw,show,audit,stats,ready:()=>!!parts.length,loading:()=>!!pending,triangles:i=>view?.triangles[i]||0};
 }
 return {enabled,create,shader,spec,decode,verify,positions,plan};
 }
 const vascular=makeLayer(spec,{key:'vessels',prefix:'vessels-v166-',version:'V166',material:'vessel',fetchKey:'vesselFetch'});
 return {...vascular,makeLayer};
})();
if(typeof module!=='undefined')module.exports=AnatomyVesselsV166;
