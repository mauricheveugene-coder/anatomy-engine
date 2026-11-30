// Constrained surface projection, preserving attachment endpoints and signed volume.
// Experimental geometry solver; not a validated muscle material model.
const JawSurface=Object.freeze({
 solve(mesh,target,query){
 const p=mesh.v.slice(),rest=p.slice(),tri=mesh.tri,n=p.length/3,adj=Array.from({length:n},()=>new Set());
 const sub=(a,b)=>a.map((v,k)=>v-b[k]),dot=(a,b)=>a.reduce((s,v,k)=>s+v*b[k],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 for(let i=0;i<tri.length;i+=3)for(let k=0;k<3;k++){const a=tri[i+k],b=tri[i+(k+1)%3];adj[a].add(b);adj[b].add(a);}
 const t=i=>i===n-2?0:i===n-1?1:(Math.floor(i/mesh.sides)+1)/(mesh.nodeCount-1);
 const weights=Array.from({length:n},(_,i)=>Math.min(1,Math.sin(Math.PI*t(i))*4));
 const o=rest.slice(-6,-3),pt=(p,i)=>p.slice(i*3,i*3+3),face=(p,i)=>tri.slice(i,i+3).map(j=>pt(p,j));
 const refs=[];for(let i=0;i<tri.length;i+=3){const [a,b,c]=face(rest,i);refs.push(cross(sub(b,a),sub(c,a)));}
 function measure(p,grad=null){if(grad)grad.fill(0);let v=0,flips=0;for(let i=0;i<tri.length;i+=3){const [a,b,c]=face(p,i).map(q=>sub(q,o));v+=dot(a,cross(b,c))/6;const f=cross(sub(b,a),sub(c,a));if(dot(f,refs[i/3])<=0)flips++;if(grad)for(const [j,g] of [[tri[i],cross(b,c)],[tri[i+1],cross(c,a)],[tri[i+2],cross(a,b)]])for(let k=0;k<3;k++)grad[j*3+k]+=g[k]/6;}return {volume:v,flips};}
 function visit(p,fn){for(let i=0;i<n;i++)fn(pt(p,i),t(i),[i]);for(let i=0;i<tri.length;i+=3){const ids=tri.slice(i,i+3);fn([0,1,2].map(k=>ids.reduce((s,j)=>s+p[j*3+k],0)/3),ids.reduce((s,j)=>s+t(j),0)/3,ids);}}
 function assess(p){const a=measure(p);let residual=0;visit(p,(v,t)=>{residual=Math.max(residual,-query(v,t).d);});return {...a,residual,ratio:a.volume/target};}
 let best=p.slice(),stats=assess(p),cost=Infinity; const orientationWeight=25;
 const g=new Float64Array(p.length),f=new Float64Array(p.length),count=new Float64Array(n);
 for(let step=0;step<180;step++){
 const a=assess(p),score=200*Math.max(0,a.residual-.22)**2+1500*Math.max(0,Math.abs(a.ratio-1)-.012)**2+orientationWeight*a.flips;
 if(score<cost){best=p.slice();stats=a;cost=score;}
 if(a.residual<=.25&&Math.abs(a.ratio-1)<=.015&&!a.flips)break;
 f.fill(0);count.fill(1);
 visit(p,(v,t,ids)=>{const c=query(v,t);if(c.d>=.08||!c.gradient)return;const d=c.gradient(),l=Math.hypot(...d);if(l<1e-8)return;const scale=Math.min(.35,(.08-c.d)/l)/l;for(const j of ids){for(let k=0;k<3;k++)f[3*j+k]+=scale*d[k];count[j]++;}});
 const v=measure(p,g).volume;let den=0;for(let i=0;i<n;i++)for(let k=0;k<3;k++)den+=weights[i]*g[i*3+k]**2;
 const amount=den>1e-9?.8*(target-v)/den:0,next=p.slice();
 for(let i=0;i<n;i++){if(weights[i]<1e-8)continue;const near=[...adj[i]],delta=[0,1,2].map(k=>{const j=i*3+k,disp=p[j]-rest[j],smooth=near.reduce((s,z)=>s+p[z*3+k]-rest[z*3+k]-disp,0)/near.length;return weights[i]*(.85*f[j]/count[i]+.10*smooth-.004*disp+amount*g[j]);});const scale=Math.min(1,.45/(Math.hypot(...delta)||1));for(let k=0;k<3;k++)next[i*3+k]+=delta[k]*scale;}
 // Backtracking on the whole surface avoids accepting newly reversed triangles.
 const old=measure(p), delta=next.map((x,i)=>x-p[i]);
 let accepted=false;
 for(const scale of [1,.5,.25,.125,.0625]){
  const candidate=p.map((x,i)=>x+delta[i]*scale),m=measure(candidate);
  if(m.flips>old.flips||Math.abs(m.volume/target-1)>.035)continue;
  for(let i=0;i<p.length;i++)p[i]=candidate[i];accepted=true;break;
 }
 if(!accepted){
  // Spread contact correction over adjacent vertices, preserving local shape.
  const smooth=next.slice();
  for(let i=0;i<n;i++)if(weights[i]>1e-8){const ns=[...adj[i]];for(let k=0;k<3;k++){const j=i*3+k;smooth[j]=p[j]+.45*delta[j]+.55*ns.reduce((v,z)=>v+delta[z*3+k],0)/ns.length;}}
  for(const scale of [.5,.25,.125,.0625]){const candidate=p.map((x,i)=>x+(smooth[i]-x)*scale),m=measure(candidate);if(m.flips>old.flips||Math.abs(m.volume/target-1)>.035)continue;for(let i=0;i<p.length;i++)p[i]=candidate[i];accepted=true;break;}
 }
 if(!accepted)break;
 }
 return {v:best,...stats};
 }
});if(typeof module!=='undefined')module.exports=JawSurface;
