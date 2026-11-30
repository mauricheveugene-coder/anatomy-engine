const fs=require('node:fs'),assert=require('node:assert/strict');
function edit(path,changes){let s=fs.readFileSync(path,'utf8');for(const [a,b] of changes){assert(s.includes(a),'Missing '+path+': '+a);s=s.replace(a,b);}fs.writeFileSync(path,s);}
const data=require('../articular-c15-data.json'),disc=require('../pubic-disc.json');assert.equal(data.meshes.length,6);assert.equal(data.omitted.length+data.rejected.length,0);assert(disc.mesh.restVolume>0);
edit('engine.js',[
 ['function applyPose(){dentalDirty=true;','function applyPose(){pubicDirty=true;dentalDirty=true;'],
 ['const articularMeshes=[];','const articularMeshes=[];let pubic=null,pubicDirty=true,pubicCount=0;const pubicBuffer=gl.createBuffer();window.anatomyPubicDisc=()=>({loaded:!!pubic,vertices:pubicCount,ratio:pubic?.ratio,residualMm:pubic?.residualMm,complete:pubic?.complete,center:pubic?.center});'],
 ["'./articular-c14-data.json'","'./articular-c14-data.json','./articular-c15-data.json','./pubic-disc.json'"],
 ["then(([a,b,c,d])=>{if(a.meshes.length!==20||b.meshes.length!==28||c.meshes.length!==268||d.meshes.length!==216)","then(([a,b,c,d,e,f])=>{if(a.meshes.length!==20||b.meshes.length!==28||c.meshes.length!==268||d.meshes.length!==216||e.meshes.length!==6||!f.mesh)"],
 ['...a.meshes,...b.meshes,...c.meshes,...d.meshes','...a.meshes,...b.meshes,...c.meshes,...d.meshes,...e.meshes'],
 ['articularMeshes.push(...built);cartilageDirty=true;','pubic=AnatomyPubicDisc.create(f.mesh,articularFrames);pubicDirty=true;articularMeshes.push(...built);cartilageDirty=true;'],
 ['meshes:cartilageMeshes.length+articularMeshes.length+discs.length+menisci.length+labra.length','meshes:cartilageMeshes.length+articularMeshes.length+discs.length+menisci.length+labra.length+(pubic?1:0)'],
 ['vertices:cartilageCount+articularCount+discCount+meniscusCount+labrumCount','vertices:cartilageCount+articularCount+discCount+meniscusCount+labrumCount+pubicCount'],
 [" if(discs.length&&(cartilageFilter==='all'||cartilageFilter==='disc'))",` if(pubic&&(cartilageFilter==='all'||cartilageFilter==='pubic-symphysis')){gl.bindBuffer(gl.ARRAY_BUFFER,pubicBuffer);if(pubicDirty){prepareSdfContact();const fields=new Map(shoulderFields.filter(f=>f.id===0||f.id===101).map(f=>[f.id,f]));const v=AnatomyPubicDisc.vertices(pubic,(id,p)=>{const f=fields.get(id);if(!f)return null;if(!sdfContainsWorld(f,...p))return 100;const q=p.map((x,k)=>x-f.contactOrigin[k]);return sdfSample(f,...f.contactAxes.map(a=>a.reduce((v,x,k)=>v+x*q[k],0)));});gl.bufferData(gl.ARRAY_BUFFER,v,gl.DYNAMIC_DRAW);pubicCount=v.length/6;pubicDirty=false;}bindOffset(0);gl.uniform3f(tint,.25,.68,.82);gl.drawArrays(gl.TRIANGLES,0,pubicCount);}
 if(discs.length&&(cartilageFilter==='all'||cartilageFilter==='disc'))`]
]);
edit('index.html',[
 ['2.3.7 · C14','2.3.8 · C15'],
 ['<option value="costotransverse">Рёберно-поперечные</option>','<option value="costotransverse">Рёберно-поперечные</option><option value="sacroiliac">Крестцово-подвздошные</option><option value="pubic-symphysis">Лобковый симфиз</option>'],
 ['<script src="./engine.js"></script>','<script src="./pubic-disc-engine.js"></script><script src="./engine.js"></script>'],
 ['<small id="hybridStatus"','<p><small>Pelvic cartilage and pubic disc: experimental geometry derived from BodyParts3D, CC BY 4.0. <a href="./ATTRIBUTION-C15.txt">Source and modifications</a>.</small></p><small id="hybridStatus"']
]);
edit('sw.js',[['anatomy-2.3.7-c14','anatomy-2.3.8-c15'],["'./engine.js'","'./pubic-disc-engine.js','./engine.js'"]]);
edit('tests/browser-smoke.cjs',[
 ['2\\.3\\.7 · C14','2\\.3\\.8 · C15'],
 ['articularMeshes===532','articularMeshes===538'],
 ['meshes===577','meshes===584'],
 ['contacts.length===532','contacts.length===538'],
 ["await page.locator('#cartilageSelect').selectOption('knee');",`for(const [joint,count] of [['sacroiliac',4],['pubic-symphysis',2]]){await page.locator('#cartilageSelect').selectOption(joint);await page.waitForFunction(([j,n])=>{const x=window.anatomyCartilage().contacts.filter(x=>x.id.includes(':'+j+':'));return x.length===n&&x.every(t=>t.complete&&Number.isFinite(t.residualMm));},[joint,count],{timeout:60000});}
   await page.waitForFunction(()=>window.anatomyPubicDisc().complete&&window.anatomyPubicDisc().vertices>0);const pelvisBefore=await page.evaluate(()=>window.anatomyPubicDisc());const pelvicJoint=await page.evaluate(()=>window.anatomyJointSpec().findIndex(j=>j.name==='Таз'));assert(pelvicJoint>=0);await page.locator('#joint').selectOption(String(pelvicJoint));await page.locator('#bend').fill('15');await page.waitForFunction(before=>{const d=window.anatomyPubicDisc();return d.complete&&Math.hypot(...d.center.map((v,k)=>v-before[k]))>1;},pelvisBefore.center);const pelvicAfter=await page.evaluate(()=>window.anatomyPubicDisc());assert(Math.abs(pelvicAfter.ratio-1)<.02&&pelvicAfter.residualMm<=.3,JSON.stringify(pelvicAfter));console.log('C15_MOVEMENT '+JSON.stringify(pelvicAfter));await page.locator('#bend').fill('0');await page.locator('#cartilageSelect').selectOption('knee');`]
]);
