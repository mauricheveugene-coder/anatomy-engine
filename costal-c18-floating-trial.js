// C18.14 isolated floating rib trial. Preserve the proximal cap and all rest
// vertices near their own bone. Distal tissue may bend, not attach to rib 11.
const S=require('./costal-c18-sdf-audit.js');
function project(node,p,fields,angle,volume){
 const m=node.mesh;if(m.id!=='COSTAL-left-12')return p;
 const own=fields.find(f=>f.id===m.bone),other=fields.find(f=>f.id===49);
 if(!own||!other)throw Error('missing rib SDF');
 const get=(f,v,a=angle)=>S.sample(f,S.poseTransform(a,f.id,v,true));
 const locked=new Set([0,1,2,3,4]);
 for(let r=0;r<33;r++)for(let j=0;j<28;j++){const v=m.v.slice((r*28+j)*4,(r*28+j)*4+3),d=S.sample(own,v);if(d!==null&&d<1)locked.add(r);}
 const last=Math.max(...locked);if(last>=31)return p;
 const q=p.slice(),shift=[0,0,0];
 function weight(r){const t=Math.max(0,(r-last)/(32-last));return t*t*(3-2*t);}
 for(let pass=0;pass<14;pass++){
  let worst=-.1,point=null,worstW=0;
  for(let r=last+1;r<33;r++)for(let j=0;j<28;j++){let i=(r*28+j)*3,v=Array.from(q.slice(i,i+3)),d=get(other,v);if(d!==null&&d<worst){worst=d;point=v;worstW=weight(r);}}
  if(!point)break;
  let g=[0,1,2].map(k=>{let a=point.slice(),b=point.slice();a[k]+=.25;b[k]-=.25;let x=get(other,a),y=get(other,b);return x===null||y===null?NaN:(x-y)/.5;});
  let l=Math.hypot(...g);if(!Number.isFinite(l)||l<.05)break;
  let step=Math.min(.35,(-worst-.1)/Math.max(.15,worstW)/l);
  for(let k=0;k<3;k++)shift[k]+=g[k]/l*step;
  let len=Math.hypot(...shift);if(len>3)for(let k=0;k<3;k++)shift[k]*=3/len;
  for(let r=last+1;r<33;r++)for(let j=0;j<28;j++)for(let k=0;k<3;k++){let i=(r*28+j)*3+k;q[i]=p[i]+weight(r)*shift[k];}
  for(let k=0;k<3;k++)q[925*3+k]=p[925*3+k]+shift[k];
 }
 // Volume balance on free interior rings only, with unchanged locked rings and caps.
 const target=volume(p,m.tri),centers=[];
 for(let r=0;r<33;r++){let c=[0,0,0];for(let j=0;j<28;j++)for(let k=0;k<3;k++)c[k]+=q[(r*28+j)*3+k]/28;centers.push(c);}
 const candidate=s=>{let out=q.slice();for(let r=last+1;r<32;r++){let f=1+s*Math.sin(Math.PI*(r-last)/(32-last))**2;for(let j=0;j<28;j++)for(let k=0;k<3;k++){let i=(r*28+j)*3+k;out[i]=centers[r][k]+(q[i]-centers[r][k])*f;}}return out;};
 const residual=s=>volume(candidate(s),m.tri)/target-1;
 let lo=-.15,hi=.15;if(residual(lo)>0||residual(hi)<0)return p;
 for(let i=0;i<24;i++){let mid=(lo+hi)/2;if(residual(mid)<0)lo=mid;else hi=mid;}
 return candidate((lo+hi)/2);
}
module.exports=project;
