const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const R=new Function(fs.readFileSync(path.join(__dirname,'..','renderer.js'),'utf8')+'\nreturn AnatomyRenderer;')();
const gl={},view={projection:{x:[1,0,0],y:[0,1,0],ox:0,oy:0,w:100,h:100}};
const vertices=(x,stride)=>Float32Array.from(Array.from({length:3*stride},(_,i)=>i%stride===0?x+Math.floor(i/stride):i%stride===1?20+Math.floor(i/stride):0));
let checked=0;
for(const stride of [6,9])for(const x of [-200,-4,-2,0,50,100,102,103,200]){const data=vertices(x,stride);R.beginCameraCull(gl,view);assert.equal(R.cameraVisible(gl,R.packedBounds(data,stride),1),x+2>=-2&&x<=102);checked++;R.beginCameraCull(gl,{projection:{...view.projection,ox:-x}});assert.equal(R.cameraVisible(gl,R.packedBounds(data,stride),1),true);checked++;}
const combined=new Float32Array(36);combined.set(vertices(200,6),0);combined.set(vertices(20,6),18);
R.beginCameraCull(gl,view);assert.equal(R.cameraVisible(gl,R.indexedBounds(combined,[0,1,2,0,1,2],0,3,0),1),false);assert.equal(R.cameraVisible(gl,R.indexedBounds(combined,[0,1,2,0,1,2],3,3,3),1),true);checked+=2;
combined[0]=NaN;assert.equal(R.cameraVisible(gl,R.packedBounds(combined),2),true);checked++;
R.beginCameraCull(gl,view,false);assert.equal(R.cameraVisible(gl,R.packedBounds(vertices(200,6)),1),true);checked++;
console.log('MP14_PACKED_LAYERS '+JSON.stringify({checked,strides:[6,9],reentry:true,indexedBase:true,failOpen:true,disable:true}));
