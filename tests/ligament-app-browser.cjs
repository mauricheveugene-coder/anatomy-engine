const {chromium,webkit}=require('playwright'),assert=require('node:assert/strict');
const {openGroup,clickControl}=require('./panel-controls.cjs');
(async()=>{for(const [name,type] of Object.entries({chromium,webkit})){
 const browser=await type.launch(name==='chromium'?{args:['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{});
 try{const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,serviceWorkers:'block'}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8000/index.html?ligamentGeometryWorker=3',{waitUntil:'load',timeout:120000});
 await page.waitForFunction(()=>typeof window.anatomyLigamentPipeline==='function',{},{timeout:120000});
 const list=await openGroup(page,'ligament');await list.locator('input[value="knee:left:ACL"]').check();
 await page.waitForFunction(()=>window.anatomyLigamentQueue().pending===0&&window.anatomyLigamentQueue().readyTriangles===3280&&window.anatomyLigamentGeometryWorker().accepted>0,{},{timeout:120000});
 const before=await page.evaluate(()=>({worker:window.anatomyLigamentWorker(),geometry:window.anatomyLigamentGeometryWorker(),pipeline:window.anatomyLigamentPipeline(),queue:window.anatomyLigamentQueue()}));
 assert(before.worker.enabled&&!before.worker.failed);assert(before.geometry.retainedJobs>0);assert(before.queue.readyTriangles===3280);
 await clickControl(page,'jointLayer');await page.waitForFunction(()=>!window.anatomyLigaments().visible);
 assert.deepEqual(errors,[]);console.log(name+' PASS full app experimental ligament pipeline',JSON.stringify(before));
 }finally{await browser.close();}
}})().catch(e=>{console.error(e);process.exit(1);});
