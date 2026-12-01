// C18.13 experimental SDF projection, offline only. Never move fixed endpoints
// or floating-rib meshes; report residual conflicts rather than breaking anchors.
const S=require('./costal-c18-sdf-audit.js');
function project(node,p,fields,angle,volume){
 const m=node.mesh;
 if(!/^COSTAL-(left|right)-(8|9|10)$/.test(m.id))return p;
 const base=p.slice(),q=p.slice(),worldSample=(f,v)=>S.sample(f,S.poseTransform(angle,f.id,v,true));
 const candidates=fields.filter(f=>f.id!==m.bone);
 for(let pass=0;pass<6;pass++){
  let changed=false;
  for(let i=0;i<q.length;i+=3){
   const w=m.v[i/3*4+3],pin=Math.min(1,Math.min(w,1-w)*12);
   if(pin<=0)continue;
   const v=Array.from(q.slice(i,i+3));let f=null,d=-.25;
   for(const g of candidates){const s=worldSample(g,v);if(s!==null&&s<d){d=s;f=g;}}
   if(!f)continue;
   const grad=[0,1,2].map(k=>{const a=v.slice(),b=v.slice();a[k]+=.25;b[k]-=.25;const x=worldSample(f,a),y=worldSample(f,b);return x===null||y===null?NaN:(x-y)/.5;});
   const norm=Math.hypot(...grad);if(!Number.isFinite(norm)||norm<.05)continue;
   const step=Math.min(.35,(-d-.25)/norm)*pin;
   for(let k=0;k<3;k++)q[i+k]+=grad[k]/norm*step;
   const delta=Array.from(q.slice(i,i+3), (x,k)=>x-base[i+k]),len=Math.hypot(...delta);
   if(len>1.5)for(let k=0;k<3;k++)q[i+k]=base[i+k]+delta[k]*1.5/len;
   changed=true;
  }
  if(!changed)break;
 }
 return volume(node,q);
}
module.exports=project;
