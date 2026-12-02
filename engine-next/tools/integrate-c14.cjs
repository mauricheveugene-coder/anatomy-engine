const fs=require('node:fs'),assert=require('node:assert/strict');
function edit(path,changes){let s=fs.readFileSync(path,'utf8');for(const [a,b] of changes){assert(s.includes(a),'Missing '+path+': '+a);s=s.replace(a,b);}fs.writeFileSync(path,s);}
const data=JSON.parse(fs.readFileSync('articular-c14-data.json','utf8'));assert.equal(data.meshes.length,216);assert.equal(data.omitted.length,0);assert.equal(data.rejected.length,0);assert.equal(new Set(data.meshes.map(m=>m.id)).size,216);
edit('engine.js',[
 ["'./articular-c13-data.json'","'./articular-c13-data.json','./articular-c14-data.json'"],
 ["then(([a,b,c])=>{if(a.meshes.length!==20||b.meshes.length!==28||c.meshes.length!==268)","then(([a,b,c,d])=>{if(a.meshes.length!==20||b.meshes.length!==28||c.meshes.length!==268||d.meshes.length!==216)"],
 ["...a.meshes,...b.meshes,...c.meshes","...a.meshes,...b.meshes,...c.meshes,...d.meshes"]
]);
edit('index.html',[
 ['2.3.6 · H2','2.3.7 · C14'],
 ['<option value="tmt">Предплюсне-плюсневые</option>','<option value="tmt">Предплюсне-плюсневые</option><option value="facet">Фасеточные суставы</option><option value="costovertebral-head">Рёберно-позвоночные</option><option value="costotransverse">Рёберно-поперечные</option>'],
 ['<small id="hybridStatus"','<p><small>Spinal and rib cartilage: experimental shells derived from BodyParts3D, CC BY 4.0. <a href="./ATTRIBUTION-C14.txt">Source and modifications</a>.</small></p><small id="hybridStatus"']
]);
edit('sw.js',[['anatomy-2.3.6-h2','anatomy-2.3.7-c14']]);
edit('tests/browser-smoke.cjs',[
 ['2\\.3\\.6 · H2','2\\.3\\.7 · C14'],
 ['articularMeshes===316','articularMeshes===532'],
 ['meshes===361','meshes===577'],
 ['contacts.length===316','contacts.length===532'],
 ["await page.locator('#cartilageSelect').selectOption('knee');",`for(const [joint,count] of [['facet',96],['costovertebral-head',80],['costotransverse',40]]){await page.locator('#cartilageSelect').selectOption(joint);await page.waitForFunction(([j,n])=>{const x=window.anatomyCartilage().contacts.filter(x=>x.id.includes(':'+j+':'));return x.length===n&&x.every(t=>t.complete&&Number.isFinite(t.residualMm));},[joint,count],{timeout:60000});}
   await page.locator('#cartilageSelect').selectOption('facet');await page.locator('#joint').selectOption('12');await page.locator('#bend').fill('15');await page.waitForFunction(()=>window.anatomyJointSpec()[12].m[0].value===15);await page.waitForFunction(()=>window.anatomyCartilage().contacts.filter(x=>x.id.includes(':facet:')).every(x=>x.complete&&Number.isFinite(x.residualMm)),{},{timeout:60000});console.log('C14_MOVEMENT '+JSON.stringify(await page.evaluate(()=>{const t=window.anatomyCartilage().contacts.filter(x=>x.id.includes(':facet:'));return {count:t.length,maxResidualMm:Math.max(...t.map(x=>x.residualMm))};})));await page.locator('#bend').fill('0');await page.waitForFunction(()=>window.anatomyJointSpec()[12].m[0].value===0);await page.locator('#cartilageSelect').selectOption('knee');`]
]);
console.log('C14 integrated: 532 articular shells, 577 total cartilage meshes');
