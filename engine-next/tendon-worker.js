const modules={},cache={};
modules["./tendon_route3d"]=function(module,exports,require){
'use strict';
// 3D A* with conservative grid-node clearance and sampled segment validation.
function route3d(g,field,a,b,c=.003){
 const h=g.pitch/1000,[X,Y,Z]=g.shape,N=X*Y*Z, id=(x,y,z)=>(x*Y+y)*Z+z, xyz=u=>[Math.floor(u/(Y*Z)),Math.floor(u/Z)%Y,u%Z], p=q=>q.map((v,i)=>(g.origin[i]+v*g.pitch-g.center[i])/1000), q=p=>p.map((v,i)=>Math.round((v*1000+g.center[i]-g.origin[i])/g.pitch)), len=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i])), safe=p=>{let d=field(p).d;return Number.isFinite(d)&&d>=c;}, seg=(a,b)=>{let n=Math.max(1,Math.ceil(len(a,b)/(h/8)));for(let i=0;i<=n;i++)if(!safe(a.map((v,j)=>v+(b[j]-v)*i/n)))return false;return true;};
 if(seg(a,b))return [a,b];let A=q(a),B=q(b);if(!seg(a,p(A))||!seg(b,p(B)))throw Error('unsafe endpoints');let s=id(...A),t=id(...B),dist=new Float64Array(N).fill(Infinity),prev=new Int32Array(N).fill(-1),closed=new Uint8Array(N),heap=[];
 function push(v,f){let i=heap.length;heap.push([v,f]);while(i){let j=(i-1)>>1;if(heap[j][1]<=f)break;heap[i]=heap[j];i=j;}heap[i]=[v,f];}function pop(){let r=heap[0],v=heap.pop();if(heap.length){let i=0;while(i*2+1<heap.length){let j=i*2+1;if(j+1<heap.length&&heap[j+1][1]<heap[j][1])j++;if(heap[j][1]>=v[1])break;heap[i]=heap[j];i=j;}heap[i]=v;}return r[0];}
 dist[s]=0;push(s,len(A,B)*h);while(heap.length){let u=pop();if(closed[u])continue;if(u===t)break;closed[u]=1;let Q=xyz(u);for(let axis=0;axis<3;axis++)for(let d of [-1,1]){let R=Q.slice();R[axis]+=d;if(R.some((v,i)=>v<0||v>=g.shape[i]-1))continue;let v=id(...R),nd=dist[u]+h;if(closed[v]||nd>=dist[v]||!seg(p(Q),p(R)))continue;dist[v]=nd;prev[v]=u;push(v,nd+len(R,B)*h);}}
 if(!Number.isFinite(dist[t]))throw Error('no route');let path=[b];for(let u=t;u!==-1;u=prev[u])path.push(p(xyz(u)));path.push(a);path.reverse();let out=[a];for(let i=0;i<path.length-1;){let j=path.length-1;while(j>i+1&&!seg(path[i],path[j]))j--;out.push(path[j]);i=j;}return out;
}module.exports={route3d};

};
modules["./tendon_smooth"]=function(module,exports,require){
'use strict';
const mix=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t), len=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
function smooth(path,field,c=.003,step=.0001){
 const safe=(a,b)=>{const n=Math.max(1,Math.ceil(len(a,b)/step));for(let j=0;j<=n;j++){const d=field(mix(a,b,j/n)).d;if(!Number.isFinite(d)||d<c)return false;}return true;};
 let out=[path[0]], rounded=0;
 for(let i=1;i<path.length-1;i++){let accepted=false;for(let t of [.4,.2,.1,.05,.025]){let a=mix(path[i],path[i-1],t),b=mix(path[i],path[i+1],t),curve=[a];for(let j=1;j<=16;j++){let u=j/16;curve.push(mix(mix(a,path[i],u),mix(path[i],b,u),u));}if(safe(out.at(-1),a)&&curve.slice(1).every((p,j)=>safe(curve[j],p))&&safe(b,path[i+1])){out.push(...curve);rounded++;accepted=true;break;}}if(!accepted)out.push(path[i]);}out.push(path.at(-1));return {path:out,rounded};
}module.exports={smooth,len};

};
modules["./tendon_length_restore"]=function(module,exports,require){
'use strict';
const {len}=require('./tendon_smooth');
const length=p=>p.slice(1).reduce((s,v,i)=>s+len(v,p[i]),0);
function restore(path,target,field,c=.003){
 const initial=length(path); if(target<initial-1e-10) return {path,ok:false,error:initial-target};
 const safe=(a,b)=>{let n=Math.max(1,Math.ceil(len(a,b)/.00005));for(let j=0;j<=n;j++){let d=field(a.map((x,k)=>x+(b[k]-x)*j/n)).d;if(!Number.isFinite(d)||d<c)return false;}return true;};
 if(target-initial<1e-10)return {path,ok:true,error:initial-target};
 let ids=path.slice(1).map((b,i)=>[i,len(path[i],b)]).sort((a,b)=>b[1]-a[1]);
 for(const [i,d] of ids){if(d<1e-8)continue;let a=path[i],b=path[i+1],u=b.map((x,k)=>(x-a[k])/d),m=a.map((x,k)=>(x+b[k])/2),h=Math.sqrt((d+target-initial)**2-d*d)/2;
 for(let k=0;k<3;k++)for(let sign of [-1,1]){let v=u.map((x,j)=>(j===k?1:0)-u[k]*x),n=Math.hypot(...v);if(n<1e-8)continue;let p=m.map((x,j)=>x+sign*h*v[j]/n);if(!safe(a,p)||!safe(p,b))continue;let out=[...path.slice(0,i+1),p,...path.slice(i+1)];return {path:out,ok:true,error:length(out)-target};}}
 return {path,ok:false,error:initial-target};
}module.exports={restore,length};

};
modules["./tendon_distributed"]=function(module,exports,require){
'use strict';
const {len}=require('./tendon_smooth'),{length}=require('./tendon_length_restore');
// Smooth sinusoidal displacement, zero slope at each original segment endpoint.
function restoreDistributed(path,target,field,c=.003){
 const initial=length(path), extra=target-initial;
 if(extra< -1e-10)return {ok:false,path};
 if(extra<1e-10)return {ok:true,path,error:initial-target};
 const safe=p=>p.slice(1).every((b,i)=>{let a=p[i],n=Math.max(1,Math.ceil(len(a,b)/.00005));for(let j=0;j<=n;j++){let d=field(a.map((x,k)=>x+(b[k]-x)*j/n)).d;if(!Number.isFinite(d)||d<c)return false;}return true;});
 for(let axis=0;axis<3;axis++)for(let sign of [-1,1]){
 const make=h=>{let out=[path[0]];for(let i=1;i<path.length;i++){let a=path[i-1],b=path[i],d=len(a,b);if(d<1e-10){out.push(b);continue;}let u=b.map((x,k)=>(x-a[k])/d),v=u.map((x,k)=>(k===axis?1:0)-u[axis]*x),n=Math.hypot(...v);if(n<1e-8){out.push(b);continue;}for(let j=1;j<=16;j++){let t=j/16;out.push(j===16?b:a.map((x,k)=>x+(b[k]-x)*t+sign*h*d/initial*Math.sin(Math.PI*t)**2*v[k]/n));}}return out;};
 let lo=0,hi=initial*.01;while(length(make(hi))<target&&hi<initial)hi*=2;if(length(make(hi))<target)continue;
 for(let j=0;j<45;j++){let m=(lo+hi)/2;if(length(make(m))<target)lo=m;else hi=m;}
 let p=make((lo+hi)/2);if(safe(p))return {ok:true,path:p,error:length(p)-target};
 }return {ok:false,path,error:initial-target};
}module.exports={restoreDistributed};

};
modules["./tendon_bending"]=function(module,exports,require){
'use strict';
const {len}=require('./tendon_smooth');
const {length}=require('./tendon_length_restore');
function energy(p){let e=0;for(let i=1;i<p.length-1;i++){let a=len(p[i-1],p[i]),b=len(p[i],p[i+1]);if(a*b<1e-20)continue;let dot=p[i].reduce((s,x,k)=>s+(x-p[i-1][k])*(p[i+1][k]-x),0)/(a*b);e+=2*Math.acos(Math.max(-1,Math.min(1,dot)))**2/(a+b);}return e;}
function relax(path,field,c=.003){let p=path.map(v=>v.slice()),target=length(p),before=energy(p),e=before,accepted=0;const safe=(a,b)=>{let n=Math.max(1,Math.ceil(len(a,b)/.00005));for(let j=0;j<=n;j++){let d=field(a.map((x,k)=>x+(b[k]-x)*j/n)).d;if(!(d>=c&&Number.isFinite(d)))return false;}return true;};for(let sweep=0;sweep<5;sweep++)for(let i=1;i<p.length-1;i++){let a=p[i-1],b=p[i+1],x=p[i],L=len(a,x)+len(x,b),d=len(a,b);if(d<1e-10||L-d<1e-10)continue;let u=b.map((v,k)=>(v-a[k])/d),m=a.map((v,k)=>(v+b[k])/2),v=x.map((v,k)=>v-m[k]),t=v.reduce((s,v,k)=>s+v*u[k],0),w=v.map((v,k)=>v-t*u[k]),r=Math.hypot(...w);if(r<1e-12)continue;w=w.map(v=>v/r);let A=L/2,B=Math.sqrt(Math.max(0,A*A-d*d/4));let angle=Math.atan2(r/B,t/A);for(let delta of [-.12,.12,-.04,.04]){let y=m.map((v,k)=>v+A*Math.cos(angle+delta)*u[k]+B*Math.sin(angle+delta)*w[k]);if(!safe(a,y)||!safe(y,b))continue;p[i]=y;let ne=energy(p);if(ne<e-1e-8&&Math.abs(length(p)-target)<1e-9){e=ne;accepted++;break;}p[i]=x;}}return {path:p,before,after:e,accepted,error:length(p)-target};}module.exports={relax,energy};

};
modules["./anatomical_field"]=function(module,exports,require){
'use strict';
// Grid coordinates in millimetres, public interface in metres.
function fieldFromGrid(g,center){const {shape,origin,pitch,data}=g;const at=(i,j,k)=>data[(i*shape[1]+j)*shape[2]+k];return x=>{const q=x.map((v,i)=>(v*1000+center[i]-origin[i])/pitch);if(q.some((v,i)=>v<0||v>=shape[i]-1))return {d:Infinity,n:[0,0,0]};const b=q.map(Math.floor),t=q.map((v,i)=>v-b[i]);let d=0,n=[0,0,0];for(let i=0;i<2;i++)for(let j=0;j<2;j++)for(let k=0;k<2;k++){const a=[i,j,k],w=a.map((v,h)=>v?t[h]:1-t[h]),v=at(b[0]+i,b[1]+j,b[2]+k);d+=v*w[0]*w[1]*w[2];for(let h=0;h<3;h++)n[h]+=v*(a[h]?1:-1)*w[(h+1)%3]*w[(h+2)%3];}const l=Math.hypot(...n);return {d:d/1000,n:l>1e-10?n.map(v=>v/l):[0,0,0]};};}module.exports={fieldFromGrid};

};
function req(n){if(!cache[n]){const m={exports:{}};modules[n](m,m.exports,req);cache[n]=m.exports;}return cache[n];}
self.onmessage=async e=>{try{const g=await (await fetch('./anatomical_field_grid.json')).json(),f=req('./anatomical_field').fieldFromGrid(g,g.center),z=(g.origin[2]+e.data*g.pitch-g.center[2])/1000,a=[(g.origin[0]+4-g.center[0])/1000,.025,z],b=[(g.origin[0]+(g.shape[0]-3)*g.pitch-g.center[0])/1000,.025,z],p=req('./tendon_route3d').route3d(g,f,a,b),r=req('./tendon_smooth').smooth(p,f),L=req('./tendon_length_restore').length,rr=req('./tendon_distributed').restoreDistributed(r.path,L(p),f),q=req('./tendon_bending').relax(rr.ok?rr.path:r.path,f);self.postMessage({p,q,length:L(q.path),original:L(p),restored:rr.ok,shape:g.shape,origin:g.origin,center:g.center,pitch:g.pitch,slice:Array.from({length:g.shape[0]*g.shape[1]},(_,i)=>g.data[i*g.shape[2]+e.data])});}catch(e){self.postMessage({error:e.message});}};
