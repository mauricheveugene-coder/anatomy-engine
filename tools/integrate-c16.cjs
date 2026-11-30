const fs=require('node:fs'),assert=require('node:assert/strict');
function edit(path,changes){let s=fs.readFileSync(path,'utf8');for(const [a,b] of changes){assert(s.includes(a),'Missing '+path+': '+a);s=s.replace(a,b);}fs.writeFileSync(path,s);}
const a=require('../articular-c16-data.json'),b=require('../c16-joint-discs.json'),c=require('../tmj-disc-elastic.json');assert.equal(a.meshes.length,8);assert.equal(b.meshes.length,4);assert.equal(c.meshes.length,2);assert(c.meshes.every(m=>!m.summary.failed.length));
// A subsequent PR commit may already contain the tested integration.
if(fs.readFileSync('engine.js','utf8').includes('window.anatomyC16Discs=')&&fs.readFileSync('index.html','utf8').includes('2.3.9 · C16')){
 for(const file of ['articular-c16-data.json','c16-joint-discs.json','tmj-disc-elastic.json','c16-disc-engine.js'])assert(fs.existsSync(file),file);
 console.log('C16 integration already applied; verify existing build');process.exit(0);
}
edit('engine.js',[
 ['function applyPose(){pubicDirty=true;','function applyPose(){c16Dirty=true;pubicDirty=true;'],
 ['const articularMeshes=[];','const articularMeshes=[];let c16Discs=[],c16Dirty=true,c16Count=0;const c16Buffer=gl.createBuffer();window.anatomyC16Discs=()=>({vertices:c16Count,meshes:c16Discs.map(s=>({id:s.mesh.id,joint:s.mesh.joint,ratio:s.ratio,residualMm:s.residualMm,complete:s.complete}))});'],
 ["'./pubic-disc.json'","'./pubic-disc.json','./articular-c16-data.json','./c16-joint-discs.json','./tmj-disc-elastic.json'"],
 ['then(([a,b,c,d,e,f])=>{if(a.meshes.length!==20||b.meshes.length!==28||c.meshes.length!==268||d.meshes.length!==216||e.meshes.length!==6||!f.mesh)','then(([a,b,c,d,e,f,g,h,i])=>{if(a.meshes.length!==20||b.meshes.length!==28||c.meshes.length!==268||d.meshes.length!==216||e.meshes.length!==6||!f.mesh||g.meshes.length!==8||h.meshes.length!==4)'],
 ['...a.meshes,...b.meshes,...c.meshes,...d.meshes,...e.meshes','...a.meshes,...b.meshes,...c.meshes,...d.meshes,...e.meshes,...g.meshes'],
 ['pubic=AnatomyPubicDisc.create(f.mesh,articularFrames);','c16Discs=AnatomyC16Discs.create(h,i,articularFrames);c16Dirty=true;pubic=AnatomyPubicDisc.create(f.mesh,articularFrames);'],
 ['+(pubic?1:0),labrumMeshes','+(pubic?1:0)+c16Discs.length,labrumMeshes'],
 ['+labrumCount+pubicCount,error','+labrumCount+pubicCount+c16Count,error'],
 ['cartilageSelect.value;articularFilterDirty=true;','cartilageSelect.value;c16Dirty=true;articularFilterDirty=true;'],
 ['muscleDirty=true;labrumDirty=true;meniscusDirty=true;collisionVisualDirty=true;updateSdfStatus();','c16Dirty=true;muscleDirty=true;labrumDirty=true;meniscusDirty=true;collisionVisualDirty=true;updateSdfStatus();'],
 [" if(pubic&&(cartilageFilter==='all'||cartilageFilter==='pubic-symphysis'))",` if(c16Discs.length&&(cartilageFilter==='all'||cartilageFilter==='temporomandibular'||cartilageFilter==='sternoclavicular')){gl.bindBuffer(gl.ARRAY_BUFFER,c16Buffer);if(c16Dirty){prepareSdfContact();const fields=new Map(shoulderFields.map(f=>[f.id,f]));const sample=(id,p)=>{const f=fields.get(id);if(!f)return null;if(!sdfContainsWorld(f,...p))return 100;const q=p.map((x,k)=>x-f.contactOrigin[k]);return sdfSample(f,...f.contactAxes.map(a=>a.reduce((v,x,k)=>v+x*q[k],0)));};const parts=c16Discs.filter(s=>cartilageFilter==='all'||s.mesh.joint===cartilageFilter).map(s=>AnatomyC16Discs.vertices(s,joints[13].m[0].value,sample)),data=new Float32Array(parts.reduce((n,a)=>n+a.length,0));let offset=0;for(const a of parts){data.set(a,offset);offset+=a.length;}gl.bufferData(gl.ARRAY_BUFFER,data,gl.DYNAMIC_DRAW);c16Count=data.length/6;c16Dirty=false;}bindOffset(0);gl.uniform3f(tint,.25,.68,.82);gl.drawArrays(gl.TRIANGLES,0,c16Count);}
 if(pubic&&(cartilageFilter==='all'||cartilageFilter==='pubic-symphysis'))`]
]);
edit('index.html',[
 ['2.3.8 · C15','2.3.9 · C16'],
 ['<option value="pubic-symphysis">Лобковый симфиз</option>','<option value="pubic-symphysis">Лобковый симфиз</option><option value="temporomandibular">Височно-нижнечелюстные</option><option value="sternoclavicular">Грудино-ключичные</option>'],
 ['<script src="./engine.js"></script>','<script src="./c16-disc-engine.js"></script><script src="./engine.js"></script>'],
 ['<small id="hybridStatus"','<p><small>C16 joint cartilage and discs: experimental derived geometry, BodyParts3D CC BY 4.0. <a href="./ATTRIBUTION-C16.txt">Source and modifications</a>.</small></p><small id="hybridStatus"']
]);
edit('sw.js',[['anatomy-2.3.8-c15','anatomy-2.3.9-c16'],["'./engine.js'","'./c16-disc-engine.js','./engine.js'"]]);
edit('tests/browser-smoke.cjs',[
 ['2\\.3\\.8 · C15','2\\.3\\.9 · C16'],
 ['articularMeshes===538','articularMeshes===546'],
 ['meshes===584','meshes===596'],
 ['contacts.length===538','contacts.length===546'],
 ["await page.locator('#cartilageSelect').selectOption('knee');",`await page.locator('#cartilageSelect').selectOption('temporomandibular');await page.locator('#joint').selectOption('13');for(const deg of [0,5,10,15,20,25,30,0]){await page.locator('#bend').fill(String(deg));await page.waitForFunction(a=>window.anatomyJaw().angle===a,deg);await page.waitForFunction(()=>window.anatomyC16Discs().meshes.filter(s=>s.joint==='temporomandibular').every(s=>s.complete&&Number.isFinite(s.residualMm)));const d=await page.evaluate(()=>window.anatomyC16Discs().meshes.filter(s=>s.joint==='temporomandibular'));assert.equal(d.length,2);assert(d.every(s=>s.residualMm<=.3&&Math.abs(s.ratio-1)<=.02),JSON.stringify({deg,d}));console.log('C16_TMJ_BROWSER '+JSON.stringify({deg,d}));}await page.locator('#cartilageSelect').selectOption('sternoclavicular');await page.waitForFunction(()=>window.anatomyC16Discs().meshes.filter(s=>s.joint==='sternoclavicular').every(s=>s.complete&&Number.isFinite(s.residualMm)));const sc=await page.evaluate(()=>window.anatomyC16Discs().meshes.filter(s=>s.joint==='sternoclavicular'));assert.equal(sc.length,2);assert(sc.every(s=>s.residualMm<=.3&&Math.abs(s.ratio-1)<=.02),JSON.stringify(sc));console.log('C16_SC_REST '+JSON.stringify(sc));await page.locator('#cartilageSelect').selectOption('knee');`]
]);
