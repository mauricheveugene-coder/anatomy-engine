// Body18 browser integration: real V38 loading and opt-in benchmark evidence.
// Desktop browser/SwiftShader is not an iPhone performance measurement.
const {chromium,webkit}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
 const S=new Function(fs.readFileSync('skeleton-compare-v18.js','utf8')+'\nreturn globalThis.AnatomySkeletonCompareV18;')();
 const rest=new Float32Array([10,20,30,0,0,1,11,20,30,0,0,1,10,21,30,0,0,1,11,21,30,0,0,1]);
 const local=rest.slice();for(let i=0;i<local.length;i+=6){local[i]-=10;local[i+1]-=20;local[i+2]-=30;}
 const ix=new Uint32Array([0,1,2,1,3,2]),bones=[['test',null,null,null,0,6,0]],entry={anchor:[10,20,30],ix};
 assert.equal((await S.bodyDifference(entry,local,rest,bones,ix,0)).kind,'same');
 const moved=local.slice();moved[0]+=.01;
 const d=await S.bodyDifference(entry,moved,rest,bones,ix,0);
 assert.equal(d.kind,'local');assert.equal(d.changedVertices,1);assert.equal(d.changedTriangles,1);assert.deepEqual([...d.ordered],[1,3,2,0,1,2]);
 const normals=local.slice();normals[3]=.001;assert.equal((await S.bodyDifference(entry,normals,rest,bones,ix,0)).changedTriangles,1);
 assert.equal((await S.bodyDifference({...entry,ix:new Uint32Array([0,2,1,1,3,2])},local,rest,bones,ix,0)).kind,'mesh');
 assert.deepEqual([...ix],[0,1,2,1,3,2]);
 fs.mkdirSync('body18-evidence',{recursive:true});
 for(const [name,type] of Object.entries({chromium,webkit})){
  const browser=await type.launch(name==='chromium'?{args:['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{});
  try{
   for(const enabled of [false,true]){
    const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true,serviceWorkers:'block'});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.goto('http://127.0.0.1:8000/index.html'+(enabled?'?benchmark=1':''),{waitUntil:'load',timeout:120000});
    await page.waitForFunction(()=>typeof window.anatomyBenchmarkStart==='function'&&document.querySelector('#aeSkeletonCompare18 button'),{},{timeout:120000});
    const original=page.locator('#aeSkeletonCompare18 button').filter({hasText:'Исходный'});
    const v38=page.locator('#aeSkeletonCompare18 button').filter({hasText:'Skeleton 38'});
    const diff=page.getByRole('button',{name:'Отличия',exact:true});assert.equal(await diff.isVisible(),false);
    const snapshot=()=>page.evaluate(async()=>{
     window.anatomyBenchmarkStart();
     await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
     return window.anatomyBenchmarkStop();
    });
    const first=await snapshot();assert(first?.start&&first?.end);assert.equal(first.start.sculpt,null);assert.equal(first.end.sculpt,null);
    if(enabled)await page.screenshot({path:'body18-evidence/'+name+'-original.png'});
    await v38.click();
    await page.waitForFunction(()=>Array.from(document.querySelectorAll('#aeSkeletonCompare18 button')).some(b=>b.textContent==='Skeleton 38'&&b.getAttribute('aria-pressed')==='true'),{},{timeout:180000});
    const report=await snapshot();assert(report?.start&&report?.end);
    assert(report.start.scene.includes('skeleton:v18'));assert.equal(await diff.getAttribute('aria-pressed'),'true');
    if(enabled){
     const x=report.start.sculpt;
     assert(x&&x.status==='ready');assert.equal(x.rows.length,206);assert.equal(x.body20ReferenceCount,2);
     assert.equal(new Set(x.rows.map(r=>r.label)).size,206);
     assert(x.rows.every(r=>Number.isFinite(r.wallMs)&&r.wallMs>=0&&r.vertices>0&&r.triangles>0));
     assert.equal(x.rows.reduce((a,r)=>a+r.vertices,0),x.vertices);
     assert.equal(x.rows.reduce((a,r)=>a+r.triangles,0),x.triangles);
     assert.equal(x.allocatedBufferBytes,x.vertices*24+x.triangles*12);
     assert(x.loadMs>=x.parseAndDisplayMs&&x.parseAndDisplayMs>=0);
     assert.deepEqual(report.end.sculpt,x);
     assert(x.differences.bones>0&&x.differences.bones<=206);
     assert.equal(x.differences.bones,x.differences.meshBones+x.differences.localBones);
     assert(x.differences.triangles>0&&x.differences.triangles<=x.triangles);
     const redPixels=async()=>{
      const img=await page.locator('#c').screenshot();
      return page.evaluate(async data=>{
       const image=new Image();image.src='data:image/png;base64,'+data;await image.decode();
       const canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;const ctx=canvas.getContext('2d');ctx.drawImage(image,0,0);
       const p=ctx.getImageData(0,0,canvas.width,canvas.height).data;let count=0;
       for(let i=0;i<p.length;i+=4)if(p[i]>70&&p[i]>p[i+1]*3&&p[i]>p[i+2]*3)count++;
       return count;
      },img.toString('base64'));
     };
     const on=await redPixels();
     await page.screenshot({path:'body18-evidence/'+name+'-v38-differences.png'});
     await diff.click();assert.equal(await diff.getAttribute('aria-pressed'),'false');
     const off=await redPixels();assert(on>off+100,JSON.stringify({on,off}));
     await page.screenshot({path:'body18-evidence/'+name+'-v38.png'});
     await diff.click();assert.equal(await diff.getAttribute('aria-pressed'),'true');
     console.log(name+': red mesh differences '+JSON.stringify({on,off,...x.differences}));
     fs.writeFileSync('body18-evidence/'+name+'-benchmark.json',JSON.stringify(report,null,2));
    }else{assert.equal(report.start.sculpt,null);assert.equal(report.end.sculpt,null);}
    await original.click();assert.equal(await original.getAttribute('aria-pressed'),'true');assert.equal(await diff.isVisible(),false);
    const end=await snapshot();assert(end.start.scene.includes('skeleton:original'));
    assert.deepEqual(errors,[]);
    await page.close();
   }
   console.log(name+': Body18 real asset, mode switch and opt-in telemetry passed');
  }finally{await browser.close();}
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
