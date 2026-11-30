// Offline, dependency-free sampled distance fields from existing licensed bone meshes.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync('skeleton-data.js','utf8');
const {raw,ix,bones}=vm.runInNewContext(source+'\n;({raw,ix,bones})',{atob:s=>Buffer.from(s,'base64').toString('binary')});
const packed=Buffer.from(raw,'base64'),index=Buffer.from(ix,'base64');
const point=i=>[0,1,2].map(k=>packed.readInt16LE((i*3+k)*2)/10);
const sub=(a,b)=>a.map((x,k)=>x-b[k]),dot=(a,b)=>a.reduce((s,x,k)=>s+x*b[k],0),add=(a,b,t)=>a.map((x,k)=>x+t*b[k]),sq=a=>dot(a,a);
function segment(p,a,b){const d=sub(b,a),t=Math.max(0,Math.min(1,dot(sub(p,a),d)/(sq(d)||1)));return sq(sub(p,add(a,d,t)));}
function triangleDistance(p,t){const [a,b,c]=t.v,u=sub(b,a),v=sub(c,a),w=sub(p,a),uu=dot(u,u),uv=dot(u,v),vv=dot(v,v),uw=dot(u,w),vw=dot(v,w),d=uu*vv-uv*uv;if(d>1e-12){const s=(vv*uw-uv*vw)/d,q=(uu*vw-uv*uw)/d;if(s>=0&&q>=0&&s+q<=1)return sq(sub(w,add(u.map(x=>s*x),v,q)));}return Math.min(segment(p,a,b),segment(p,b,c),segment(p,c,a));}
function bounds(ts){return [0,1,2].map(k=>[Math.min(...ts.map(t=>t.lo[k])),Math.max(...ts.map(t=>t.hi[k]))]);}
function build(ts){const box=bounds(ts);if(ts.length<=8)return {box,ts};const widths=box.map(([a,b])=>b-a),k=widths.indexOf(Math.max(...widths));ts.sort((a,b)=>a.lo[k]+a.hi[k]-b.lo[k]-b.hi[k]);const mid=ts.length>>1;return {box,children:[build(ts.slice(0,mid)),build(ts.slice(mid))]};}
function boxDistance(p,box){return box.reduce((s,[a,b],k)=>s+Math.max(a-p[k],p[k]-b,0)**2,0);}
function nearest(p,node,best=Infinity){if(boxDistance(p,node.box)>=best)return best;if(node.ts){for(const t of node.ts)best=Math.min(best,triangleDistance(p,t));return best;}const kids=node.children.slice().sort((a,b)=>boxDistance(p,a.box)-boxDistance(p,b.box));for(const child of kids)best=nearest(p,child,best);return best;}
function hits(y,z,node,out){const [[,],[yl,yh],[zl,zh]]=node.box;if(y<yl||y>yh||z<zl||z>zh)return;if(node.children){for(const c of node.children)hits(y,z,c,out);return;}for(const t of node.ts){const [a,b,c]=t.v,u=sub(b,a),v=sub(c,a),dy=y-a[1],dz=z-a[2],d=u[1]*v[2]-u[2]*v[1];if(Math.abs(d)<1e-10)continue;const s=(dy*v[2]-dz*v[1])/d,q=(u[1]*dz-u[2]*dy)/d;if(s>=0&&q>=0&&s+q<=1)out.push(a[0]+s*u[0]+q*v[0]);}}
const result=[];
const groups={cranial:[45,46,78,80,83,85,86,87,94,100,121,173,175,178,180,181,182,188,194,196,197],mandible:[102],ossicles:[200,201,202,203,204,205],hyoid:[47]};
const targets=Object.values(groups).flat().map(id=>({id,name:bones[id][0]}));
assert(targets.length===29&&new Set(targets.map(x=>x.id)).size===29);
assert(/mandible/i.test(bones[102][0])&&/hyoid/i.test(bones[47][0]));
console.log('Head targets: '+JSON.stringify(targets));
for(const {id} of targets){
 const b=bones[id];assert(b&&b[5]>0);const ts=[];
 for(let i=b[4];i<b[4]+b[5];i+=3){const v=[0,1,2].map(k=>point(b[6]+index.readUInt16LE((i+k)*2)));ts.push({v,lo:[0,1,2].map(k=>Math.min(...v.map(p=>p[k]))),hi:[0,1,2].map(k=>Math.max(...v.map(p=>p[k])))});}
 const step=id>=200?.25:2;const tree=build(ts),o=tree.box.map(([a])=>Math.floor(a/step)*step-2*step),n=tree.box.map(([,b],k)=>Math.ceil((b-o[k])/step)+3),count=n.reduce((a,b)=>a*b,1);assert(count<4000000,'grid size');
 const data=Buffer.alloc(count*2);let negative=0,ambiguous=0;
 for(let j=0;j<n[1];j++)for(let k=0;k<n[2];k++){
  const y=o[1]+step*j,z=o[2]+step*k,ray=[];hits(y+0.000137,z+0.000271,tree,ray);ray.sort((a,b)=>a-b);const unique=ray.filter((x,i)=>!i||x-ray[i-1]>1e-6);if(unique.length%2)ambiguous++;
  for(let i=0;i<n[0];i++){const x=o[0]+step*i,p=[x,y,z];const inside=unique.length%2===0&&unique.filter(a=>a>x).length%2===1;const d=Math.sqrt(nearest(p,tree))*(inside?-1:1);if(d<0)negative++;data.writeInt16LE(Math.max(-32768,Math.min(32767,Math.round(d*(id>=200?64:8)))),((i*n[1]+j)*n[2]+k)*2);}
 }
 assert(negative>0,'empty interior '+id);assert(ambiguous<n[1]*n[2]*.03,'too many ambiguous scanlines '+id);
 console.log(JSON.stringify({id,name:b[0],grid:n,samples:count,negative,ambiguous}));result.push([id,o,n,data.toString('base64'),step,id>=200?1/64:1/8]);
}
fs.mkdirSync('sdf6-regions',{recursive:true});const manifest={stepMm:2,quantizationMm:.125,perFieldResolution:true,regions:{}};
for(const [key,ids] of Object.entries(groups)){const fields=result.filter(f=>ids.includes(f[0]));assert.equal(fields.length,ids.length);const file=key+'.json';fs.writeFileSync('sdf6-regions/'+file,JSON.stringify(fields));manifest.regions[key]={file,ids:fields.map(f=>f[0]),decodedBytes:fields.reduce((n,f)=>n+Buffer.from(f[3],'base64').length,0)};}
fs.writeFileSync('sdf6-regions/manifest.json',JSON.stringify(manifest,null,2));console.log(JSON.stringify(manifest));
