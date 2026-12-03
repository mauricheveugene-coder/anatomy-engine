const fs=require('node:fs'),assert=require('node:assert/strict');
const S=new Function(fs.readFileSync('skeleton-compare-v18.js','utf8')+'\nreturn globalThis.AnatomySkeletonCompareV18;')();
async function run(){
 const size=20,n=size*size,p=new Float32Array(n*6),idx=[];
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){const i=y*size+x,j=i*6,angle=((x+y)%2?1:-1)*.025;p[j]=x;p[j+1]=y;p[j+3]=Math.sin(angle);p[j+5]=Math.cos(angle);}
 for(let y=0;y<size-1;y++)for(let x=0;x<size-1;x++){const i=y*size+x;idx.push(i,i+1,i+size,i+1,i+size+1,i+size);}
 const ix=new Uint32Array(idx),before=p.slice(),indices=ix.slice();
 for(const label of ['Atlas','Left hip bone','Left capitate','Right talus','Sternum']){
  const r=await S.body3Normals(label,p,ix);assert.equal(r.status,'changed');assert(r.changed>0);assert(r.protectedVertices>0);
  for(let i=0;i<n;i++){const j=i*6,x=i%size,y=Math.floor(i/size);
   for(let k=0;k<3;k++)assert.equal(r.packed[j+k],p[j+k]);
   if(x<2||y<2||x>=size-2||y>=size-2)for(let k=0;k<6;k++)assert.equal(r.packed[j+k],p[j+k]);
   const a=Math.hypot(...p.slice(j+3,j+6)),b=Math.hypot(...r.packed.slice(j+3,j+6));
   assert((p[j+3]*r.packed[j+3]+p[j+4]*r.packed[j+4]+p[j+5]*r.packed[j+5])/(a*b)>=Math.cos(2*Math.PI/180)-1e-7);
  }
  assert.deepEqual(p,before);assert.deepEqual(ix,indices);
 }
 assert.equal((await S.body3Normals('Mandible',p,ix)).status,'invalid');
 assert.equal((await S.body3Normals('Atlas',p,new Int32Array([-1,1,2]))).status,'invalid');
 assert.equal((await S.body3Normals('Atlas',new Float32Array(160001*6),new Uint32Array([0,1,2]))).status,'budget');
 const large=new Float32Array(17000*6);for(let i=0;i<17000;i++)large[i*6+5]=1;
 assert.equal((await S.body3Normals('Left capitate',large,new Uint32Array([0,1,2]))).status,'unchanged');
 console.log('BODY3: five regions, protected boundary rings, angular limit, immutable mesh, malformed and oversized inputs');
}
run().catch(e=>{console.error(e);process.exitCode=1;});
