// Smart Collision 0.1.0; static triangle surface checks; coordinates in mm; original dependency-free implementation.
function createCollisionGuard(tri,obstacles=[],options={}){
 const {toleranceMm=1e-7,maxPairs=500000,leafSize=8}=options;
 if(!Number.isFinite(toleranceMm)||toleranceMm<0||toleranceMm>.01||!Number.isSafeInteger(maxPairs)||maxPairs<1||!Number.isInteger(leafSize)||leafSize<2||leafSize>32||!Array.isArray(obstacles))throw Error('Invalid collision settings');
 const f=Array.from(tri),sub=(a,b)=>a.map((x,i)=>x-b[i]),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],length=a=>Math.hypot(...a);
 function faces(v,t){
 if(!Array.isArray(v)||!v.length||!v.every(p=>p&&p.length===3&&Array.from(p).every(Number.isFinite))||!t.length||t.length%3)throw Error('Invalid collision mesh');
 const result=[];
 for(let k=0;k<t.length;k+=3){const ids=t.slice(k,k+3);if(new Set(ids).size!==3||!ids.every(i=>Number.isInteger(i)&&i>=0&&i<v.length))throw Error('Invalid collision face');
 const p=ids.map(i=>Array.from(v[i])),e=[sub(p[1],p[0]),sub(p[2],p[1]),sub(p[0],p[2])],n=cross(e[0],e[1]);if(!Number.isFinite(length(n))||length(n)<=1e-10)throw Error('Degenerate collision face');
 result.push({id:k/3,ids,p,e,n,lo:[0,1,2].map(i=>Math.min(...p.map(a=>a[i]))),hi:[0,1,2].map(i=>Math.max(...p.map(a=>a[i])))});
 }return result;
 }
 function tree(items){
 const lo=[0,1,2].map(i=>items.reduce((m,a)=>Math.min(m,a.lo[i]),Infinity)),hi=[0,1,2].map(i=>items.reduce((m,a)=>Math.max(m,a.hi[i]),-Infinity));
 if(items.length<=leafSize)return {lo,hi,items};const w=sub(hi,lo),ax=w.indexOf(Math.max(...w));items.sort((a,b)=>(a.lo[ax]+a.hi[ax])-(b.lo[ax]+b.hi[ax])||a.id-b.id);const mid=items.length>>1;return {lo,hi,left:tree(items.slice(0,mid)),right:tree(items.slice(mid))};
 }
 const overlap=(a,b)=>a.lo.every((x,i)=>x<=b.hi[i]+toleranceMm&&b.lo[i]<=a.hi[i]+toleranceMm);
 function contact(a,b){
 // SAT including in-plane axes for coplanar triangles. Near contacts are conservative vetoes.
 const axes=[a.n,b.n,...a.e.flatMap(x=>b.e.map(y=>cross(x,y))),...a.e.map(x=>cross(a.n,x)),...b.e.map(x=>cross(b.n,x))];
 for(const axis of axes){const l=length(axis);if(!Number.isFinite(l))throw Error('Collision numeric overflow');if(l<=1e-14)continue;const u=axis.map(x=>x/l),pa=a.p.map(p=>dot(sub(p,a.p[0]),u)),pb=b.p.map(p=>dot(sub(p,a.p[0]),u));if(Math.max(...pa)+toleranceMm<Math.min(...pb)||Math.max(...pb)+toleranceMm<Math.min(...pa))return false;}return true;
 }
 const fixed=obstacles.map((o,i)=>({id:i,tree:tree(faces(o.vertices,Array.from(o.tri)))}));
 function scan(vertices,collectLimit=null){
 let testedPairs=0,visitedNodes=0,stop=null,contactPairs=0;const examples=[],marked=new Set();
 const items=faces(vertices,f),self=tree(items.slice());
 function visit(a,node,obstacle){
 if(stop)return;
 if(++visitedNodes>maxPairs*16){stop={reason:'node-budget'};return;}
 if(!overlap(a,node))return;
 if(node.items){for(const b of node.items){
 if(obstacle===null&&(b.id<=a.id||a.ids.some(i=>b.ids.includes(i))))continue;
 if(!overlap(a,b))continue;
 if(testedPairs>=maxPairs){stop={reason:'pair-budget'};return;}testedPairs++;
 if(contact(a,b)){const hit={reason:obstacle===null?'nonadjacent-self-contact':'obstacle-surface-contact',face:a.id,otherFace:b.id,obstacle};if(collectLimit===null){stop=hit;return;}contactPairs++;marked.add(a.id);if(obstacle===null)marked.add(b.id);if(examples.length<collectLimit)examples.push(hit);}
 }}else{visit(a,node.left,obstacle);visit(a,node.right,obstacle);}
 }
 for(const a of items){visit(a,self,null);for(const o of fixed){if(stop)break;visit(a,o.tree,o.id);}if(stop)break;}
 if(collectLimit!==null)return {ok:!stop&&contactPairs===0,reason:stop?.reason||(contactPairs?'surface-contacts':null),complete:!stop,contactPairs,examples,markedFaces:Array.from(marked).sort((a,b)=>a-b),testedPairs,visitedNodes,adjacentOverlapVerified:false,containmentVerified:false,sweptVerified:false};
 return {ok:!stop,...stop,testedPairs,visitedNodes,nonadjacentSurfaceCheckComplete:!stop,adjacentOverlapVerified:false,containmentVerified:false,sweptVerified:false};
 }
 return {check:vertices=>scan(vertices),audit(vertices,{maxExamples=32}={}){if(!Number.isSafeInteger(maxExamples)||maxExamples<0||maxExamples>4096)throw Error('Invalid audit example limit');return scan(vertices,maxExamples);}};
}
// Offline connected-shell report. No topology changes or automatic deletion.
function auditMeshShells(mesh,G,{maxPairs=500000,maxExamples=32,maxContainmentWork=5000000,toleranceMm=1e-7}={}){
 if(!mesh||!Array.isArray(mesh.vertices)||!Array.isArray(mesh.tri)||mesh.vertices.length>300000||mesh.tri.length>600000||!Number.isSafeInteger(maxContainmentWork)||maxContainmentWork<1||maxContainmentWork>20000000)throw Error('Invalid shell audit settings');
 const v=mesh.vertices,t=mesh.tri;G.createGeometryGuard(v,t);
 const parent=Int32Array.from(v,(_,i)=>i),root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;},union=(i,j)=>{i=root(i);j=root(j);if(i!==j)parent[j]=i;};
 for(let j=0;j<t.length;j+=3){union(t[j],t[j+1]);union(t[j],t[j+2]);}
 const groups=new Map(),components=[],faceComponent=new Int32Array(t.length/3);
 for(let j=0;j<t.length;j+=3){const key=root(t[j]);if(!groups.has(key)){groups.set(key,components.length);components.push({id:components.length,faces:[],vertexIds:new Set()});}const k=groups.get(key),a=components[k];faceComponent[j/3]=k;a.faces.push(j/3);for(let n=0;n<3;n++)a.vertexIds.add(t[j+n]);}
 const sub=(a,b)=>a.map((x,k)=>x-b[k]),dot=(a,b)=>a.reduce((s,x,k)=>s+x*b[k],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 for(const c of components){c.vertexIds=Array.from(c.vertexIds);c.lo=[Infinity,Infinity,Infinity];c.hi=[-Infinity,-Infinity,-Infinity];for(const i of c.vertexIds)for(let k=0;k<3;k++){c.lo[k]=Math.min(c.lo[k],v[i][k]);c.hi[k]=Math.max(c.hi[k],v[i][k]);}const origin=v[c.vertexIds[0]];c.signedVolumeMm3=0;for(const f of c.faces){const [a,b,d]=t.slice(f*3,f*3+3).map(i=>sub(v[i],origin));c.signedVolumeMm3+=dot(a,cross(b,d))/6;}}
 const contacts=createCollisionGuard(t,[],{maxPairs,toleranceMm}).audit(v,{maxExamples});
 const contactExamples=contacts.examples.map(e=>({...e,component:faceComponent[e.face],otherComponent:faceComponent[e.otherFace]}));
 let containmentWork=0,containmentPairs=0,containmentComplete=contacts.complete&&contacts.contactPairs===0;
 const nested=[],ambiguous=[];
 // Only infer containment candidates after a complete nonadjacent surface scan with no reported contact.
 // One representative vertex per ordered component pair is a diagnostic, not a proof.
 if(containmentComplete)outer:for(const a of components)for(const b of components){
  if(a===b)continue;if(++containmentPairs>maxContainmentWork){containmentComplete=false;break outer;}
  const p=v[a.vertexIds[0]];if(p.some((x,k)=>x<b.lo[k]||x>b.hi[k]))continue;
  if(containmentWork+b.faces.length>maxContainmentWork){containmentComplete=false;break outer;}containmentWork+=b.faces.length;
  let angle=0;for(const f of b.faces){const [x,y,z]=t.slice(f*3,f*3+3).map(i=>sub(v[i],p)),lx=Math.hypot(...x),ly=Math.hypot(...y),lz=Math.hypot(...z);angle+=2*Math.atan2(dot(x,cross(y,z)),lx*ly*lz+dot(x,y)*lz+dot(y,z)*lx+dot(z,x)*ly);}
  const w=Math.abs(angle)/(4*Math.PI),n=Math.round(w),rec={component:a.id,container:b.id,vertex:a.vertexIds[0],winding:Number.isFinite(w)?w:null,sameOrientation:Math.sign(a.signedVolumeMm3)===Math.sign(b.signedVolumeMm3)};
  if(!Number.isFinite(w)||Math.abs(w-n)>1e-5||n>1){if(ambiguous.length>=maxExamples){containmentComplete=false;break outer;}ambiguous.push(rec);}else if(n===1){if(nested.length>=maxExamples){containmentComplete=false;break outer;}nested.push(rec);}
 }
 const marked=new Set(contacts.markedFaces);for(const e of nested)for(const f of components[e.component].faces)marked.add(f);
 return {previewOnly:true,readyForCommit:false,sourceRevision:mesh.revision,components:components.map(c=>({id:c.id,faceCount:c.faces.length,vertexCount:c.vertexIds.length,lo:c.lo,hi:c.hi,signedVolumeMm3:c.signedVolumeMm3})),contacts:{...contacts,examples:contactExamples},nested,ambiguous,containmentComplete,containmentWork,containmentPairs,markedFaces:Array.from(marked).sort((a,b)=>a-b),selfIntersectionsVerified:false,containmentVerified:false};
}
if(typeof module!=='undefined'&&module.exports)module.exports={createCollisionGuard,auditMeshShells};else globalThis.AnatomySmartCollision={createCollisionGuard,auditMeshShells};
