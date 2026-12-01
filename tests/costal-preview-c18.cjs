const {chromium,webkit}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{fs.mkdirSync('costal-preview-report',{recursive:true});for(const [name,type] of Object.entries({chromium,webkit})){
 const browser=await type.launch(name==='chromium'?{args:['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{});
 try{for(const enabled of [false,true]){
 const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8000/index.html'+(enabled?'?costalPreview=1':''),{waitUntil:'load',timeout:120000});
 await page.waitForFunction(()=>typeof window.anatomyCostalPreview==='function',{},{timeout:120000});
 if(enabled)await page.waitForFunction(()=>window.anatomyCostalPreview().ready||window.anatomyCostalPreview().error,{},{timeout:120000});
 await page.locator('#cartilageSelect').selectOption('costal',{force:true});
 await page.waitForFunction(on=>window.anatomyCartilage().costalMeshes===(on?24:14)&&window.anatomyCartilage().vertices>0&&(!on||window.anatomyCostalPreview().updates>0),enabled,{timeout:120000});
 const d=await page.evaluate(()=>({preview:window.anatomyCostalPreview(),cartilage:window.anatomyCartilage().costalMeshes,render:window.anatomyC20Render()?.dynamic?.cartilage,canvas:document.getElementById('c').width}));
 assert.equal(d.preview.error,'');assert.equal(d.preview.enabled,enabled);assert.equal(d.cartilage,enabled?24:14);assert(d.canvas>0);if(enabled){assert.equal(d.preview.triangles,19994);assert.equal(d.preview.lod,'coarse');}
 await page.screenshot({path:'costal-preview-report/'+name+'-'+(enabled?'after':'before')+'.png'});
 console.log(JSON.stringify({name,enabled,...d}));
 if(enabled){
 const canvas=page.locator('#c'),rect=await canvas.boundingBox();
 assert(rect&&rect.width>0&&rect.height>0);
 const move=async delta=>canvas.dispatchEvent('wheel',{deltaY:delta,clientX:rect.x+rect.width/2,clientY:rect.y+rect.height/2,bubbles:true,cancelable:true});
 const wait=async(lod,triangles)=>page.waitForFunction(([lod,triangles])=>{const d=window.anatomyCostalPreview();return d.lod===lod&&d.triangles===triangles&&d.error==='';},[lod,triangles],{timeout:30000});
 const state=()=>page.evaluate(()=>window.anatomyCostalPreview());
 await page.locator('#zoom').click();
 await move(-400);await wait('full',33714);
 await page.screenshot({path:'costal-preview-report/'+name+'-full-detail.png'});
 const full=await state();
 // mag=exp(.8); move to 1.65, inside hysteresis interval.
 await move((.8-Math.log(1.65))/.002);await page.waitForTimeout(300);
 assert.equal((await state()).lod,'full');assert.equal((await state()).updates,full.updates);
 await move(200);await wait('coarse',19994);
 const coarse=await state();
 // Return to the dead band from below; keep coarse geometry.
 await move(-200);await page.waitForTimeout(300);
 assert.equal((await state()).lod,'coarse');assert.equal((await state()).updates,coarse.updates);
 await move(-100);await wait('full',33714);
 await page.locator('#zoom').click();await wait('coarse',19994);
 console.log(JSON.stringify({name,lodSequence:'coarse/full/full/coarse/coarse/full/coarse',fullTriangles:33714,coarseTriangles:19994,updates:(await state()).updates}));
 }
 assert.deepEqual(errors,[]);await page.close();
 }
 }finally{await browser.close();}
}})().catch(e=>{console.error(e);process.exitCode=1;});
