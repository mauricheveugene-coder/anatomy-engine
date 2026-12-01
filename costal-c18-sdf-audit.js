// C18.12 offline SDF audit. Inverse rigid bone pose, trilinear interpolation.
// Outside-grid samples are unknown, not zero or positive clearance.
// Negative values at own rib attachments are reported separately, not silently discarded.
function decodeField(row,manifest){
 const [id,o,n,data,step=manifest.stepMm,quant=manifest.quantizationMm]=row;
 const b=Buffer.from(data,'base64'),d=new Int16Array(b.length/2);
 for(let i=0;i<d.length;i++)d[i]=b.readInt16LE(i*2);
 if(d.length!==n[0]*n[1]*n[2]||!(step>0&&quant>0))throw Error('invalid field '+id);
 return {id,o,n,d,step,quant};
}
function sample(f,p){
 const q=p.map((v,k)=>(v-f.o[k])/f.step);
 if(q.some((x,k)=>!Number.isFinite(x)||x<0||x>f.n[k]-1))return null;
 const i=q.map((x,k)=>Math.min(Math.floor(x),f.n[k]-2)),t=q.map((x,k)=>x-i[k]);let v=0;
 for(let z=0;z<2;z++)for(let y=0;y<2;y++)for(let x=0;x<2;x++){
  const k=((i[0]+x)*f.n[1]+i[1]+y)*f.n[2]+i[2]+z; // engine storage: z fastest
  v+=f.d[k]*f.quant*(x?t[0]:1-t[0])*(y?t[1]:1-t[1])*(z?t[2]:1-t[2]);
 }return v;
}
function poseTransform(angle,id,p,inverse=false){
 const a=angle*Math.PI/180*((id%5)-2)/2,c=Math.cos(a),s=Math.sin(a),dy=angle*(id%3)/10;
 if(inverse){const y=p[1]+150-dy,z=p[2]-1100;return [p[0],-150+y*c+z*s,1100-y*s+z*c];}
 return [p[0],-150+(p[1]+150)*c-(p[2]-1100)*s+dy,1100+(p[1]+150)*s+(p[2]-1100)*c];
}
function audit(E,V,fix,nodes,fields,angle,correct){
 const p=E.pose(nodes,(id,q)=>poseTransform(angle,id,q),true,correct?(n,q)=>fix(n,q,V.compensateCostalVolume,angle):V.compensateCostalVolume);
 const report=[];
 for(const node of nodes){
  if(/-7$/.test(node.mesh.id))continue;
  const m=node.mesh,q=p.get(m.id);
  for(const f of fields){
   let covered=0,negative=0,deep=0,min=null,example=null;
   for(let i=0;i<q.length;i+=3){
    const v=Array.from(q.slice(i,i+3)),s=sample(f,poseTransform(angle,f.id,v,true));
    if(s===null)continue;covered++;if(s<0)negative++;if(s<-.5)deep++;
    if(min===null||s<min){min=s;example={vertex:i/3,position:v};}
   }
   report.push({mesh:m.id,bone:f.id,ownAttachment:f.id===m.bone,covered,unknown:q.length/3-covered,negative,belowMinusHalfMm:deep,minMm:min,example});
  }
 }
 return report;
}
module.exports={decodeField,sample,poseTransform,audit};
