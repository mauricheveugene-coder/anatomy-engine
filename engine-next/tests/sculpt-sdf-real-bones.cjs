const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const F=require('../studio/surface-fit.js'),G=require('../studio/geometry-guard.js'),{boneSnapshot}=require('../studio/sculpt-native-adapters.js'),{rebuildSdfPreview,rebuildAdaptiveSdfPreview}=require('../studio/sdf-preview.js');
const {bones,raw,ix}=new Function(fs.readFileSync(path.join(__dirname,'../skeleton-data.js'),'utf8')+'\nreturn {bones,raw,ix};')();
const decode=s=>Uint8Array.from(Buffer.from(s,'base64')).buffer,packed=new Int16Array(decode(raw)),positions=new Float32Array(packed.length*2),indices=new Uint16Array(decode(ix));
for(let i=0;i<packed.length/3;i++)for(let j=0;j<3;j++)positions[i*6+j]=packed[i*3+j]/10;
const expected=[[88,11934,1433],[183,11934,1432],[200,576,2],[201,720,1],[202,448,0],[203,576,3],[204,720,1],[205,448,0]],report=[];
for(const [id,count,inside] of expected){
 const mesh=boneSnapshot(bones,positions,indices,id,'real-bone-sdf-v20'),before=JSON.stringify(mesh);
 const r=rebuildSdfPreview(mesh,F,G,{stepMm:2,quantizationMm:.001,paddingMm:4});
 assert.equal(r.samples.length,count);assert.equal(r.inside,inside);assert.equal(r.readyForCommit,false);assert.equal(r.selfIntersectionsVerified,false);
 assert.equal(r.inside+r.outside+r.surface,count);assert(r.maxQuantizationErrorMm<=.00050001);assert.equal(JSON.stringify(mesh),before);
 // The entire padded grid boundary must be outside.
 const [nx,ny,nz]=r.dims;for(let z=0,i=0;z<nz;z++)for(let y=0;y<ny;y++)for(let x=0;x<nx;x++,i++)if(x===0||y===0||z===0||x===nx-1||y===ny-1||z===nz-1)assert(r.samples[i]>0);
 assert.throws(()=>rebuildSdfPreview({...mesh,tri:mesh.tri.slice(3)},F,G,{quantizationMm:.001}));
 report.push({id,name:mesh.name,samples:count,inside,underResolved:inside===0,quantizationErrorMm:r.maxQuantizationErrorMm});
}
console.log('REAL BONE SDF '+JSON.stringify(report));

 // Adaptive audit: keep the original coarse field when it detects interior;
 // refine only the two under-resolved bones. No partial field on failure.
const adaptiveReport=[];
for(const [id,count,inside] of expected){
 const mesh=boneSnapshot(bones,positions,indices,id,'real-bone-sdf-v21'),before=JSON.stringify(mesh);
 const r=rebuildAdaptiveSdfPreview(mesh,F,G);
 assert(r.ok,'Adaptive SDF remains under-resolved for bone '+id);
 assert(r.inside>0);assert(r.samples.some(v=>v<0));assert.equal(r.readyForCommit,false);assert.equal(r.coverageVerified,false);
 assert.equal(r.attempts[0].samples,count);assert.equal(r.attempts[0].inside,inside);
 if(inside===0){assert(r.stepMm<2);assert(r.attempts.length>1);}else{assert.equal(r.stepMm,2);assert.equal(r.attempts.length,1);}
 assert.equal(r.totalSamples,r.attempts.reduce((n,a)=>n+a.samples,0));assert(r.totalSamples<=100000);
 assert.equal(r.totalSignWork,r.attempts.reduce((n,a)=>n+a.signWork,0));assert(r.totalSignWork<=5000000);
 assert(r.maxQuantizationErrorMm<=.00050001);
 const [nx,ny,nz]=r.dims;for(let z=0,i=0;z<nz;z++)for(let y=0;y<ny;y++)for(let x=0;x<nx;x++,i++)if(x===0||y===0||z===0||x===nx-1||y===ny-1||z===nz-1)assert(r.samples[i]>0);
 assert.equal(JSON.stringify(mesh),before);
 adaptiveReport.push({id,stepMm:r.stepMm,inside:r.inside,samples:r.samples.length,totalSamples:r.totalSamples,attempts:r.attempts});
}
const tiny={revision:'adaptive-tiny',vertices:[[.2,.2,.2],[1.2,.2,.2],[1.2,1.2,.2],[.2,1.2,.2],[.2,.2,1.2],[1.2,.2,1.2],[1.2,1.2,1.2],[.2,1.2,1.2]],tri:[0,2,1,0,3,2,4,5,6,4,6,7,0,1,5,0,5,4,1,2,6,1,6,5,2,3,7,2,7,6,3,0,4,3,4,7]};
const a=rebuildAdaptiveSdfPreview(tiny,F,G);assert.equal(a.stepMm,1);assert.equal(a.inside,1);assert.equal(a.attempts[0].inside,0);
const b=rebuildAdaptiveSdfPreview(tiny,F,G,{minStepMm:2});assert.equal(b.ok,false);assert.equal(b.reason,'under-resolved');assert.equal(b.samples,undefined);
assert.throws(()=>rebuildAdaptiveSdfPreview(tiny,F,G,{maxSamples:a.attempts[0].samples}));assert.throws(()=>rebuildAdaptiveSdfPreview(tiny,F,G,{maxSignWork:1}));assert.throws(()=>rebuildAdaptiveSdfPreview(tiny,F,G,{minStepMm:0}));
console.log('ADAPTIVE REAL BONE SDF '+JSON.stringify(adaptiveReport));
