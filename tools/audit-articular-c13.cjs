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
const pairs=[],issues=[];
const groups={leftHand:[29,30,32,33,34,61,63,65,67,69,72,76,82,89,91,96,97,98,103,108,109,111,125,126,128,129,130],rightHand:[39,40,42,43,44,104,115,116,118,134,135,137,138,139,155,157,159,161,163,166,171,177,184,185,190,191,192],leftFoot:[25,26,27,28,31,62,64,66,68,70,71,73,79,81,84,93,105,106,107,110,119,123,124,127,140,141],rightFoot:[35,36,37,38,41,112,113,114,117,120,122,131,132,133,136,156,158,160,162,164,165,168,174,176,179,187]};
const ord=['first','second','third','fourth','fifth'],digits=['thumb','index','middle','ring','little'];
function name(i){return bones[i][0].toLowerCase();}
function pick(ids,rx){const found=ids.filter(i=>rx.test(name(i)));return found.length===1?found[0]:null;}
function register(side,region,joint,a,b,required=true){if(a==null||b==null){if(required)issues.push({side,region,joint,reason:'missing bone name',a,b});return;}pairs.push({side,region,joint,a,b,required});}
for(const [region,ids] of Object.entries(groups)){
 const side=region.startsWith('left')?'left':'right',hand=region.endsWith('Hand');
 const met=ids.filter(i=>name(i).includes(hand?'metacarpal':'metatarsal')),phal=ids.filter(i=>name(i).includes('phalanx')),carp=ids.filter(i=>!met.includes(i)&&!phal.includes(i));
 console.log(JSON.stringify({region,names:ids.map(i=>[i,name(i)])}));
 for(let i=0;i<5;i++){
 const m=pick(met,new RegExp(ord[i])),term=hand?digits[i]:'(?:'+ord[i]+'|'+(i+1)+'(?:st|nd|rd|th)|'+(i===0?'(?:big|great)':i===4?'little':digits[i])+')';
 const ph=part=>pick(phal,new RegExp('^'+part+' phalanx.*'+term));
 const p=ph('proximal'),q=ph('middle'),d=ph('distal');
 register(side,region,hand?'mcp':'mtp',m,p);register(side,region,'ip',p,i===0?d:q);if(i!==0)register(side,region,'ip',q,d);
 }
 // Intercarpal/intertarsal and metacarpal/metatarsal base candidates:
 // require close surfaces in both directions; do not infer anatomy from bounding boxes alone.
 for(let i=0;i<carp.length;i++){for(let j=i+1;j<carp.length;j++)register(side,region,hand?'intercarpal':'intertarsal',carp[i],carp[j],false);for(const b of met)register(side,region,hand?'cmc':'tmt',carp[i],b,false);}
}
const meshes=new Map();
function mesh(id){if(meshes.has(id))return meshes.get(id);const b=bones[id],ts=[];for(let i=b[4];i<b[4]+b[5];i+=3){const v=[0,1,2].map(k=>point(b[6]+index.readUInt16LE((i+k)*2)));ts.push({v,lo:[0,1,2].map(k=>Math.min(...v.map(p=>p[k]))),hi:[0,1,2].map(k=>Math.max(...v.map(p=>p[k])))});}const m={ts,tree:build(ts)};meshes.set(id,m);return m;}
const out=[],rejected=[];
for(const pair of pairs){const {a,b}=pair,limit=pair.required?4:2.5;
 const pa=[];for(const [id,other] of [[a,b],[b,a]]){const m=mesh(id),target=mesh(other),selected=[];for(const t of m.ts){const c=[0,1,2].map(k=>(t.v[0][k]+t.v[1][k]+t.v[2][k])/3),d=Math.sqrt(nearest(c,target.tree));if(d<=limit)selected.push({v:t.v,gap:d});}if(selected.length<3)continue;const gaps=selected.map(t=>t.gap).sort((a,b)=>a-b);pa.push({...pair,id,other,triangles:selected.length,gapMedian:gaps[Math.floor(gaps.length/2)],candidates:selected});}
 if(pa.length===2)out.push(...pa);else if(pair.required)issues.push({...pair,reason:'insufficient bilateral surface candidates'});else rejected.push(pair);
}
fs.mkdirSync('articular-c13-candidates',{recursive:true});fs.writeFileSync('articular-c13-candidates/patches.json',JSON.stringify({method:'digit named chains and proximity-screened small-joint candidates; anatomical review required',units:'mm',patches:out,issues,rejected}));console.log(JSON.stringify({pairs:pairs.length,acceptedPairs:out.length/2,patches:out.length,issues,rejected:rejected.length}));assert.equal(issues.length,0);
