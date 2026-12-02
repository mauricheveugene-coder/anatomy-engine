const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const R=new Function(fs.readFileSync(path.join(__dirname,'..','renderer.js'),'utf8')+'\nreturn AnatomyRenderer;')();
const data=new Float32Array(512*18);
for(let t=0;t<512;t++)for(let v=0;v<3;v++){const off=t*18+v*6;data[off]=(t<256?200:20)+v;data[off+1]=20+v;data[off+2]=0;}
const view={projection:{x:[1,0,0],y:[0,1,0],ox:0,oy:0,w:100,h:100}};
const first=R.updateTriangleClusters(data,null,null).clusters;
const a=R.visibleTriangleRanges(first,view);
assert.equal(a.submitted,768);assert.equal(a.hidden,768);
const clipped=R.intersectDrawRanges([{first:0,count:900,color:'a'},{first:900,count:636,color:'b'}],a.ranges);
assert.deepEqual(clipped,[{first:768,count:132,color:'a'},{first:900,count:636,color:'b'}]);
for(let i=0;i<256*18;i+=6)data[i]-=190;
const next=R.updateTriangleClusters(data,first,[{start:0,end:256*18}]).clusters;
assert.equal(R.visibleTriangleRanges(next,view).submitted,1536);
data[0]=NaN;const invalid=R.updateTriangleClusters(data,next,[{start:0,end:18}]).clusters;
assert.equal(R.visibleTriangleRanges(invalid,view).submitted,1536);
console.log('MP14 clusters: material split, dirty refit, reentry and nonfinite fail-open passed');
