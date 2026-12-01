// C18.9: experimental volume compensation for the 33x28 swept lower rib meshes.
// End rings and caps remain fixed. This is a geometric constraint, not tissue mechanics.
function costalVolume(p,t){
 let v=0,ox=p[0],oy=p[1],oz=p[2];
 for(let i=0;i<t.length;i+=3){let a=t[i]*3,b=t[i+1]*3,c=t[i+2]*3,ax=p[a]-ox,ay=p[a+1]-oy,az=p[a+2]-oz,bx=p[b]-ox,by=p[b+1]-oy,bz=p[b+2]-oz,cx=p[c]-ox,cy=p[c+1]-oy,cz=p[c+2]-oz;v+=ax*(by*cz-bz*cy)+ay*(bz*cx-bx*cz)+az*(bx*cy-by*cx);}
 return v/6;
}
const c18RestVolumes=new WeakMap();
function compensateCostalVolume(node,p){
 const m=node.mesh;
 if(!/^COSTAL-(left|right)-(8|9|10)$/.test(m.id))return p;
 if(m.v.length!==926*4||p.length!==926*3)throw Error('unsupported sweep layout: '+m.id);
 let target=c18RestVolumes.get(m);if(target===undefined){target=costalVolume(m.v.filter((_,i)=>i%4!==3),m.tri);c18RestVolumes.set(m,target);}
 if(!Number.isFinite(target)||Math.abs(target)<1e-8)throw Error('invalid rest volume');
 const centers=[],taper=[];
 for(let r=0;r<33;r++){const c=[0,0,0];for(let j=0;j<28;j++)for(let k=0;k<3;k++)c[k]+=p[(r*28+j)*3+k]/28;centers.push(c);taper.push(r===0||r===32?0:Math.sin(Math.PI*r/32)**2);}
 function candidate(s){const out=p.slice();for(let r=1;r<32;r++){let c=centers[r],f=1+s*taper[r];for(let j=0;j<28;j++)for(let k=0;k<3;k++){let i=(r*28+j)*3+k;out[i]=c[k]+f*(p[i]-c[k]);}}return out;}
 function residual(q){return costalVolume(q,m.tri)/target-1;}
 const base=residual(p);if(Math.abs(base)<1e-10)return p;
 let lo=-.15,hi=.15,a=residual(candidate(lo)),b=residual(candidate(hi));
 if(!(a<=0&&b>=0))return p; // outside conservative geometric correction range
 // Volume is cubic in the radial scale parameter (vertices are affine in s).
 const h=.15,half=residual(candidate(h/2)),even=(a+b)/2-base,odd=(b-a)/2,cubic=(odd/2+even/4+base-half)*8/3,linear=odd-cubic;
 for(let i=0;i<24;i++){let mid=(lo+hi)/2,t=mid/h;if(base+t*(linear+t*(even+t*cubic))<0)lo=mid;else hi=mid;}
 // Verify actual mesh residual; use original geometric bisection if interpolation is ill-conditioned.
 if(Math.abs(residual(candidate((lo+hi)/2)))>1e-7){lo=-h;hi=h;for(let i=0;i<24;i++){let mid=(lo+hi)/2;if(residual(candidate(mid))<0)lo=mid;else hi=mid;}}
 const out=candidate((lo+hi)/2);return Math.abs(residual(out))<Math.abs(base)?out:p;
}
if(typeof module!=='undefined')module.exports={costalVolume,compensateCostalVolume};
