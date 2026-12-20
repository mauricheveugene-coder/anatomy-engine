// Four compact bend poses in skeleton millimetres. No clock, spring or vertex targets.
// +X subject's left, +Y posterior. Rows run from sacrum to C6. The small offsets
// soften the transition at the waist. They are art controls, not clinical data.
const AnatomyOrganBendV165=(()=>{
 const start=840,step=103;
 const poses={
  forward: [[0,0,0],[0,4,3],[0,5,7],[0,2,4],[0,0,0],[0,0,0]],
  backward:[[0,0,0],[0,-3,-4],[0,-4,-7],[0,-2,-4],[0,0,0],[0,0,0]],
  left:    [[0,0,0],[-3,0,0],[-5,0,0],[-2,0,0],[0,0,0],[0,0,0]],
  right:   [[0,0,0],[3,0,0],[5,0,0],[2,0,0],[0,0,0],[0,0,0]]
 };
 // Small transverse compensation in the mobile abdominal stations only.
 const transverse=[0,0.07,0.055,0.025,0,0];
 const programs=new WeakMap();
 const enabled=typeof location==='undefined'||new URLSearchParams(location.search).get('organBend')!=='0';

 // A quadratic B-spline in rest height. Only three of the six transforms
 // contribute at a vertex. Constant indices work on WebGL 1 as well.
 const glsl=`
 uniform bool organBendOn;
 uniform mat4 organBendFrame[6];
 void bendOrgan(inout vec3 p,inout vec3 n){
  float u=clamp((p.z-${start}.0)/${step}.0,0.0,6.0);
  mat4 a,b,c;
  if(u<1.0){a=organBendFrame[0];b=a;c=organBendFrame[1];}
  else if(u<2.0){a=organBendFrame[0];b=organBendFrame[1];c=organBendFrame[2];}
  else if(u<3.0){a=organBendFrame[1];b=organBendFrame[2];c=organBendFrame[3];}
  else if(u<4.0){a=organBendFrame[2];b=organBendFrame[3];c=organBendFrame[4];}
  else if(u<5.0){a=organBendFrame[3];b=organBendFrame[4];c=organBendFrame[5];}
  else{a=organBendFrame[4];b=organBendFrame[5];c=b;}
  float t=u-min(floor(u),5.0),s=1.0-t;
  mat4 da=a-b,dc=c-b;
  mat4 m=b+da*(0.5*s*s)+dc*(0.5*t*t);
  vec4 q=vec4(p,1.0);
  vec3 x=m[0].xyz,y=m[1].xyz;
  vec3 z=m[2].xyz+((dc*t-da*s)*q).xyz/${step}.0;
  // Cofactor of the deformation gradient transports normals through stretch.
  vec3 v=cross(y,z)*n.x+cross(z,x)*n.y+cross(x,y)*n.z;
  n=v*inversesqrt(max(dot(v,v),1.e-12));
  p=(m*q).xyz;
 }
 `;
 function shader(src,rigid){
  const main='void main(){',i=src.indexOf(main);
  if(i<0)throw Error('Missing vertex entry');
  let body=src.slice(i+main.length);
  if(!rigid)body='vec3 P=pos,N=norm;'+body.replace(/\bpos\b/g,'P').replace(/\bnorm\b/g,'N');
  const at=body.indexOf('fibreShade=fibreCoord;');
  if(at<0)throw Error('Missing surface entry');
  return src.slice(0,i)+glsl+main+body.slice(0,at)+'if(organBendOn){bendOrgan(P,N);}'+body.slice(at);
 }
 function register(gl,program){
  const on=gl.getUniformLocation(program,'organBendOn');
  const matrices=gl.getUniformLocation(program,'organBendFrame[0]');
  if(on!=null&&matrices!=null)programs.set(gl,{on,matrices});
 }
 // Reference mapping for explicit fit queries only. Never run this loop on draw.
 function transform(src,out,f){
  for(let i=0;i<src.length;i+=6){
   const x=src[i],y=src[i+1],z=src[i+2];
   const u=Math.max(0,Math.min(6,(z-start)/step)),j=Math.min(5,Math.floor(u)),t=u-j,s=1-t;
   const a=16*Math.max(0,j-1),b=16*j,c=16*Math.min(5,j+1),wa=.5*s*s,wc=.5*t*t;
   for(let k=0;k<3;k++){
    const v=f[b+k]*x+f[b+4+k]*y+f[b+8+k]*z+f[b+12+k];
    const l=f[a+k]*x+f[a+4+k]*y+f[a+8+k]*z+f[a+12+k];
    const h=f[c+k]*x+f[c+4+k]*y+f[c+8+k]*z+f[c+12+k];
    out[i+k]=v+wa*(l-v)+wc*(h-v);
   }
  }
  return out;
 }
 function create({gl,bones,center,lumbar,thoracic,anchor}){
  const loc=programs.get(gl);
  if(!enabled||!loc)return null;
  const neck=bones.findIndex(b=>/^sixth cervical vertebra$/i.test(b[0]));
  const ids=[195,lumbar[2],thoracic.at(-1),thoracic[6],thoracic[3],neck];
  if(ids.some(id=>!bones[id]))return null;
  const frames=ids.map(id=>{
   const o=center(id);
   return {o,points:[o,...[0,1,2].map(j=>o.map((v,k)=>v+(k===j?32:0)))].map(p=>anchor(id,p))};
  });
  const matrix=new Float32Array(16*6),snapshot=new Float64Array(6*12).fill(NaN);
  const weights={forward:0,backward:0,left:0,right:0};
  let revision=0,uploaded=-1,uploads=0,prepared=false,neutral=true;
  function refresh(){
   let index=0,changed=false;
   for(const f of frames)for(const p of f.points)for(let k=0;k<3;k++){
    const x=p.now[k];
    if(snapshot[index]!==x){snapshot[index]=x;changed=true;}
    index++;
   }
   if(!changed)return;
   for(let i=0;i<6;i++){
    const f=frames[i],o=f.points[0].now,d=i*16;
    for(let k=0;k<3;k++){
     let offset=o[k];
     for(let j=0;j<3;j++){
      const v=(f.points[j+1].now[k]-o[k])/32;
      matrix[d+4*j+k]=v;offset-=v*f.o[j];
     }
     matrix[d+12+k]=offset;
    }
    matrix[d+15]=1;
   }
   // Chest up relative to the pelvis ignores world translation, camera and yaw.
   const tilt=k=>matrix[k]*matrix[72]+matrix[k+1]*matrix[73]+matrix[k+2]*matrix[74];
   const x=tilt(0),y=tilt(4);
   const gain=1/Math.max(.60,Math.hypot(x,y));
   weights.forward=Math.max(0,-y)*gain;weights.backward=Math.max(0,y)*gain;
   weights.left=Math.max(0,x)*gain;weights.right=Math.max(0,-x)*gain;
   for(const name in weights){
    const w=weights[name];if(!w)continue;
    for(let i=1;i<=3;i++){
     const [a,b,c]=poses[name][i];
     for(let k=0;k<3;k++)matrix[i*16+12+k]+=w*(matrix[k]*a+matrix[k+4]*b+matrix[k+8]*c);
    }
   }
   // Narrow slightly on extension, widen on flexion around the belly centre.
   // Preserve the pelvic and airway attachments. No volume solver.
   for(let i=1;i<=3;i++){
    const width=transverse[i]*(weights.forward-weights.backward);
    for(let k=0;k<3;k++){
     const d=i*16+k;
     matrix[d+12]+=matrix[d+4]*110*width;
     matrix[d]*=1+width;matrix[d+4]*=1+width;
    }
   }
   neutral=true;
   for(let i=0;i<matrix.length;i++)if(Math.abs(matrix[i]-((i%16)%5===0?1:0))>1.e-7){neutral=false;break;}
   revision++;
  }
  function begin(){
   if(!prepared){refresh();prepared=true;}
   if(neutral)return;
   if(uploaded!==revision||loc.owner!==matrix){
    gl.uniformMatrix4fv(loc.matrices,false,matrix);
    uploaded=revision;loc.owner=matrix;uploads++;
   }
   gl.uniform1i(loc.on,1);
  }
  function end(){if(!neutral)gl.uniform1i(loc.on,0);}
  function positions(src){
   refresh();
   return transform(src,new Float32Array(src.length),matrix);
  }
  // An enclosing box for the bowel from its rest box. The weights form a
  // convex partition, so this also contains every point between stations.
  function bounds(p){
   if(!p.restBox){
    const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
    for(let i=0;i<p.rest.length;i+=6)for(let k=0;k<3;k++){
     const v=p.rest[i+k];lo[k]=Math.min(lo[k],v);hi[k]=Math.max(hi[k],v);
    }
    p.restBox={lo,hi};
   }
   if(p.boxRevision===revision)return p.box;
   const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
   const first=Math.max(0,Math.floor((p.restBox.lo[2]-start)/step)-1);
   const last=Math.min(5,Math.floor((p.restBox.hi[2]-start)/step)+1);
   for(let i=first;i<=last;i++)for(let k=0;k<3;k++){
    const d=i*16+k;
    let low=matrix[d+12],high=low;
    for(let j=0;j<3;j++){
     const a=matrix[d+4*j]*p.restBox.lo[j],b=matrix[d+4*j]*p.restBox.hi[j];
     low+=Math.min(a,b);high+=Math.max(a,b);
    }
    lo[k]=Math.min(lo[k],low);hi[k]=Math.max(hi[k],high);
   }
   p.boxRevision=revision;return p.box={lo,hi};
  }
  // The vascular overlay uses the same mapping at the vessel ends.
  function point(q){
   if(!prepared){refresh();prepared=true;}
   return transform(q,[],matrix);
  }
  function diagnostics(){return {revision,uploads,neutral,weights:{...weights},bytesPerPose:matrix.byteLength};}
  return {newFrame(){prepared=false;},begin,end,positions,point,bounds,diagnostics};
 }
 return {enabled,shader,register,create,transform};
})();
if(typeof module!=='undefined')module.exports=AnatomyOrganBendV165;
