'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
const engine=read('engine.js'),source=read('renderer.js');new Function(engine);new Function(source);
const extract=(a,b)=>{const i=engine.indexOf(a),j=engine.indexOf(b,i);assert(i>=0&&j>i,'missing '+a);return engine.slice(i,j);};
const renderer=new Function(source+';return AnatomyRenderer;')();
const {slots,cache}=new Function(extract('function mp61PaletteSlots(','const mp80GpuAuto=')+';return {slots:mp61PaletteSlots,cache:mp61PaletteCache};')();
const batch=new Function(extract('function mp47BatchRanges(','function mp47Compose(')+';return mp47BatchRanges;')();
let checks=0;const ck=(c,m)=>{assert(c,m);checks++;};
for(const size of [8,16,24]){
 const bones=Array.from({length:206},(_,i)=>[0,0,0,0,i*3,3,i*4]),slot=slots(bones,824,size),c=cache(size);
 const matrices=bones.map((_,i)=>Float32Array.from({length:16},(_,j)=>i*16+j));
 let calls=0;const actual=[];const group=batch(q=>{calls++;for(let j=q.first/3;j<(q.first+q.count)/3;j++){ck(q.matrix.subarray(slot[j*4]*16,slot[j*4]*16+16).every((v,k)=>v===matrices[j][k]),'matrix mapping');actual.push(j);}},true);
 for(let i=0;i<bones.length;i++)group.add(i*3,3,'bone',c.get(i,matrices));
 group.flush();ck(calls===Math.ceil(206/size)&&actual.length===206,'batched draws');
 const old=c.get(0,matrices),other=c.get(size,matrices);matrices[2]=matrices[2].slice();matrices[2][4]=-3;
 ck(c.get(0,matrices)!==old&&c.get(size,matrices)===other,'local palette invalidation');
 for(let i=0;i<bones.length;i++)ck(slot[i*4]===i%size&&slot[i*4+3]===i%size,'static slot mapping');
}
const make=new Function('AnatomyRenderer',extract('function mp47Compose(','const mp46Enabled=')+';return mp46PoseCache;')(renderer);
const bones=Array.from({length:12},(_,i)=>[0,0,0,0,0,0,i*3]),rest=Float32Array.from({length:216},(_,i)=>i/13),pose=rest.slice(),plain=rest.slice();
const lazy=make(bones,rest,pose,null,true,true),ref=make(bones,rest,plain),cmd=[1,0,0,0,1,0,0,0,1,0,0,0,1,2,3];
let prev=null;
for(let frame=0;frame<100;frame++){for(const c of [lazy,ref]){c.begin();c.record(Math.floor(frame/2)%12,cmd);c.finish(new Uint8Array(12));}const bounds=lazy.bounds();if(frame%2)ck(bounds===prev,'unchanged bounds');else if(prev)ck(bounds!==prev,'changed bounds');prev=bounds;ck(lazy.fullPose().every((x,i)=>Object.is(x,plain[i])),'exact pose');ck(lazy.stats().lastDeferredNormalTransforms===(frame%2===0?3:0),'normal stats');}
// MP80: verify the exact sparse point reader before any CPU materialization.
const sparse=make(bones,rest,rest.slice(),null,true,true);
const densePose=rest.slice(),reference=make(bones,rest,densePose);
for(let f=0;f<40;f++){
 for(const c of [sparse,reference]){c.begin();for(let i=0;i<bones.length;i++)for(let j=0;j<(f+i)%5;j++){const t=Math.sin(f+i+j)*1.5,a=Math.cos(t),b=Math.sin(t);c.record(i,[a,-b,0,b,a,0,0,0,1,100*j,-30*i,200,4*i,3*j,0]);}c.finish(new Uint8Array(bones.length));}
 for(let i=0;i<bones.length;i++)for(let j=0;j<3;j++){const off=i*18+j*6,p=sparse.pointAt(i,off);ck(p.every((v,k)=>Object.is(v,densePose[off+k])),'exact sparse Float32 point');}
 if(f%3===0)sparse.positions(2);
}
let mat=0,builds=0;const mock={projection:()=>({w:100,h:100}),indexedCameraChunks:()=>{builds++;return {};},traverseCameraChunks:()=>({checked:1,ranges:[],hidden:0})},m=new Map(),bone=[0,0,0,0,0,384,0],bounds={},pr={minX:-20,maxX:60,minY:0,maxY:60};
const run=b=>renderer.cameraBoneRanges.call(mock,m,1,pose,[],bone,b,pr,{},true,()=>mat++);
run(bounds);run(bounds);ck(mat===1&&builds===1,'materialize only on rebuild');run({});ck(mat===2,'changed bounds');
renderer.cameraBoneRanges.call(mock,m,1,pose,[],bone,{}, {minX:0,maxX:60,minY:0,maxY:60},{},true,()=>mat++);ck(mat===2,'inside view');
ck(renderer.rigidVertexSource('void main(){vec3 p=pos+norm;}',24).includes('bonePalette[24]'),'palette source');
ck(!renderer.rigidVertexSource('void main(){vec3 p=pos+norm;}').includes('bonePalette'),'legacy source');
for(const size of [0,8,24]){
 const src=renderer.boneDirectVertexSource(renderer.boneVertexSource(),size);
 ck(!/rigidEnabled|rigidNormalize|length\(N\)/.test(src),'MP84 direct source has no runtime rigid branch');
 ck(src.includes('vec3 P=(M*vec4(pos,1.0)).xyz')&&src.includes('vec3 N=(M*vec4(norm,0.0)).xyz'),'MP84 same rigid transform');
 ck(src.includes('gl_Position=')&&src.includes('light=0.55+0.45*abs(dot(n,'),'MP84 retains projection and light');
 ck(size?src.includes('bonePalette['+size+']'):src.includes('uniform mat4 rigidMatrix;'),'MP84 matrix selection');
}
console.log('MP61 GPU palette/CPU cache:',checks,'assertions passed');
