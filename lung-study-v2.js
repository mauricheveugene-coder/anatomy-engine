// Anatomy Studio Lung Study v2. Original procedural geometry, actual Engine rib landmarks; educational draft, not CT registered.
const AnatomyLungStudyV2=(function lungStudy(base,old){
 const clamp=(v,l,h)=>Math.max(l,Math.min(h,v)),smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x)},mix=(a,b,t)=>a+(b-a)*t,dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),sub=(a,b)=>a.map((x,i)=>x-b[i]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],norm=v=>Math.hypot(...v),unit=v=>v.map(x=>x/norm(v)),gauss=x=>Math.exp(-x*x);
 const thoracic=[5,7,10,13,16,18,20,21,22,1,2,3],lumbar=[4,6,9,12,15],BINS=25;
 function profile(data,side,L){
  const groups=Array.from({length:BINS},()=>[]);
  data.bones.forEach((b,i)=>{if(!new RegExp('^'+(side<0?'right':'left')+' .* rib$','i').test(b[0]))return;
   const samples=Array.from({length:BINS},()=>[]);
   for(let j=b[6];j<(data.bones[i+1]?.[6]??data.raw.length/3);j++){const x=side*(data.raw[j*3]/10-L.sx),y=data.raw[j*3+1]/10-L.cy,z=data.raw[j*3+2]/10,a=Math.atan2(y,x);if(x<=0||Math.abs(a)>Math.PI/2)continue;const k=clamp(Math.round((a+Math.PI/2)*(BINS-1)/Math.PI),0,BINS-1);samples[k].push([Math.hypot(x,y),z]);}
   samples.forEach((s,k)=>{if(s.length<8)return;s.sort((a,b)=>a[0]-b[0]);const lower=s.slice(0,Math.max(3,Math.ceil(s.length*.15)));groups[k].push([lower.reduce((a,p)=>a+p[1],0)/lower.length,lower.reduce((a,p)=>a+p[0],0)/lower.length]);});
  });return groups.map(g=>g.sort((a,b)=>a[0]-b[0]));
 }
 function radiusAt(g,z){if(!g||g.length<2||z<g[0][0]-8||z>g.at(-1)[0]+8)return null;if(z<=g[0][0])return g[0][1];if(z>=g.at(-1)[0])return g.at(-1)[1];for(let i=1;i<g.length;i++)if(z<=g[i][0])return mix(g[i-1][1],g[i][1],(z-g[i-1][0])/(g[i][0]-g[i-1][0]));return null;}
 function layout(data){const bones=data.bones,center=i=>bones[i][2].map((x,k)=>(x+bones[i][3][k])/2),L=old.layout(bones,center,lumbar,thoracic);
  const ribs=bones.filter(b=>/\b(?:third|fourth|fifth|sixth|seventh) rib$/i.test(b[0])),front=Math.min(...ribs.map(b=>b[2][1])),back=Math.max(...ribs.map(b=>b[3][1]));
  return {...L,halfDepth:clamp((back-front)*.455,65,112),profiles:{right:profile(data,-1,L),left:profile(data,1,L)},fissureLandmarks:{right:landmarks(data,-1),left:landmarks(data,1)},source:'existing Anatomy Engine skeleton: rib vertex envelope'};
 }
 function fitRib(p,L,side){let x=side*(p[0]-L.sx),y=p[1]-L.cy,r=Math.hypot(x,y),a=Math.atan2(y,x);if(x<=0||Math.abs(a)>1.30||r<1)return p;
  const k=(a+Math.PI/2)*(BINS-1)/Math.PI,i=Math.floor(k),g=L.profiles[side<0?'right':'left'],r0=radiusAt(g[i],p[2]),r1=radiusAt(g[i+1],p[2]);if(r0===null&&r1===null)return p;
  const bound=(r0===null?r1:r1===null?r0:mix(r0,r1,k-i))-6;
  const t=1-smooth((Math.abs(a)-1.12)/.18),nr=mix(r,Math.min(r,Math.max(18,bound)),t);return [L.sx+side*x*nr/r,L.cy+y*nr/r,p[2]];
 }
 function diaphragmZ(L,x,y,b){const nx=(x-L.sx)/(L.xHalf*.94),ny=(y-L.cy)/L.halfDepth,r2=clamp(nx*nx+ny*ny,0,1);return L.edge+(L.dome-8*b-7*nx)*(1-r2)+3.5;}
 function heartClear(p,L,side,b){const z=(p[2]-L.heart[2]+2*b)/54;if(Math.abs(z)>=1.06)return p;const nz=clamp(z,-.999,.999),s=Math.sqrt(1-nz*nz),hy=L.heart[1]+6*nz,hx=L.heart[0]-17*nz,ry=31*s+4,rx=40*(.72+.27*nz)*s+4,q=(p[1]-hy)/ry;
  if(Math.abs(q)>=1.15)return p;const edge=hx+side*rx*Math.sqrt(Math.max(0,1-q*q));const d=side*(edge-p[0]);if(d<=0)return p;const fade=(1-smooth((Math.abs(q)-.95)/.20))*(1-smooth((Math.abs(z)-.98)/.08));return [p[0]+side*d*fade,p[1],p[2]];
 }
 function whole(side,L,b=0){
  b=clamp(b,0,1);const N=64,M=60,K=12,v=[],f=[],apex=L.apex+(side>0?1:0),rx=L.lungWidth*(1.025+.025*b),ry=L.halfDepth*(.98+.018*b),center=L.lungOffset;
  v.push([L.sx+side*center*0.46,L.cy+10,apex]);
  function ring(u,a){const c=Math.cos(a),s=Math.sin(a),rad=Math.pow(Math.sin(Math.PI*u/2),1.08)*(1+.045*Math.sin(Math.PI*u));
   let x=L.sx+side*(center*(0.46+0.54*smooth(u/.68))+rx*rad*c*(c<0?.96:1)),y=L.cy+10*(1-u)+ry*rad*s*(s>0?.96:0.38+0.62*smooth((u-.06)/0.66));
   const medial=Math.max(0,-c),front=Math.max(0,-s),notch=(side>0?25:7)*Math.pow(medial,1.25)*gauss((u-.59)/.19)*gauss((s+.50)/.65),hilum=8*Math.pow(medial,3)*gauss((u-.46)/.14)*gauss((s-.16)/.44),lingula=side>0?7*Math.pow(medial,1.2)*front*gauss((u-.80)/.09):0;
   x+=side*(notch+hilum-lingula);
   const qx=(x-L.sx)/(L.xHalf*.94),qy=(y-L.cy)/L.halfDepth,q=Math.hypot(qx,qy);if(q>.97){const k=mix(1,.97/q,smooth((u-.75)/.25));x=L.sx+(x-L.sx)*k;y=L.cy+(y-L.cy)*k;}
   let p=[x,y,mix(apex,diaphragmZ(L,x,y,b),u)];p=fitRib(p,L,side);p[2]=mix(apex,diaphragmZ(L,p[0],p[1],b),u);p=heartClear(p,L,side,b);p[2]=mix(apex,diaphragmZ(L,p[0],p[1],b),u);return heartClear(p,L,side,b);
  }
  for(let j=1;j<=M;j++)for(let i=0;i<N;i++)v.push(ring(j/M,i*2*Math.PI/N));
  const rim=v.slice(1+(M-1)*N,1+M*N),cx=rim.reduce((s,p)=>s+p[0],0)/N,cy=rim.reduce((s,p)=>s+p[1],0)/N;
  for(let j=1;j<K;j++)for(let i=0;i<N;i++){const t=1-j/K,x=mix(cx,rim[i][0],t),y=mix(cy,rim[i][1],t);v.push(heartClear([x,y,diaphragmZ(L,x,y,b)],L,side,b));}
  const end=v.length;v.push(heartClear([cx,cy,diaphragmZ(L,cx,cy,b)],L,side,b));
  for(let i=0;i<N;i++){const k=(i+1)%N;f.push(0,1+i,1+k);for(let j=0;j<M+K-2;j++){const a=1+j*N+i,b=1+j*N+k,c=a+N,d=b+N;f.push(a,c,b,b,c,d);}f.push(end,1+(M+K-2)*N+k,1+(M+K-2)*N+i);}
  return base.mesh(v,f);
 }
 function clip(m,n,off,positive){
  const v=[],f=[],idx=new Map(),edges=new Map(),eps=1e-8,sign=positive?1:-1;
  function vertex(p){const k=p.map(x=>Math.round(x*1e7)).join(',');if(!idx.has(k)){idx.set(k,v.length);v.push(p);}return idx.get(k);}
  function face(a,b,c){if(a===b||b===c||a===c)return;if(norm(cross(sub(v[b],v[a]),sub(v[c],v[a])))<1e-8)return;f.push(a,b,c);for(const [x,y] of [[a,b],[b,c],[c,a]]){const k=x<y?x+','+y:y+','+x;let e=edges.get(k);if(e)e.count++;else edges.set(k,{a:x,b:y,count:1});}}
  for(let j=0;j<m.tri.length;j+=3){const p=[0,1,2].map(k=>m.vertices[m.tri[j+k]]),d=p.map(q=>sign*(dot(n,q)-off)),out=[];
   for(let i=0;i<3;i++){const k=(i+1)%3,a=p[i],b=p[k],da=d[i],db=d[k];if(da>=-eps)out.push(a);if((da>eps&&db< -eps)||(da< -eps&&db>eps)){const t=da/(da-db);out.push(a.map((x,q)=>mix(x,b[q],t)));}}
   const ids=out.map(vertex);for(let k=1;k+1<ids.length;k++)face(ids[0],ids[k],ids[k+1]);}
  const boundary=[...edges.values()].filter(e=>e.count===1),next=new Map();for(const e of boundary){if(next.has(e.a))throw Error('Non-manifold fissure boundary');next.set(e.a,e.b);}
  const u=unit(cross(n,Math.abs(n[0])<.9?[1,0,0]:[0,1,0])),w=cross(n,u),p2=v.map(p=>[dot(p,u),dot(p,w)]),turn=(a,b,c)=>(p2[b][0]-p2[a][0])*(p2[c][1]-p2[a][1])-(p2[b][1]-p2[a][1])*(p2[c][0]-p2[a][0]);
  while(next.size){const first=next.keys().next().value,loop=[first];let x=first;do{const y=next.get(x);if(y===undefined)throw Error('Open fissure loop');next.delete(x);x=y;if(x!==first)loop.push(x);if(loop.length>v.length)throw Error('Fissure loop overflow');}while(x!==first);loop.reverse();
   const area=loop.reduce((s,a,i)=>{const b=loop[(i+1)%loop.length];return s+p2[a][0]*p2[b][1]-p2[b][0]*p2[a][1];},0),orientation=Math.sign(area);
   if(loop.length<3||!orientation)throw Error('Degenerate fissure cap');
   while(loop.length>3){let ear=-1;for(let i=0;i<loop.length;i++){const a=loop[(i+loop.length-1)%loop.length],b=loop[i],c=loop[(i+1)%loop.length];if(orientation*turn(a,b,c)<=1e-8)continue;let blocked=false;for(const q of loop){if(q===a||q===b||q===c)continue;if(orientation*turn(a,b,q)>=-1e-9&&orientation*turn(b,c,q)>=-1e-9&&orientation*turn(c,a,q)>=-1e-9){blocked=true;break;}}if(!blocked){if(loop.length===4){const remaining=loop.filter((_,k)=>k!==i);if(Math.abs(turn(...remaining))<=1e-8)continue;}ear=i;face(a,b,c);break;}}
    if(ear<0)throw Error('Cannot triangulate fissure cap');loop.splice(ear,1);}
   face(...loop);}
  return base.mesh(v,f);
 }

 function ribEnd(data,side,num,front){
  const i=data.bones.findIndex(b=>b[0].toLowerCase()===(side<0?'right ':'left ')+num+' rib');if(i<0)throw Error('Missing rib landmark '+num);
  const pts=[];for(let j=data.bones[i][6];j<(data.bones[i+1]?.[6]??data.raw.length/3);j++)pts.push([data.raw[j*3+1]/10,data.raw[j*3+2]/10]);pts.sort((a,b)=>front?a[0]-b[0]:b[0]-a[0]);const p=pts.slice(0,Math.max(8,Math.ceil(pts.length*.08)));return [p.reduce((s,q)=>s+q[0],0)/p.length,p.reduce((s,q)=>s+q[1],0)/p.length];
 }
 function landmarks(data,side){return {post:ribEnd(data,side,'third',false),ant:ribEnd(data,side,'sixth',true),minor:ribEnd(data,side,'fourth',true)};}
 function lobes(side,L,b=0){
  const m=whole(side,L,b),lm=L.fissureLandmarks[side<0?'right':'left'],slope=(lm.post[1]-lm.ant[1])/(lm.post[0]-lm.ant[0]),centerZ=lm.ant[1]+slope*(L.cy-lm.ant[0]);
  const n=unit([0,-slope,1]),offset=dot(n,[L.sx,L.cy,centerZ]),gap=0.8;
  // Model an anterior-posterior concavity; the outer sampled vertices remain unchanged.
  function bend(y){const t=clamp((y-L.cy)/L.halfDepth,-1,1);return -4*(1-t*t);}
  function shear(g,sign){return base.mesh(g.vertices.map(p=>[p[0],p[1],p[2]+sign*bend(p[1])]),g.tri);}
  const warped=shear(m,-1),inferior=shear(clip(warped,n,offset-gap,false),1),superior=shear(clip(warped,n,offset+gap,true),1);
  const result=side>0?[['left-upper','Левое лёгкое · верхняя доля',superior],['left-lower','Левое лёгкое · нижняя доля',inferior]]:(()=>{const hn=unit([0,.045,1]),ho=dot(hn,[L.sx,lm.minor[0],lm.minor[1]]);return [['right-upper','Правое лёгкое · верхняя доля',clip(superior,hn,ho+gap,true)],['right-middle','Правое лёгкое · средняя доля',clip(superior,hn,ho-gap,false)],['right-lower','Правое лёгкое · нижняя доля',inferior]];})();
  return result.map(([id,name,mesh])=>({id,name,mesh}));
 }

 function create(data,mode='refined',b=0){const L=layout(data);if(mode==='original')return [-1,1].map(side=>({id:side<0?'right-lung':'left-lung',name:side<0?'Правое лёгкое · исходное':'Левое лёгкое · исходное',mesh:old.geometry(side<0?'right-lung':'left-lung',L,b)}));return [-1,1].flatMap(side=>lobes(side,L,b));}
 return {layout,whole,lobes,create};
})(typeof AnatomyAbdominalV50!=='undefined'?AnatomyAbdominalV50:require('./abdominal-v50.js'),typeof AnatomyThoracicV70!=='undefined'?AnatomyThoracicV70:require('./thoracic-v70.js'));
if(typeof module!=='undefined')module.exports=AnatomyLungStudyV2;
