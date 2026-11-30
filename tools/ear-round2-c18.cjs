const fs=require('node:fs');

function audit(mesh,h){
 const v=mesh.v,t=mesh.tri,lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
 for(let i=0;i<v.length;i++){let k=i%3;lo[k]=Math.min(lo[k],v[i]);hi[k]=Math.max(hi[k],v[i]);}
 const o=lo.map(x=>x-5.137*h),n=hi.map((x,k)=>Math.ceil((x-o[k])/h)+7),[X,Y,Z]=n, yz=Y*Z, size=X*yz, idx=(x,y,z)=>x*yz+y*Z+z, rays=Array.from({length:yz},()=>[]);
 let volume=0;
 for(let f=0;f<t.length;f+=3){let a=t[f]*3,b=t[f+1]*3,c=t[f+2]*3,ax=v[a],ay=v[a+1],az=v[a+2],ux=v[b]-ax,uy=v[b+1]-ay,uz=v[b+2]-az,vx=v[c]-ax,vy=v[c+1]-ay,vz=v[c+2]-az,det=uy*vz-uz*vy;
 volume+=(ax*(v[b+1]*v[c+2]-v[b+2]*v[c+1])+ay*(v[b+2]*v[c]-v[b]*v[c+2])+az*(v[b]*v[c+1]-v[b+1]*v[c]))/6;
 if(Math.abs(det)<1e-10)continue;
 let ya=Math.ceil((Math.min(ay,v[b+1],v[c+1])-o[1])/h),yb=Math.floor((Math.max(ay,v[b+1],v[c+1])-o[1])/h),za=Math.ceil((Math.min(az,v[b+2],v[c+2])-o[2])/h),zb=Math.floor((Math.max(az,v[b+2],v[c+2])-o[2])/h);
 for(let y=ya;y<=yb;y++)for(let z=za;z<=zb;z++){let dy=o[1]+y*h-ay,dz=o[2]+z*h-az,s=(dy*vz-dz*vy)/det,q=(uy*dz-uz*dy)/det;if(s>=-1e-9&&q>=-1e-9&&s+q<=1+1e-9)rays[y*Z+z].push(ax+s*ux+q*vx);}
 }
 let a=new Uint8Array(size),odd=0;
 for(let j=0;j<yz;j++){let ray=rays[j].sort((a,b)=>a-b).filter((x,i,arr)=>!i||x-arr[i-1]>1e-7);if(ray.length%2){odd++;continue;}for(let i=0;i<ray.length;i+=2){for(let x=Math.ceil((ray[i]-o[0])/h);x<=Math.floor((ray[i+1]-o[0])/h);x++)a[x*yz+j]=1;}}
 function stats(b){let V=0,E=0,F=0,C=0;for(let x=1;x<X;x++)for(let y=1;y<Y;y++)for(let z=1;z<Z;z++){let i=idx(x,y,z),p=b[i],q=b[i-yz],r=b[i-Z],s=b[i-1],qr=b[i-yz-Z],qs=b[i-yz-1],rs=b[i-Z-1],qrs=b[i-yz-Z-1];C+=p;F+=(p||q)+(p||r)+(p||s);E+=(p||r||s||rs)+(p||q||s||qs)+(p||q||r||qr);V+=(p||q||r||s||qr||qs||rs||qrs);}return {voxels:C,euler:V-E+F-C,volumeMm3:C*h**3};}
 const base=stats(a),trials=[],patches=[];
 for(let rad of [1.42,1.74,2,2.24,2.45,2.83,3]){let off=[];for(let x=-3;x<=3;x++)for(let y=-3;y<=3;y++)for(let z=-3;z<=3;z++)if(x*x+y*y+z*z<=rad*rad)off.push(x*yz+y*Z+z);
 let dil=new Uint8Array(size),b=new Uint8Array(size);
 for(let x=3;x<X-3;x++)for(let y=3;y<Y-3;y++)for(let z=3;z<Z-3;z++){let i=idx(x,y,z);if(a[i])for(let q of off)dil[i+q]=1;}
 for(let x=3;x<X-3;x++)for(let y=3;y<Y-3;y++)for(let z=3;z<Z-3;z++){let i=idx(x,y,z);if(dil[i]&&off.every(q=>dil[i+q]))b[i]=1; b[i]|=a[i];}
 // Group new material into 26-connected patches; measure each independently.
 let seen=new Uint8Array(size);
 for(let i=0;i<size;i++){if(!b[i]||a[i]||seen[i])continue;
  const cells=[i];seen[i]=1;
  for(let j=0;j<cells.length;j++){let p=cells[j];for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++)for(let dz=-1;dz<=1;dz++){let q=p+dx*yz+dy*Z+dz;if(b[q]&&!a[q]&&!seen[q]){seen[q]=1;cells.push(q);}}}
  // Cubical Euler contribution of added voxel: count newly created cells.
  function add(p){let V=0,E=0,F=0;
   for(let axis=0;axis<3;axis++){let step=[yz,Z,1][axis];for(let sign of [-1,1])if(!a[p+sign*step])F++;
    let u=[yz,Z,1][(axis+1)%3],w=[yz,Z,1][(axis+2)%3];
    for(let i of [-1,1])for(let j of [-1,1])if(!a[p+i*u]&&!a[p+j*w]&&!a[p+i*u+j*w])E++;
   }
   for(let i of [-1,1])for(let j of [-1,1])for(let k of [-1,1]){let u=i*yz,v=j*Z,w=k;if(!a[p+u]&&!a[p+v]&&!a[p+w]&&!a[p+u+v]&&!a[p+u+w]&&!a[p+v+w]&&!a[p+u+v+w])V++;}
   a[p]=1;return V-E+F-1;
  }
  let delta=0;for(let p of cells)delta+=add(p);for(let p of cells)a[p]=0;
  if(delta>0&&cells.length*h**3<12){let xyz=cells.map(p=>[Math.floor(p/yz),Math.floor(p%yz/Z),p%Z].map((x,k)=>o[k]+x*h));let center=[0,1,2].map(k=>xyz.reduce((v,p)=>v+p[k],0)/xyz.length);patches.push({h,radiusMm:rad*h,deltaEuler:delta,volumeMm3:cells.length*h**3,center,cells:xyz});}
 }
 let s=stats(b);trials.push({radiusMm:rad*h,...s,addedPct:100*(s.voxels/base.voxels-1),deltaEuler:s.euler-base.euler});
 }return{side:mesh.side,h,grid:n,oddRays:odd,meshVolumeMm3:Math.abs(volume),base,trials,patches};
}

const data=JSON.parse(fs.readFileSync(process.argv[2]||'round1.json','utf8'));const results=data.meshes.flatMap(m=>[.25,.35,.45].map(h=>audit(m,h)));const candidates=[];for(const m of data.meshes){const rows=results.filter(r=>r.side===m.side);for(let i=0;i<rows.length;i++)for(let j=i+1;j<rows.length;j++)for(const p of rows[i].patches){const near=rows[j].patches.filter(q=>Math.hypot(...q.center.map((v,k)=>v-p.center[k]))<=.75).sort((a,b)=>Math.hypot(...a.center.map((v,k)=>v-p.center[k]))-Math.hypot(...b.center.map((v,k)=>v-p.center[k])));if(near.length)candidates.push({side:m.side,...p,other:near[0]});}}const selected=[];for(const p of candidates.sort((a,b)=>a.volumeMm3-b.volumeMm3)){if(!selected.some(q=>q.side===p.side&&Math.hypot(...q.center.map((v,k)=>v-p.center[k]))<1))selected.push(p);}fs.writeFileSync('round2-patches.json',JSON.stringify({status:'diagnostic only; two-resolution reproducibility',selected},null,2));console.log('C18_ROUND2 '+JSON.stringify({records:results.map(r=>({side:r.side,h:r.h,patches:r.patches.length,odd:r.oddRays})),selected:selected.map(({cells,other,...p})=>({...p,otherCenter:other.center,otherVolume:other.volumeMm3}))}));
