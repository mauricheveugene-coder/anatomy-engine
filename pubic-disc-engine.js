// Two-anchor fibrocartilage approximation, not a clinical material model.
const AnatomyPubicDisc=Object.freeze({
 create(m,frames){if(m.v.length/3!==m.weights.length||m.restVolume<=0)throw Error('Pubic disc geometry');return {mesh:m,frames:[frames.get(m.bone),frames.get(m.other)],pos:new Float32Array(m.v.length),ratio:1,residualMm:0,complete:false,center:[0,0,0]};},
 volume(p,tri){let v=0;const ox=p[0],oy=p[1],oz=p[2];for(let i=0;i<tri.length;i+=3){const a=tri[i]*3,b=tri[i+1]*3,c=tri[i+2]*3,ax=p[a]-ox,ay=p[a+1]-oy,az=p[a+2]-oz,bx=p[b]-ox,by=p[b+1]-oy,bz=p[b+2]-oz,cx=p[c]-ox,cy=p[c+1]-oy,cz=p[c+2]-oz;v+=(ax*(by*cz-bz*cy)+ay*(bz*cx-bx*cz)+az*(bx*cy-by*cx))/6;}return Math.abs(v);},
 vertices(s,sample){const m=s.mesh,p=s.pos,f=s.frames.map(g=>[g[0].now,...g.slice(1).map(a=>a.now.map((v,k)=>v-g[0].now[k]))]),n=m.weights.length;const centers=Array.from({length:5},()=>[0,0,0]),counts=new Array(5).fill(0);
 for(let i=0;i<n;i++){const w=m.weights[i],j=i*3,[x,y,z]=m.v.slice(j,j+3),l=Math.round(w*4);counts[l]++;for(let k=0;k<3;k++){p[j+k]=(1-w)*(f[0][0][k]+x*f[0][1][k]+y*f[0][2][k]+z*f[0][3][k])+w*(f[1][0][k]+x*f[1][1][k]+y*f[1][2][k]+z*f[1][3][k]);centers[l][k]+=p[j+k];}}
 for(let l=0;l<5;l++)if(counts[l])centers[l]=centers[l].map(x=>x/counts[l]);
 const initial=p.slice(),base=this.volume(p,m.tri),bulge=a=>{for(let i=0;i<n;i++){const w=m.weights[i],c=centers[Math.round(w*4)],scale=(a-1)*Math.sin(Math.PI*w);for(let k=0;k<3;k++)p[i*3+k]=initial[i*3+k]+(initial[i*3+k]-c[k])*scale;}};
 if(Math.abs(base/m.restVolume-1)>.0005){let lo=.7,hi=1.6;for(let i=0;i<12;i++){const mid=(lo+hi)/2;bulge(mid);if(this.volume(p,m.tri)<m.restVolume)lo=mid;else hi=mid;}bulge((lo+hi)/2);}
 s.ratio=this.volume(p,m.tri)/m.restVolume;s.center=[0,1,2].map(k=>p.reduce((a,x,i)=>a+(i%3===k?x:0),0)/n);s.residualMm=0;s.complete=true;
 const check=q=>{for(const id of [m.bone,m.other]){const d=sample(id,q);if(d==null||!Number.isFinite(d))s.complete=false;else s.residualMm=Math.max(s.residualMm,-d);}};
 for(let i=0;i<p.length;i+=3)check(Array.from(p.subarray(i,i+3)));
 const out=new Float32Array(m.tri.length*6);let o=0;for(let i=0;i<m.tri.length;i+=3){const a=m.tri[i]*3,b=m.tri[i+1]*3,c=m.tri[i+2]*3,ux=p[b]-p[a],uy=p[b+1]-p[a+1],uz=p[b+2]-p[a+2],vx=p[c]-p[a],vy=p[c+1]-p[a+1],vz=p[c+2]-p[a+2],nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,l=Math.hypot(nx,ny,nz)||1;check([0,1,2].map(k=>(p[a+k]+p[b+k]+p[c+k])/3));for(const j of [a,b,c]){out.set([p[j],p[j+1],p[j+2],nx/l,ny/l,nz/l],o);o+=6;}}
 return out;}
});if(typeof module!=='undefined')module.exports=AnatomyPubicDisc;
