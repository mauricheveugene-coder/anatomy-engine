const {openPanel,clickControl,selectControl}=require('./panel-controls.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const R=vm.runInNewContext(fs.readFileSync('renderer.js','utf8')+'\n;AnatomyRenderer',{atob:s=>Buffer.from(s,'base64').toString('binary')});
let seed=20;const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
for(let i=0;i<2000;i++){
 const lo=Array.from({length:3},()=>random()*2000-1000),hi=lo.map(x=>x+random()*300+1);
 const v={a:random()*6.28,pitch:random()*6.28,roll:random()*6.28,f:.8+random()*.4,s:.12,w:390,h:600,mag:.65+random()*7.35,panX:random()*1000-500,panY:random()*1000-500};
 v.projection=R.projection(v);const b=R.projectBounds({lo,hi},v);
 for(let j=0;j<20;j++){
  const p=lo.map((x,k)=>x+random()*(hi[k]-x));
  const x=p[0]*Math.cos(v.a)+(p[1]+100)*Math.sin(v.a),z=-p[0]*Math.sin(v.a)+(p[1]+100)*Math.cos(v.a),y=p[2]-782.895;
  const Y=y*Math.cos(v.pitch)-z*Math.sin(v.pitch),X=x*Math.cos(v.roll)-Y*Math.sin(v.roll),Q=x*Math.sin(v.roll)+Y*Math.cos(v.roll);
  const sx=(X*v.f*(2*v.s/v.w)*v.mag+2*v.panX/v.w+1)*v.w/2,sy=(1-((-.88+(Q+853.375)*v.f*(2*v.s/v.h))*v.mag-2*v.panY/v.h))*v.h/2;
  assert(sx>=b.minX-1e-8&&sx<=b.maxX+1e-8&&sy>=b.minY-1e-8&&sy<=b.maxY+1e-8);
  if(sx>=0&&sx<=v.w&&sy>=0&&sy<=v.h)assert(b.visible);
 }
}
assert.equal(R.resolutionScale(1),.75);assert.equal(R.resolutionScale(2),1);
console.log('C20_CULLING_MATH '+JSON.stringify({cases:2000,points:40000,passed:true}));
const packed=new Float32Array(2*3*6);for(let i=0;i<6;i++){packed[i*6]=i<3?0:10000;packed[i*6+2]=782.895;}
const clusters=R.triangleClusters(packed,1),ranges=R.visibleTriangleRanges(clusters,{a:0,pitch:0,roll:0,f:1,s:.12,w:390,h:600,mag:2,panX:0,panY:-330});
assert.equal(ranges.submitted,3);assert.equal(ranges.hidden,3);assert.equal(ranges.ranges.length,1);assert.equal(ranges.ranges[0].first,0);
// Hierarchical culling must produce exactly the same draw ranges as the flat reference.
const hierarchyData=new Float32Array(257*3*6);
for(let i=0;i<hierarchyData.length;i+=18){const x=(random()-.5)*6000,y=(random()-.5)*2000,z=random()*1800;for(let j=0;j<3;j++){hierarchyData[i+j*6]=x+j;hierarchyData[i+j*6+1]=y;hierarchyData[i+j*6+2]=z;}}
hierarchyData[60*18]=NaN; // nonfinite groups must never hide invalid children
const hierarchy=R.triangleClusters(hierarchyData,1),flat=hierarchy.slice();
for(let i=0;i<1000;i++){const view={a:random()*6.28,pitch:random()*3,roll:random()*6.28,f:1,s:.12,w:390,h:600,mag:.65+random()*7.35,panX:random()*1000-500,panY:random()*1000-500};assert.deepEqual(R.visibleTriangleRanges(hierarchy,view),R.visibleTriangleRanges(flat,view));}
assert.throws(()=>R.triangleClusters(hierarchyData,0));
assert.equal(R.visibleTriangleRanges(R.triangleClusters(new Float32Array(0)),{a:0,pitch:0,roll:0,f:1,s:.12,w:390,h:600,mag:1,panX:0,panY:0}).submitted,0);
console.log('C20_HIERARCHY_MATH '+JSON.stringify({cases:1000,clusters:hierarchy.length,groups:hierarchy.groups.length,invalidGuard:true}));
// Mock GPU memory verifies exact bytes, float offsets and safe full-upload fallback.
let gpu=new Float32Array(0),writes=[];
const mock={ARRAY_BUFFER:1,DYNAMIC_DRAW:2,bufferData(target,data){gpu=new Float32Array(data);writes.push('full');},bufferSubData(target,byteOffset,data){gpu.set(data,byteOffset/4);writes.push(byteOffset);}};
const transferData=new Float32Array(18*100).map((_,i)=>i);
assert(R.uploadPacked(mock,transferData,undefined,null).full);
transferData.fill(7,18*2,18*4);transferData.fill(9,18*9,18*10);
const partial=R.uploadPacked(mock,transferData,transferData.length,[{start:36,end:54},{start:54,end:72},{start:162,end:180}]);
assert.equal(partial.calls,2);assert.equal(partial.bytes,54*4);assert(!partial.full);assert.deepEqual(gpu,transferData);assert.deepEqual(writes,['full',144,648]);
assert(R.uploadPacked(mock,transferData,transferData.length,[{start:0,end:18*61}]).full);
assert(R.uploadPacked(mock,transferData,transferData.length,[{start:1,end:18}]).full);
assert(R.uploadPacked(mock,transferData,transferData.length,[{start:36,end:54},{start:18,end:36}]).full);
assert(R.uploadPacked(mock,transferData,0,[]).full);
assert.equal(R.uploadPacked(mock,transferData,transferData.length,[]).calls,0);
console.log('C20_GPU_TRANSFER_MATH '+JSON.stringify({fullBytes:transferData.byteLength,partialBytes:partial.bytes,calls:partial.calls,exact:true}));
// Incremental cluster bounds must match a fresh hierarchy after arbitrary edits.
const refitData=new Float32Array(18*256*19+18*3);
for(let i=0;i<refitData.length;i++)refitData[i]=(random()-.5)*1000;
let refitTree=R.triangleClusters(refitData),refitSaved=0;
for(let k=0;k<80;k++){
 const first=Math.floor(random()*(refitData.length/18-5))*18,end=first+18*5;
 for(let j=first;j<end;j++)refitData[j]=(random()-.5)*10000;
 if(k%7===0)refitData[first]=NaN;
 const prior=refitTree,leaf=prior[Math.floor(first/prior.clusterFloats)];
 const result=R.updateTriangleClusters(refitData,prior,[{start:first,end}]);refitTree=result.clusters;
 assert.equal(refitTree,prior);assert.equal(refitTree[Math.floor(first/prior.clusterFloats)],leaf);
 assert.deepEqual(refitTree,R.triangleClusters(refitData));
 refitSaved+=refitTree.length-result.leaves;
}
const tail=refitData.length-18;refitData[tail]=Infinity;
assert.deepEqual(R.updateTriangleClusters(refitData,refitTree,[{start:tail,end:refitData.length}]).clusters,R.triangleClusters(refitData));
refitData[tail]=0;assert.deepEqual(R.updateTriangleClusters(refitData,refitTree,null).clusters,R.triangleClusters(refitData));
assert.equal(R.updateTriangleClusters(refitData,refitTree,[]).leaves,0);
const shorter=refitData.subarray(0,18);assert.deepEqual(R.updateTriangleClusters(shorter,refitTree,[]).clusters,R.triangleClusters(shorter));
assert(refitSaved>0);console.log('C20_CLUSTER_REFIT '+JSON.stringify({cases:80,skippedLeaves:refitSaved,exact:true}));
// Deterministic active frame timing tests, separate from CI browser performance.
const adaptive=R.adaptiveState();let tm=1000;
for(let i=0;i<20;i++){tm+=16;R.updateAdaptive(adaptive,tm);}assert.equal(adaptive.factor,1);
for(let i=0;i<200;i++){tm+=35;R.updateAdaptive(adaptive,tm);}assert.equal(adaptive.factor,.70);
tm+=5000;R.updateAdaptive(adaptive,tm);assert.equal(adaptive.factor,.70);assert.equal(adaptive.samples,0);
for(let i=0;i<8;i++){tm+=16;R.updateAdaptive(adaptive,tm);}assert.equal(adaptive.factor,.70);
for(let i=0;i<700;i++){tm+=16;R.updateAdaptive(adaptive,tm);}assert.equal(adaptive.factor,1);
console.log('C20_ADAPTIVE_MATH '+JSON.stringify({normal:1,slow:.70,idleIgnored:true,recovered:adaptive.factor}));
const grid=R.occlusionGrid(64,64,8);
const box={minX:24,maxX:30,minY:24,maxY:30};
assert(!R.fullyOccluded(grid,box,.8));
R.rasterOccluder(grid,[0,0,.1],[100,0,.2],[0,100,.3]);
assert(R.fullyOccluded(grid,box,.8));assert(!R.fullyOccluded(grid,box,.25));
assert(!R.fullyOccluded(grid,{minX:48,maxX:62,minY:48,maxY:62},.8));
const clip=R.occlusionGrid(64,64);assert.equal(R.rasterOccluder(clip,[0,0,-1.1],[100,0,0],[0,100,0]),0);
assert(!R.fullyOccluded(clip,box,.8));
console.log('C20_OCCLUSION_MATH '+JSON.stringify({fullTile:true,depthGuard:true,uncoveredTile:true,clippingGuard:true}));
const binary=Buffer.from(Array.from({length:1025},(_,i)=>i%256));assert(Buffer.from(R.decodeBase64(binary.toString('base64'))).equals(binary));assert.equal(R.decodeBase64('').length,0);
const {chromium,webkit}=require('playwright');
(async()=>{
 let active=0,peak=0;const calls=[];const urls=['a','b','c','d','e'];
 const data=await R.loadJsonBatch(urls,{limit:2,yieldTask:async()=>{},fetcher:async url=>{calls.push(url);active++;peak=Math.max(peak,active);return {ok:true,json:async()=>{await new Promise(r=>setImmediate(r));active--;return url;}};}});
 assert.deepEqual(Array.from(data),urls);assert.equal(peak,2);assert.equal(active,0);
 await assert.rejects(R.loadJsonBatch(['bad'],{fetcher:async()=>({ok:false,status:404}),yieldTask:async()=>{}}),/404/);
 console.log('C20_BOUNDED_LOAD '+JSON.stringify({peak,order:true,decodeBytes:binary.length}));
 for(const [name,type] of Object.entries({chromium,webkit})){
 const browser=await type.launch(name==='chromium'?{args:['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{});try{
 const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true,serviceWorkers:'block',reducedMotion:'reduce'});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8000/index.html?c20adaptive=0&c20test=1');await page.waitForFunction(()=>window.anatomyC20Render?.()?.totalBones===206);
 await page.waitForFunction(()=>typeof window.anatomyOrgans==='function');if(await page.evaluate(()=>window.anatomyOrgans().visible))await clickControl(page,'organLayer');
 await page.waitForFunction(()=>window.anatomyC20Render().lodReady||window.anatomyC20Render().lodError);const far=await page.evaluate(()=>window.anatomyC20Render());assert(far.lodReady,JSON.stringify(far));assert(far.lodCounts.slice(1).some(Boolean));assert(far.submittedBoneTriangles<far.visibleFullTriangles);assert.equal(far.renderScale,.75);assert(far.renderPixels/far.fullPixels<.58);assert(far.visibleBones>0);
 // LOD quality at identical resolution: distinguish silhouette coverage from color differences.
 const lodCases=[];
 for(const view of [{mag:1,a:0},{mag:1,a:1.57},{mag:1,a:3.14},{mag:1.4,a:.7,pitch:.1}]){
   const ref=await page.evaluate(view=>window.anatomyC20Capture({view,fullLod:true}),view),lod=await page.evaluate(view=>window.anatomyC20Capture({view}),view);
   assert.equal(ref.width,lod.width);assert.equal(ref.height,lod.height);assert.equal(ref.stats.submittedBoneTriangles,ref.stats.visibleFullTriangles);assert.equal(ref.stats.boneChunks.culledTriangles,0);assert.equal(ref.stats.boneChunks.enabled,false);
   const A=Buffer.from(ref.pixels,'base64'),B=Buffer.from(lod.pixels,'base64');assert.equal(A.length,B.length);
   const bg=[27,27,30];let foreground=0,lost=0,gained=0,absError=0,changed=0;
   const body=(x,i)=>Math.max(...bg.map((v,k)=>Math.abs(x[i+k]-v)))>12;
   for(let i=0;i<A.length;i+=4){const a=body(A,i),b=body(B,i);if(a)foreground++;if(a&&!b)lost++;if(b&&!a)gained++;if(a||b){const d=Math.abs(A[i]-B[i])+Math.abs(A[i+1]-B[i+1])+Math.abs(A[i+2]-B[i+2]);absError+=d;if(d>0)changed++;}}
   assert(foreground>1000,'empty frame');const silhouetteError=(lost+gained)/foreground,meanColorError=absError/(3*Math.max(1,foreground+gained));
   assert(silhouetteError<.01&&meanColorError<2,JSON.stringify({view,lost,gained,foreground,silhouetteError,meanColorError}));
   lodCases.push({view,referenceTriangles:ref.stats.submittedBoneTriangles,lodTriangles:lod.stats.submittedBoneTriangles,silhouetteError,meanColorError,changed,lost,gained});
 }
 fs.writeFileSync('c20-render-audit/lod-visual-'+name+'.json',JSON.stringify(lodCases,null,2));console.log('C20_LOD_VISUAL '+JSON.stringify({name,cases:lodCases}));
 // Compare actual RGBA output at identical camera/pose and resolution.
 const occlusionCases=[];
 for(const view of [{mag:4,a:0,pitch:0},{mag:4,a:1.05,pitch:.1},{mag:3,a:2.1,pitch:-.15,panY:-180}]){
   const before=await page.evaluate(view=>window.anatomyC20Capture({view,occlusion:false}),view);
   const after=await page.evaluate(view=>window.anatomyC20Capture({view,occlusion:true}),view);
   const cached=await page.evaluate(view=>window.anatomyC20Capture({view,occlusion:true}),view);
   const A=Buffer.from(before.pixels,'base64'),B=Buffer.from(after.pixels,'base64'),C=Buffer.from(cached.pixels,'base64');
   assert.equal(A.length,before.width*before.height*4);assert.equal(B.length,A.length);
   let differentPixels=0,nonBackground=0;
   for(let i=0;i<A.length;i+=4){if(A[i]!==B[i]||A[i+1]!==B[i+1]||A[i+2]!==B[i+2]||A[i+3]!==B[i+3])differentPixels++;if(A[i]!==A[0]||A[i+1]!==A[1]||A[i+2]!==A[2])nonBackground++;}
   assert(nonBackground>100,'empty capture '+JSON.stringify(view));assert.equal(differentPixels,0,JSON.stringify({view,differentPixels,occlusion:after.stats.occlusion}));assert(C.equals(B));assert(cached.stats.occlusion.cached);assert(after.stats.submittedBoneTriangles<=before.stats.submittedBoneTriangles);
   occlusionCases.push({view,differentPixels,nonBackground,baseTriangles:before.stats.submittedBoneTriangles,optimizedTriangles:after.stats.submittedBoneTriangles,occlusion:after.stats.occlusion,baseCpuSubmitMs:before.submitMs,optimizedCpuSubmitMs:after.submitMs});
 }
 fs.writeFileSync('c20-render-audit/occlusion-'+name+'.json',JSON.stringify(occlusionCases,null,2));
 console.log('C20_OCCLUSION_BROWSER '+JSON.stringify({name,cases:occlusionCases}));
 await page.evaluate(()=>window.anatomyC20Capture({view:{mag:1},occlusion:false}));
 await page.locator('#zoom').click();
 await page.evaluate(()=>{const c=document.querySelector('#c'),r=c.getBoundingClientRect();const capture=c.setPointerCapture;c.setPointerCapture=()=>{};function ev(t,id,x,y){c.dispatchEvent(new PointerEvent(t,{pointerId:id,clientX:r.left+x,clientY:r.top+y,bubbles:true,pointerType:'touch',buttons:1}));}const x=r.width/2-45,y=r.height*.38;ev('pointerdown',1,x,y);ev('pointerdown',2,x+50,y);ev('pointermove',2,x+200,y);ev('pointerup',1,x,y);ev('pointerup',2,x+200,y);c.setPointerCapture=capture;});
 await page.waitForFunction(()=>window.anatomyC20Render().zoom>=3.9);
 const near=await page.evaluate(()=>window.anatomyC20Render());assert.equal(near.renderScale,1);assert.equal(near.renderPixels,near.fullPixels);assert(near.visibleBones>0&&near.visibleBones<far.visibleBones);assert.equal(near.submittedBoneTriangles+near.boneChunks.culledTriangles,near.visibleFullTriangles);assert.equal(near.lodCounts.slice(1).reduce((a,b)=>a+b,0),0);
 // At close zoom MP15 may drop only off-screen chunks, not any visible pixels.
 const nearOptimized=await page.evaluate(()=>window.anatomyC20Capture({occlusion:false}));
 const nearReference=await page.evaluate(()=>window.anatomyC20Capture({occlusion:false,fullLod:true}));
 assert.equal(nearReference.width,nearOptimized.width);assert.equal(nearReference.height,nearOptimized.height);
 assert.equal(nearReference.stats.visibleFullTriangles,nearOptimized.stats.visibleFullTriangles);
 assert.equal(nearReference.stats.submittedBoneTriangles,nearReference.stats.visibleFullTriangles);
 assert.equal(nearOptimized.stats.submittedBoneTriangles+nearOptimized.stats.boneChunks.culledTriangles,nearOptimized.stats.visibleFullTriangles);
 const nearA=Buffer.from(nearReference.pixels,'base64'),nearB=Buffer.from(nearOptimized.pixels,'base64');
 assert.equal(nearA.length,nearReference.width*nearReference.height*4);assert.equal(nearB.length,nearA.length);
 assert(nearA.equals(nearB),'MP15 close-zoom chunk culling changed visible pixels');
 console.log('C20_NEAR_CHUNKS '+JSON.stringify({name,reference:nearReference.stats.submittedBoneTriangles,submitted:nearOptimized.stats.submittedBoneTriangles,culled:nearOptimized.stats.boneChunks.culledTriangles,pixelExact:true}));
 await page.evaluate(()=>window.anatomyC20Capture({occlusion:false}));
 // At close zoom compare chunk culling against a truly unculled full-LOD reference.
 const chunkRef=await page.evaluate(()=>window.anatomyC20Capture({fullLod:true}));
 const chunkOptimized=await page.evaluate(()=>window.anatomyC20Capture({fullLod:false}));
 assert.equal(chunkRef.stats.submittedBoneTriangles,chunkRef.stats.visibleFullTriangles);
 assert.equal(chunkOptimized.stats.submittedBoneTriangles+chunkOptimized.stats.boneChunks.culledTriangles,chunkOptimized.stats.visibleFullTriangles);
 assert.equal(chunkRef.width,chunkOptimized.width);assert.equal(chunkRef.height,chunkOptimized.height);
 assert(Buffer.from(chunkRef.pixels,'base64').equals(Buffer.from(chunkOptimized.pixels,'base64')),'Chunk culling changed visible pixels');
 await clickControl(page,'resetView');await page.waitForFunction(()=>window.anatomyC20Render().zoom===1);
 const reset=await page.evaluate(()=>window.anatomyC20Render());assert.equal(reset.renderScale,.75);assert.equal(reset.visibleBones,far.visibleBones);
 await clickControl(page,'cartilageLayer');await page.waitForFunction(()=>{const x=window.anatomyCartilage();return x.meshes===627&&x.contacts.length===546&&x.contacts.every(c=>c.complete&&Number.isFinite(c.residualMm));},{},{timeout:120000});
 await clickControl(page,'layer');
 await page.waitForFunction(()=>window.anatomyC20Render().dynamic?.muscles.fullTriangles>0,{},{timeout:120000});
 const cache=await page.evaluate(()=>window.anatomyC20CacheCheck());assert.equal(cache.after.pose,cache.before.pose);assert.equal(cache.after.fields,cache.before.fields);assert.equal(cache.after.sdfRebuilds,cache.before.sdfRebuilds);if(!cache.before.articularActive)assert(cache.after.articularIdleHits>cache.before.articularIdleHits);
 console.log('C20_POSE_CACHE '+JSON.stringify({name,...cache}));
 const tendonCache=await page.evaluate(()=>window.anatomyC20TendonCheck());assert.equal(tendonCache.after.uploads,tendonCache.before.uploads);assert.equal(tendonCache.after.reuses,tendonCache.before.reuses+1);console.log('C20_TENDON_CACHE '+JSON.stringify(tendonCache));
 const fullDynamic=await page.evaluate(()=>window.anatomyC20Render().dynamic);
 assert(fullDynamic.cartilage.fullTriangles>0&&fullDynamic.muscles.fullTriangles>0&&fullDynamic.dental.fullTriangles>0);
 for(const d of Object.values(fullDynamic)){assert.equal(d.fullTriangles,d.submittedTriangles);assert.equal(d.culledTriangles,0);}
 const poseBefore=await page.evaluate(()=>JSON.stringify({muscles:window.anatomyMuscleDiagnostics?.(),contacts:window.anatomyCartilage().contacts}));
 const zoomButton=page.locator('#zoom');if(await zoomButton.getAttribute('aria-pressed')!=='true')await zoomButton.click();
 await page.evaluate(()=>{const c=document.querySelector('#c'),r=c.getBoundingClientRect(),capture=c.setPointerCapture;c.setPointerCapture=()=>{};function ev(t,id,x,y){c.dispatchEvent(new PointerEvent(t,{pointerId:id,clientX:r.left+x,clientY:r.top+y,bubbles:true,pointerType:'touch',buttons:1}));}const x=r.width/2-45,y=r.height*.38;ev('pointerdown',1,x,y);ev('pointerdown',2,x+50,y);ev('pointermove',2,x+200,y);ev('pointerup',1,x,y);ev('pointerup',2,x+200,y);c.setPointerCapture=capture;});
 await page.waitForFunction(()=>window.anatomyC20Render().zoom>=3.9);
 const nearDynamic=await page.evaluate(()=>window.anatomyC20Render().dynamic);
 for(const d of Object.values(nearDynamic)){assert.equal(d.fullTriangles,d.submittedTriangles+d.culledTriangles);assert(d.clusters>0);}
 assert(nearDynamic.cartilage.culledTriangles>0);
 assert(nearDynamic.muscles.culledTriangles>0||nearDynamic.dental.culledTriangles>0);
 assert.equal(await page.evaluate(()=>JSON.stringify(window.anatomyMuscleDiagnostics?.())),JSON.stringify(JSON.parse(poseBefore).muscles));
 console.log('C20_DYNAMIC_BROWSER '+JSON.stringify({name,fullDynamic,nearDynamic}));
 assert.deepEqual(errors,[]);console.log('C20_RENDER_BROWSER '+JSON.stringify({name,far,near,reset,cartilageCount:627}));
 }finally{await browser.close()}}})().catch(e=>{console.error(e);process.exitCode=1});
