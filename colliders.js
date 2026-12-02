// Independent signed-distance-field collision helpers, extracted unchanged.
function sdfSample(f,x,y,z){const step=f.step||2;let a=(x-f.o[0])/step,b=(y-f.o[1])/step,c=(z-f.o[2])/step;const [nx,ny,nz]=f.n;if(a<0||b<0||c<0||a>=nx-1||b>=ny-1||c>=nz-1)return 100;let i=Math.floor(a),j=Math.floor(b),k=Math.floor(c);a-=i;b-=j;c-=k;let d=0;for(let u=0;u<2;u++)for(let v=0;v<2;v++)for(let w=0;w<2;w++)d+=f.d[((i+u)*ny+j+v)*nz+k+w]*(u?a:1-a)*(v?b:1-b)*(w?c:1-c);return d*(f.quant||.125);}
function sdfPush(f,x,y,z){const o=f.contactOrigin||f.frame[0].now,u=f.contactAxes||f.frame.slice(1).map(a=>a.now.map((v,k)=>v-o[k])),r=[x-o[0],y-o[1],z-o[2]],p=u.map(a=>a[0]*r[0]+a[1]*r[1]+a[2]*r[2]);const [a,b,c]=p,d=sdfSample(f,a,b,c),margin=Math.min(.5,(f.step||2)/4);if(d>=margin)return null;const h=Math.min(.5,(f.step||2)/4),g=[sdfSample(f,a+h,b,c)-sdfSample(f,a-h,b,c),sdfSample(f,a,b+h,c)-sdfSample(f,a,b-h,c),sdfSample(f,a,b,c+h)-sdfSample(f,a,b,c-h)],l=Math.hypot(...g);if(l<1e-6)return null;return [0,1,2].map(k=>Math.min(3,(margin-d)/Math.max(.5,l/(2*h)))*(u[0][k]*g[0]+u[1][k]*g[1]+u[2][k]*g[2])/l);}

function boneSdfPoints(field,pivot){const out=[];for(let i=1;i<field.n[0]-1;i+=2)for(let j=1;j<field.n[1]-1;j+=2)for(let k=1;k<field.n[2]-1;k+=2){const p=[i,j,k].map((x,a)=>field.o[a]+(field.step||2)*x);if(Math.hypot(...p.map((x,a)=>x-pivot[a]))>38)continue;if(Math.abs(sdfSample(field,...p))<=1.2)out.push(p);}return out;}


// Conservative world-space bounds of the sampled field, including rotated bones.
function sdfWorldBounds(f){
 const o=f.contactOrigin,u=f.contactAxes,lo=f.o,hi=lo.map((x,k)=>x+(f.step||2)*(f.n[k]-1));
 return [0,1,2].map(k=>{
  let a=o[k],b=o[k];
  for(let j=0;j<3;j++){const v=u[j][k]*lo[j],w=u[j][k]*hi[j];a+=Math.min(v,w);b+=Math.max(v,w);}
  return [a-0.01,b+0.01];
 });
}
// Exact per-field frame cache: never approximate a moved collider or omit candidates.
function refreshSdfFrame(f,cache,force=false){
 const frame=f.frame,origin=frame[0].now,old=cache.get(f),step=f.step||2;
 let same=!force&&!!old&&f.contactOrigin===origin&&f.contactAxes===old.axes&&f.worldBounds===old.bounds&&Object.is(step,old.step);
 if(same){let i=0;for(const a of frame){for(let k=0;k<3;k++)if(!Object.is(a.now[k],old.coords[i++]))same=false;}for(let k=0;k<3;k++)if(!Object.is(f.o[k],old.o[k])||!Object.is(f.n[k],old.n[k]))same=false;}
 if(same)return false;
 f.contactOrigin=origin;f.contactAxes=frame.slice(1).map(a=>a.now.map((v,k)=>v-origin[k]));f.worldBounds=sdfWorldBounds(f);
 cache.set(f,{coords:frame.flatMap(a=>Array.from(a.now)),o:Array.from(f.o),n:Array.from(f.n),step,axes:f.contactAxes,bounds:f.worldBounds});return true;
}
function sdfContainsWorld(f,x,y,z){
 const b=f.worldBounds;return !b||(x>=b[0][0]&&x<=b[0][1]&&y>=b[1][0]&&y<=b[1][1]&&z>=b[2][0]&&z<=b[2][1]);
}
// Exact broad phase: preserve original field order and inclusive bounds.
function createSdfBroadPhase(){
 let root=null,fields=[],versions=[],fallback=[],stats={builds:0,reuses:0,queries:0,nodeChecks:0,fieldChecks:0,baselineChecks:0};
 function refresh(list){
  if(list.length===fields.length&&list.every((f,i)=>f===fields[i]&&f.worldBounds===versions[i])){stats.reuses++;return;}
  fields=list.slice();versions=list.map(f=>f.worldBounds);fallback=[];const items=[];
  for(let i=0;i<fields.length;i++){const b=versions[i];if(!b)continue;if(b.length!==3||!b.every(q=>q.length===2&&q.every(Number.isFinite)&&q[0]<=q[1])){fallback.push(i);continue;}items.push({i,b});}
  function build(a){if(!a.length)return null;const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];for(const q of a)for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],q.b[k][0]);hi[k]=Math.max(hi[k],q.b[k][1]);}if(a.length<=4)return {lo,hi,items:a};const ext=hi.map((x,k)=>x-lo[k]),axis=ext.indexOf(Math.max(...ext));a.sort((x,y)=>(x.b[axis][0]+x.b[axis][1])-(y.b[axis][0]+y.b[axis][1])||x.i-y.i);const mid=a.length>>1;return {lo,hi,left:build(a.slice(0,mid)),right:build(a.slice(mid))};}
  root=build(items);stats.builds++;
 }
 function query(lo,hi,pad=0){stats.queries++;stats.baselineChecks+=fields.length;const l=lo.map(x=>x-pad),h=hi.map(x=>x+pad);const exact=f=>f.worldBounds&&f.worldBounds.every(([a,b],k)=>b>=l[k]&&a<=h[k]);if(!l.every(Number.isFinite)||!h.every(Number.isFinite)||l.some((x,k)=>x>h[k]))return fields.filter(exact);const ids=[];function visit(n){if(!n)return;stats.nodeChecks++;if(n.lo.some((x,k)=>x>h[k]||n.hi[k]<l[k]))return;if(n.items){for(const q of n.items){stats.fieldChecks++;if(exact(fields[q.i]))ids.push(q.i);}}else{visit(n.left);visit(n.right);}}visit(root);for(const i of fallback){stats.fieldChecks++;if(exact(fields[i]))ids.push(i);}return ids.sort((a,b)=>a-b).map(i=>fields[i]);}
 return {refresh,query,stats:()=>({...stats,fields:fields.length})};
}
