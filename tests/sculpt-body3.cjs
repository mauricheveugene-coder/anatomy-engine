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
 // Compare exact ordering above 32 bits, including repeated keys and a dense
 // index-count representative of the shipped sternum (synthetic values).
 for(const length of [0,1,4097,423504]){
  let state=123456789;const a=new Float64Array(length);
  for(let i=0;i<length;i++){state=(Math.imul(state,1664525)+1013904223)>>>0;a[i]=i%7===0?2**34:state*5+(i%5);}
  const expected=a.slice().sort();let pauses=0;
  const got=await S.body4SortEdges(a,160000**2-1,async()=>{pauses++;});
  assert.deepEqual(got,expected);
  if(length>4096)assert(pauses>Math.floor(length/2048));
 }
 const repeated=new Uint32Array(150000);for(let i=0;i<repeated.length;i+=3){repeated[i]=0;repeated[i+1]=1;repeated[i+2]=2;}
 let yields=0;const nonmanifold=await S.body3Normals('Sternum',p,repeated,async()=>{yields++;});
 assert.equal(nonmanifold.status,'unchanged');assert(yields>100);
 console.log('BODY4: exact dense radix ordering, high-bit keys, cooperative duplicate scans');
 console.log('BODY3: five regions, protected boundary rings, angular limit, immutable mesh, malformed and oversized inputs');
}
run().catch(e=>{console.error(e);process.exitCode=1;});
