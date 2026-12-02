const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{Worker}=require('node:worker_threads');
const root=path.join(__dirname,'..'),{bones,raw,ix}=new Function(fs.readFileSync(path.join(root,'skeleton-data.js'),'utf8')+'\nreturn {bones,raw,ix};')();
const decode=s=>Uint8Array.from(Buffer.from(s,'base64')).buffer;
const packed=new Int16Array(decode(raw)),positions=new Float32Array(packed.length*2);
for(let i=0;i<packed.length/3;i++)for(let j=0;j<3;j++)positions[i*6+j]=packed[i*3+j]/10;
const indices=new Uint16Array(decode(ix)),ligaments=require('../ligament-engine.js');
const {createSkeletonAdapter}=require('../studio/sculpt-skeleton-adapter.js'),{kneeBrushModels}=require('../studio/knee-brush.js'),{createProtectedBrushPreview,createBrushIndex,createBrushRenderCache,brushDirtyRect}=require('../studio/protected-brush.js'),{createSculptWorkerClient,createAttachmentWorkerController}=require('../studio/sculpt-worker-client.js');
(async()=>{
 const {adapter,audit,models}=kneeBrushModels(bones,positions,indices,ligaments,createSkeletonAdapter,'next-knee-rest-fixture');
 assert.equal(models.length,6);assert.equal(audit.rows.length,16);
 const report=[];
 for(const {bone,pins,endpointPins,region} of models){
  assert.equal(region.sourceRevision,bone.revision);assert.equal(region.anatomicallyValidated,false);
  const expectedFaces=[];const expectedPins=new Set(endpointPins);
  for(let i=0;i<bone.tri.length;i+=3){const ids=bone.tri.slice(i,i+3);if(ids.some(j=>endpointPins.includes(j))){expectedFaces.push(i/3);for(const j of ids)expectedPins.add(j);}}
  assert.deepEqual(region.faces,expectedFaces);assert.deepEqual(pins,[...expectedPins].sort((a,b)=>a-b));assert(pins.length>=endpointPins.length);
  const index=createBrushIndex(bone.vertices);
  for(const center of [bone.vertices[0],bone.vertices[bone.vertices.length-1],bone.vertices[Math.floor(bone.vertices.length/2)]])for(const radius of [0.01,2,4,8,15,100]){
   const expected=bone.vertices.map((p,i)=>Math.hypot(...p.map((x,k)=>x-center[k]))<radius?i:-1).filter(i=>i>=0);
   const found=index.query(center,radius);assert.deepEqual(found.ids,expected);assert(found.visited<=bone.vertices.length);
  }
  const before=JSON.stringify(bone),ctl=createAttachmentWorkerController(()=>createSculptWorkerClient(new Worker(path.join(root,'studio/sculpt-worker.js'))));
  let frame=bone.vertices.map(p=>p.slice()),bridge,deltaCount=0;
  try{
   assert((await ctl.init({bone,pins,options:{widthMm:6}})).ok,'real bone init '+bone.name);
   const project=([x,y,z])=>[x,-z,y],cache=createBrushRenderCache(bone,project);
   bridge=createProtectedBrushPreview(bone,ctl,delta=>{
    const old=cache.p.map(p=>p.slice());const stats=cache.apply(delta);deltaCount++;assert(stats.vertices<=bone.vertices.length);assert(stats.faces<=bone.tri.length/3);
    for(let k=0;k<delta.indices.length;k++)frame[delta.indices[k]]=Array.from(delta.xyz.subarray(k*3,k*3+3));
    const projected=frame.map(project);assert.deepEqual(cache.p,projected);
    const faces=[];for(let i=0;i<bone.tri.length;i+=3){const ids=bone.tri.slice(i,i+3);faces.push({id:i/3,ids,depth:ids.reduce((s,j)=>s+projected[j][2],0),changed:ids.some(j=>frame[j].some((x,k)=>x!==bone.vertices[j][k]))});}
    faces.sort((a,b)=>a.depth-b.depth||a.id-b.id);assert.deepEqual(cache.orderedFaces(),faces);
    const touched=faces.filter(f=>f.ids.some(j=>delta.indices.includes(j)));if(touched.length){const b=stats.dirtyBounds;for(const f of touched)for(const j of f.ids)for(const p of [old[j],projected[j]])assert(p[0]>=b[0]&&p[0]<=b[2]&&p[1]>=b[1]&&p[1]<=b[3]);const rect=[b[0]-6,b[1]-6,b[2]+6,b[3]+6],q=cache.queryFaces(rect),subset=q.faces;assert(q.visited<=faces.length);assert.deepEqual(subset,faces.filter(f=>{const ps=f.ids.map(j=>projected[j]);return Math.min(...ps.map(p=>p[0]))-6<=rect[2]&&Math.max(...ps.map(p=>p[0]))+6>=rect[0]&&Math.min(...ps.map(p=>p[1]))-6<=rect[3]&&Math.max(...ps.map(p=>p[1]))+6>=rect[1];}));}else assert.equal(stats.dirtyBounds,null);
    for(const j of [0,Math.floor(projected.length/2),projected.length-1])for(const radius of [0,1,16,64,10000]){const [x,y]=projected[j],rect=[x-radius,y-radius,x+radius,y+radius],q=cache.queryFaces(rect);assert(q.visited<=faces.length);assert.deepEqual(q.faces,faces.filter(f=>{const ps=f.ids.map(j=>projected[j]);return Math.min(...ps.map(p=>p[0]))-6<=rect[2]&&Math.max(...ps.map(p=>p[0]))+6>=rect[0]&&Math.min(...ps.map(p=>p[1]))-6<=rect[3]&&Math.max(...ps.map(p=>p[1]))+6>=rect[1];}));}
    assert.equal(brushDirtyRect(null,600,600),null);assert.deepEqual(brushDirtyRect([-1,-1,2,2],600,600),[0,0,8,8]);
   },{sparseFrames:true});
   // Select an unpinned vertex well away from every audited endpoint, using actual mesh coordinates.
   let free=-1,best=-1;for(let i=0;i<bone.vertices.length;i++){const p=bone.vertices[i],d=Math.min(...pins.map(j=>Math.hypot(...p.map((x,k)=>x-bone.vertices[j][k]))));if(d>best){best=d;free=i;}}
   assert(best>6);
   const r=await bridge.brush({center:bone.vertices[free],radiusMm:4,displacement:[0,0,.001]});
   assert(r.ok,'real brush preview '+bone.name+': '+r.reason);assert(r.checkedFaces>0);assert.notDeepEqual(frame[free],bone.vertices[free]);
   assert(adapter.reviewPatch(bone.boneId,{vertices:frame,tri:bone.tri},audit).ok);
   const p=await bridge.brush({center:bone.vertices[endpointPins[0]],radiusMm:4,displacement:[0,0,.001]});
   assert(p.ok,'endpoint preview '+bone.name+': '+p.reason);for(const j of pins)assert.deepEqual(frame[j],bone.vertices[j]);
   assert.deepEqual(frame[free],bone.vertices[free]);bridge.reset();assert.deepEqual(frame,bone.vertices);assert.equal(JSON.stringify(bone),before);assert.equal(deltaCount,3);
   report.push({id:bone.boneId,name:bone.name,vertices:bone.vertices.length,faces:bone.tri.length/3,pins:pins.length,endpointPins:endpointPins.length,protectedFaces:region.faces.length,checkedFaces:r.checkedFaces});
  }finally{bridge?.close();ctl.close();}
 }
 console.log('REAL KNEE BRUSH '+JSON.stringify({models:report,endpointCount:audit.rows.length,readyForCommit:false}));
})().catch(e=>{console.error(e);process.exitCode=1;});
