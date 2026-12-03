const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');const A=require('../abdominal-v50.js');const R=vm.runInNewContext(fs.readFileSync(require.resolve('../renderer.js'),'utf8')+';AnatomyRenderer');
const p=A.hepaticPreview(),l=A.solid('liver');assert.deepEqual(p[0].mesh.vertices,l.vertices);assert.deepEqual(p[0].mesh.tri,l.tri);assert.equal(l.vertices.length,17138);assert.equal(l.tri.length/3,34272);assert.deepEqual(p.map(x=>x.id),['liver','falciform','round-ligament','gallbladder','cystic-duct-stump']);for(const x of p){assert(x.mesh.vertices.flat().every(Number.isFinite));assert(x.mesh.tri.every(i=>i>=0&&i<x.mesh.vertices.length));assert(R.hepaticMaterialProfile(x.id)[0]>0);}assert.equal(R.hepaticMaterialProfile('heart')[0],0);console.log('PASS exact V152 geometry, 5 hepatic material profiles, other organs excluded');
const frame=[{now:[10,20,30]},{now:[10,21,30]},{now:[8,20,30]},{now:[10,20,33]}],mapped=R.hepaticLocalFrame(frame);
assert(mapped);const point=[4,24,45],delta=point.map((x,i)=>x-mapped.origin[i]);const local=[0,1,2].map(k=>delta.reduce((s,x,i)=>s+x*mapped.basis[k*3+i],0));assert.deepEqual(local,[4,3,5]);assert.equal(R.hepaticLocalFrame(frame.slice(0,3)),null);assert.equal(R.hepaticLocalFrame(frame.map(x=>({now:[0,0,0]}))),null);
console.log('PASS translated, rotated, nonuniform frame inverse; singular frame rejected');
// Material frame isolation: renderer must clear the enable and hepatic state even after a draw exception.
const calls=[],gl={VERTEX_SHADER:1,FRAGMENT_SHADER:2,COMPILE_STATUS:3,LINK_STATUS:4,createShader:t=>({t}),shaderSource(){},compileShader(){},getShaderParameter(){return true},createProgram:()=>({}),attachShader(){},linkProgram(){},getProgramParameter(){return true},useProgram(){},getUniformLocation:(p,n)=>n,uniform3fv:(n,v)=>calls.push([n,Array.from(v)]),uniform1f:(n,v)=>calls.push([n,v]),uniformMatrix3fv:(n,t,v)=>calls.push([n,Array.from(v)])};R.createProgram(gl);assert.throws(()=>R.drawOrganSurface(gl,'liver',()=>{throw Error('fixture');},frame),/fixture/);assert.equal(calls.findLast(x=>x[0]==='hepaticEnabled')[1],0);assert(calls.findLast(x=>x[0]==='organHepatic')[1].every(x=>x===0));console.log('PASS material uniform cleanup after failed draw');
const prior=A.hepaticPreview(true);for(let i=0;i<p.length;i++){assert.deepEqual(p[i].mesh.tri,prior[i].mesh.tri);assert.equal(p[i].mesh.vertices.length,prior[i].mesh.vertices.length);assert(p[i].mesh.vertices.flat().every(Number.isFinite));if(!['gallbladder','falciform'].includes(p[i].id))assert.deepEqual(p[i].mesh.vertices,prior[i].mesh.vertices);else assert.notDeepEqual(p[i].mesh.vertices,prior[i].mesh.vertices);}
for(const id of ['gallbladder','falciform']){const i=p.findIndex(x=>x.id===id),v=p[i].mesh.vertices,q=prior[i].mesh.vertices,ring=id==='gallbladder'?24:8;assert.deepEqual(v.slice(0,ring),q.slice(0,ring));assert.deepEqual(v.slice(-ring-2,-2),q.slice(-ring-2,-2));if(id==='gallbladder')assert.deepEqual(v.slice(-2),q.slice(-2));const max=Math.max(...v.map((x,k)=>Math.hypot(...x.map((y,d)=>y-q[k][d]))));assert(max>0&&max<4.0);const seen=new Map();for(let j=0;j<p[i].mesh.tri.length;j+=3){const t=Array.from(p[i].mesh.tri.slice(j,j+3));assert.equal(new Set(t).size,3);for(let k=0;k<3;k++){const a=t[k],b=t[(k+1)%3],key=Math.min(a,b)+':'+Math.max(a,b);seen.set(key,(seen.get(key)||0)+1);}}assert([...seen.values()].every(n=>n===2));console.log(id,'max displacement mm',max);}
console.log('PASS unchanged main organ, duct, round ligament, topology and terminal attachment rings; bounded accessory changes');

const audit=require('../surface-audit-v120.js');
const surface=parts=>audit.audit(parts.map(x=>({id:x.id,system:'hepatic',geometry:x.mesh,...audit.bounds(x.mesh.vertices)})),{includeWithinSystem:true,maxWork:2000000});
const result=surface(p),legacy=surface(prior);
for(const q of result.quality)for(const k of ['nonfinite','invalid','degenerate','duplicates','boundary','nonmanifold','winding'])assert.equal(q[k],0,q.id+' '+k);
assert.deepEqual(result.results,legacy.results);assert.equal(result.counts.unresolved,0);
const beforeFold=prior.find(x=>x.id==='falciform').mesh,afterFold=p.find(x=>x.id==='falciform').mesh;
for(const j of [0,88]){const cap=712+(j?1:0),center=[0,1,2].map(d=>afterFold.vertices.slice(j*8,(j+1)*8).reduce((sum,v)=>sum+v[d],0)/8);assert.deepEqual(afterFold.vertices[cap],center);assert(Math.hypot(...center.map((x,k)=>x-beforeFold.vertices[cap][k]))<.3);}
console.log('PASS five closed oriented meshes; zero degenerate triangles; unchanged six local pair classifications; cap-center regression');

const refined=A.hepaticPreview(false,true);
for(let i=0;i<p.length;i++){
 const a=p[i],b=refined[i];assert.equal(a.id,b.id);assert.deepEqual(a.mesh.tri,b.mesh.tri);assert.equal(a.mesh.vertices.length,b.mesh.vertices.length);
 if(a.id!=='round-ligament')assert.deepEqual(a.mesh.vertices,b.mesh.vertices);
 else {assert.notDeepEqual(a.mesh.vertices,b.mesh.vertices);assert.deepEqual(a.mesh.vertices.slice(0,24),b.mesh.vertices.slice(0,24));assert.deepEqual(a.mesh.vertices.slice(-26),b.mesh.vertices.slice(-26));assert(Math.max(...a.mesh.vertices.map((v,k)=>Math.hypot(...v.map((x,d)=>x-b.mesh.vertices[k][d]))))<.5);}
 if(!['round-ligament','falciform'].includes(a.id))assert.deepEqual(a.color,b.color);
}
const refinedAudit=surface(refined);for(const q of refinedAudit.quality)for(const k of ['nonfinite','invalid','degenerate','duplicates','boundary','nonmanifold','winding'])assert.equal(q[k],0,q.id+' '+k);
assert.deepEqual(refinedAudit.results,result.results);assert.equal(refinedAudit.counts.unresolved,0);
console.log('PASS V163 bounded round ligament profile, unchanged end rings/caps, topology and pair classifications');
