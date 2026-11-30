// Integrate verified B2 assets in a dedicated checkout. Never use on main directly.
const fs=require('node:fs'),assert=require('node:assert/strict');
const stage='b2-stage/';
const report=JSON.parse(fs.readFileSync(stage+'joint-thickness-report.json','utf8'));
assert(report.accepted>0&&report.best&&!report.best.sacrum_collision&&!report.best.coccyx_collision);
const mesh=JSON.parse(fs.readFileSync(stage+'fitted-joint.json','utf8'));
assert.equal(mesh.license,'CC BY-SA 4.0');assert.equal(mesh.units,'mm');
assert.equal(mesh.vertices.length,96);assert.equal(mesh.faces.length,188);
for(const v of mesh.vertices)assert(v.length===3&&v.every(Number.isFinite));
for(const f of mesh.faces)assert(f.length===3&&f.every(i=>Number.isInteger(i)&&i>=0&&i<mesh.vertices.length));
const packed=JSON.parse(fs.readFileSync(stage+'packed-verification.json','utf8'));
assert(!packed.bone_sacrum_collision&&packed.sdf_max_surface_error_mm<.3);
for(const file of ['skeleton-data.js','sdf-regions/sacral.json','sdf-regions/manifest.json'])fs.copyFileSync(stage+file,file);
fs.copyFileSync(stage+'ATTRIBUTION.txt','ATTRIBUTION-B2.txt');
fs.appendFileSync('ATTRIBUTION-B2.txt','\nThe derived coccyx (bone 199 in skeleton-data.js), its distance field (row 199 in sdf-regions/sacral.json), and the sacrococcygeal mesh in coccyx-joint.js are distributed under CC BY-SA 4.0. Other preexisting assets retain their existing licenses. Source and modification notices above.\n');
fs.writeFileSync('coccyx-joint.js',`// Derived mesh: Z-Anatomy / BodyParts3D; CC BY-SA 4.0. See ATTRIBUTION-B2.txt.
const AnatomyCoccyxJoint=Object.freeze({
 mesh:${JSON.stringify(mesh)},
 create(anchor){return {a:this.mesh.vertices.map(p=>anchor(195,p.slice())),b:this.mesh.vertices.map(p=>anchor(199,p.slice())),tri:this.mesh.faces,delta:0};},
 vertices(m){const out=new Float32Array(m.tri.length*18);let o=0;m.delta=0;for(let i=0;i<m.a.length;i++)m.delta=Math.max(m.delta,Math.hypot(...m.a[i].now.map((x,k)=>x-m.b[i].now[k])));for(const tri of m.tri){const [a,b,c]=tri.map(i=>m.a[i].now),u=b.map((x,k)=>x-a[k]),v=c.map((x,k)=>x-a[k]),n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...n)||1;for(const p of [a,b,c]){out.set([...p,...n.map(x=>x/l)],o);o+=6;}}return out;}
});
if(typeof module!=='undefined')module.exports=AnatomyCoccyxJoint;
`);
function change(file,changes){let s=fs.readFileSync(file,'utf8');for(const [a,b] of changes){assert(s.includes(a),'Missing expected marker in '+file+': '+a);s=s.replace(a,b);}fs.writeFileSync(file,s);}
change('engine.js',[
 ['function applyPose(){labrumDirty=true;','function applyPose(){coccyxJointDirty=true;labrumDirty=true;'],
 ['let discDirty=true,discCount=0,','let coccyxJointDirty=true,coccyxJointCount=0;const coccyxJoint=AnatomyCoccyxJoint.create(anchor),coccyxJointBuffer=gl.createBuffer();window.anatomyCoccyxJoint=()=>({triangles:coccyxJoint.tri.length,vertices:coccyxJointCount,anchorDeltaMm:coccyxJoint.delta});\nlet discDirty=true,discCount=0,'],
 ['meshes:cartilageMeshes.length+articularMeshes.length+discs.length+menisci.length+labra.length','meshes:cartilageMeshes.length+articularMeshes.length+discs.length+menisci.length+labra.length+1'],
 ['vertices:cartilageCount+articularCount+discCount+meniscusCount+labrumCount','vertices:cartilageCount+articularCount+discCount+meniscusCount+labrumCount+coccyxJointCount'],
 ['function drawCartilage(){','function drawCartilage(){if(cartilageFilter==="all"||cartilageFilter==="sacrococcygeal"){gl.bindBuffer(gl.ARRAY_BUFFER,coccyxJointBuffer);if(coccyxJointDirty){const data=AnatomyCoccyxJoint.vertices(coccyxJoint);gl.bufferData(gl.ARRAY_BUFFER,data,gl.DYNAMIC_DRAW);coccyxJointCount=data.length/6;coccyxJointDirty=false;}bindOffset(0);gl.uniform3f(tint,.25,.68,.82);gl.drawArrays(gl.TRIANGLES,0,coccyxJointCount);}'],
 ["if(articularMeshes.length&&cartilageFilter!=='costal'","if(articularMeshes.length&&cartilageFilter!=='sacrococcygeal'&&cartilageFilter!=='costal'"]
]);
change('index.html',[
 ['Anatomy Engine 2.3.3','Anatomy Engine 2.3.4'],
 ['2.3.3 · C13','2.3.4 · B2'],
 ['<option value="disc">Диски</option>','<option value="disc">Диски</option><option value="sacrococcygeal">Крестцово-копчиковый</option>'],
 ['<script src="./engine.js"></script>','<script src="./coccyx-joint.js"></script><script src="./engine.js"></script>'],
 ['199 исходных + 7 реконструкций','199 исходных + 6 реконструкций + копчик Z-Anatomy'],
 ['7 собственных приближённых параметрических реконструкций','6 собственных приближённых реконструкций слуховых косточек и адаптированный копчик Z-Anatomy'],
 ['Копчик и 6 слуховых косточек — приближённые реконструкции, не проверенные по КТ.','Шесть слуховых косточек — приближённые реконструкции. Копчик и крестцово-копчиковый хрящ адаптированы из Z-Anatomy; анатомически клинически не валидированы.'],
 ['Копчик требует проверки регистрации с крестцом.','Копчик проверен на пересечения в исходной позе. <a href="./ATTRIBUTION-B2.txt">Z-Anatomy / BodyParts3D — CC BY-SA 4.0, авторство и изменения</a>.']
]);
change('sw.js',[['anatomy-2.3.3-c13','anatomy-2.3.4-b2'],["'./engine.js'","'./coccyx-joint.js','./ATTRIBUTION-B2.txt','./engine.js'"]]);
change('tests/browser-smoke.cjs',[
 ['2\\.3\\.3 · C13','2\\.3\\.4 · B2'],
 ['window.anatomyCartilage().meshes===361','window.anatomyCartilage().meshes===362'],
 ["await page.locator('#cartilageSelect').selectOption('labrum');","await page.locator('#cartilageSelect').selectOption('sacrococcygeal');await page.waitForFunction(()=>window.anatomyCoccyxJoint().vertices===564);assert.equal(await page.evaluate(()=>window.anatomyCoccyxJoint().triangles),188);assert(await page.evaluate(()=>window.anatomyCoccyxJoint().anchorDeltaMm<.001));await page.locator('#cartilageSelect').selectOption('labrum');"]
]);
change('tools/audit-coccyx.cjs',[['assert.equal(b.ts.length,1856)','assert.equal(b.ts.length,1166)']]);
console.log('B2 release candidate integrated: bone, SDF, cartilage, attribution, cache and regression tests.');
