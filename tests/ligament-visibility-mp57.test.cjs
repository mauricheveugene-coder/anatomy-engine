const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../engine.js'),'utf8'),start=src.indexOf('// MP57: allocate conservative cluster metadata'),end=src.indexOf('const mp57Frames=',start);
function verify(src,assert){
 const R=new Function(src.renderer+"\nreturn AnatomyRenderer;")(),api=new Function(src.helper+"\nreturn {mp57LigamentClusters,mp57FrameGate};")();
 const data=new Float32Array(512*18);
 let q=api.mp57LigamentClusters(R,data,null,true,[],[]);
 assert.equal(q.leaves,0);assert.equal(q.clusters.length,2);assert(q.clusters.every(c=>!c.finite));
 for(let i=0;i<256*18;i+=6){data[i]=100+i/18;data[i+1]=20;data[i+2]=30;}
 q=api.mp57LigamentClusters(R,data,q.clusters,false,[{start:0,count:256*18}],[{first:0,count:768}]);
 assert.equal(q.leaves,1);assert(q.clusters[0].finite);assert(!q.clusters[1].finite);assert(!q.clusters.groups[0].finite);
 assert.equal(q.clusters[0].lo[0],100);
 for(let i=256*18;i<data.length;i+=6){data[i]=-100-i/18;data[i+1]=-20;data[i+2]=30;}
 q=api.mp57LigamentClusters(R,data,q.clusters,false,[{start:256*18,count:256*18}],[{first:0,count:1536}]);
 assert.equal(q.leaves,1);assert(q.clusters.groups[0].finite);
 const full=R.triangleClusters(data);assert.deepEqual(q.clusters,full);
 const idle=api.mp57LigamentClusters(R,data,q.clusters,false,[],[{first:0,count:1536}]);assert.equal(idle.leaves,0);assert.equal(idle.clusters,q.clusters);
 const next=api.mp57LigamentClusters(R,data,q.clusters,true,[],[{first:768,count:768}]);assert(!next.clusters[0].finite);assert(next.clusters[1].finite);
 let serial=0,draws=0,allowed=true;const callbacks=new Map(),gate=api.mp57FrameGate(cb=>{callbacks.set(++serial,cb);return serial;},id=>callbacks.delete(id),()=>allowed,()=>draws++);
 gate.queue();gate.queue();assert.equal(callbacks.size,1);assert.equal(gate.stats().coalesced,1);callbacks.get(1)();callbacks.delete(1);assert.equal(draws,1);
 gate.queue();gate.cancel();assert.equal(callbacks.size,0);allowed=false;assert(!gate.queue());allowed=true;gate.queue();allowed=false;callbacks.get(3)();assert.equal(draws,1);
}
verify({renderer:fs.readFileSync(path.join(__dirname,'../renderer.js'),'utf8'),helper:src.slice(start,end)},assert);
console.log('PASS progressive visibility bounds, exact final tree, idle reuse and coalesced render scheduling');
