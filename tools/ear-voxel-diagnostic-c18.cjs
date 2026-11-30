const fs=require('node:fs');
function audit(mesh,h){
 const v=mesh.v,t=mesh.tri,lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
 for(let i=0;i<v.length;i++){let k=i%3;lo[k]=Math.min(lo[k],v[i]);hi[k]=Math.max(hi[k],v[i]);}
 const o=lo.map(x=>x-3.137*h),n=hi.map((x,k)=>Math.ceil((x-o[k])/h)+5),[X,Y,Z]=n, yz=Y*Z, size=X*yz, idx=(x,y,z)=>x*yz+y*Z+z, rays=Array.from({length:yz},()=>[]);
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
 const base=stats(a),trials=[];
 for(let rad of [1,1.42,1.74,2]){let off=[];for(let x=-2;x<=2;x++)for(let y=-2;y<=2;y++)for(let z=-2;z<=2;z++)if(x*x+y*y+z*z<=rad*rad)off.push(x*yz+y*Z+z);
 let dil=new Uint8Array(size),b=new Uint8Array(size);
 for(let x=2;x<X-2;x++)for(let y=2;y<Y-2;y++)for(let z=2;z<Z-2;z++){let i=idx(x,y,z);if(a[i])for(let q of off)dil[i+q]=1;}
 for(let x=2;x<X-2;x++)for(let y=2;y<Y-2;y++)for(let z=2;z<Z-2;z++){let i=idx(x,y,z);if(dil[i]&&off.every(q=>dil[i+q]))b[i]=1; b[i]|=a[i];}
 let s=stats(b);trials.push({radiusMm:rad*h,...s,addedPct:100*(s.voxels/base.voxels-1),deltaEuler:s.euler-base.euler});
 }return{side:mesh.side,h,grid:n,oddRays:odd,meshVolumeMm3:Math.abs(volume),base,trials};
}
const d=JSON.parse(fs.readFileSync(process.argv[2]||'auricle-data.json','utf8')); const records=[];for(const m of d.meshes)for(const h of [.3,.4])records.push(audit(m,h));console.log(JSON.stringify(records,null,2));
