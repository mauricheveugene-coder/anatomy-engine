const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const R=vm.runInNewContext(fs.readFileSync('renderer.js','utf8')+'\n;AnatomyRenderer');
let seed=20;const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
for(let i=0;i<2000;i++){
 const lo=Array.from({length:3},()=>random()*2000-1000),hi=lo.map(x=>x+random()*300+1);
 const v={a:random()*6.28,pitch:random()*6.28,roll:random()*6.28,f:.8+random()*.4,s:.12,w:390,h:600,mag:.65+random()*7.35,panX:random()*1000-500,panY:random()*1000-500};
 const b=R.projectBounds({lo,hi},v);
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
const {chromium,webkit}=require('playwright');
(async()=>{for(const [name,type] of Object.entries({chromium,webkit})){
 const browser=await type.launch(name==='chromium'?{args:['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{});try{
 const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true,serviceWorkers:'block'});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8000/index.html');await page.waitForFunction(()=>window.anatomyC20Render?.()?.totalBones===206);
 const far=await page.evaluate(()=>window.anatomyC20Render());assert.equal(far.renderScale,.75);assert(far.renderPixels/far.fullPixels<.58);assert(far.visibleBones>0);
 await page.locator('#zoom').click();
 await page.evaluate(()=>{const c=document.querySelector('#c'),r=c.getBoundingClientRect();const capture=c.setPointerCapture;c.setPointerCapture=()=>{};function ev(t,id,x,y){c.dispatchEvent(new PointerEvent(t,{pointerId:id,clientX:r.left+x,clientY:r.top+y,bubbles:true,pointerType:'touch',buttons:1}));}ev('pointerdown',1,12,25);ev('pointerdown',2,62,25);ev('pointermove',2,312,25);ev('pointerup',1,12,25);ev('pointerup',2,312,25);c.setPointerCapture=capture;});
 await page.waitForFunction(()=>window.anatomyC20Render().zoom>4);
 const near=await page.evaluate(()=>window.anatomyC20Render());assert.equal(near.renderScale,1);assert.equal(near.renderPixels,near.fullPixels);assert(near.visibleBones<far.visibleBones&&near.submittedBoneTriangles<far.submittedBoneTriangles);
 await page.locator('#resetView').click();await page.waitForFunction(()=>window.anatomyC20Render().zoom===1);
 const reset=await page.evaluate(()=>window.anatomyC20Render());assert.equal(reset.renderScale,.75);assert.equal(reset.visibleBones,far.visibleBones);
 await page.locator('#cartilageLayer').click();await page.waitForFunction(()=>{const x=window.anatomyCartilage();return x.meshes===601&&x.contacts.length===546&&x.contacts.every(c=>c.complete&&Number.isFinite(c.residualMm));},{},{timeout:120000});
 assert.deepEqual(errors,[]);console.log('C20_RENDER_BROWSER '+JSON.stringify({name,far,near,reset,cartilageCount:601}));
 }finally{await browser.close()}}})().catch(e=>{console.error(e);process.exitCode=1});
