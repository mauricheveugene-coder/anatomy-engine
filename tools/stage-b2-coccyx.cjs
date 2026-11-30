// B2.5: build a staging-only packed mesh and matching SDF from an accepted candidate.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const srcDir=path.resolve(process.argv[2]||'b2-fit'),dest=path.resolve(process.argv[3]||'b2-stage');
assert(dest!==process.cwd(),'staging output must not overwrite live files');
const report=JSON.parse(fs.readFileSync(path.join(srcDir,'rigid-report.json'),'utf8'));
assert(report.accepted>0&&report.best&&!report.best.bone_collision&&!report.best.joint_collision,'no accepted rigid registration');
const candidate=JSON.parse(fs.readFileSync(path.join(srcDir,'candidate-coccyx.json'),'utf8'));
assert.equal(candidate.units,'mm');assert.equal(candidate.license,'CC BY-SA 4.0');
const source=fs.readFileSync('skeleton-data.js','utf8');
const {raw,ix,bones}=vm.runInNewContext(source+'\n;({raw,ix,bones})',{atob:s=>Buffer.from(s,'base64').toString('binary')});
const packed=Buffer.from(raw,'base64'),index=Buffer.from(ix,'base64');
const originalBones=JSON.parse(JSON.stringify(bones));
const sub=(a,b)=>a.map((x,k)=>x-b[k]),dot=(a,b)=>a.reduce((s,x,k)=>s+x*b[k],0),add=(a,b,t)=>a.map((x,k)=>x+t*b[k]),sq=a=>dot(a,a);
function segment(p,a,b){const d=sub(b,a),t=Math.max(0,Math.min(1,dot(sub(p,a),d)/(sq(d)||1)));return sq(sub(p,add(a,d,t)));}
function triangleDistance(p,t){const [a,b,c]=t.v,u=sub(b,a),v=sub(c,a),w=sub(p,a),uu=dot(u,u),uv=dot(u,v),vv=dot(v,v),uw=dot(u,w),vw=dot(v,w),d=uu*vv-uv*uv;if(d>1e-12){const s=(vv*uw-uv*vw)/d,q=(uu*vw-uv*uw)/d;if(s>=0&&q>=0&&s+q<=1)return sq(sub(w,add(u.map(x=>s*x),v,q)));}return Math.min(segment(p,a,b),segment(p,b,c),segment(p,c,a));}
function bounds(ts){return [0,1,2].map(k=>[Math.min(...ts.map(t=>t.lo[k])),Math.max(...ts.map(t=>t.hi[k]))]);}
function build(ts){const box=bounds(ts);if(ts.length<=8)return {box,ts};const widths=box.map(([a,b])=>b-a),k=widths.indexOf(Math.max(...widths));ts.sort((a,b)=>a.lo[k]+a.hi[k]-b.lo[k]-b.hi[k]);const mid=ts.length>>1;return {box,children:[build(ts.slice(0,mid)),build(ts.slice(mid))]};}
function boxDistance(p,box){return box.reduce((s,[a,b],k)=>s+Math.max(a-p[k],p[k]-b,0)**2,0);}
function nearest(p,node,best=Infinity){if(boxDistance(p,node.box)>=best)return best;if(node.ts){for(const t of node.ts)best=Math.min(best,triangleDistance(p,t));return best;}const kids=node.children.slice().sort((a,b)=>boxDistance(p,a.box)-boxDistance(p,b.box));for(const child of kids)best=nearest(p,child,best);return best;}
function hits(y,z,node,out){const [[,],[yl,yh],[zl,zh]]=node.box;if(y<yl||y>yh||z<zl||z>zh)return;if(node.children){for(const c of node.children)hits(y,z,c,out);return;}for(const t of node.ts){const [a,b,c]=t.v,u=sub(b,a),v=sub(c,a),dy=y-a[1],dz=z-a[2],d=u[1]*v[2]-u[2]*v[1];if(Math.abs(d)<1e-10)continue;const s=(dy*v[2]-dz*v[1])/d,q=(u[1]*dz-u[2]*dy)/d;if(s>=0&&q>=0&&s+q<=1)out.push(a[0]+s*u[0]+q*v[0]);}}


const id=199,b=bones[id],endV=bones[id+1][6],endI=b[4]+b[5],oldV=endV-b[6],oldI=b[5];
const V=candidate.vertices.map(p=>{assert(p.length===3&&p.every(x=>Number.isFinite(x)&&Math.abs(x*10)<32767));return p.map(x=>Math.round(x*10)/10);});
const F=candidate.faces;
assert(V.length>3&&V.length<65536&&F.length>3);
const edges=new Map();
for(const f of F){assert(f.length===3&&new Set(f).size===3&&f.every(x=>Number.isInteger(x)&&x>=0&&x<V.length));const [a,b,c]=f.map(i=>V[i]);const u=sub(b,a),v=sub(c,a);assert(sq([u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]])>1e-12,'quantization degenerate face');for(let k=0;k<3;k++){const a=f[k],b=f[(k+1)%3],key=Math.min(a,b)+':'+Math.max(a,b);const e=edges.get(key)||[0,0];e[0]++;e[1]+=a<b?1:-1;edges.set(key,e);}}
assert([...edges.values()].every(e=>e[0]===2&&e[1]===0),'closed oriented manifold required');
fs.mkdirSync(path.join(dest,'sdf-regions'),{recursive:true});
b[2]=[0,1,2].map(k=>Math.min(...V.map(q=>q[k])));b[3]=[0,1,2].map(k=>Math.max(...V.map(q=>q[k])));
const vbuf=Buffer.alloc(V.length*6),ibuf=Buffer.alloc(F.length*6);V.forEach((q,i)=>q.forEach((x,k)=>vbuf.writeInt16LE(Math.round(x*10),(i*3+k)*2)));F.flat().forEach((x,i)=>ibuf.writeUInt16LE(x,i*2));
const nr=Buffer.concat([packed.subarray(0,b[6]*6),vbuf,packed.subarray(endV*6)]).toString('base64'),ni=Buffer.concat([index.subarray(0,b[4]*2),ibuf,index.subarray(endI*2)]).toString('base64');
b[5]=F.length*3;for(let i=id+1;i<bones.length;i++){bones[i][4]+=b[5]-oldI;bones[i][6]+=V.length-oldV;}
let output=source.replace(raw,nr).replace(ix,ni);const re=/(const\s+bones\s*=\s*)\[[\s\S]*?\](?=\s*;)/;assert(re.test(output),'bones declaration');output=output.replace(re,(_,a)=>a+JSON.stringify(bones));fs.writeFileSync(path.join(dest,'skeleton-data.js'),output);
const check=vm.runInNewContext(output+'\n;({raw,ix,bones})',{atob:s=>Buffer.from(s,'base64').toString('binary')});assert.equal(check.bones[id][5],F.length*3);assert.equal(check.raw,nr);assert.equal(check.ix,ni);

const newPacked=Buffer.from(check.raw,'base64'),newIndex=Buffer.from(check.ix,'base64');
for(let i=0;i<bones.length;i++){if(i===id)continue;const a=originalBones[i],b=check.bones[i];const oldEnd=originalBones[i+1]?.[6]??packed.length/6,newEnd=check.bones[i+1]?.[6]??newPacked.length/6;assert(packed.subarray(a[6]*6,oldEnd*6).equals(newPacked.subarray(b[6]*6,newEnd*6)),'unrelated vertex buffer changed '+i);assert(index.subarray(a[4]*2,(a[4]+a[5])*2).equals(newIndex.subarray(b[4]*2,(b[4]+b[5])*2)),'unrelated index buffer changed '+i);}
const ts=F.map(f=>{const v=f.map(i=>V[i]);return {v,lo:[0,1,2].map(k=>Math.min(...v.map(q=>q[k]))),hi:[0,1,2].map(k=>Math.max(...v.map(q=>q[k])))};});const tree=build(ts),step=.5,quant=.0625,o=tree.box.map(([a])=>Math.floor(a/step)*step-2),n=tree.box.map(([,b],k)=>Math.ceil((b-o[k])/step)+5),count=n.reduce((a,b)=>a*b,1),data=Buffer.alloc(count*2);let negative=0,ambiguous=0;
for(let j=0;j<n[1];j++)for(let k=0;k<n[2];k++){const y=o[1]+step*j,z=o[2]+step*k,ray=[];hits(y+.000137,z+.000271,tree,ray);ray.sort((a,b)=>a-b);const unique=ray.filter((x,i)=>!i||x-ray[i-1]>1e-6);if(unique.length%2)ambiguous++;for(let i=0;i<n[0];i++){const x=o[0]+step*i,inside=unique.length%2===0&&unique.filter(a=>a>x).length%2===1,d=Math.sqrt(nearest([x,y,z],tree))*(inside?-1:1);if(d<0)negative++;data.writeInt16LE(Math.max(-32768,Math.min(32767,Math.round(d/quant))),((i*n[1]+j)*n[2]+k)*2);}}
assert(negative>0&&ambiguous<n[1]*n[2]*.03);const sdfPath='sdf-regions/sacral.json',rows=JSON.parse(fs.readFileSync(sdfPath,'utf8'));const k=rows.findIndex(r=>r[0]===id);assert(k>=0);rows[k]=[id,o,n,data.toString('base64'),step,quant];fs.writeFileSync(require('node:path').join(dest,sdfPath),JSON.stringify(rows));const mp='sdf-regions/manifest.json',manifest=JSON.parse(fs.readFileSync(mp,'utf8'));manifest.regions.sacral.decodedBytes=rows.reduce((s,r)=>s+Buffer.from(r[3],'base64').length,0);fs.writeFileSync(require('node:path').join(dest,mp),JSON.stringify(manifest,null,2)+'\n');
console.log(JSON.stringify({oldVertices:oldV,newVertices:V.length,oldTriangles:oldI/3,newTriangles:F.length,bounds:tree.box,negative,ambiguous,grid:n,step}));

fs.copyFileSync(path.join(srcDir,'ATTRIBUTION.txt'),path.join(dest,'ATTRIBUTION.txt'));
fs.copyFileSync(path.join(srcDir,'candidate-joint.json'),path.join(dest,'candidate-joint.json'));
console.log('B2_STAGE_OK: all other bone buffers unchanged; joint geometry staged separately; no publication.');
