const fs=require('node:fs'),assert=require('node:assert/strict'),{chromium,webkit}=require('playwright');
const source=JSON.parse(fs.readFileSync('original/thyroid-original.json','utf8')),audit=JSON.parse(fs.readFileSync('correction/audit.json','utf8'));
assert(audit.best.pass);const src=source.meshes[0],anchor=source.engineAnchorMm,base=Array.from(new Float32Array(src.v)),tri=src.tri,v=[],t=[];
for(const line of fs.readFileSync('correction/candidate.obj','utf8').split(/\r?\n/)){const q=line.trim().split(/\s+/);if(q[0]==='v')v.push(...q.slice(1,4).map((x,k)=>+x-anchor[k]));if(q[0]==='f')t.push(...q.slice(1).map(x=>+x.split('/')[0]-1));}
assert.deepEqual(t,tri);assert.equal(v.length,base.length);const target=Array.from(new Float32Array(v)),delta=Array.from(new Float32Array(target.map((x,i)=>x-base[i])));
const project={format:'anatomy-studio-sculpt-v1',models:[{id:'thyroid-original',label:'Щитовидный хрящ · C19',role:'thyroid',source:'Original Anatomy Engine procedural mesh; proportions reference BodyParts3D FJ2808, DBCLS CC BY 4.0',anchor,topologyLocked:true,v:base,original:base,tri,edited:base,layerOrigin:base,layers:[{name:'C19 · коррекция пропорций',visible:true,weight:0,delta}],layerActive:0}],selected:0};
fs.mkdirSync('studio-review',{recursive:true});
(async()=>{for(const [name,type] of Object.entries({chromium,webkit})){
 const browser=await type.launch(name==='chromium'?{args:['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{});try{
 const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,acceptDownloads:true});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8000/studio/sculpt.html');await page.waitForFunction(()=>window.Studio?.diagnostics().ready&&window.sculptDiagnostics?.().vertices>0,{},{timeout:120000});
 await page.locator('#file').setInputFiles({name:'c19.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(project))});
 await page.waitForFunction(()=>window.sculptDiagnostics?.().meshId==='thyroid-original');
 assert.equal(await page.evaluate(()=>sculptDiagnostics().changed),false);
 await page.locator('#stage').screenshot({path:'studio-review/'+name+'-before.png'});
 await page.locator('#layerWeight').evaluate(el=>{el.value='100';el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));});
 assert(await page.evaluate(()=>sculptDiagnostics().changed));assert(await page.evaluate(()=>sculptDiagnostics().finite));
 await page.locator('#stage').screenshot({path:'studio-review/'+name+'-after.png'});
 await page.locator('#undo').evaluate(b=>b.click());assert.equal(await page.evaluate(()=>sculptDiagnostics().changed),false);
 await page.locator('#redo').evaluate(b=>b.click());assert(await page.evaluate(()=>sculptDiagnostics().changed));
 await page.evaluate(()=>{Object.defineProperty(navigator,'canShare',{configurable:true,value:()=>false})});
 const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#export').evaluate(b=>b.click())]);
 const review=JSON.parse(fs.readFileSync(await download.path(),'utf8'));assert.deepEqual(review.originalVertices,base);assert.deepEqual(review.triangles,tri);assert.deepEqual(review.engineAnchorMm,anchor);
 const err=review.modifiedVertices.reduce((e,x,i)=>Math.max(e,Math.abs(x-v[i])),0);assert(err<.00001);
 fs.writeFileSync('studio-review/'+name+'-review.json',JSON.stringify(review));
 const [save]=await Promise.all([page.waitForEvent('download'),page.locator('#saveProject').evaluate(b=>b.click())]);await save.saveAs('studio-review/'+name+'-project.json');
 assert.deepEqual(errors,[]);console.log('STUDIO_C19 '+JSON.stringify({name,triangles:tri.length/3,maximumDeviationMm:err,undo:true,redo:true,export:true,layerApplied:true}));
 }finally{await browser.close()}}})().catch(e=>{console.error(e);process.exitCode=1});
