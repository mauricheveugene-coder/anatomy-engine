// Muscle mechanics and volume preservation. Extracted unchanged from engine.js.
function elasticCoordinate(u,phys){const a=.02,b=Math.max(.06,phys.proximalFraction),c=1-Math.max(.06,phys.distalFraction),d=(b-a)*phys.proximalStrain,e=(1-a-c)*phys.distalStrain;const smooth=x=>x*x*(3-2*x);if(u<=a||u>=1-a)return u;if(u<b)return u+d*smooth((u-a)/(b-a));if(u>c)return u-e*smooth((1-a-u)/(1-a-c));return u+d-(d+e)*smooth((u-b)/(c-b));}
function deltoidBelly(u,p){const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};return smooth((u-.001)/.018)*smooth((.985-u)/Math.max(.04,p.distalFraction));}

// SI units. Reduced-order series equilibrium; illustrative parameters.
function v6SeriesSolve(L,p,a){
 if(!Number.isFinite(L)||L<=0||!Number.isFinite(a)||a<0||a>1||![p.opt,p.tendon,p.apo,p.kt,p.ka,p.max].every(x=>Number.isFinite(x)&&x>0))throw Error('invalid parameters');
 const c=Math.cos(p.angle||0); if(c<=0)throw Error('invalid angle');
 // F = k*(strain + strain^2*20), invert without cancellation.
 const strain=(F,k)=>2*(F/k)/(1+Math.sqrt(1+80*F/k));
 const at=f=>{const r=f/p.opt;const F=p.max*c*(a*Math.exp(-((r-1)**2)/.16)+4*Math.max(0,r-1)**2);const t=p.tendon*(1+strain(F,p.kt)), ap=p.apo*(1+strain(F,p.ka));return {fiber:f,tendon:t,apo:ap,force:F,areaRatio:1/r,residual:f*c+t+ap-L};};
 // Restrict to ascending active-force branch to guarantee monotonicity.
 let lo=p.opt*.4,hi=p.opt; if(at(lo).residual>0)throw Error('short path outside model');
 if(at(hi).residual<0){ // descending branch can be nonmonotone; scan for first bracket
  let prev=hi; const end=L/c; let found=false;for(let i=1;i<=256;i++){const x=p.opt+(end-p.opt)*i/256;if(at(x).residual>=0){lo=prev;hi=x;found=true;break;}prev=x;}if(!found)throw Error('no equilibrium');
 }
 for(let i=0;i<64;i++){const m=(lo+hi)/2;if(at(m).residual>0)hi=m;else lo=m;}
 return at((lo+hi)/2);
}


function v6BundleState(rest,arc,activation,angle){
 const c=Math.cos(angle),p={opt:rest*.78/c,tendon:rest*.12,apo:rest*.10,kt:6000,ka:4200,max:100,angle};
 try {const r=v6SeriesSolve(arc,p,activation);return {radius:Math.sqrt(r.areaRatio),residual:r.residual,force:r.force,tendon:r.tendon,apo:r.apo,fallback:false};}
 catch(e){return {radius:Math.sqrt(rest/Math.max(arc,rest*.35)),fallback:true};}
}

function v6MaterialCoordinate(u,rest,arc,state){
 if(state.fallback||!(arc>0))return u;
 const a=.10,b=.88,A=Math.min(.35,state.apo/arc),B=1-Math.min(.35,state.tendon/arc);
 if(u<=a)return u*A/a;
 if(u>=b)return B+(u-b)*(1-B)/(1-b);
 return A+(u-a)*(B-A)/(b-a);
}

function meshVolume(p,f,g=null){if(g)g.fill(0);let v=0;for(let i=0;i<f.length;i+=3){const a=f[i]*3,b=f[i+1]*3,c=f[i+2]*3;const ax=p[a],ay=p[a+1],az=p[a+2],bx=p[b],by=p[b+1],bz=p[b+2],cx=p[c],cy=p[c+1],cz=p[c+2];const x=by*cz-bz*cy,y=bz*cx-bx*cz,z=bx*cy-by*cx;v+=ax*x+ay*y+az*z;if(g){g[a]+=x/6;g[a+1]+=y/6;g[a+2]+=z/6;g[b]+=(cy*az-cz*ay)/6;g[b+1]+=(cz*ax-cx*az)/6;g[b+2]+=(cx*ay-cy*ax)/6;g[c]+=(ay*bz-az*by)/6;g[c+1]+=(az*bx-ax*bz)/6;g[c+2]+=(ax*by-ay*bx)/6;}}return v/6;}
function initVolume(m){const p=m.points,f=m.faces,r=new Float32Array(m.pos.length),edges=new Map();for(let i=0;i<p.length/4;i++)for(let k=0;k<3;k++)r[i*3+k]=p[i*4+k];for(let i=0;i<f.length;i+=3)for(let k=0;k<3;k++){const a=f[i+k],b=f[i+(k+1)%3],key=Math.min(a,b)+':'+Math.max(a,b);const e=edges.get(key)||[0,0];e[0]++;e[1]+=a<b?1:-1;edges.set(key,e);}m.volumeClosed=[...edges.values()].every(e=>e[0]===2&&e[1]===0);m.restVolume=meshVolume(r,f);m.volumeGrad=new Float32Array(r.length);m.volumeWeights=new Float32Array(r.length/3);for(let i=0;i<m.volumeWeights.length;i++){const w=Math.max(0,Math.min(1,p[i*4+3]));m.volumeWeights[i]=Math.sin(Math.PI*w)**2;}}
function preserveVolume(m){if(!m.volumeGrad)initVolume(m);const p=m.pos,f=m.faces,g=m.volumeGrad,target=m.restVolume;const before=meshVolume(p,f);m.volumeBefore=before;if(!m.volumeClosed||Math.abs(target)<1||before*target<=0)return;for(let pass=0;pass<2;pass++){const v=meshVolume(p,f,g),err=target-v;if(Math.abs(err/target)<.015)break;let den=0;for(let i=0;i<g.length;i++)den+=g[i]*g[i]*m.volumeWeights[Math.floor(i/3)];if(den<1e-8)break;const step=.65*err/den;for(let i=0;i<p.length;i+=3){const w=m.volumeWeights[i/3],x=g[i]*step*w,y=g[i+1]*step*w,z=g[i+2]*step*w,scale=Math.min(1,1.5/(Math.hypot(x,y,z)||1));p[i]+=x*scale;p[i+1]+=y*scale;p[i+2]+=z*scale;}}}
