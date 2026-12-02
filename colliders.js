// Independent signed-distance-field collision helpers, extracted unchanged.
function sdfSample(f,x,y,z){const step=f.step||2;let a=(x-f.o[0])/step,b=(y-f.o[1])/step,c=(z-f.o[2])/step;const [nx,ny,nz]=f.n;if(a<0||b<0||c<0||a>=nx-1||b>=ny-1||c>=nz-1)return 100;let i=Math.floor(a),j=Math.floor(b),k=Math.floor(c);a-=i;b-=j;c-=k;let d=0;for(let u=0;u<2;u++)for(let v=0;v<2;v++)for(let w=0;w<2;w++)d+=f.d[((i+u)*ny+j+v)*nz+k+w]*(u?a:1-a)*(v?b:1-b)*(w?c:1-c);return d*(f.quant||.125);}
function sdfPush(f,x,y,z){
 const o=f.contactOrigin||f.frame[0].now,u=f.contactAxes||f.frame.slice(1).map(a=>a.now.map((v,k)=>v-o[k]));
 const rx=x-o[0],ry=y-o[1],rz=z-o[2],U=u[0],V=u[1],W=u[2];
 const a=U[0]*rx+U[1]*ry+U[2]*rz,b=V[0]*rx+V[1]*ry+V[2]*rz,c=W[0]*rx+W[1]*ry+W[2]*rz,d=sdfSample(f,a,b,c),margin=Math.min(.5,(f.step||2)/4);
 if(d>=margin)return null;
 const h=margin,gx=sdfSample(f,a+h,b,c)-sdfSample(f,a-h,b,c),gy=sdfSample(f,a,b+h,c)-sdfSample(f,a,b-h,c),gz=sdfSample(f,a,b,c+h)-sdfSample(f,a,b,c-h),l=Math.hypot(gx,gy,gz);
 if(l<1e-6)return null;
 const s=Math.min(3,(margin-d)/Math.max(.5,l/(2*h)));
 return [s*(U[0]*gx+V[0]*gy+W[0]*gz)/l,s*(U[1]*gx+V[1]*gy+W[1]*gz)/l,s*(U[2]*gx+V[2]*gy+W[2]*gz)/l];
}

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
 const b=f.worldBounds;if(!b)return true;return x>=b[0][0]&&x<=b[0][1]&&y>=b[1][0]&&y<=b[1][1]&&z>=b[2][0]&&z<=b[2][1];
}
