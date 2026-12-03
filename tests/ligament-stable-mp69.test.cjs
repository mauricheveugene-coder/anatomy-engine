const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8'),src=read('engine.js');
function verify(src,assert){
 const api=new Function(src.col+"\n"+src.l+"\n"+src.helper+"\n"+src.cache+"\nreturn {AnatomyLigaments,mp69ContactReusable,mp48LigamentLocalCache,createLigamentContactPush};")();
 const L=api.AnatomyLigaments,reusable=api.mp69ContactReusable,cache=api.mp48LigamentLocalCache(),a=p=>({now:p.slice(),rest:p.slice()}),band={id:'ACL',side:'left',A:a([0,0,0]),B:a([0,0,24]),axis:a([1,0,0]),restLength:24,bow:0,width:2,depth:1};
 const n=[9,9,29],o=[-4,-4,-2],d=new Int16Array(n[0]*n[1]*n[2]);let k=0;
 for(let x=0;x<n[0];x++)for(let y=0;y<n[1];y++)for(let z=0;z<n[2];z++)d[k++]=Math.round(8*(Math.hypot(x-5.6,y-4,z-14)-3));
 const field={id:1,n,o,d,step:1,quant:.125,contactOrigin:[0,0,0],contactAxes:[[1,0,0],[0,1,0],[0,0,1]],worldBounds:[[-4,4],[-4,4],[-2,26]]};
 const N=12,S=10,input=L.mesh(band,N,S);
 const solve=()=>{const push=L.contactQueryScope(api.createLigamentContactPush([field])),report={},history={};let out=L.autoContactPacked(input,N,S,push,report);out=L.stabilizeContactPacked(input,out,N,S,push,history,report);return {out,report,history};};
 const first=solve(),second=solve();
 assert(first.report.before.penetratingSamples>0);assert.equal(first.report.after.penetratingSamples,0);assert(first.history.previous);assert(first.out.every((v,i)=>Object.is(v,second.out[i])));
 assert(reusable(first.report,false,false));assert(!reusable(first.report,true,false));assert(!reusable(first.report,false,true));assert(!reusable({...first.report,temporal:{accepted:true}},false,false));assert(!reusable({...first.report,after:{penetratingSamples:0,unknownSamples:1}},false,false));assert(!reusable({...first.report,after:{penetratingSamples:1,unknownSamples:0}},false,false));
 const region={min:[0,0,0],max:[1,1,24],pad:8},query=()=>[field],initial=cache.key(band,'exact',1,1,query,true);
 cache.record(band,region,[field],first.report,true);const next=cache.key(band,'exact',2,2,query,true);assert.equal(next.key,initial.key);assert.equal(next.report,first.report);
 const changed=cache.key(band,'changed anchor',3,2,query,true);assert.notEqual(changed.key,initial.key);
 cache.record(band,region,[field],first.report,true);field.contactOrigin[0]=1;assert.notEqual(cache.key(band,'changed anchor',4,2,query,true).key,changed.key);
 const packed=L.createPackedCache(),entry=(signature)=>({key:'b',size:first.out.length,signature,build:()=>new Float32Array(first.out)});
 const p=packed.update([entry(initial.key)],{clock:()=>0});const q=packed.update([entry(next.key)],{clock:()=>0});assert.equal(q.rebuilt,0);assert.equal(q.readyTriangles,p.readyTriangles);
 return {before:first.report.before.penetratingSamples,after:first.report.after.penetratingSamples,triangles:p.readyTriangles};
}
console.log('PASS canonical corrected local contact reuse, exact solver parity and invalidation',verify({col:read('colliders.js'),l:read('ligament-engine.js'),helper:src.slice(src.indexOf('// MP69: retain canonical'),src.indexOf('const mp69StableReuse=')),cache:src.slice(src.indexOf('function mp48LigamentLocalCache(){'),src.indexOf('\nconst mp48bEnabled='))},assert));
