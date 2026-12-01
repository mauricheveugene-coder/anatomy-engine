// C18.23 reference solver is frozen from C18.22 for numerical regression, not runtime use.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const chain=require('../costal-c18-chain.js'),next=require('../costal-c18-elastic.js'),lower=require('../costal-c18-lower-refined.json').meshes;
const original=vm.runInNewContext(fs.readFileSync('cartilage-data.js','utf8')+'\n;cartilageData');
const old=(()=>{// C18.9: experimental volume compensation for the 33x28 swept lower rib meshes.
// End rings and caps remain fixed. This is a geometric constraint, not tissue mechanics.
function costalVolume(p,t){
 let v=0,ox=p[0],oy=p[1],oz=p[2];
 for(let i=0;i<t.length;i+=3){let a=t[i]*3,b=t[i+1]*3,c=t[i+2]*3,ax=p[a]-ox,ay=p[a+1]-oy,az=p[a+2]-oz,bx=p[b]-ox,by=p[b+1]-oy,bz=p[b+2]-oz,cx=p[c]-ox,cy=p[c+1]-oy,cz=p[c+2]-oz;v+=ax*(by*cz-bz*cy)+ay*(bz*cx-bx*cz)+az*(bx*cy-by*cx);}
 return v/6;
}
function compensateCostalVolume(node,p){
 const m=node.mesh;
 if(!/^COSTAL-(left|right)-(8|9|10)$/.test(m.id))return p;
 if(m.v.length!==926*4||p.length!==926*3)throw Error('unsupported sweep layout: '+m.id);
 const target=costalVolume(m.v.filter((_,i)=>i%4!==3),m.tri);
 if(!Number.isFinite(target)||Math.abs(target)<1e-8)throw Error('invalid rest volume');
 const centers=[],taper=[];
 for(let r=0;r<33;r++){const c=[0,0,0];for(let j=0;j<28;j++)for(let k=0;k<3;k++)c[k]+=p[(r*28+j)*3+k]/28;centers.push(c);taper.push(r===0||r===32?0:Math.sin(Math.PI*r/32)**2);}
 function candidate(s){const out=p.slice();for(let r=1;r<32;r++){let c=centers[r],f=1+s*taper[r];for(let j=0;j<28;j++)for(let k=0;k<3;k++){let i=(r*28+j)*3+k;out[i]=c[k]+f*(p[i]-c[k]);}}return out;}
 function residual(q){return costalVolume(q,m.tri)/target-1;}
 const base=residual(p);if(Math.abs(base)<1e-10)return p;
 let lo=-.15,hi=.15,a=residual(candidate(lo)),b=residual(candidate(hi));
 if(!(a<=0&&b>=0))return p; // outside conservative geometric correction range
 for(let i=0;i<24;i++){let mid=(lo+hi)/2;if(residual(candidate(mid))<0)lo=mid;else hi=mid;}
 const out=candidate((lo+hi)/2);return Math.abs(residual(out))<Math.abs(base)?out:p;
}
return {costalVolume,compensateCostalVolume};
})();
const nodes=chain.create(lower,original),angles=Array.from({length:41},(_,i)=>-10+i*.5);
const transform=angle=>(id,p)=>{let a=angle*Math.PI/180*((id%5)-2)/2,c=Math.cos(a),s=Math.sin(a);return [p[0],-150+(p[1]+150)*c-(p[2]-1100)*s+angle*(id%3)/10,1100+(p[1]+150)*s+(p[2]-1100)*c];};
let maxDiff=0,maxVolumePct=0;
for(let a of angles){const x=chain.pose(nodes,transform(a),true,old.compensateCostalVolume),y=chain.pose(nodes,transform(a),true,next.compensateCostalVolume);for(let n of nodes){let u=x.get(n.mesh.id),v=y.get(n.mesh.id);for(let i=0;i<u.length;i++)maxDiff=Math.max(maxDiff,Math.abs(u[i]-v[i]));if(/-7$/.test(n.mesh.id))continue;let r=old.costalVolume(n.mesh.v.filter((_,i)=>i%4!==3),n.mesh.tri);maxVolumePct=Math.max(maxVolumePct,Math.abs(next.costalVolume(v,n.mesh.tri)/r-1)*100);}}
assert(maxDiff<=1e-6);assert(maxVolumePct<=.0001);
console.log(JSON.stringify({poses:angles.length,maxDiff,maxVolumePct}));
