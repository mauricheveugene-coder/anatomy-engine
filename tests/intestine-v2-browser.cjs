const {openGroup,clickControl,openPanel}=require('./panel-controls.cjs');
const {chromium,webkit}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 for(const [name,type] of Object.entries({chromium,webkit})){
  const browser=await type.launch(name==='chromium'?{args:['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{});try{
   const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true,serviceWorkers:'block',reducedMotion:'reduce'}),errors=[],requests=[],viscera=[];
   page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(/viscera-v163-\d+\.bin$/.test(r.url()))viscera.push(r.url());if(/intestine-v2-\d+\.bin$/.test(r.url()))requests.push(r.url());});
   // First verify the complete original V166 network independently of its facial replacement.
   await page.goto('http://127.0.0.1:8000/index.html?face=0',{waitUntil:'load',timeout:120000});
   await page.waitForFunction(()=>typeof window.anatomyOrgansV110==='function'&&typeof window.anatomyJointSpec==='function',{},{timeout:120000});
   const arms=()=>page.evaluate(()=>[0,6].map(k=>window.anatomyJointValue(k,1)));
   assert.deepEqual(await arms(),[34,34]);
   await page.locator('#poseSelect').selectOption('tpose');
   assert.deepEqual(await arms(),[77,77]);
   await clickControl(page,'resetView');
   assert.deepEqual(await arms(),[34,34]);
   const read=()=>page.evaluate(()=>window.anatomyOrgansV110().digestive);
   assert.equal((await read()).visible,false);assert.equal(requests.length,0);
   const list=await openGroup(page,'organ');await list.locator('input[value="small-intestine"]').check();
   await page.waitForFunction(()=>{const d=window.anatomyOrgansV110().digestive;return d.activeV2&&d.v2.loaded&&d.parts.find(p=>p.id==='small-intestine').triangles===74000&&d.drawCalls>0;},{},{timeout:120000});
   const s=await read();assert.equal(s.error,'');assert.equal(s.v2.triangles,130164);assert.equal(s.parts.length,4);assert.equal(requests.length,9);
   await list.locator('input[value="appendix"]').check();
   await page.waitForFunction(()=>window.anatomyOrgansV110().digestive.parts.some(p=>p.id==='appendix'&&p.triangles===1984),{},{timeout:60000});
   await list.locator('input[value="small-intestine"]').uncheck();
   await page.waitForFunction(()=>window.anatomyStructureSelection().organ.join(',')==='appendix');
   // Selecting the bowel alone must not fetch the abdominal HD pack.
   assert.equal(viscera.length,0);
   await clickControl(page,'organLayer');if(await page.locator('#organLayer').getAttribute('aria-pressed')!=='false')await clickControl(page,'organLayer');
   await page.waitForFunction(()=>!window.anatomyOrgansV110().digestive.visible&&window.anatomyOrgansV110().digestive.drawCalls===0,{},{timeout:60000});
   await clickControl(page,'organLayer');
   await page.waitForFunction(()=>{
    const d=window.anatomyOrgansV110();
    return d.v163?.loaded&&d.v163.residentBytes>0&&d.thorax.v161.loaded&&
     d.drawCalls===15&&d.thorax.drawCalls===7&&d.digestive.drawCalls===4;
   },null,{timeout:120000});
   const hd=await page.evaluate(()=>window.anatomyOrgansV110());
   assert.equal(hd.v163.triangles,541566);assert.equal(viscera.length,16);
   assert.equal(hd.error+hd.thorax.error+hd.digestive.error+hd.v163.error,'');
   assert.equal(hd.parts.find(p=>p.id==='liver').triangles,103000);
   assert.equal(hd.thorax.parts.find(p=>p.id==='diaphragm').triangles,117998);
   assert.equal(hd.parts.find(p=>p.id==='stomach').triangles+
    hd.digestive.parts.find(p=>p.id==='esophagus').triangles,117000);
   assert(hd.v165?.neutral,'V165 shader or neutral pose missing');
   assert.equal(hd.vascular.v166?.requests,0);
   const vessel=()=>page.evaluate(()=>window.anatomyOrgansV110().vascular);
   await openPanel(page,'assembly');
   await page.locator('#vascularLayer').click();
   await page.waitForFunction(()=>{
    const v=window.anatomyOrgansV110().vascular.v166;
    return v?.combined&&v.triangles===249274;
   },null,{timeout:120000});
   const network=await vessel();
   assert.equal(network.v166.requests,10);
   assert.equal(network.v166.uploads,6);
   assert.equal(network.error+network.v166.error,'');
   assert.equal(network.drawCalls,6);
   assert.equal(hd.nervous.v167?.requests,0);
   assert.equal(hd.nervous.v168?.requests,0);
   await clickControl(page,'nerveLayer');
   await page.waitForFunction(()=>window.anatomyOrgansV110().nervous.v167?.triangles===541248,null,{timeout:120000});
   await page.waitForFunction(()=>window.anatomyOrgansV110().nervous.v168?.triangles===343974,null,{timeout:120000});
   const nerves=await page.evaluate(()=>window.anatomyOrgansV110().nervous);
   assert.equal(nerves.v168.requests,12);
   assert.equal(nerves.v168.uploads,4);
   assert.equal(nerves.v168.error,'');
   assert.equal(nerves.v167.requests,18);
   assert.equal(nerves.v167.uploads,8);
   assert.equal(nerves.error+nerves.v167.error,'');
   // The optional joint integrator has its own tests. Use exact slider values
   // to check all four directions on the same loaded organ buffers.
   await page.evaluate(()=>{window.__bendHybrid=window.anatomyHybrid;window.anatomyHybrid=null;});
   try{
    await page.locator('#joint').selectOption('14');
    let revision=hd.v165.revision;
    for(const [axis,value,key] of [[0,25,'backward'],[1,15,'left'],[1,-15,'right'],[1,0,'backward'],[0,-15,'forward'],[0,0,'neutral']]){
     await page.locator('#motion').selectOption(String(axis));
     await page.locator('#bend').fill(String(value));
     await page.waitForFunction(([axis,value,revision])=>{
      const d=window.anatomyOrgansV110();
      return window.anatomyJointValue(14,axis)===value&&d.v165.revision>revision;
     },[axis,value,revision],{timeout:60000});
     const d=await page.evaluate(()=>window.anatomyOrgansV110());
     revision=d.v165.revision;
     assert(key==='neutral'?d.v165.neutral:d.v165.weights[key]>.08,JSON.stringify(d.v165));
     assert.equal(d.v163.uploads,hd.v163.uploads);
     assert.equal(d.thorax.v161.uploads,hd.thorax.v161.uploads);
     assert.equal(d.digestive.uploads,hd.digestive.uploads);
     assert.equal(d.nervous.v167.triangles,541248);
     assert.equal(d.nervous.v167.uploads,8);
     assert.equal(d.nervous.v168.uploads,4);
     assert.equal(d.nervous.v168.triangles,343974);
     assert.equal(d.nervous.v168.error,'');
     assert.equal(d.nervous.error+d.nervous.v167.error,'');
     assert.equal(d.vascular.v166.uploads,network.v166.uploads);
     assert.equal(d.vascular.v166.triangles,249274);
     assert.equal(d.vascular.error+d.vascular.v166.error,'');
     assert.equal(d.error+d.thorax.error+d.digestive.error,'');
    }
    await page.locator('#joint').selectOption('12');
    await page.locator('#motion').selectOption('2');
    for(const angle of [45,-45,0]){
     await page.locator('#bend').fill(String(angle));
     await page.waitForFunction(a=>window.anatomyJointValue(12,2)===a,angle,{timeout:60000});
     const n=await page.evaluate(()=>window.anatomyOrgansV110().nervous);
     assert.equal(n.v168.uploads,4);
     assert.equal(n.v168.triangles,343974);
     assert.equal(n.error+n.v168.error+n.v167.error,'');
    }
    console.log(name+': V168 A pose at startup and reset, skull rotation, 4 static brain meshes verified');
    console.log(name+': V165 forward, back, left, right and neutral with static meshes verified');
   }finally{
    await page.evaluate(()=>{window.anatomyHybrid=window.__bendHybrid;delete window.__bendHybrid;});
   }
   await clickControl(page,'organLayer');
   await page.waitForFunction(()=>window.anatomyOrgansV110().v163.residentBytes===0);
   console.log(name+': V163 complete organ layer, V161 and intestinal coexistence, release verified');
   await page.waitForFunction(()=>window.anatomyOrgansV110().vascular.v166?.triangles===286400,null,{timeout:60000});
   await clickControl(page,'nerveLayer');
   await page.waitForFunction(()=>window.anatomyOrgansV110().nervous.v167?.residentBytes===0);
   await page.waitForFunction(()=>window.anatomyOrgansV110().nervous.v168?.residentBytes===0);
   console.log(name+': V167 nerves, 4 bends, 8 static batches, vascular coexistence and release verified');
   const solo=await vessel();
   assert.equal(solo.parts.length,92);assert(solo.parts.every(p=>p.triangles>0));
   assert.equal(solo.v166.uploads,6);assert.equal(solo.drawCalls,6);
   await openPanel(page,'assembly');
   await page.locator('#vascularLayer').click();
   await page.waitForFunction(()=>window.anatomyOrgansV110().vascular.v166?.residentBytes===0);
   console.log(name+': V166 vascular mesh, 92 segments, V161 overlay, 4 bends, 6 static batches and release verified');
   assert.deepEqual(errors,[]);
   // New page, normal entry point with both regional networks enabled.
   await page.goto('http://127.0.0.1:8000/index.html',{waitUntil:'load',timeout:120000});
   await page.waitForFunction(()=>typeof window.anatomyOrgansV110==='function',null,{timeout:120000});
   const systems=()=>page.evaluate(()=>{const d=window.anatomyOrgansV110();return [d.vascular,d.lymph];});
   const [coldV,coldL]=await systems();
   assert.equal(coldV.v169.requests+coldL.v169.requests,0);assert.deepEqual(await arms(),[34,34]);
   await openPanel(page,'assembly');
   await page.locator('#vascularLayer').click();
   await openPanel(page,'assembly');
   await page.locator('#lymphLayer').click();
   await page.waitForFunction(()=>{
    const {lymph:l,vascular:v}=window.anatomyOrgansV110();
    return l.v169.triangles===214536&&v.v169.triangles===70672&&v.v166.triangles===267402;
   },null,{timeout:120000});
   const [v,l]=await systems();
   assert.equal(v.parts.length,96);assert.equal(l.parts.length,82);
   assert(v.parts.concat(l.parts).every(p=>p.triangles>0));
   assert.equal(v.v169.requests,3);assert.equal(l.v169.requests,7);
   assert.equal(v.v169.uploads,2);assert.equal(l.v169.uploads,6);
   await clickControl(page,'organLayer');
   await page.waitForFunction(()=>window.anatomyOrgansV110().vascular.v166.triangles===230276,null,{timeout:120000});
   await page.evaluate(()=>{window.__bendHybrid=window.anatomyHybrid;window.anatomyHybrid=null;});
   try{
    await page.locator('#joint').selectOption('12');
    await page.locator('#motion').selectOption('2');
    for(const angle of [45,-45,0]){
     await page.locator('#bend').fill(String(angle));
     await page.waitForFunction(a=>window.anatomyJointValue(12,2)===a,angle,{timeout:60000});
     const [a,b]=await systems();
     assert.equal(a.v169.uploads,2);assert.equal(b.v169.uploads,6);
     assert.equal(a.error+a.v169.error+b.error+b.v169.error,'');
    }
   }finally{
    await page.evaluate(()=>{window.anatomyHybrid=window.__bendHybrid;delete window.__bendHybrid;});
   }
   await clickControl(page,'organLayer');
   const veins=await openGroup(page,'vascular');
   await veins.locator('input[value="right-facial-vein"]').check();
   const lymph=await openGroup(page,'lymph');
   await lymph.locator('input[value="left-submandibular"]').check();
   await page.waitForFunction(()=>{
    const {lymph:l,vascular:v}=window.anatomyOrgansV110();
    return v.v166.triangles===0&&v.drawCalls===1&&l.drawCalls===1;
   },null,{timeout:60000});
   for(const id of ['lymphLayer','vascularLayer']){
    await openPanel(page,'assembly');await page.locator('#'+id).click();
   }
   await page.waitForFunction(()=>{
    const {lymph:l,vascular:v}=window.anatomyOrgansV110();
    return l.v169.residentBytes+v.v169.residentBytes+v.v166.residentBytes===0;
   });
   assert.deepEqual(errors,[]);
   console.log(name+': V169 A pose, 96 blood and 82 lymph filters, heart coexistence, head turn and release verified');
   console.log(name+': intestine V2 actual organ filters, lazy loading, hide verified');
  }finally{await browser.close();}
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
