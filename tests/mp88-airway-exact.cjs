'use strict';
const fs=require('node:fs');
function run(engine,rendererSource,organSource,tissueSource){
 const extract=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i);if(i<0||j<=i)throw Error('missing '+a);return s.slice(i,j);};
 let checks=0;const ck=(ok,msg)=>{if(!ok)throw Error(msg);checks++;};
 const R=new Function(rendererSource+';return AnatomyRenderer;')();
 const O=new Function(organSource+';return AnatomyOrgans;')();
 const make=new Function('AnatomyRenderer',extract(engine,'function mp47Compose(','const mp46Enabled=')+';return mp46PoseCache;')(R);
 const ids=[23,24,8,11,14,17,19,5,7,10,13,16],bones=Array.from({length:206},(_,i)=>[0,0,0,0,0,0,i*4]);
 const rest=Float32Array.from({length:206*24},(_,i)=>i%6<3?Math.fround(Math.sin(i*.17)*100):Math.fround(Math.cos(i*.13)));
 const pose=rest.slice(),plain=rest.slice(),cache=make(bones,rest,pose,null,true,true),ref=make(bones,rest,plain);
 const scoped=new Function('mp88AirwayScoped','mp46Enabled','mp46Cache','mp88AirwayIds','pose',extract(engine,'function mp88AirwayPose(){','const organOrigin=')+';return mp88AirwayPose;')(true,true,cache,ids,pose);
 const lower={o:[0,0,0],axes:[[1,0,0],[0,1,0],[0,0,1]]};
 let lastVersions=null,queries=0;
 for(let f=0;f<80;f++){
  const commands=bones.map((_,i)=>{const t=(i%3===0?Math.floor(f/2):Math.floor(f/4))*.01,a=Math.cos(t),b=Math.sin(t);return [a,-b,0,b,a,0,0,0,1,1,2,3,(i+f%2)*.01,0,0];});
  for(const c of [cache,ref]){c.begin();for(let i=0;i<bones.length;i++)c.record(i,commands[i]);c.finish(new Uint8Array(bones.length));}
  const before=cache.stats(),got=scoped(),after=cache.stats(),want=ref.fullPose();
  ck(after.positionMaterializations-before.positionMaterializations<=ids.length,'materialized outside scope');ck(after.normalMaterializations===before.normalMaterializations,'normal materialized');
  for(const id of ids)for(let i=id*24;i<(id+1)*24;i+=6)for(let k=0;k<3;k++)ck(Object.is(got[i+k],want[i+k]),'exact scoped vertex');
  const a=O.boneEnvelope(got,bones,ids,lower),b=O.boneEnvelope(want,bones,ids,lower);
  for(let i=0;i<100;i++){const p=[Math.sin(i)*90,Math.cos(i)*90,-65+i*3];ck(Object.is(a(...p),b(...p)),'exact envelope');queries++;}
  const versions=ids.map(id=>cache.positionRevision(id));if(lastVersions)ck(versions.every((v,i)=>v>=lastVersions[i]),'monotonic revision');lastVersions=versions;
 }
 // Exact local revision stability when only an unrelated bone changes.
 const one=make(bones,rest,rest.slice(),null,true,true),cmd=[1,0,0,0,1,0,0,0,1,0,0,0,1,2,3];
 one.begin();one.finish(new Uint8Array(206));const base=ids.map(i=>one.positionRevision(i));
 one.begin();one.record(50,cmd);one.finish(new Uint8Array(206));ck(ids.every((id,i)=>one.positionRevision(id)===base[i]),'unrelated bone invalidated airway');
 one.begin();one.record(50,cmd);one.record(ids[0],cmd);one.finish(new Uint8Array(206));ck(one.positionRevision(ids[0])===base[0]+1,'changed local bone not invalidated');
 const snippet=extract(tissueSource,' function epiglotticPoint(',' function cartilagePose(');
 const a=snippet.indexOf('  if(u===0){cy=midY(z);cz=z;}'),b=snippet.indexOf('  const theta=thetaAt(z)',a);
 ck(a>=0&&b>a,'neutral shortcut marker');
 const previous=snippet.slice(0,a)+'  for(let i=0;i<steps;i++){const h=base+(i+.5)*ds,theta=thetaAt(h),d=midSlope(h);cy+=(d*Math.cos(theta)-Math.sin(theta))*ds;cz+=(d*Math.sin(theta)+Math.cos(theta))*ds;}\n  if(u===0){cy=midY(z);cz=z;}\n'+snippet.slice(b);
 const build=src=>new Function('smooth',src+';return epiglotticPoint;')(x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);});
 const old=build(previous),next=build(snippet);let epiglotticComponents=0;
 for(let i=0;i<400;i++){const p=[i%31-15,i%45-25,20+i*.1];for(const u of [0,.01,.3,.7,1]){const state={epiglottis:u,lift:(i%11)/10,closure:(i%7)/6},x=old(p,state),y=next(p,state);for(let k=0;k<3;k++){ck(Object.is(x[k],y[k]),'epiglottis geometry changed');epiglotticComponents++;}}}
 const T=new Function(tissueSource+';return AnatomySoftTissue;')(),local=T.createLarynxLocalCache(),models=T.larynx().map(m=>({id:m.id,local:new Float32Array(m.v),normal:T.check(m).normal}));
 let localComponents=0;
 for(const u of [0,.15,.4,.7,1,0]){const state=T.larynxState(u);for(const m of models){
  const pos=local.get(m,state),both=local.get(m,state,true);
  ck(pos===both&&local.get(m,{...state},true)===both,'identical local state did not reuse geometry');
  for(let i=0;i<m.local.length;i+=3){const q=T.cartilagePose(m.id,Array.from(m.local.subarray(i,i+3)),Array.from(m.normal.subarray(i,i+3)),state);
   for(let k=0;k<3;k++){ck(Object.is(q.p[k],both.positions[i+k]),'local cached position changed');ck(Object.is(q.n[k],both.normals[i+k]),'local cached normal changed');localComponents+=2;}
  }
 }}
 ck(local.stats().positionBuilds===42&&local.stats().normalBuilds===42&&local.stats().hits===84,'unexpected local cache build counts');
 return {checks,queries,epiglotticComponents,scope:ids.length,localComponents,localCache:local.stats()};
}
console.log('MP88 exact airway regression '+JSON.stringify(run(...['engine.js','renderer.js','organ-engine.js','soft-tissue-engine.js'].map(p=>fs.readFileSync(p,'utf8')))));
