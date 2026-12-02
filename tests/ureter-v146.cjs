// Run with Node.js: node tests/ureter-v146.cjs
const assert=require('node:assert/strict');
const A=require('../abdominal-v50.js'), S=require('../surface-audit-v120.js');
const cases=[
 [[0,0,0],[0,0,50],[0,0,100],[0,0,150]],
 [[0,0,0],[10,5,-45],[-5,15,-110],[20,12,-180]],
 [[0,0,0],[-10,5,-45],[5,15,-110],[-20,12,-180]]
];
for(const points of cases){
 const g=A.tube(points),q=S.inspect(g).quality,N=12,R=41,O=N*R;
 assert.equal(q.vertices,984);assert.equal(q.triangles,1968);
 for(const [key,value] of Object.entries(q))if(!['vertices','triangles'].includes(key))assert.equal(value,0,key);
 assert.deepEqual(g.centers[0],points[0]);assert.deepEqual(g.centers.at(-1),points.at(-1));assert(g.volume>0);
 for(let i=0;i<R;i++)for(let j=0;j<N;j++){
  const k=i*N+j,c=g.centers[i],a=g.vertices[k].map((x,d)=>x-c[d]),b=g.vertices[O+k].map((x,d)=>x-c[d]);
  assert(Math.abs(Math.hypot(...a)-(2.2+.65*Math.exp(-i/5)))<1e-8);
  assert(Math.abs(Math.hypot(...a)-Math.hypot(...b)-.75)<1e-8);
  if(i>0&&i<R-1){assert(a.reduce((s,x,d)=>s+x*g.normals[k][d],0)>0);assert(b.reduce((s,x,d)=>s+x*g.normals[O+k][d],0)<0);}
 }
 assert(g.tri.every(i=>i<2*O)); // no extra center vertices or solid end caps
}
assert.throws(()=>A.tube([[0,0,0],[0,0,0],[0,0,0],[0,0,0]]),/Degenerate ureter centerline/);
console.log('PASS V146 ureter shell, paired rings, orientation, wall thickness and endpoints (3 synthetic routes)');
