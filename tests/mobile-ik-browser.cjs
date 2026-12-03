const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const {clickControl}=require('./panel-controls.cjs');

const origin=process.env.ANATOMY_TEST_ORIGIN||'http://127.0.0.1:8000';
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);

async function inspectOverlay(page){
  await page.addInitScript(()=>{
    const proto=CanvasRenderingContext2D.prototype;
    const {clearRect,arc,fill,stroke}=proto;
    let lastArc=null;
    window.ikOverlay={rings:[],dot:null};
    proto.clearRect=function(...args){
      if(this.canvas.id==='r'){window.ikOverlay={rings:[],dot:null};lastArc=null;}
      return clearRect.apply(this,args);
    };
    proto.arc=function(x,y,r,start,end,...args){
      if(this.canvas.id==='r'){
        const rect=this.canvas.getBoundingClientRect();
        lastArc=end-start===2*Math.PI?{x:x+rect.left,y:y+rect.top,r}:null;
        if(lastArc)window.ikOverlay.rings.push(lastArc);
      }
      return arc.call(this,x,y,r,start,end,...args);
    };
    proto.stroke=function(...args){
      if(this.canvas.id==='r'&&lastArc&&this.lineWidth===7)lastArc.halo=this.strokeStyle;
      return stroke.apply(this,args);
    };
    proto.fill=function(...args){
      if(this.canvas.id==='r'&&lastArc){
        window.ikOverlay.rings.pop();
        window.ikOverlay.dot={...lastArc,color:this.fillStyle};
        lastArc=null;
      }
      return fill.apply(this,args);
    };
    window.ikPointerEvents=[];
    for(const type of ['gotpointercapture','lostpointercapture','pointercancel']){
      document.addEventListener(type,e=>{
        if(e.target.id==='c')window.ikPointerEvents.push({type,pointerType:e.pointerType});
      },true);
    }
  });
}

async function testIK(name,browser){
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true,serviceWorkers:'block',reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await inspectOverlay(page);
  await page.goto(origin+'/index.html?pelvisProbeAudit=1&mobilePerf=1&gpuBoneLazyPositions=1',{waitUntil:'load',timeout:120000});
  await page.waitForFunction(()=>window.anatomyDental?.().vertices>0);
  assert.equal(await page.evaluate(()=>window.ikOverlay.dot),null);
  await page.locator('#zoom').click();
  await page.waitForFunction(()=>window.ikOverlay.dot);
  const overlay=()=>page.evaluate(()=>window.ikOverlay);
  const angle=value=>page.waitForFunction(v=>window.anatomyJaw().angle===v,value);
  const before=await overlay();
  assert.equal(before.rings.length,11);
  assert(Math.abs(before.rings[0].r-22*10/6)<1e-8);
  assert(Math.abs(before.rings[8].r-25*10/6)<1e-8);
  assert.equal(before.dot.r,6);
  assert.equal(await page.locator('#opacityTrack').getAttribute('aria-valuenow'),'6');
  await clickControl(page,'opacityBtn');
  await page.locator('#opacityTrack').press('End');
  await page.waitForFunction(()=>window.ikOverlay.rings[0]?.halo==='#4bbeff');
  assert.notEqual((await overlay()).dot.color,before.dot.color);
  await page.locator('#opacityTrack').press('Home');
  await page.waitForFunction(()=>window.ikOverlay.rings[0]?.halo==='rgba(75, 190, 255, 0)');
  for(let i=0;i<6;i++)await page.locator('#opacityTrack').press('ArrowUp');
  await page.waitForFunction(()=>window.ikOverlay.rings[0]?.halo==='rgba(75, 190, 255, 0.06)');
  await clickControl(page,'opacityBtn');
  await page.locator('#toolsToggle').click();

  const cdp=name==='chromium'?await page.context().newCDPSession(page):null;
  const touch=async(type,...points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points});
  const readPose=()=>page.evaluate(()=>({jaw:window.anatomyJaw(),teeth:window.anatomyDental().teeth}));
  const rest=await readPose();
  const drag=async({x,y},dy,touchDrag=!!cdp)=>{
    if(touchDrag){
      await touch('touchStart',{x,y,id:1});
      await touch('touchMove',{x,y:y+dy,id:1});
      await touch('touchEnd');
    }else{
      await page.mouse.move(x,y);
      await page.mouse.down();
      await page.mouse.move(x,y+dy);
      await page.mouse.up();
    }
  };

  let {x,y}=before.dot;
  if(cdp){
    // Touch reaches the square outside a 22 px radius, outside the dot's mouse hit radius.
    x+=21;y+=14;
    assert(before.rings.every(ring=>distance({x,y},before.dot)<distance({x,y},ring)));
  }
  await drag({x,y},90);
  await angle(30);
  const opened=await readPose();
  assert.deepEqual(opened.jaw.command.shift,[0,-11,-5]);
  assert(opened.jaw.condyles.every((condyle,i)=>
    Math.hypot(...condyle.reference.map((v,k)=>v-rest.jaw.condyles[i].reference[k]))<.01));
  assert.equal(opened.teeth.filter(t=>t.parent===102).length,14);
  for(const [i,t] of opened.teeth.entries()){
    const movement=Math.hypot(...t.center.map((v,k)=>v-rest.teeth[i].center[k]));
    assert(t.parent===102?movement>1:movement<.01);
  }
  await page.waitForFunction(y=>window.ikOverlay.dot.y>y+3,before.dot.y);
  await drag((await overlay()).dot,-90);
  await angle(0);
  await page.waitForFunction(y=>Math.abs(window.ikOverlay.dot.y-y)<.01,before.dot.y);

  // The head and chin hit areas overlap. A pointer nearer the head must move it.
  const head=before.rings[8],nearHead={x:head.x+(before.dot.x-head.x)*.35,y:head.y+(before.dot.y-head.y)*.35};
  assert(distance(nearHead,before.dot)<22);
  await page.mouse.move(nearHead.x,nearHead.y);
  await page.mouse.down();
  await page.mouse.move(nearHead.x+25,nearHead.y+9);
  await page.mouse.up();
  await page.waitForFunction(old=>Math.hypot(...window.anatomyJaw().condyles[0].reference.map((v,k)=>v-old[k]))>1,rest.jaw.condyles[0].reference);
  await angle(0);
  await page.waitForFunction(({x,y})=>{
    const dot=window.ikOverlay.dot;
    return Math.hypot(dot.x-x,dot.y-y)>1;
  },before.dot);
  assert((await readPose()).jaw.condyles.every(c=>Math.hypot(...c.delta)<.01));

  if(cdp){
    const first={...(await overlay()).dot,id:1},second={x:first.x+67,y:first.y+80,id:2};
    const touchPoint=({x,y,id})=>({x,y,id});
    const p=touchPoint(first),q=touchPoint(second);
    const prior=await overlay();
    await touch('touchStart',p);
    await touch('touchStart',p,q);
    await touch('touchMove',{...p,x:p.x-16,y:p.y-20},{...q,x:q.x+16,y:q.y+20});
    await touch('touchEnd');
    const spacing=distance(prior.dot,prior.rings[8]);
    await page.waitForFunction(([initial,headIndex])=>{
      const {dot,rings}=window.ikOverlay,head=rings[headIndex];
      return Math.hypot(dot.x-head.x,dot.y-head.y)>initial*1.3;
    },[spacing,8]);
    await angle(0);
    const dot=(await overlay()).dot;
    await touch('touchStart',{x:dot.x,y:dot.y,id:1});
    await touch('touchCancel');
    assert(await page.evaluate(()=>window.ikPointerEvents.some(e=>e.type==='pointercancel'&&e.pointerType==='touch')));
  }else{
    // Playwright WebKit exposes taps and mouse drags. Force a real capture loss on the active mouse pointer.
    const dot=(await overlay()).dot;
    await page.evaluate(()=>document.getElementById('c').addEventListener('pointerdown',e=>{window.ikActivePointer=e.pointerId;},{once:true}));
    await page.mouse.move(dot.x,dot.y);
    await page.mouse.down();
    await page.mouse.move(dot.x+2,dot.y);
    await page.evaluate(()=>document.getElementById('c').releasePointerCapture(window.ikActivePointer));
    await page.mouse.move(dot.x,dot.y+20);
    await page.mouse.up();
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    await angle(0);
  }
  await drag((await overlay()).dot,90);
  await angle(30);
  await clickControl(page,'resetView');
  await angle(0);
  await page.waitForFunction(y=>Math.abs(window.ikOverlay.dot.y-y)<.01,before.dot.y);
  assert.deepEqual((await readPose()).teeth,rest.teeth);
  const audit=await page.evaluate(()=>window.anatomyPelvisProbeAudit());
  assert.equal(audit.length,4);
  for(const q of audit){assert.deepEqual(q.scoped.state,q.reference.state);assert(q.scoped.probes<=q.reference.probes);assert(q.scoped.probes>0);assert.equal(q.scoped.scopedProbes,q.scoped.probes);assert.equal(q.scoped.resetAnchors,2*q.scoped.probes);assert.equal(q.reference.scopedProbes,0);}
  const allIK=await page.evaluate(()=>window.anatomyAllIKProbeAudit());
  assert.equal(allIK.length,20);
  for(const q of allIK){assert.deepEqual(q.scoped.state,q.reference.state);assert.equal(q.scoped.probes,q.reference.probes);}
  const perf=await page.evaluate(()=>window.anatomyIKPerformance());
  assert(perf.fastFeet,'foot topology no longer supports exact fast path');
  assert.equal(perf.scopeAnchors[10],1);
  console.log('ALL_IK_PROBE_AUDIT '+JSON.stringify({name,fastFootProbes:perf.fastFootProbes,stagnantIterations:perf.stagnantIterations,zeroDeltaProbes:perf.zeroDeltaProbes,cases:allIK.map(q=>({index:q.index,dx:q.dx,dy:q.dy,referenceMs:q.reference.elapsedMs,scopedMs:q.scoped.elapsedMs,probes:q.scoped.probes}))}));
  const gpuBeforeChest=await page.evaluate(()=>window.anatomyGpuBones());
  assert(gpuBeforeChest.enabled&&gpuBeforeChest.lazyCpuPositions,'automatic mobile GPU path unavailable');
  assert((await page.evaluate(()=>window.anatomyBoneShader())).enabled,'compact bone shader unavailable');
  assert((await page.evaluate(()=>window.anatomyIKFrameQueue())).unified);
  await page.evaluate(()=>window.anatomyPerformance(true));
  const beforeChest=await overlay();
  const chest=beforeChest.rings[10];
  await page.evaluate(()=>window.anatomyBenchmarkStart());
  await page.mouse.move(chest.x,chest.y);await page.mouse.down();
  for(let i=1;i<=16;i++){await page.mouse.move(chest.x+Math.sin(i*Math.PI/8)*12,chest.y+Math.sin(i*Math.PI/8)*5);await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));}
  await page.mouse.up();
  const chestBenchmark=await page.evaluate(()=>window.anatomyBenchmarkStop());
  assert(chestBenchmark,'missing chest frame report');
  const chestPerf=await page.evaluate(()=>window.anatomyIKPerformance());assert(chestPerf.solves>perf.solves);
  const gpuAfterChest=await page.evaluate(()=>window.anatomyGpuBones());
  assert.equal(gpuAfterChest.normalWork.restoredPositionTransforms,gpuBeforeChest.normalWork.restoredPositionTransforms,'chest drag must not materialize CPU mesh');
  assert.equal(gpuAfterChest.normalWork.lastVertexTransforms,0);
  assert(gpuAfterChest.normalWork.deferredPositionTransforms>gpuBeforeChest.normalWork.deferredPositionTransforms);
  console.log('CHEST_GPU_WORK '+JSON.stringify({name,before:gpuBeforeChest.normalWork,after:gpuAfterChest.normalWork}));
  const renderProfile=await page.evaluate(()=>{const p=window.anatomyPerformance();return {stagesMs:p.stagesMs,meanMs:p.meanMs,p95Ms:p.p95Ms,drawCalls:p.render?.boneDrawCalls,submittedTriangles:p.render?.submittedBoneTriangles,pixels:p.render?.renderPixels,queue:window.anatomyIKFrameQueue(),palette:window.anatomyGpuBones().palette,dental:window.anatomyGpuDental()};});
  assert(renderProfile.queue.flushes>0);
  assert((await page.evaluate(()=>window.anatomyBoneShader())).frames>0);
  console.log('CHEST_RENDER_PROFILE '+JSON.stringify({name,...renderProfile}));
  await page.evaluate(()=>window.anatomyPerformance(false));
  console.log('CHEST_IK_FRAME_REPORT '+JSON.stringify({name,benchmark:chestBenchmark,solves:chestPerf.solves-perf.solves}));
  await clickControl(page,'resetView');
  const pelvisBefore=await page.evaluate(()=>window.anatomyPelvisIK());
  assert.equal(pelvisBefore.scopeAnchors,2);assert(pelvisBefore.totalAnchors>2);
  const pelvis=(await overlay()).rings[9];await drag(pelvis,8);
  await page.waitForFunction(n=>window.anatomyPelvisIK().solves>n,pelvisBefore.solves);
  const pelvisAfter=await page.evaluate(()=>window.anatomyPelvisIK());
  assert(pelvisAfter.feet.every(f=>f.errorMm===null||f.errorMm<5));
  console.log('PELVIS_PROBE_AUDIT '+JSON.stringify({name,totalAnchors:pelvisAfter.totalAnchors,audit,dragProbes:pelvisAfter.probes-pelvisBefore.probes}));
  const pointerEvents=await page.evaluate(()=>window.ikPointerEvents);
  assert(pointerEvents.some(e=>e.type==='gotpointercapture'&&e.pointerType===(cdp?'touch':'mouse')));
  assert(pointerEvents.some(e=>e.type==='lostpointercapture'&&e.pointerType===(cdp?'touch':'mouse')));
  assert.deepEqual(errors,[]);
  console.log(name+' PASS mobile IK rings/opacity, capture, closest control, jaw/teeth, head and reset'+(cdp?', touch cancellation and pinch on a control':''));
}

// Same scene, same pointer sequence, same viewport; fresh page per mode. Diagnostic, not real-device acceptance.
async function compareRenderModes(name,browser){
 const results=[];
 for(const [label,query] of [['reference','boneShader=0&gpuBonePalette=0&gpuDental=0'],['compact','boneShader=1&gpuBonePalette=0&gpuDental=0'],['palette','boneShader=1&gpuBonePalette=1&gpuDental=0'],['dental','boneShader=1&gpuBonePalette=0&gpuDental=1']]){
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true,serviceWorkers:'block',reducedMotion:'reduce'}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  try{
   await inspectOverlay(page);await page.goto(origin+'/index.html?mobilePerf=1&gpuBoneLazyPositions=1&'+query,{waitUntil:'load',timeout:120000});
   await page.waitForFunction(()=>window.anatomyDental?.().vertices>0&&window.anatomyC20Render?.()?.lodReady);
   await page.locator('#zoom').click();await page.waitForFunction(()=>window.ikOverlay.rings.length===11);
   const chest=await page.evaluate(()=>window.ikOverlay.rings[10]);
   await page.evaluate(()=>window.anatomyPerformance(true));await page.evaluate(()=>window.anatomyBenchmarkStart());
   await page.mouse.move(chest.x,chest.y);await page.mouse.down();
   for(let i=1;i<=16;i++){await page.mouse.move(chest.x+Math.sin(i*Math.PI/8)*12,chest.y+Math.sin(i*Math.PI/8)*5);await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));}
   await page.mouse.up();
   const result=await page.evaluate(()=>{const b=window.anatomyBenchmarkStop(),p=window.anatomyPerformance(),g=window.anatomyGpuBones();return {shader:window.anatomyBoneShader(),palette:g.palette,dental:window.anatomyGpuDental().enabled,stages:p.stagesMs,mean:p.meanMs,p95:p.p95Ms,calls:p.render?.boneDrawCalls,triangles:p.render?.submittedBoneTriangles,pixels:p.render?.renderPixels,work:b.workMs,groups:b.groups};});
   assert.deepEqual(errors,[]);assert(result.groups.some(g=>g.interactiveFrames>0));assert.equal(result.shader.enabled,label!=='reference');assert.equal(result.palette.size>0,label==='palette');assert.equal(result.dental,label==='dental');results.push({label,...result});
  }finally{await page.close();}
 }
 console.log('MP82_RENDER_AB '+JSON.stringify({name,results}));
}
(async()=>{
  for(const [name,type] of Object.entries({chromium,webkit})){
    if(process.env.ANATOMY_TEST_BROWSER&&process.env.ANATOMY_TEST_BROWSER!==name)continue;
    const browser=await type.launch(name==='chromium'?{args:['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{});
    try{await testIK(name,browser);await compareRenderModes(name,browser);}
    finally{await browser.close();}
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
