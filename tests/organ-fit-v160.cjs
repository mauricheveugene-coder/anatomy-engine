// Neutral skeleton. Gross placement checks in native mm, not clinical thresholds.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const bones=new Function(fs.readFileSync('skeleton-data.js','utf8')+';return bones')();
const B=require('../abdominal-v50.js'),T=require('../thoracic-v70.js');
const center=i=>bones[i][2].map((x,k)=>(x+bones[i][3][k])/2);
const args=[bones,center,[4,6,9,12,15],[5,7,10,13,16,18,20,21,22,1,2,3]];
const L=T.layout(...args),parts=B.layout(...args);
const origin=id=>parts.find(p=>p.id===id).origin;
assert(origin('pancreas')[1]>origin('stomach')[1]);
assert(origin('pancreas')[2]<origin('stomach')[2]);
assert(origin('spleen')[0]>origin('stomach')[0]);
assert(origin('right-kidney')[2]<origin('left-kidney')[2]);
assert(origin('bladder')[2]<center(195)[2]);
for(const b of [0,.5,1]){
 const volumes={};
 for(const [id] of T.thoraxNames){
  const {vertices:v,tri,volume}=T.geometry(id,L,b);
  assert(volume>0&&v.every(q=>q.every(Number.isFinite)));
  assert(tri.every(i=>i<v.length));
  const edges=new Map();
  for(let i=0;i<tri.length;i+=3)for(let k=0;k<3;k++){
   const a=tri[i+k],c=tri[i+(k+1)%3];assert.notEqual(a,c);
   const key=Math.min(a,c)*65536+Math.max(a,c);
   const e=edges.get(key)||[0,0];e[0]++;e[1]+=a<c?1:-1;edges.set(key,e);
  }
  for(const [n,s] of edges.values())assert(n===2&&s===0);
  volumes[id]=volume;
  const top=points=>Math.max(...points.map(p=>p[2]));
  if(id==='diaphragm')assert(top(v.filter(p=>p[0]<-20))>top(v.filter(p=>p[0]>20)));
  if(id.endsWith('lung')){
   assert(v.every(p=>id==='right-lung'?p[0]<0:p[0]>0));
   assert(top(v)>center(7)[2]&&top(v)<center(19)[2]);
  }
  if(id==='heart')assert(v.reduce((a,p)=>a[2]<p[2]?a:p)[0]>40);
 }
 assert(volumes['right-lung']>volumes['left-lung']);
}
console.log('PASS V160 organ registration and thoracic topology');
