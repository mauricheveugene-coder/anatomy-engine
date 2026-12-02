const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const F=require('../studio/surface-fit.js'),G=require('../studio/geometry-guard.js'),{boneSnapshot}=require('../studio/sculpt-native-adapters.js'),{rebuildSdfPreview}=require('../studio/sdf-preview.js');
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
