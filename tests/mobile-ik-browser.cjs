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
    window.ikOverlay={rings:[],dots:[],dot:null};
    proto.clearRect=function(...args){
      if(this.canvas.id==='r'){window.ikOverlay={rings:[],dots:[],dot:null};lastArc=null;}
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
        window.ikOverlay.dots.push(window.ikOverlay.dot);
        lastArc=null;
      }
      return fill.apply(this,args);
    };
    window.ikPointerEvents=[];
    for(const type of ['pointerdown','pointerup','gotpointercapture','lostpointercapture','pointercancel']){
      document.addEventListener(type,e=>{
        if(e.target.id==='c')window.ikPointerEvents.push({type,pointerType:e.pointerType,pointerId:e.pointerId,isTrusted:e.isTrusted});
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
  assert(Math.abs(before.rings[4].r-25*10/6)<1e-8);
  assert.equal(before.dots.length,7);
  assert(before.dots.every(d=>d.r===6));
  assert(before.rings.slice(7).every(r=>r.r===22));
  const controls=await page.evaluate(()=>window.anatomyDistalIK());
  assert.equal(controls.filter(h=>h.kind==='point').length,4);
  assert.equal(controls.filter(h=>h.kind==='shoulder').length,2);
  assert.equal(controls.filter(h=>h.kind==='hand').length,2);
  assert.equal(controls.filter(h=>h.kind==='foot').length,2);
  assert(controls.filter(h=>h.curl).every(h=>h.curl.length===5));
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
  const head=before.rings[4],nearHead={x:head.x+(before.dot.x-head.x)*.35,y:head.y+(before.dot.y-head.y)*.35};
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
    // CDP input acknowledgements do not guarantee that the document has
    // processed the entire preceding gesture. Wait for actual pointer events.
    const pinchStart=await page.evaluate(()=>window.ikPointerEvents.length);
    await touch('touchStart',p);
    await page.waitForFunction(from=>window.ikPointerEvents.slice(from).some(e=>e.type==='pointerdown'&&e.pointerType==='touch'&&e.isTrusted),pinchStart,{timeout:10000});
    await touch('touchStart',p,q);
    const pinchPointers=await page.waitForFunction(from=>{
      const ids=[...new Set(window.ikPointerEvents.slice(from).filter(e=>e.type==='pointerdown'&&e.pointerType==='touch'&&e.isTrusted).map(e=>e.pointerId))];
      return ids.length===2?ids:false;
    },pinchStart,{timeout:10000}).then(h=>h.jsonValue());
    await touch('touchMove',{...p,x:p.x-16,y:p.y-20},{...q,x:q.x+16,y:q.y+20});
    await touch('touchEnd');
    await page.waitForFunction(({from,ids})=>ids.every(id=>window.ikPointerEvents.slice(from).some(e=>e.pointerId===id&&e.pointerType==='touch'&&e.isTrusted&&(e.type==='pointerup'||e.type==='pointercancel'))&&!document.getElementById('c').hasPointerCapture(id)),{from:pinchStart,ids:pinchPointers},{timeout:10000});
    const spacing=distance(prior.dot,prior.rings[4]);
    await page.waitForFunction(([initial,headIndex])=>{
      const {dot,rings}=window.ikOverlay,head=rings[headIndex];
      return Math.hypot(dot.x-head.x,dot.y-head.y)>initial*1.3;
    },[spacing,4]);
    await angle(0);
    const dot=(await overlay()).dot;
    assert.equal(await page.evaluate(({x,y})=>document.elementFromPoint(x,y)?.id,dot),'c','cancellation gesture must reach canvas');
    const cancelStart=await page.evaluate(()=>window.ikPointerEvents.length);
    const cancelBefore=await readPose();
    await touch('touchStart',{x:dot.x,y:dot.y,id:3});
    // Require a fresh trusted touch down and an active captured jaw gesture.
    const cancelPointer=await page.waitForFunction(from=>{
      const e=window.ikPointerEvents.slice(from).find(e=>e.type==='pointerdown'&&e.pointerType==='touch'&&e.isTrusted);
      const f=window.anatomyIKFeedback();
      return e&&f.active&&f.handle===window.anatomyDistalIK().findIndex(h=>h.kind==='jaw')&&document.getElementById('c').hasPointerCapture(e.pointerId)?{id:e.pointerId}:false;
    },cancelStart,{timeout:10000}).then(h=>h.jsonValue());
    // Horizontal movement activates pending pointer capture without opening the jaw.
    await touch('touchMove',{x:dot.x+8,y:dot.y,id:3});
    await page.waitForFunction(({from,id})=>window.ikPointerEvents.slice(from).some(e=>e.type==='gotpointercapture'&&e.pointerType==='touch'&&e.pointerId===id&&e.isTrusted),{from:cancelStart,id:cancelPointer.id},{timeout:10000});
    await touch('touchCancel');
    await page.waitForFunction(({from,id})=>window.ikPointerEvents.slice(from).some(e=>e.type==='pointercancel'&&e.pointerType==='touch'&&e.pointerId===id&&e.isTrusted),{from:cancelStart,id:cancelPointer.id},{timeout:10000});
    await page.waitForFunction(id=>{const f=window.anatomyIKFeedback();return !f.active&&f.mode===null&&!window.anatomyIKFrameQueue().pending&&!document.getElementById('c').hasPointerCapture(id);},cancelPointer.id,{timeout:10000});
    const cancellationEvents=await page.evaluate(({from,id})=>window.ikPointerEvents.slice(from).filter(e=>e.pointerType==='touch'&&e.pointerId===id),{from:cancelStart,id:cancelPointer.id});
    assert(cancellationEvents.some(e=>e.type==='pointercancel'&&e.isTrusted),'actual browser cancellation is mandatory');
    assert.deepEqual(await readPose(),cancelBefore,'cancelled horizontal gesture must leave the jaw and teeth unchanged');
    console.log('MP872_TOUCH_CANCEL_PASS '+JSON.stringify({name,pointerId:cancelPointer.id,events:cancellationEvents}));
    // The existing subsequent drag must still reacquire the control and open the jaw.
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
  const noop=await page.evaluate(()=>window.anatomyIKNoopAudit());
  assert.equal(noop.length,16);
  for(const q of noop){
    assert(q.equal,'MP87 exact joint, anchor and foot target equivalence '+JSON.stringify(q));
    assert.equal(q.optimized.probes,q.reference.probes);
    assert.equal(q.reference.commits,1);
    assert(q.optimized.commits<=1);
    if(Math.hypot(q.dx,q.dy)<1.5){assert.equal(q.optimized.commits,0);assert.equal(q.optimized.skipped,1);}
  }
  console.log('MP87_IK_NOOP_AB '+JSON.stringify({name,cases:noop}));
  const initial=await page.evaluate(()=>window.anatomyIKInitialProjectionAudit());
  assert.equal(initial.length,35);
  for(const q of initial){
    assert(q.equal,'MP87.2 exact continuous state '+JSON.stringify(q));
    assert.equal(q.optimized.commits,q.reference.commits);
    const saved=q.kind==='continuous'?1:0;
    assert.equal(q.optimized.reuses,saved);
    assert.equal(q.reference.probes-q.optimized.probes,saved);
  }
  console.log('MP872_INITIAL_PROJECTION_AB '+JSON.stringify({name,cases:initial}));
  const gpuBeforeChest=await page.evaluate(()=>window.anatomyGpuBones());
  assert(gpuBeforeChest.enabled&&gpuBeforeChest.lazyCpuPositions,'automatic mobile GPU path unavailable');
  assert((await page.evaluate(()=>window.anatomyBoneShader())).enabled,'compact bone shader unavailable');
  assert((await page.evaluate(()=>window.anatomyIKFrameQueue())).unified);
  await page.evaluate(()=>window.anatomyPerformance(true));
  const beforeChest=await overlay();
  const chest=beforeChest.rings[6];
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
  assert.equal(renderProfile.dental.enabled,true,'MP83 mobile default uses rigid dental path');
   assert(renderProfile.dental.staticBytes>0&&renderProfile.dental.matrixBytes>0&&renderProfile.dental.groups>0,'MP83 actual GPU dental work');
   console.log('CHEST_RENDER_PROFILE '+JSON.stringify({name,...renderProfile}));
  await page.evaluate(()=>window.anatomyPerformance(false));
  console.log('CHEST_IK_FRAME_REPORT '+JSON.stringify({name,benchmark:chestBenchmark,solves:chestPerf.solves-perf.solves}));
  await clickControl(page,'resetView');
  const pelvisBefore=await page.evaluate(()=>window.anatomyPelvisIK());
  assert.equal(pelvisBefore.scopeAnchors,2);assert(pelvisBefore.totalAnchors>2);
  const pelvis=(await overlay()).rings[5];await drag(pelvis,8);
  await page.waitForFunction(n=>window.anatomyPelvisIK().solves>n,pelvisBefore.solves);
  const pelvisAfter=await page.evaluate(()=>window.anatomyPelvisIK());
  assert(pelvisAfter.feet.every(f=>f.errorMm===null||f.errorMm<5));
  console.log('PELVIS_PROBE_AUDIT '+JSON.stringify({name,totalAnchors:pelvisAfter.totalAnchors,audit,dragProbes:pelvisAfter.probes-pelvisBefore.probes}));
  await clickControl(page,'resetView');
  // Test actual gestures on both hands and feet, including local rotation.
  const settled=async()=>{await page.waitForFunction(()=>!window.anatomyPhysicsQueue().pending);await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));};
  const resetDistal=async()=>{await clickControl(page,'resetView');if(await page.locator('#toolsToggle').getAttribute('aria-expanded')==='true')await page.locator('#toolsToggle').click();await settled();};
  const move=async(a,b)=>{
    await page.mouse.move(a.x,a.y);await page.mouse.down();
    await page.mouse.move(b.x,b.y);await page.mouse.up();await settled();
  };
  const distalState=()=>page.evaluate(()=>window.anatomyDistalIK().filter(h=>h.curl));
  for(const [index,kind,side] of [[7,'hand','left'],[8,'foot','left'],[9,'hand','right'],[10,'foot','right']]){
    await resetDistal();
    const state=async()=> (await distalState()).find(h=>h.kind===kind&&h.side===side);
    const handle=(await overlay()).rings[index],original=await state();
    assert.equal(original.radius,22,'enlarged grip radius');
    assert.equal(original.touchHalfSize,30,'60 CSS px touch target');
    const otherBefore=(await distalState()).filter(h=>h.kind!==kind||h.side!==side);
    const hit=await page.evaluate(({x,y})=>{
      const el=document.elementFromPoint(x,y),rect=id=>{const r=document.getElementById(id)?.getBoundingClientRect();return r?{x:r.x,y:r.y,w:r.width,h:r.height}:null;};
      return {id:el?.id,tag:el?.tagName,cls:el?.getAttribute('class'),canvas:rect('c'),overlay:rect('r'),stage:document.querySelector('.stage').getBoundingClientRect().toJSON(),stack:document.elementsFromPoint(x,y).slice(0,5).map(e=>[e.tagName,e.id,e.getAttribute('class')])};
    },handle);
    const target=hit.id;
    assert.equal(target,'c',kind+' '+side+' center must reach canvas '+JSON.stringify({handle,hit}));
    assert.deepEqual(hit.canvas,hit.overlay,'canvas and overlay must share identical CSS bounds');
    // The full enlarged ring lies within the canvas, including the twist marker.
    assert(handle.x-handle.r-5>=hit.canvas.x&&handle.x+handle.r+5<=hit.canvas.x+hit.canvas.w,kind+' '+side+' horizontal clearance');
    assert(handle.y-handle.r-5>=hit.canvas.y&&handle.y+handle.r+5<=hit.canvas.y+hit.canvas.h,kind+' '+side+' vertical clearance');
    await drag(handle,44,false);await settled();
    const closed=await state();
    console.log('DISTAL_GRIP '+JSON.stringify({name,kind,side,handle,target,original,closed}));
    assert(closed.curl.every(v=>Math.abs(v-(kind==='hand'?90:45))<1),kind+' '+side+' center closure');
    assert.equal(closed.rotation,original.rotation);
    assert.deepEqual((await distalState()).filter(h=>h.kind!==kind||h.side!==side),otherBefore);
    await drag((await overlay()).rings[index],-44,false);await settled();
    assert((await state()).curl.every(v=>Math.abs(v)<1),kind+' '+side+' center release');
    const layout=await overlay(),ring=layout.rings[index];
    const candidates=Array.from({length:16},(_,i)=>{
      const theta=i*Math.PI/8;
      return {theta,x:ring.x+ring.r*Math.cos(theta),y:ring.y+ring.r*Math.sin(theta)};
    });
    const available=await page.evaluate(points=>points.filter(({x,y})=>document.elementFromPoint(x,y)?.id==='c'),candidates);
    const rim=available.find(p=>[...layout.rings.filter((_,i)=>i!==index),...layout.dots].every(q=>distance(p,q)>8));
    assert(rim,'unobstructed '+kind+' '+side+' rim');
    await move(rim,ring);
    assert((await state()).curl.every(v=>v>(kind==='hand'?85:42)),kind+' '+side+' radial closure');
    assert.equal((await state()).rotation,original.rotation);
    await resetDistal();
    const live=(await overlay()).rings[index];
    const start={x:live.x+live.r*Math.cos(rim.theta),y:live.y+live.r*Math.sin(rim.theta)};
    const end={x:live.x+live.r*Math.cos(rim.theta+Math.PI/6),y:live.y+live.r*Math.sin(rim.theta+Math.PI/6)};
    await move(start,end);
    const turned=await state();
    assert(turned.rotation>10,kind+' '+side+' tangential rotation');
    assert(turned.curl.every(v=>v===0),kind+' '+side+' rotation must not curl');
  }
  await resetDistal();
  assert((await distalState()).every(h=>h.rotation===0&&h.curl.every(v=>v===0)));
  // MP86: a stationary press must update the actual 2D overlay before any IK movement.
  const feedback=()=>page.evaluate(()=>window.anatomyIKFeedback());
  const noFeedback=()=>page.waitForFunction(()=>window.anatomyIKFeedback().mode===null);
  const assertColor=async(index,rgb)=>page.waitForFunction(({index,rgb})=>(()=>{const halo=window.ikOverlay.rings[index]?.halo||'';return halo.startsWith('rgba('+rgb+',')&&Number(halo.slice(halo.lastIndexOf(',')+1,-1))>=.4;})(),{index,rgb});
  const layout=await overlay(),grip=layout.rings[7];
  await page.mouse.move(grip.x,grip.y);await page.mouse.down();
  assert.equal((await feedback()).mode,'move');
  assert.equal((await feedback()).active,true);
  await assertColor(7,'75, 190, 255');
  await page.mouse.up();await noFeedback();
  const rimPoints=Array.from({length:16},(_,i)=>({x:grip.x+grip.r*Math.cos(i*Math.PI/8),y:grip.y+grip.r*Math.sin(i*Math.PI/8)}));
  const usable=await page.evaluate(points=>points.filter(({x,y})=>document.elementFromPoint(x,y)?.id==='c'),rimPoints);
  const rimPoint=usable.find(p=>[...layout.rings.filter((_,i)=>i!==7),...layout.dots].every(q=>distance(p,q)>8));
  assert(rimPoint,'MP86 accessible twist rim');
  await page.mouse.move(rimPoint.x,rimPoint.y);await page.mouse.down();
  assert.equal((await feedback()).mode,'rotate');await assertColor(7,'255, 211, 56');
  await page.mouse.up();await noFeedback();
  // Shoulder dots are the last two before the chin; test both sides and constraints.
  for(const [index,joint] of [[4,0],[5,6]]){
    await resetDistal();
    const points=(await overlay()).dots,p=points[index];
    const angles=()=>page.evaluate(()=>window.anatomyShoulderIK());
    const beforeShoulders=await angles(),own=beforeShoulders.find(h=>h.joint===joint),other=beforeShoulders.find(h=>h.joint!==joint);
    assert.equal(await page.evaluate(({x,y})=>document.elementFromPoint(x,y)?.id,p),'c','shoulder hit target');
    await page.mouse.move(p.x,p.y);await page.mouse.down();
    assert.equal((await feedback()).shoulder,joint,'shoulder must capture its own point');
    assert.equal((await feedback()).mode,'move');
    await page.mouse.move(p.x,p.y-25);await page.mouse.up();await settled();await noFeedback();
    const after=await angles(),moved=after.find(h=>h.joint===joint);
    assert(moved.angles[1]>own.angles[1]+5,'shoulder abduction changes');
    assert.deepEqual(after.find(h=>h.joint!==joint).angles,other.angles,'opposite shoulder stays still');
    const specs=await page.evaluate(j=>window.anatomyJointSpec()[j].m,joint);
    assert(specs.every(m=>m.value>=m.lo&&m.value<=m.hi),'shoulder constraints retained');
  }
  await resetDistal();
  if(cdp){
    const p=(await overlay()).dots[4],old=await page.evaluate(()=>window.anatomyShoulderIK()[0].angles[1]);
    await touch('touchStart',{x:p.x,y:p.y,id:1});
    assert.equal((await feedback()).shoulder,0,'touch captures shoulder');
    await touch('touchMove',{x:p.x,y:p.y-20,id:1});
    await touch('touchEnd');await settled();await noFeedback();
    assert(await page.evaluate(v=>window.anatomyShoulderIK()[0].angles[1]>v+5,old),'touch moves shoulder');
    await resetDistal();
  }
  console.log('MP86_ACTIVE_IK_PASS '+name);
  const pointerEvents=await page.evaluate(()=>window.ikPointerEvents);
  assert(pointerEvents.some(e=>e.type==='gotpointercapture'&&e.pointerType===(cdp?'touch':'mouse')));
  assert(pointerEvents.some(e=>e.type==='lostpointercapture'&&e.pointerType===(cdp?'touch':'mouse')));
  assert.deepEqual(errors,[]);
  console.log(name+' PASS mobile IK rings/opacity, capture, closest control, jaw/teeth, head and reset'+(cdp?', touch cancellation and pinch on a control':''));
}

// Same scene, same pointer sequence, same viewport; fresh page per mode. Diagnostic, not real-device acceptance.
async function compareRenderModes(name,type){
 const results=[];
 for(const [label,query] of [['reference','boneShader=0&gpuBonePalette=0&gpuDental=0'],['compact','boneShader=1&gpuBonePalette=0&gpuDental=0'],['palette','boneShader=1&gpuBonePalette=1&gpuDental=0'],['dental','boneShader=1&gpuBonePalette=0&gpuDental=1'],['mobile-auto','boneShader=1&gpuBonePalette=0'],['direct-bones','boneShader=1&gpuBonePalette=0&boneRigidDirect=1'],['palette-dental','boneShader=1&gpuBonePalette=1&gpuDental=1'],['ik-noop','boneShader=1&gpuBonePalette=0&ikNoop=1'],['ik-initial','boneShader=1&gpuBonePalette=0&ikInitialProjection=1']]){
  const result=await isolatedBrowser(name,type,label,async browser=>{
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true,serviceWorkers:'block',reducedMotion:'reduce'}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('crash',()=>console.error('MP873_BROWSER_CRASH '+JSON.stringify({name,label})));
  try{
   await inspectOverlay(page);await page.goto(origin+'/index.html?mobilePerf=1&gpuBoneLazyPositions=1&'+query,{waitUntil:'load',timeout:120000});
   await page.waitForFunction(()=>window.anatomyDental?.().vertices>0&&window.anatomyC20Render?.()?.lodReady);
   await page.locator('#zoom').click();await page.waitForFunction(()=>window.ikOverlay.rings.length===11);
   const chest=await page.evaluate(()=>window.ikOverlay.rings[6]);
   await page.evaluate(()=>window.anatomyPerformance(true));await page.evaluate(()=>window.anatomyBenchmarkStart());
   await page.mouse.move(chest.x,chest.y);await page.mouse.down();
   for(let i=1;i<=16;i++){await page.mouse.move(chest.x+Math.sin(i*Math.PI/8)*12,chest.y+Math.sin(i*Math.PI/8)*5);await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));}
   await page.mouse.up();
   const result=await page.evaluate(()=>{const b=window.anatomyBenchmarkStop(),p=window.anatomyPerformance(),g=window.anatomyGpuBones();return {initial:window.anatomyIKInitialProjection(),noop:window.anatomyIKNoop(),shader:window.anatomyBoneShader(),palette:g.palette,dental:window.anatomyGpuDental().enabled,stages:p.stagesMs,mean:p.meanMs,p95:p.p95Ms,calls:p.render?.boneDrawCalls,triangles:p.render?.submittedBoneTriangles,pixels:p.render?.renderPixels,work:b.workMs,groups:b.groups};});
   assert.deepEqual(errors,[]);assert(result.groups.some(g=>g.interactiveFrames>0));assert.equal(result.shader.enabled,label!=='reference');assert.equal(result.palette.size>0,label==='palette'||label==='palette-dental');assert.equal(result.dental,['dental','mobile-auto','direct-bones','palette-dental','ik-noop','ik-initial'].includes(label));assert.equal(result.shader.directEnabled,label==='direct-bones');assert.equal(result.noop.enabled,label==='ik-noop');assert.equal(result.initial.enabled,label==='ik-initial');return {label,...result};
  }finally{await page.close();}
  });
  results.push(result);
 }
 const explicit=results.find(r=>r.label==='dental'),auto=results.find(r=>r.label==='mobile-auto');
 assert.equal(auto.triangles,explicit.triangles,'MP83 preserves submitted bone triangles');
 assert.equal(auto.calls,explicit.calls,'MP83 preserves bone draw calls');
 const direct=results.find(r=>r.label==='direct-bones'),combined=results.find(r=>r.label==='palette-dental');
 assert.equal(direct.triangles,auto.triangles,'MP84 preserves submitted bone triangles');
 assert.equal(direct.calls,auto.calls,'MP84 preserves draw calls');
 assert.equal(combined.triangles,auto.triangles,'MP84 combined palette preserves triangles');
 const noop=results.find(r=>r.label==='ik-noop');assert.equal(noop.triangles,auto.triangles,'MP87 preserves submitted bone triangles');assert.equal(noop.calls,auto.calls,'MP87 preserves draw calls');
 const initial=results.find(r=>r.label==='ik-initial');assert.equal(initial.triangles,auto.triangles,'MP87.2 preserves submitted bone triangles');assert.equal(initial.calls,auto.calls,'MP87.2 preserves draw calls');assert(initial.initial.initialReuses>0,'MP87.2 must exercise actual queued IK');
 console.log('MP83_RENDER_AB '+JSON.stringify({name,results}));
}
// Each full scenario gets a clean browser process. Closing a page alone does
// not guarantee release of WebKit's shared GPU/network process resources.
// No retries or ignored failures: a crash/disconnect fails the scenario.
async function isolatedBrowser(name,type,label,run){
 const browser=await type.launch(name==='chromium'?{args:['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{});
 let closing=false,disconnected=false;
 const start=Date.now();
 browser.on('disconnected',()=>{if(!closing){disconnected=true;console.error('MP873_BROWSER_DISCONNECTED '+JSON.stringify({name,label}));}});
 console.log('MP873_BROWSER_START '+JSON.stringify({name,label}));
 try{
  const result=await run(browser);
  assert(!disconnected&&browser.isConnected(),'browser unexpectedly disconnected: '+name+'/'+label);
  console.log('MP873_BROWSER_PASS '+JSON.stringify({name,label,elapsedMs:Date.now()-start}));
  return result;
 }catch(error){console.error('MP873_BROWSER_FAIL '+JSON.stringify({name,label,error:String(error)}));throw error;}
 finally{closing=true;await browser.close();}
}
(async()=>{
  for(const [name,type] of Object.entries({chromium,webkit})){
    if(process.env.ANATOMY_TEST_BROWSER&&process.env.ANATOMY_TEST_BROWSER!==name)continue;
    await isolatedBrowser(name,type,'joint-controls',browser=>testIK(name,browser));
    await compareRenderModes(name,type);
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
