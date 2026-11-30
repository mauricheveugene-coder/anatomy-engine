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

// Candidate articular patches only: nearest opposing bone within a joint-local window.
// This is an original geometric estimate, not segmented clinical cartilage.

// C14: explicit anatomical adjacency, posterior facets and rib joints only.
// Candidate screen, not proof of anatomical cartilage segmentation.
const cervical=[23,24,8,11,14,17,19],thoracic=[5,7,10,13,16,18,20,21,22,1,2,3],lumbar=[4,6,9,12,15];
const spine=[...cervical,...thoracic,...lumbar,195],pairs=[];
const left=[48,49,50,51,52,53,54,55,56,57,58,59],right=[142,143,144,145,146,147,148,149,150,151,152,153];
const ordinal=['first','second','third','fourth','fifth','sixth','seventh','eighth','ninth','tenth','eleventh','twelfth'];
const name=id=>bones[id][0].toLowerCase();
for(const [i,id] of thoracic.entries())assert(name(id).includes(ordinal[i])&&name(id).includes('thoracic'),name(id));
for(const [i,id] of cervical.entries())assert(i<2||name(id).includes(ordinal[i])&&name(id).includes('cervical'),name(id));
for(const [i,id] of lumbar.entries())assert(name(id).includes(ordinal[i])&&name(id).includes('lumbar'),name(id));
const ribs=(ids)=>ordinal.map(o=>{const found=ids.filter(id=>name(id).includes(o+' rib'));assert.equal(found.length,1,o+' rib');return found[0]});
for(let i=1;i<spine.length;i++)for(const side of ['left','right'])pairs.push({region:'spine',joint:'facet',side,a:spine[i-1],b:spine[i],vertebra:spine[i-1],otherVertebra:spine[i]});
for(const [side,ids] of [['left',ribs(left)],['right',ribs(right)]])for(let i=0;i<ids.length;i++){
 pairs.push({region:'rib-'+(i+1),joint:'costovertebral-head',side,a:ids[i],b:thoracic[i],vertebra:thoracic[i]});
 if(i>=1&&i<=8)pairs.push({region:'rib-'+(i+1),joint:'costovertebral-head',side,a:ids[i],b:thoracic[i-1],vertebra:thoracic[i-1]});
 if(i<10)pairs.push({region:'rib-'+(i+1),joint:'costotransverse',side,a:ids[i],b:thoracic[i],vertebra:thoracic[i]});
}
const meshes=new Map();
function mesh(id){if(meshes.has(id))return meshes.get(id);const b=bones[id],ts=[];for(let i=b[4];i<b[4]+b[5];i+=3){const v=[0,1,2].map(k=>point(b[6]+index.readUInt16LE((i+k)*2)));ts.push({v,lo:[0,1,2].map(k=>Math.min(...v.map(p=>p[k]))),hi:[0,1,2].map(k=>Math.max(...v.map(p=>p[k])))});}const m={ts,tree:build(ts)};meshes.set(id,m);return m;}

const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>a.map(x=>x/(Math.hypot(...a)||1));
const center=t=>t.v[0].map((x,k)=>(x+t.v[1][k]+t.v[2][k])/3);
function eligible(p,t){
 const c=center(t),b=bones[p.vertebra],xmid=(b[2][0]+b[3][0])/2,half=Math.max(Math.abs(b[2][0]-xmid),Math.abs(b[3][0]-xmid)),s=p.side==='left'?1:-1;
 const lateral=s*(c[0]-xmid)/half,posterior=(c[1]-b[2][1])/(b[3][1]-b[2][1]);
 if(p.joint==='facet')return lateral>.12&&posterior>.43;
 if(p.joint==='costovertebral-head')return lateral>.12&&lateral<.67&&posterior<.65;
 return lateral>.52&&posterior>.35;
}
const out=[],rejected=[],recovered=[];
function extract(pair,relaxed=false){
 const pa=[];
 for(const [id,other] of [[pair.a,pair.b],[pair.b,pair.a]]){
  const m=mesh(id),target=mesh(other),selected=[];
  for(const t of m.ts){const c=center(t);if(!eligible(pair,t)){if(!relaxed)continue;const b=bones[pair.vertebra],mid=(b[2][0]+b[3][0])/2,half=(b[3][0]-b[2][0])/2,lateral=(pair.side==='left'?1:-1)*(c[0]-mid)/half,posterior=(c[1]-b[2][1])/(b[3][1]-b[2][1]);const upperFacet=pair.joint==='facet'&&[23,24].includes(pair.a);if(upperFacet?!(lateral>.22&&posterior>.18):pair.joint==='costotransverse'?!(lateral>.38&&posterior>.3):pair.joint==='costovertebral-head'?!(lateral>.1&&lateral<.8&&posterior<.75):true)continue;}
 const d=Math.sqrt(nearest(c,target.tree));if(d<=(relaxed?4.5:3.5))selected.push({v:t.v,gap:d});}
  if(selected.length<3)continue;
  const gaps=selected.map(t=>t.gap).sort((a,b)=>a-b);
  pa.push({...pair,id,other,triangles:selected.length,gapMedian:gaps[Math.floor(gaps.length/2)],candidates:selected});
 }
 return pa;
}

// T12 floating ribs: inspect only medial rib head and adjacent lateral vertebral surface.
// Keep the same maximum gap and report failure rather than extend a shell through space.
function floatingHead(pair){
 const rib=mesh(pair.a),vertebra=mesh(pair.b),s=pair.side==='left'?1:-1;
 const ribBox=rib.tree.box,body=bones[pair.b],mid=(body[2][0]+body[3][0])/2;
 const medial=s===1?ribBox[0][0]:ribBox[0][1],maxMedial=12;
 const head=rib.ts.filter(t=>s*(center(t)[0]-medial)<=maxMedial);
 const lateral=vertebra.ts.filter(t=>s*(center(t)[0]-mid)>2);
 if(!head.length||!lateral.length)return [];
 const rt=build(head.slice()),vt=build(lateral.slice()),pa=[];
 for(const [id,other,faces,target] of [[pair.a,pair.b,head,vt],[pair.b,pair.a,lateral,rt]]){
  const ds=faces.map(t=>({v:t.v,gap:Math.sqrt(nearest(center(t),target))})).sort((a,b)=>a.gap-b.gap);
  const candidates=ds.filter(t=>t.gap<=4.5);
  console.log('T12_DIAGNOSTIC '+JSON.stringify({side:pair.side,id,minGap:ds[0]?.gap,selected:candidates.length}));
  if(candidates.length>=3)pa.push({...pair,id,other,triangles:candidates.length,gapMedian:candidates[Math.floor(candidates.length/2)].gap,candidates});
 }
 return pa;
}
for(const pair of pairs){const pa=extract(pair);if(pa.length===2)out.push(...pa);else{let retry=extract(pair,true);if(retry.length!==2&&pair.region==='rib-12'&&pair.joint==='costovertebral-head')retry=floatingHead(pair);if(retry.length===2){out.push(...retry);recovered.push(pair);}else rejected.push({...pair,reason:'insufficient bilateral candidate faces'});}}

fs.mkdirSync('articular-c14-candidates',{recursive:true});
const counts=Object.fromEntries(['facet','costovertebral-head','costotransverse'].map(j=>[j,{planned:pairs.filter(p=>p.joint===j).length,accepted:out.filter(p=>p.joint===j).length/2}]));
fs.writeFileSync('articular-c14-candidates/patches.json',JSON.stringify({method:'named anatomical adjacency and local posterior/lateral proximity windows; candidate only',units:'mm',patches:out,rejected,counts,recovered}));
console.log('C14_AUDIT '+JSON.stringify({pairs:pairs.length,accepted:out.length/2,rejected:rejected.length,counts,recovered:recovered.length,rejectedPairs:rejected.map(p=>[p.joint,p.side,p.a,p.b])}));
assert(out.length>0);
