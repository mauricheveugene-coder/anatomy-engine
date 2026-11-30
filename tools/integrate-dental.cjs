const fs=require('node:fs'),assert=require('node:assert/strict');
function edit(path,changes){let s=fs.readFileSync(path,'utf8');for(const [a,b] of changes){assert(s.includes(a),'Missing '+path+': '+a);s=s.replace(a,b);}fs.writeFileSync(path,s);}
edit('engine.js',[
 ['function applyPose(){labrumDirty=true;','function applyPose(){dentalDirty=true;labrumDirty=true;'],
 ['function muscle(name,id1,p1,id2,p2,r1,r2){','const dental=AnatomyDental.create(anatomyDentalData,anchor),dentalBuffer=gl.createBuffer();let dentalDirty=true,dentalCount=0;\nwindow.anatomyDental=()=>({visible:showSkeleton,count:dental.teeth.length,fields:dental.fields.length,vertices:dentalCount,teeth:dental.teeth.map(t=>({id:t.id,parent:t.parent,center:AnatomyDental.transform(t.frame,t.center)}))});\nfunction drawDental(){gl.bindBuffer(gl.ARRAY_BUFFER,dentalBuffer);if(dentalDirty){const v=AnatomyDental.vertices(dental);gl.bufferData(gl.ARRAY_BUFFER,v,gl.DYNAMIC_DRAW);dentalCount=v.length/6;dentalDirty=false;}bindOffset(0);gl.uniform3f(tint,.94,.91,.83);gl.drawArrays(gl.TRIANGLES,0,dentalCount);gl.bindBuffer(gl.ARRAY_BUFFER,buf);bindOffset(0);}\nfunction muscle(name,id1,p1,id2,p2,r1,r2){'],
 ['if(showCartilage)drawCartilage();','if(showSkeleton)drawDental();if(showCartilage)drawCartilage();'],
 ['const baseSdfCount=shoulderFields.length','shoulderFields.push(...dental.fields);\nconst baseSdfCount=shoulderFields.length'],
 ["count+'/'+bones.length","count+'/'+(bones.length+dental.teeth.length)"],
 ['size===bones.length,fetches:','size===bones.length+dental.teeth.length,fetches:']
]);
edit('index.html',[
 ['Anatomy Engine 2.3.5','Anatomy Engine 2.3.6'],
 ['2.3.5 · Short coccyx','2.3.6 · H2'],
 ['<script src="./engine.js"></script>','<script src="./dental-data.js"></script><script src="./dental-engine.js"></script><script src="./engine.js"></script>'],
 ['<small id="hybridStatus"','<p><small>28 permanent teeth: BodyParts3D, CC BY 4.0. <a href="./ATTRIBUTION-dental.txt">Source, license and modifications</a>. Wisdom teeth are not included.</small></p><small id="hybridStatus"']
]);
edit('sw.js',[
 ['anatomy-2.3.5-short-coccyx','anatomy-2.3.6-h2'],
 ["'./engine.js'","'./dental-data.js','./dental-engine.js','./ATTRIBUTION-dental.txt','./engine.js'"]
]);
edit('tests/browser-smoke.cjs',[
 ['2\\.3\\.5 · Short coccyx','2\\.3\\.6 · H2'],
 ['new Set(d.fieldIds).size===206','new Set(d.fieldIds).size===234'],
 ['d.resolutions.filter(([id])=>id>=200)','d.resolutions.filter(([id])=>id>=200&&id<206)'],
 ['d.resolutions.filter(([id])=>id>=200)','d.resolutions.filter(([id])=>id>=200&&id<206)'],
 ['assert(initial.joints.length>=12);','assert(initial.joints.length>=12);await page.waitForFunction(()=>window.anatomyDental().vertices>0);const dental=await page.evaluate(()=>window.anatomyDental());assert.equal(dental.count,28);assert.equal(dental.fields,28);assert.equal(dental.teeth.filter(t=>t.parent===102).length,14);await page.locator("#joint").selectOption("13");await page.locator("#bend").fill("25");await page.waitForFunction(()=>window.anatomyJointSpec()[13].m[0].value>24);await page.waitForFunction(before=>{const a=window.anatomyDental().teeth;return a.filter(t=>t.parent===102).every(t=>Math.hypot(...t.center.map((v,k)=>v-before.find(b=>b.id===t.id).center[k]))>1);},dental.teeth);const opened=await page.evaluate(()=>window.anatomyDental().teeth);assert(opened.filter(t=>t.parent!==102).every(t=>Math.hypot(...t.center.map((v,k)=>v-dental.teeth.find(b=>b.id===t.id).center[k]))<.01));await page.locator("#bend").fill("0");await page.waitForFunction(()=>window.anatomyJointSpec()[13].m[0].value===0);']
]);
console.log('H2 runtime integrated, teeth and SDF share native rigid jaw frames');
