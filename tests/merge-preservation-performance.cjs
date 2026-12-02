const fs=require('node:fs'),assert=require('node:assert/strict');
const studio=fs.readFileSync('studio/sculpt.html','utf8'),engine=fs.readFileSync('engine.js','utf8');
const start=studio.indexOf('function transferTissueMidpoint('),end=studio.indexOf('function featureSmoothDelta(',start);
assert(start>=0&&end>start);
const {subdivideMesh,localSubdivision}=new Function(studio.slice(start,end)+'\nreturn {subdivideMesh,localSubdivision}')();
const v=new Float32Array([0,0,0,10,0,0,0,10,0,0,0,10]),tri=new Uint32Array([0,2,1,0,1,3,0,3,2,1,2,3]),mask=new Float32Array([0,.25,.5,1]),field=new Float32Array([0,20,60,100]);
let cases=0;
for(const scale of [1,2,5])for(const mode of ['global','local']){const p=v.map(x=>x*scale),base=p.map(x=>x+2);const q=mode==='global'?subdivideMesh(p,base,tri,mask,80000,field):localSubdivision(p,base,tri,mask,[0,0,0],4*scale,0,80000,field);assert(q&&q.verts.length>p.length);assert.equal(q.manualTissue.length,q.verts.length/3);assert.equal(q.mask.length,q.verts.length/3);assert.deepEqual(q.manualTissue.slice(0,4),field);assert.deepEqual(q.verts.slice(0,p.length),p);assert.deepEqual(q.base.slice(0,base.length),base);
for(let i=4;i<q.manualTissue.length;i++){let found=false;for(let a=0;a<4;a++)for(let b=a+1;b<4;b++)if([0,1,2].every(k=>q.verts[i*3+k]===(p[a*3+k]+p[b*3+k])/2)){assert.equal(q.manualTissue[i],(field[a]+field[b])/2);assert.equal(q.mask[i],(mask[a]+mask[b])/2);found=true;}assert(found);}
const edges=new Map();for(let i=0;i<q.tri.length;i+=3)for(let k=0;k<3;k++){const a=q.tri[i+k],b=q.tri[i+(k+1)%3],key=Math.min(a,b)+':'+Math.max(a,b);edges.set(key,(edges.get(key)||0)+1);}assert([...edges.values()].every(n=>n===2));cases++;}
assert.equal(subdivideMesh(v,v,tri,mask).manualTissue,null);
assert(studio.includes('remeshRunner.busy()||!topologyAllowed()||manualTissue'));
assert(engine.includes("version:'C30'")&&engine.includes("material:'collagen-v6'")&&engine.includes('anatomyPerformanceDiagnostics'));
const a=engine.indexOf('function ligamentGeometrySummary('),b=engine.indexOf('window.anatomyLigamentGeometryAudit=',a);const summary=new Function(engine.slice(a,b)+'\nreturn ligamentGeometrySummary')();
const result=summary([{key:'a',group:'knee',closed:true,reversedNormals:2},{key:'b',group:'knee',closed:true},{key:'c',group:'spine',closed:false,boundaryEdges:3}]);assert.equal(result.groups.knee.flagged,1);assert.equal(result.groups.knee.reasons.reversedNormals,1);assert.equal(result.groups.spine.flagged,1);assert.equal(result.flagged.length,2);
console.log('MERGE_PRESERVATION '+JSON.stringify({cases,closed:true,stiffness:true,groupedAudit:true}));
