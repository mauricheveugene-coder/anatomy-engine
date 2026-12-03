// Original extracted facial patch constraints. Not a full-body skin or clinical tissue model.
(()=>{'use strict';
function edgeStats(top,p){let min=Infinity,max=0,over2=0,underHalf=0;for(const {a,b,len} of top.edges){const q=Math.hypot(p[a]-p[b],p[a+1]-p[b+1],p[a+2]-p[b+2])/len;min=Math.min(min,q);max=Math.max(max,q);over2+=q>2;underHalf+=q<.5;}return {min,max,over2,underHalf};}
function faceCross(p,a,b,c){const x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2],X=p[c]-p[a],Y=p[c+1]-p[a+1],Z=p[c+2]-p[a+2];return [y*Z-z*Y,z*X-x*Z,x*Y-y*X];}
function relaxSkin(top,p){
 const before=edgeStats(top,p),stats={before,after:before,passes:0,maxShift:0,maxLipShift:0,pinned:0,orientationRejected:0,accepted:false};
 for(const w of top.mobility)if(w===0)stats.pinned++;
 if(before.max<=1.5&&before.min>=.65)return stats;
 const target=p.slice(),q=Float64Array.from(p),mob=top.mobility;
 for(let pass=0;pass<24;pass++){
  for(const {a,b,len} of top.edges){const ma=mob[a/3],mb=mob[b/3],sum=ma+mb;if(sum<1e-8)continue;const x=q[b]-q[a],y=q[b+1]-q[a+1],z=q[b+2]-q[a+2],l=Math.hypot(x,y,z),goal=Math.max(.65*len,Math.min(1.5*len,l));if(l<1e-8||Math.abs(l-goal)<1e-5)continue;const k=.8*(l-goal)/l,wa=k*ma/sum,wb=k*mb/sum;q[a]+=x*wa;q[a+1]+=y*wa;q[a+2]+=z*wa;q[b]-=x*wb;q[b+1]-=y*wb;q[b+2]-=z*wb;}
  for(let i=0;i<q.length;i+=3){const x=q[i]-target[i],y=q[i+1]-target[i+1],z=q[i+2]-target[i+2],l=Math.hypot(x,y,z),k=Math.min(.965,14*mob[i/3]/Math.max(1e-8,l));q[i]=target[i]+x*k;q[i+1]=target[i+1]+y*k;q[i+2]=target[i+2]+z*k;}
 }
 stats.passes=24;
 // Reject face-normal reversals relative to the original posed patch, not an
 // absolute clinical self-intersection guarantee. Try a reduced correction.
 for(const blend of [1,.75,.5,.25]){const trial=Float32Array.from(q,(v,i)=>target[i]+(v-target[i])*blend);let bad=0;
  for(let i=0;i<top.f.length;i+=3){const a=top.f[i]*3,b=top.f[i+1]*3,c=top.f[i+2]*3,u=faceCross(target,a,b,c),v=faceCross(trial,a,b,c);if(Math.hypot(...v)<1e-6||u[0]*v[0]+u[1]*v[1]+u[2]*v[2]<=0)bad++;}
  if(bad){stats.orientationRejected+=bad;continue;}const after=edgeStats(top,trial);if(after.max>before.max+1e-6||after.min<before.min-1e-6||after.over2>before.over2)continue;
  p.set(trial);stats.after=after;stats.accepted=true;for(let i=0;i<p.length;i+=3){const d=Math.hypot(p[i]-target[i],p[i+1]-target[i+1],p[i+2]-target[i+2]);stats.maxShift=Math.max(stats.maxShift,d);if(Math.hypot(top.v[i]/26,(top.v[i+2]-1461)/7)<1)stats.maxLipShift=Math.max(stats.maxLipShift,d);}break;
 }
 return stats;
}

const api=Object.freeze({edgeStats,faceCross,relaxSkin});if(typeof self!=='undefined')self.AnatomySkinCore=api;else if(typeof window!=='undefined')window.AnatomySkinCore=api;if(typeof module!=='undefined')module.exports=api;
})();
