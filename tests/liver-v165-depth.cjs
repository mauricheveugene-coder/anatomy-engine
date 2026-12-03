// Offline, production-mesh fit gate, neutral skeleton, sampled respiratory travel.
const fs=require('node:fs'),assert=require('node:assert/strict');
const load=(file,name,params=[],args=[])=>new Function(...params,fs.readFileSync(require.resolve('../'+file),'utf8')+'\nreturn '+name)(...args);
const {bones,raw,ix}=load('skeleton-data.js','{bones,raw,ix}');
const A=require('../abdominal-v50.js'),T=load('thoracic-v70.js','AnatomyThoracicV70',['AnatomyAbdominalV50'],[A]),S=require('../surface-audit-v120.js'),B=load('bone-audit-v141.js','AnatomyBoneAuditV141',['AnatomySurfaceAuditV120'],[S]);
const packed=new Int16Array(Uint8Array.from(Buffer.from(raw,'base64')).buffer),indices=new Uint16Array(Uint8Array.from(Buffer.from(ix,'base64')).buffer),pose=new Float32Array(packed.length*2);
for(let i=0;i<packed.length/3;i++)for(let d=0;d<3;d++)pose[i*6+d]=packed[i*3+d]/10;
const center=id=>bones[id][2].map((x,i)=>(x+bones[id][3][i])/2),lumbar=[4,6,9,12,15],thoracic=[5,7,10,13,16,18,20,21,22,1,2,3],layout=A.layout(bones,center,lumbar,thoracic),l=layout.find(p=>p.id==='liver'),L=T.layout(bones,center,lumbar,thoracic);
assert.equal(bones[l.bone][0],'Twelfth thoracic vertebra');
const part=(id,system,g)=>({id,system,geometry:g,...S.bounds(g.vertices)});
const translated=(g,o,b,travel)=>({...g,vertices:g.vertices.map(v=>v.map((x,d)=>x+o[d]-(d===2?travel*b:0)))});
// V165a: sampled two-way penetration depth, mm in neutral source coordinates.
// Diagnostic only: closed, consistently wound targets required; no shape change.
const V165=(()=>{
 const sub=(a,b)=>a.map((x,i)=>x-b[i]), add=(a,b)=>a.map((x,i)=>x+b[i]), mul=(a,s)=>a.map(x=>x*s), dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0), cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]], norm2=a=>dot(a,a);
 const eps=1e-6;
 function segment2(p,a,b){const e=sub(b,a),t=Math.max(0,Math.min(1,dot(sub(p,a),e)/norm2(e)));return norm2(sub(p,add(a,mul(e,t))));}
 function distance2(p,[a,b,c]){const u=sub(b,a),v=sub(c,a),n=cross(u,v),d=dot(sub(p,a),n),nn=norm2(n),q=sub(p,mul(n,d/nn)),w=sub(q,a),uu=dot(u,u),uv=dot(u,v),vv=dot(v,v),wu=dot(w,u),wv=dot(w,v),det=uu*vv-uv*uv,s=(vv*wu-uv*wv)/det,t=(uu*wv-uv*wu)/det;if(s>=0&&t>=0&&s+t<=1)return d*d/nn;return Math.min(segment2(p,a,b),segment2(p,b,c),segment2(p,c,a));}
 function box2(p,b){return p.reduce((s,x,i)=>s+Math.max(b.lo[i]-x,x-b.hi[i],0)**2,0);}
 function nearest(p,tree){let best=Infinity,stack=[tree];while(stack.length){const b=stack.pop();if(box2(p,b)>=best)continue;if(b.faces){for(const f of b.faces)best=Math.min(best,distance2(p,f.p));}else{const l=box2(p,b.left),r=box2(p,b.right);if(l<r)stack.push(b.right,b.left);else stack.push(b.left,b.right);}}return Math.sqrt(best);}
 function rayBox(p,d,b){let lo=0,hi=Infinity;for(let i=0;i<3;i++){const a=(b.lo[i]-p[i])/d[i],c=(b.hi[i]-p[i])/d[i];lo=Math.max(lo,Math.min(a,c)-eps);hi=Math.min(hi,Math.max(a,c)+eps);if(hi<lo)return false;}return true;}
 function rayTriangle(p,d,[a,b,c]){const e=sub(b,a),f=sub(c,a),h=cross(d,f),det=dot(e,h);if(Math.abs(det)<1e-10)return null;const s=sub(p,a),u=dot(s,h)/det;if(u< -eps||u>1+eps)return null;const q=cross(s,e),v=dot(d,q)/det;if(v< -eps||u+v>1+eps)return null;const t=dot(f,q)/det;return t>eps?t:null;}
 function inside(p,tree,d){const hits=[],stack=[tree];while(stack.length){const b=stack.pop();if(!rayBox(p,d,b))continue;if(b.faces){for(const f of b.faces){const t=rayTriangle(p,d,f.p);if(t!==null)hits.push(t);}}else stack.push(b.left,b.right);}hits.sort((a,b)=>a-b);let n=0,last=-Infinity;for(const t of hits){if(t-last>eps)n++;last=t;}return n%2===1;}
 const dirs=[[1,.371,.217],[-.293,1,.419],[.193,-.347,1]];
 function prepare(g){const q=S.inspect(g),bad=['nonfinite','invalid','degenerate','duplicates','boundary','nonmanifold','winding'].filter(k=>q.quality[k]);return {quality:q.quality,bad,tree:bad.length||!q.faces.length?null:S.tree(q.faces)};}
 function scan(source,target){if(!target.tree)return {status:'unresolved-target-topology',quality:target.quality};const tree=target.tree,depth=[],total=source.vertices.length;let ambiguous=0,contact=0,insideCount=0,candidates=0;for(const p of source.vertices){if(box2(p,tree)>eps*eps)continue;candidates++;const votes=dirs.map(d=>inside(p,tree,d)),distance=nearest(p,tree);if(distance<=eps){contact++;continue;}if(!votes.every(v=>v===votes[0])){ambiguous++;continue;}if(votes[0]){insideCount++;depth.push(distance);}}depth.sort((a,b)=>a-b);return {status:ambiguous?'partial-ambiguous':'sampled',total,candidates,inside:insideCount,contact,ambiguous,maxMm:depth.at(-1)??0,p95Mm:depth.length?depth[Math.ceil(depth.length*.95)-1]:0};}
 function pair(a,b){return {a:a.id,b:b.id,aIntoB:scan(a.geometry,prepare(b.geometry)),bIntoA:scan(b.geometry,prepare(a.geometry))};}
 // Analytic tetrahedron: inside point depth 0.1; boundary and outside must not be positive.
 const tetra={vertices:[[0,0,0],[1,0,0],[0,1,0],[0,0,1]],tri:[0,2,1,0,1,3,0,3,2,1,2,3]};
 const checked=scan({vertices:[[.1,.2,.2],[0,.2,.2],[.8,.8,.8],[2,2,2]]},prepare(tetra));
 assert.equal(checked.inside,1);assert.equal(checked.contact,1);assert.equal(checked.ambiguous,0);assert(Math.abs(checked.maxMm-.1)<1e-8);
 assert.equal(scan({vertices:[[.1,.2,.2]]},prepare({...tetra,tri:tetra.tri.slice(0,9)})).status,'unresolved-target-topology');
 return {pair};
})();
const rows=[];
for(const breath of [0,.5,1]){
 const hepatic=A.hepaticPreview(false,true).map(p=>part(p.id,'hepatic',translated(p.mesh,l.origin,breath,T.abdominalTravel(l.bone,lumbar,thoracic))));
 const bone=B.run(hepatic,bones,pose,indices,{maxWork:3000000});
 assert.equal(bone.structures,5);assert(bone.bones>=200);assert(bone.checked>0);assert.deepEqual(bone.contacts,[]);assert.deepEqual(bone.unresolvedPairs,[]);
 const soft=[...hepatic,part('diaphragm','thorax',T.geometry('diaphragm',L,breath)),part('heart','thorax',T.geometry('heart',L,breath))];
 for(const q of layout.filter(p=>['right-kidney','right-adrenal','stomach'].includes(p.id)))soft.push(part(q.id,'abdominal',translated(A.solid(q.kind,q.side),q.origin,breath,T.abdominalTravel(q.bone,lumbar,thoracic))));
 const sr=S.audit(soft,{maxWork:2000000});const hepaticPairs=sr.results.filter(x=>x.a.startsWith('hepatic/')||x.b.startsWith('hepatic/'));
 assert(hepaticPairs.length>0);assert(!hepaticPairs.some(x=>x.status==='unresolved'));assert(!hepaticPairs.some(x=>[x.a,x.b].includes('thorax/heart')&&x.status==='surface-contact'));
 const primary=hepatic.find(p=>p.id==='liver');const penetration=soft.filter(p=>p.system!=='hepatic').map(p=>V165.pair(primary,p));
 rows.push({breath,penetration,bones:bone.bones,checked:bone.checked,boneContacts:bone.contacts,unresolvedBonePairs:bone.unresolvedPairs,hepaticPairs});
}
console.log('LIVER_V165_DEPTH '+JSON.stringify({origin:l.origin,rows,limitations:'Neutral skeletal source geometry; no dynamic spine IK, no containment or continuous collision detection; vertex-sampled bidirectional depth, not a certified maximum or continuous test; open/ambiguous targets explicit; no position change.'}));
