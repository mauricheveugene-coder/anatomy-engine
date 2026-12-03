const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const src=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8'),R=new Function(src('renderer.js')+'\nreturn AnatomyRenderer;')();
function run(hz,cap){let id=0,queue=new Map(),draws=0;const S=R.frameScheduler(fn=>{queue.set(++id,fn);return id;},n=>queue.delete(n),()=>draws++,()=>cap,()=>false);for(let i=0;i<hz*5;i++){S.invalidate();const q=[...queue.values()];queue.clear();q.forEach(f=>f(i*1000/hz));}return draws;}
const cadence=[60,90,120,144].map(hz=>({hz,fps60:run(hz,60),fps30:run(hz,30)}));assert(cadence.every(q=>Math.abs(q.fps60-300)<=1&&Math.abs(q.fps30-150)<=1));
const gl={},view={projection:{x:[1,0,0],y:[0,1,0],ox:0,oy:0,w:100,h:100}},m={offset:3,v:new Float32Array(9)},g={vertices:new Float32Array(36)};
for(let i=18;i<36;i+=6){g.vertices[i]=200;g.vertices[i+1]=20;}
const refit=src('muscle-preview.js').split('\n').find(l=>l.includes("m.cameraBounds=AnatomyRenderer.packedBounds(g.vertices,6,m.offset,m.v.length/3);")&&l.trim().startsWith('if(typeof'));
const update=new Function('AnatomyRenderer','g','m',refit);update(R,g,m);R.beginCameraCull(gl,view);assert.equal(R.cameraVisible(gl,m.cameraBounds,1),false);
for(let i=18;i<36;i+=6)g.vertices[i]=40;update(R,g,m);assert.equal(R.cameraVisible(gl,m.cameraBounds,1),true);
console.log('MP27_NEXT '+JSON.stringify({cadence,partialBoundsReentry:true}));
