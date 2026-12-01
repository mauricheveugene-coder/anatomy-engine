const fs=require('node:fs'),assert=require('node:assert/strict');
const sub=(a,b)=>a.map((x,k)=>x-b[k]),dot=(a,b)=>a.reduce((s,x,k)=>s+x*b[k],0),add=(a,b,t)=>a.map((x,k)=>x+t*b[k]),sq=a=>dot(a,a);
function segment(p,a,b){const d=sub(b,a),t=Math.max(0,Math.min(1,dot(sub(p,a),d)/(sq(d)||1)));return sq(sub(p,add(a,d,t)));}
function triangleDistance(p,t){const [a,b,c]=t.v,u=sub(b,a),v=sub(c,a),w=sub(p,a),uu=dot(u,u),uv=dot(u,v),vv=dot(v,v),uw=dot(u,w),vw=dot(v,w),d=uu*vv-uv*uv;if(d>1e-12){const s=(vv*uw-uv*vw)/d,q=(uu*vw-uv*uw)/d;if(s>=0&&q>=0&&s+q<=1)return sq(sub(w,add(u.map(x=>s*x),v,q)));}return Math.min(segment(p,a,b),segment(p,b,c),segment(p,c,a));}
function bounds(ts){return [0,1,2].map(k=>[Math.min(...ts.map(t=>t.lo[k])),Math.max(...ts.map(t=>t.hi[k]))]);}
function build(ts){const box=bounds(ts);if(ts.length<=8)return {box,ts};const widths=box.map(([a,b])=>b-a),k=widths.indexOf(Math.max(...widths));ts.sort((a,b)=>a.lo[k]+a.hi[k]-b.lo[k]-b.hi[k]);const mid=ts.length>>1;return {box,children:[build(ts.slice(0,mid)),build(ts.slice(mid))]};}
function boxDistance(p,box){return box.reduce((s,[a,b],k)=>s+Math.max(a-p[k],p[k]-b,0)**2,0);}
function nearest(p,node,best=Infinity){if(boxDistance(p,node.box)>=best)return best;if(node.ts){for(const t of node.ts)best=Math.min(best,triangleDistance(p,t));return best;}const kids=node.children.slice().sort((a,b)=>boxDistance(p,a.box)-boxDistance(p,b.box));for(const child of kids)best=nearest(p,child,best);return best;}
function hits(y,z,node,out){const [[,],[yl,yh],[zl,zh]]=node.box;if(y<yl||y>yh||z<zl||z>zh)return;if(node.children){for(const c of node.children)hits(y,z,c,out);return;}for(const t of node.ts){const [a,b,c]=t.v,u=sub(b,a),v=sub(c,a),dy=y-a[1],dz=z-a[2],d=u[1]*v[2]-u[2]*v[1];if(Math.abs(d)<1e-10)continue;const s=(dy*v[2]-dz*v[1])/d,q=(u[1]*dz-u[2]*dy)/d;if(s>=0&&q>=0&&s+q<=1)out.push(a[0]+s*u[0]+q*v[0]);}}
const result=[];
const targets=JSON.parse(fs.readFileSync('cartilage-source/manifest.json','utf8'));
assert(targets.length===14);
for(const {id,side,rib} of targets){
 const vertices=[],ts=[],b=[side+' rib '+rib+' cartilage'];
 for(const line of fs.readFileSync('cartilage-source/'+id+'.obj','utf8').split(/\r?\n/)){
 const p=line.trim().split(/\s+/);
 if(p[0]==='v')vertices.push(p.slice(1,4).map(Number));
 if(p[0]==='f'){const ids=p.slice(1).map(x=>Number(x.split('/')[0]));for(let i=1;i<ids.length-1;i++){const v=[ids[0],ids[i],ids[i+1]].map(j=>vertices[j>0?j-1:vertices.length+j]);assert(v.every(a=>a&&a.every(Number.isFinite)));ts.push({v,lo:[0,1,2].map(k=>Math.min(...v.map(p=>p[k]))),hi:[0,1,2].map(k=>Math.max(...v.map(p=>p[k])))});}}
 }
 assert(ts.length>0);
 const tree=build(ts),o=tree.box.map(([a])=>Math.floor(a/2)*2-4),n=tree.box.map(([,b],k)=>Math.ceil((b-o[k])/2)+3),count=n.reduce((a,b)=>a*b,1);assert(count<4000000,'grid size');
 const data=Buffer.alloc(count*2);let negative=0,ambiguous=0;
 for(let j=0;j<n[1];j++)for(let k=0;k<n[2];k++){
  const y=o[1]+2*j,z=o[2]+2*k,ray=[];hits(y+0.000137,z+0.000271,tree,ray);ray.sort((a,b)=>a-b);const unique=ray.filter((x,i)=>!i||x-ray[i-1]>1e-6);if(unique.length%2)ambiguous++;
  for(let i=0;i<n[0];i++){const x=o[0]+2*i,p=[x,y,z];const inside=unique.length%2===0&&unique.filter(a=>a>x).length%2===1;const d=Math.sqrt(nearest(p,tree))*(inside?-1:1);if(d<0)negative++;data.writeInt16LE(Math.max(-32768,Math.min(32767,Math.round(d*8))),((i*n[1]+j)*n[2]+k)*2);}
 }
 assert(negative>0,'empty interior '+id);assert(ambiguous<n[1]*n[2]*.03,'too many ambiguous scanlines '+id);
 console.log(JSON.stringify({id,name:b[0],grid:n,samples:count,negative,ambiguous}));result.push([id,o,n,data.toString('base64')]);
}
fs.writeFileSync('cartilage-field-source.json',JSON.stringify({coordinateSpace:'BodyParts3D native; registration pending',step:2,fields:result}));
