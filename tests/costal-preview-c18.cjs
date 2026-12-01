const {chromium,webkit}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{fs.mkdirSync('costal-preview-report',{recursive:true});for(const [name,type] of Object.entries({chromium,webkit})){
 const browser=await type.launch(name==='chromium'?{args:['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{});
 try{for(const enabled of [false,true]){
 const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8000/index.html'+(enabled?'?costalPreview=1':''),{waitUntil:'load',timeout:120000});
 await page.waitForFunction(()=>typeof window.anatomyCostalPreview==='function',{},{timeout:120000});
 if(enabled)await page.waitForFunction(()=>window.anatomyCostalPreview().ready||window.anatomyCostalPreview().error,{},{timeout:120000});
 await page.locator('#cartilageSelect').selectOption('costal');
 await page.waitForFunction(on=>window.anatomyCartilage().costalMeshes===(on?24:14)&&window.anatomyCartilage().vertices>0&&(!on||window.anatomyCostalPreview().updates>0),enabled,{timeout:120000});
 const d=await page.evaluate(()=>({preview:window.anatomyCostalPreview(),cartilage:window.anatomyCartilage().costalMeshes,render:window.anatomyC20Render()?.dynamic?.cartilage,canvas:document.getElementById('c').width}));
 assert.equal(d.preview.error,'');assert.equal(d.preview.enabled,enabled);assert.equal(d.cartilage,enabled?24:14);assert(d.canvas>0);if(enabled){assert.equal(d.preview.triangles,19994);assert.equal(d.preview.lod,'coarse');}
 await page.screenshot({path:'costal-preview-report/'+name+'-'+(enabled?'after':'before')+'.png'});
 console.log(JSON.stringify({name,enabled,...d}));
 assert.deepEqual(errors,[]);await page.close();
 }
 }finally{await browser.close();}
}})().catch(e=>{console.error(e);process.exitCode=1;});
