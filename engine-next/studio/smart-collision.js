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
 function check(vertices){
 let testedPairs=0,visitedNodes=0,stop=null;
 const items=faces(vertices,f),self=tree(items.slice());
 function visit(a,node,obstacle){
 if(stop)return;
 if(++visitedNodes>maxPairs*16){stop={reason:'node-budget'};return;}
 if(!overlap(a,node))return;
 if(node.items){for(const b of node.items){
 if(obstacle===null&&(b.id<=a.id||a.ids.some(i=>b.ids.includes(i))))continue;
 if(!overlap(a,b))continue;
 if(testedPairs>=maxPairs){stop={reason:'pair-budget'};return;}testedPairs++;
 if(contact(a,b)){stop={reason:obstacle===null?'nonadjacent-self-contact':'obstacle-surface-contact',face:a.id,otherFace:b.id,obstacle};return;}
 }}else{visit(a,node.left,obstacle);visit(a,node.right,obstacle);}
 }
 for(const a of items){visit(a,self,null);for(const o of fixed){if(stop)break;visit(a,o.tree,o.id);}if(stop)break;}
 return {ok:!stop,...stop,testedPairs,visitedNodes,nonadjacentSurfaceCheckComplete:!stop,adjacentOverlapVerified:false,containmentVerified:false,sweptVerified:false};
 }
 return {check};
}
if(typeof module!=='undefined'&&module.exports)module.exports={createCollisionGuard};else globalThis.AnatomySmartCollision={createCollisionGuard};
