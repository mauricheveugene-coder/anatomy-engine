const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8'),src=read('engine.js');
function verify(src,assert){
 const api=new Function(src.helper+"\n"+src.cache+"\n"+src.l+"\nreturn {mp72ContactReplayable,mp48LigamentLocalCache,AnatomyLigaments};")();
 const r=api.mp72ContactReplayable;
 for(const [p,u] of [[0,0],[12,0],[0,9],[12,9]]){
  const report={status:'partial',after:{penetratingSamples:p,unknownSamples:u}};
  assert(r(report,false,false));assert(!r(report,true,false));assert(!r(report,false,true));assert(!r({...report,temporal:{accepted:true}},false,false));
  const cache=api.mp48LigamentLocalCache(),band={},f={d:new Int16Array(27),quant:.1,contactOrigin:[0,0,0],contactAxes:[[1,0,0],[0,1,0],[0,0,1]],o:[0,0,0],n:[3,3,3],step:1,worldBounds:[[0,2],[0,2],[0,2]]};
  const region={min:[0,0,0],max:[1,1,1],pad:2},query=()=>[f],a=cache.key(band,'exact',1,1,query,true);cache.begin(band,region,[f],a.key);cache.record(band,region,[f],report,true);
  region.min[0]=99;
  const b=cache.key(band,'exact',2,2,x=>{assert.equal(x.min[0],0);return [f];},true);
  assert.equal(b.key,a.key);assert.equal(b.report.after.penetratingSamples,p);assert.equal(b.report.after.unknownSamples,u);
  const packed=api.AnatomyLigaments.createPackedCache();let builds=0;
  const entry=k=>({key:'b',size:18,signature:k,build(){builds++;return new Float32Array(18).fill(1);}});
  packed.update([entry(a.key)],{clock:()=>0});const q=packed.update([entry(b.key)],{clock:()=>0});assert.equal(builds,1);assert.equal(q.readyTriangles,1);
  f.contactOrigin[0]=.01;assert.notEqual(cache.key(band,'exact',3,2,query,true).key,a.key);
 }
 assert(!r({},false,false));assert(!r({after:{penetratingSamples:NaN,unknownSamples:0}},false,false));assert(!r({after:{penetratingSamples:-1,unknownSamples:0}},false,false));assert(r({status:'no-local-fields'},false,false));
}
verify({helper:src.slice(src.indexOf('// MP72: canonical replay'),src.indexOf('const mp72Enabled=')),cache:src.slice(src.indexOf('function mp48LigamentLocalCache(){'),src.indexOf('\nconst mp48bEnabled=')),l:read('ligament-engine.js')},assert);
console.log('PASS canonical replay retains residual/unknown audit, exact local identity, packed range and temporal rejection');
