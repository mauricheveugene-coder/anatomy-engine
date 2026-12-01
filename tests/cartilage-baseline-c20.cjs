const {chromium,webkit}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
 const results=[];
 for(const [name,type] of Object.entries({chromium,webkit})){
  const browser=await type.launch(name==='chromium'?{args:['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{});
  try{
   const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true});
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto('http://127.0.0.1:8000/index.html?c20test=1&c20adaptive=0',{waitUntil:'load',timeout:120000});
   await page.waitForFunction(()=>typeof window.anatomyCartilage==='function');
   await page.locator('#cartilageLayer').click();
   await page.waitForFunction(()=>{const s=window.anatomyCartilage();return s.meshes===601&&s.vertices>0&&s.contacts.length===546&&s.contacts.every(c=>c.complete&&Number.isFinite(c.residualMm));},{},{timeout:120000});
   const snapshot=await page.evaluate(()=>{
    const c=window.anatomyCartilage(),d=window.anatomyDiscs(),m=window.anatomyMenisci(),l=window.anatomyLabra(),n=window.anatomyNasal(),p=window.anatomyPubicDisc(),j=window.anatomyC16Discs();
    return {total:c.meshes,vertices:c.vertices,costal:c.costalMeshes,articular:c.articularMeshes,discs:d.meshes,menisci:m.meshes,labra:l.meshes,nasal:n.meshes,pubic:p.loaded?1:0,jointDiscs:j.meshes.length,errors:[c.error,d.error,m.error,l.error,n.error].filter(Boolean),maxArticularResidualMm:Math.max(...c.contacts.map(x=>x.residualMm)),contactCount:c.contacts.length};
   });
   assert.equal(snapshot.total,snapshot.costal+snapshot.articular+snapshot.discs+snapshot.menisci+snapshot.labra+snapshot.nasal+snapshot.pubic+snapshot.jointDiscs);
   assert.deepEqual(snapshot.errors,[]);
   assert.equal(snapshot.total,601);
   // Diagnostic render from the actual posed geometry. The markers intentionally
   // use x-ray depth override; no markers or audit cost in the normal app.
   const audit=await page.evaluate(()=>window.anatomyC20ContactAudit(.1));
   assert.equal(audit.rows.length,546);assert.equal(audit.missingMeshes,0);assert(audit.tested>0);assert(audit.penetrating>0);assert(audit.points.every(p=>Number.isFinite(p.depthMm)&&p.depthMm>.1&&p.world.every(Number.isFinite)));
   assert.equal(audit.points.length,audit.rows.reduce((n,r)=>n+r.penetrating,0));assert(Math.abs(audit.maxMm-audit.points[0].depthMm)<1e-8);
   const full=await page.evaluate(()=>window.anatomyC20Capture({view:{mag:1,a:0},fullLod:true}));const pixel=Buffer.from(full.pixels,'base64');let red=0;for(let i=0;i<pixel.length;i+=4)if(pixel[i]>100&&pixel[i]>pixel[i+1]*3&&pixel[i]>pixel[i+2]*3)red++;assert(red>0,'no visible diagnostic markers');
   fs.mkdirSync('c20-report',{recursive:true});fs.writeFileSync('c20-report/contact-map-'+name+'.json',JSON.stringify(audit));await page.locator('#c').screenshot({path:'c20-report/contact-map-'+name+'.png'});
   const view=await page.evaluate(p=>{const c=document.getElementById('c'),w=c.clientWidth,h=c.clientHeight,f=Number(document.getElementById('height').value)*10/1706.75,s=Math.min((w-65)/1800,h*.84/2100),mag=4;return {mag,a:0,panX:-p[0]*f*s*mag,panY:-.44*mag*h+(p[2]-782.895+853.375)*f*s*mag};},audit.points[0].world);
   await page.evaluate(view=>window.anatomyC20Capture({view,fullLod:true}),view);await page.locator('#c').screenshot({path:'c20-report/contact-worst-'+name+'.png'});
   const registration=await page.evaluate(()=>window.anatomyC20ShoulderRegistration());
   assert.equal(registration.results.length,2);for(const r of registration.results){assert(r.candidates>1&&r.candidate.lengthMm<=5);assert(r.candidate.loss<=r.before.loss+1e-8);assert(r.candidate.baseMaxMm<=r.before.baseMaxMm+1e-8);assert(r.candidate.outerMaxMm<=r.before.outerMaxMm+1e-8);}
   fs.writeFileSync('c20-report/shoulder-registration-'+name+'.json',JSON.stringify(registration,null,2));
   for(const r of registration.results){const pair=await page.evaluate(({side,shift})=>({before:window.anatomyC20ShoulderPreview(side,[0,0,0]),after:window.anatomyC20ShoulderPreview(side,shift)}),{side:r.side,shift:r.candidate.shiftMm});assert(pair.after.penetrating<=pair.before.penetrating);assert(pair.after.maxMm<=pair.before.maxMm+1e-8);assert.equal(pair.before.width,pair.after.width);assert.equal(pair.before.height,pair.after.height);
    for(const key of ['before','after']){const p=pair[key];fs.writeFileSync('c20-report/shoulder-'+r.side+'-'+key+'-'+name+'.png',Buffer.from(p.png,'base64'));delete p.png;}
    console.log('C20_SHOULDER_RENDER '+JSON.stringify({name,...pair}));}
   const motion=await page.evaluate(()=>window.anatomyC20ShoulderMotionAudit());
   assert.equal(motion.scenarios.length,10);for(const q of motion.scenarios)for(const p of q.pairs){assert(Number.isFinite(p.before.loss)&&Number.isFinite(p.candidate.loss));assert(p.candidate.lengthMm<=5);}
   for(const q of motion.scenarios)for(const p of q.pairs){assert(p.guarded.loss<=p.before.loss+1e-8);assert(p.guarded.outerMaxMm<=p.before.outerMaxMm+1e-8);assert(p.guarded.baseMaxMm<=p.before.baseMaxMm+1e-8);assert(p.guarded.outerPenetrating<=p.before.outerPenetrating);assert(p.guarded.basePenetrating<=p.before.basePenetrating);}
   assert(motion.worst);
   for(const key of ['before','after']){const p=motion.worst[key];fs.writeFileSync('c20-report/shoulder-motion-worst-'+key+'-'+name+'.png',Buffer.from(p.png,'base64'));delete p.png;}
   fs.writeFileSync('c20-report/shoulder-motion-'+name+'.json',JSON.stringify(motion,null,2));
   console.log('C20_SOCKET_MOTION '+JSON.stringify({name,worst:motion.worst,scenarios:motion.scenarios.map(q=>({name:q.name,pairs:q.pairs.map(p=>({side:p.side,original:p.before.outerMaxMm,world:p.candidate.outerMaxMm,socket:p.socketCandidate.outerMaxMm,guarded:p.guarded.outerMaxMm,worldWorsened:p.worsened,socketWorsened:p.socketWorsened,shift:p.guarded.shiftMm}))}))}));
   console.log('C20_SHOULDER_MOTION '+JSON.stringify({name,scenarios:motion.scenarios.map(q=>({name:q.name,posed:q.posed,pairs:q.pairs.map(p=>({side:p.side,before:p.before.outerPenetrating,after:p.candidate.outerPenetrating,depthBefore:p.before.outerMaxMm,depthAfter:p.candidate.outerMaxMm,worsened:p.worsened}))}))}));
   const pivot=await page.evaluate(()=>window.anatomyC20ShoulderPivotAudit());
   assert.equal(pivot.rows.length,10);assert(pivot.fits.every(f=>f.shiftMm<6&&f.rmsMm<1&&f.radiusMm>15&&f.radiusMm<30));assert(pivot.worst);
   for(const q of pivot.rows)for(const p of q.pairs){assert(Number.isFinite(p.before.loss)&&Number.isFinite(p.after.loss));}
   assert.deepEqual(pivot.worst.before.target,pivot.worst.after.target);
   for(const key of ['before','after']){const p=pivot.worst[key];fs.writeFileSync('c20-report/shoulder-pivot-'+key+'-'+name+'.png',Buffer.from(p.png,'base64'));delete p.png;}
   fs.writeFileSync('c20-report/shoulder-pivot-'+name+'.json',JSON.stringify(pivot,null,2));
   console.log('C20_SHOULDER_PIVOT '+JSON.stringify({name,fits:pivot.fits,worst:pivot.worst,rows:pivot.rows.map(q=>({name:q.name,pairs:q.pairs.map(p=>({side:p.side,before:p.before.outerMaxMm,after:p.after.outerMaxMm,worsened:p.worsened}))}))}));
   const tracked=await page.evaluate(()=>window.anatomyC20ShoulderPivotAudit(true));
   assert(tracked.followSocket);assert.equal(tracked.rows.length,pivot.rows.length);assert(tracked.worst);
   for(let i=0;i<tracked.rows.length;i++){const a=pivot.rows[i],b=tracked.rows[i];assert.equal(a.name,b.name);for(let j=0;j<a.pairs.length;j++){const x=a.pairs[j],y=b.pairs[j];assert.equal(x.side,y.side);assert.deepEqual(x.before,y.before);assert(Number.isFinite(y.after.loss));}}
   assert.deepEqual(tracked.worst.before.target,tracked.worst.after.target);
   for(const key of ['before','after']){const p=tracked.worst[key];fs.writeFileSync('c20-report/shoulder-tracked-'+key+'-'+name+'.png',Buffer.from(p.png,'base64'));delete p.png;}
   fs.writeFileSync('c20-report/shoulder-tracked-'+name+'.json',JSON.stringify(tracked,null,2));
   console.log('C20_TRACKED_PIVOT '+JSON.stringify({name,worst:tracked.worst,rows:tracked.rows.map((q,i)=>({name:q.name,pairs:q.pairs.map((p,j)=>({side:p.side,original:p.before.outerMaxMm,staticPivot:pivot.rows[i].pairs[j].after.outerMaxMm,trackedPivot:p.after.outerMaxMm,base:p.after.baseMaxMm,worsened:p.worsened}))}))}));
   const continuity=await page.evaluate(()=>window.anatomyC21Continuity());assert.equal(continuity.rows.length,8);
   for(const q of continuity.rows){assert(q.maxDirectionStep<2&&q.maxBasisStep<2&&q.maxACStep<3&&q.maxGHStep<3,JSON.stringify(q));if(q.mode==='abduction'||q.mode==='combined')assert(Math.abs(q.samples.at(-1).elevation-180)<.001);}
   fs.writeFileSync('c20-report/shoulder-continuity-'+name+'.json',JSON.stringify(continuity,null,2));console.log('C21_CONTINUITY '+JSON.stringify({name,...continuity,rows:continuity.rows.map(({samples,...q})=>q)}));
   const chain=await page.evaluate(()=>window.anatomyC21ShoulderAudit());
   assert.equal(chain.rows.length,15);assert(chain.worst);for(const q of chain.rows)for(const p of q.pairs){assert(Number.isFinite(p.after.loss));assert(p.acGap<.001&&p.ghGap<.001&&p.scGap<.001);assert(p.directionError<.01);if(q.name==='abduction-180')assert(Math.abs(p.elevation-180)<.001);}
   assert.deepEqual(chain.worst.before.target,chain.worst.after.target);
   for(const key of ['before','after']){const p=chain.worst[key];fs.writeFileSync('c20-report/shoulder-chain-'+key+'-'+name+'.png',Buffer.from(p.png,'base64'));delete p.png;}
   fs.writeFileSync('c20-report/shoulder-chain-'+name+'.json',JSON.stringify(chain,null,2));
   console.log('C21_SHOULDER_CHAIN '+JSON.stringify({name,worst:chain.worst,rows:chain.rows.map(q=>({name:q.name,posed:q.posed,pairs:q.pairs.map(p=>({side:p.side,before:p.before.outerMaxMm,after:p.after.outerMaxMm,acGap:p.acGap,ghGap:p.ghGap,scGap:p.scGap,directionError:p.directionError,elevation:p.elevation,angles:p.angles,worsened:p.worsened}))}))}));
   console.log('C20_SHOULDER_REGISTRATION '+JSON.stringify({name,...registration}));
   console.log('C20_CONTACT_MAP '+JSON.stringify({name,tested:audit.tested,penetrating:audit.penetrating,affectedMeshes:audit.affectedMeshes,maxMm:audit.maxMm,redPixels:red,worst:audit.rows.slice(0,10)}));
   await page.evaluate(async()=>{window.anatomyC20ContactAuditClear();await window.anatomyC20Capture({view:{mag:1,a:0}});});
   // Measure end-to-end UI input handling plus the next two animation callbacks,
   // not GPU time or device FPS. No absolute CI timing gate.
   async function trial(on){
    const visible=await page.evaluate(()=>window.anatomyCartilage().visible);
    if(visible!==on)await page.locator('#cartilageLayer').click();
    await page.locator('#joint').selectOption('12');
    await page.locator('#motion').selectOption('0');
    return page.evaluate(async()=>{
     const el=document.getElementById('bend'),old=el.value;
     const frames=[];const wait=()=>new Promise(r=>requestAnimationFrame(r));
     for(const a of [5,10,15,20,15,10,5,0]){
      const t=performance.now();el.value=String(a);el.dispatchEvent(new Event('input',{bubbles:true}));await wait();await wait();frames.push(performance.now()-t);
     }
     el.value=old;el.dispatchEvent(new Event('input',{bubbles:true}));
     const sorted=frames.slice().sort((a,b)=>a-b);
     return {samplesMs:frames,medianMs:(sorted[3]+sorted[4])/2,maxMs:sorted[7]};
    });
   }
   const disabled=await trial(false),enabled=await trial(true);
   await page.evaluate(()=>{window.anatomyC20Samples=[];window.anatomyC20Profile=true;});
   await trial(true);
   const profile=await page.evaluate(()=>{window.anatomyC20Profile=false;return window.anatomyC20Samples||[];});
   assert(profile.length>0,'missing opt-in articular profile');
   const options=await page.locator('#cartilageSelect option').evaluateAll(a=>a.map(o=>o.value));
   for(const filter of options){
    await page.locator('#cartilageSelect').selectOption(filter);
    assert.equal(await page.evaluate(()=>window.anatomyCartilage().filter),filter);
   }
   await page.locator('#cartilageSelect').selectOption('all');
   assert.equal(await page.evaluate(()=>window.anatomyCartilage().meshes),601);
   assert.deepEqual(errors,[]);
   results.push({browser:name,snapshot,disabled,enabled,profile,filters:options});
  }finally{await browser.close();}
 }
 fs.mkdirSync('c20-report',{recursive:true});fs.writeFileSync('c20-report/baseline.json',JSON.stringify({scope:'C17 main baseline only; excludes pending C18/C19; headless synthetic input-to-two-rAF timing, not physical iPhone FPS',results},null,2));console.log('C20_BASELINE '+JSON.stringify(results));
})().catch(e=>{console.error(e);process.exitCode=1;});
