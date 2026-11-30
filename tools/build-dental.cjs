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

const manifest=JSON.parse(fs.readFileSync('head-source/manifest.json','utf8')),items=manifest.meshes.filter(m=>m.names.some(n=>n.group==='teeth'));
assert.equal(items.length,28);
const maxilla=bones.map((b,id)=>({name:b[0],id})).filter(b=>/maxilla/i.test(b.name));assert.equal(maxilla.length,2,JSON.stringify(maxilla));
const {sdfSample}=vm.runInNewContext(fs.readFileSync('colliders.js','utf8')+'\n;({sdfSample})');
const fields=new Map();
for(const file of ['cranial','mandible'])for(const [id,o,n,b64,step=2,quant=.125] of JSON.parse(fs.readFileSync('sdf-regions/'+file+'.json','utf8'))){const bytes=Buffer.from(b64,'base64'),d=new Int16Array(bytes.length/2);for(let i=0;i<d.length;i++)d[i]=bytes.readInt16LE(i*2);fields.set(id,{o,n,d,step,quant});}
const result=[],report=[],step=.5,quant=.0625;
for(const [i,m] of items.entries()){
 const name=m.names.find(n=>n.group==='teeth').name.toLowerCase(),upper=name.includes('upper'),left=name.startsWith('left'),parent=upper?maxilla.find(x=>x.name.toLowerCase().includes(left?'left':'right'))?.id:102;
 assert(Number.isInteger(parent)&&fields.has(parent),name);
 const v=[],f=[];for(const line of fs.readFileSync('head-source/'+m.id+'.obj','utf8').split(/\r?\n/)){const q=line.trim().split(/\s+/);if(q[0]==='v')v.push(q.slice(1,4).map(Number));if(q[0]==='f'){const ids=q.slice(1).map(s=>Number(s.split('/')[0])-1);for(let j=1;j<ids.length-1;j++)f.push([ids[0],ids[j],ids[j+1]]);}}
 assert(v.length===m.vertices&&v.flat().every(Number.isFinite)&&f.flat().every(x=>x>=0&&x<v.length));
 const ts=f.map(t=>{const p=t.map(i=>v[i]);return {v:p,lo:[0,1,2].map(k=>Math.min(...p.map(a=>a[k]))),hi:[0,1,2].map(k=>Math.max(...p.map(a=>a[k])))};});
 const tree=build(ts),o=tree.box.map(([a])=>Math.floor(a/step)*step-1.5),n=tree.box.map(([,b],k)=>Math.ceil((b-o[k])/step)+4),count=n.reduce((a,b)=>a*b,1);assert(count<500000);
 const root=v.filter(p=>upper?p[2]>(tree.box[2][0]+tree.box[2][1])/2:p[2]<(tree.box[2][0]+tree.box[2][1])/2),rootDistance=Math.min(...root.map(p=>sdfSample(fields.get(parent),...p)));
 const jaw=bones[parent],overlap=tree.box.every(([a,b],k)=>b>=jaw[2][k]-3&&a<=jaw[3][k]+3);
 assert(overlap&&rootDistance<=2,JSON.stringify({name,parent,jaw:jaw.slice(2,4),bounds:tree.box,rootDistance}));
 const data=Buffer.alloc(count*2);let negative=0,ambiguous=0;
 for(let j=0;j<n[1];j++)for(let k=0;k<n[2];k++){
  const y=o[1]+step*j,z=o[2]+step*k,ray=[];hits(y+.000137,z+.000271,tree,ray);ray.sort((a,b)=>a-b);const unique=ray.filter((x,i)=>!i||x-ray[i-1]>1e-6);if(unique.length%2)ambiguous++;
  for(let l=0;l<n[0];l++){const x=o[0]+step*l,p=[x,y,z],inside=unique.length%2===0&&unique.filter(a=>a>x).length%2===1,d=Math.sqrt(nearest(p,tree))*(inside?-1:1);if(d<0)negative++;data.writeInt16LE(Math.round(d/quant),((l*n[1]+j)*n[2]+k)*2);}
 }
 assert(negative>0&&ambiguous<n[1]*n[2]*.03,JSON.stringify({name,negative,ambiguous,grid:n}));
 result.push({id:206+i,source:m.id,name,parent,v:v.flat(),tri:f.flat(),sdf:[o,n,data.toString('base64'),step,quant]});
 report.push({id:206+i,name,parent,rootDistanceMm:rootDistance,grid:n,negative,ambiguous});
}
assert.equal(result.filter(m=>m.parent===102).length,14);
fs.mkdirSync('dental-build',{recursive:true});fs.writeFileSync('dental-build/dental-data.js','// BodyParts3D, CC BY 4.0; see ATTRIBUTION-dental.txt.\nconst anatomyDentalData='+JSON.stringify(result)+';\n');
fs.writeFileSync('dental-build/ATTRIBUTION-dental.txt',fs.readFileSync('head-source/ATTRIBUTION.txt','utf8')+'Converted OBJ meshes into indexed JS data and generated 0.5 mm sampled SDF fields.\n');
fs.writeFileSync('dental-build/report.json',JSON.stringify(report,null,2));
console.log('DENTAL_REPORT '+JSON.stringify(report));
