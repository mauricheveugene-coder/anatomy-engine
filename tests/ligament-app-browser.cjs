const {chromium,webkit}=require('playwright'),assert=require('node:assert/strict');
const {openGroup,clickControl}=require('./panel-controls.cjs');
const previewMode=process.argv.includes('--preview');
(async()=>{for(const [name,type] of Object.entries({chromium,webkit})){
 const browser=await type.launch(name==='chromium'?{args:['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{});
 try{const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,serviceWorkers:'block'}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8000/index.html?ligamentGeometryWorker=3'+(previewMode?'&ligamentMotionPreview=1':''),{waitUntil:'load',timeout:120000});
 await page.waitForFunction(()=>typeof window.anatomyLigamentPipeline==='function',{},{timeout:120000});
 const list=await openGroup(page,'ligament');await list.locator('input[value="knee:left:ACL"]').check();
 await page.waitForFunction(()=>window.anatomyLigamentQueue().pending===0&&window.anatomyLigamentQueue().readyTriangles===3280&&window.anatomyLigamentGeometryWorker().accepted>0,{},{timeout:120000});
 const before=await page.evaluate(()=>({worker:window.anatomyLigamentWorker(),geometry:window.anatomyLigamentGeometryWorker(),pipeline:window.anatomyLigamentPipeline(),queue:window.anatomyLigamentQueue()}));
 assert(before.worker.enabled&&!before.worker.failed);assert(before.geometry.retainedJobs>0);assert(before.queue.readyTriangles===3280);
 // Record continuity under real continuous slider motion, not only a static mesh.
 const motionResults=[];
 for(const [joint,label,angles] of [[13,'remote jaw',[25,0]],[4,'knee A',[35,0]],[10,'knee B',[35,0]]]){
  const supported=await page.evaluate(([j,values])=>{const m=window.anatomyJointSpec()[j]?.m[0];return !!m&&values.every(v=>v>=m.lo&&v<=m.hi);},[joint,angles]);
  assert(supported,'diagnostic motion must be supported: '+label);
  const data=await page.evaluate(async({joint,label,angles})=>{
   const sel=document.getElementById('joint'),motion=document.getElementById('motion'),bend=document.getElementById('bend');
   sel.value=String(joint);sel.dispatchEvent(new Event('change',{bubbles:true}));motion.value='0';motion.dispatchEvent(new Event('change',{bubbles:true}));
   let active=true,minReady=3280,minDisplayed=3280,frames=0,partial=0,missing=0,displayMissing=0,provisionalFrames=0,maxPending=0,previous=null,maxFrameGapMs=0;
   const start=performance.now();window.anatomyBenchmarkStart();
   const sample=t=>{if(!active)return;const q=window.anatomyLigamentQueue();frames++;minReady=Math.min(minReady,q.readyTriangles);minDisplayed=Math.min(minDisplayed,q.displayedTriangles??q.readyTriangles);if((q.displayedTriangles??q.readyTriangles)===0)displayMissing++;if(q.previewTriangles>0)provisionalFrames++;maxPending=Math.max(maxPending,q.pending);if(q.readyTriangles<3280)partial++;if(q.readyTriangles===0)missing++;if(previous!==null)maxFrameGapMs=Math.max(maxFrameGapMs,t-previous);previous=t;requestAnimationFrame(sample);};
   requestAnimationFrame(sample);
   try{
    for(const angle of angles){
     bend.value=String(angle);bend.dispatchEvent(new Event('input',{bubbles:true}));
     const deadline=performance.now()+30000;
     await new Promise((resolve,reject)=>{const tick=()=>{if(window.anatomyJointValue(joint,0)===angle){resolve();return;}if(performance.now()>deadline){reject(Error('Motion timeout '+label+' '+angle));return;}requestAnimationFrame(tick);};tick();});
    }
    const deadline=performance.now()+60000;
    await new Promise((resolve,reject)=>{const tick=()=>{const q=window.anatomyLigamentQueue();if(q.pending===0&&q.readyTriangles===3280){resolve();return;}if(performance.now()>deadline){reject(Error('Ligament recovery timeout '+label));return;}requestAnimationFrame(tick);};tick();});
   }finally{active=false;}
   const benchmark=window.anatomyBenchmarkStop();
   return {label,frames,minReady,minDisplayed,displayMissing,provisionalFrames,partialFrames:partial,missingFrames:missing,maxPending,maxFrameGapMs,elapsedMs:performance.now()-start,local:window.anatomyLocalLigaments(),worker:window.anatomyLigamentWorker(),benchmark:benchmark?.groups||null};
  },{joint,label,angles});
  assert(data.frames>0&&data.minReady>=0&&data.minReady<=3280);assert(!data.worker.failed&&data.worker.errors===0);motionResults.push(data);
  if(label==='remote jaw'||label==='knee B')assert.equal(data.missingFrames,0,'previously verified remote motion must remain continuous: '+label);
  if(previewMode){assert.equal(data.displayMissing,0,'current-pose preview range disappeared: '+label);if(label==='knee A'&&data.missingFrames>0)assert(data.provisionalFrames>0,'preview should cover pending own-knee pose');}
 }
 console.log(name+(previewMode?' LIGAMENT_PREVIEW_CONTINUITY ':' LIGAMENT_MOTION_CONTINUITY ')+JSON.stringify(motionResults));
 await clickControl(page,'jointLayer');await page.waitForFunction(()=>!window.anatomyLigaments().visible);
 assert.deepEqual(errors,[]);console.log(name+' PASS full app experimental ligament pipeline',JSON.stringify(before));
 }finally{await browser.close();}
}})().catch(e=>{console.error(e);process.exit(1);});
