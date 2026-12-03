const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const src=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8'),R=new Function(src('renderer.js')+'\nreturn AnatomyRenderer;')();
const bones=Array.from({length:80},(_,i)=>[i===79?'Sternum':'bone'+i]),thoracic=Array.from({length:12},(_,i)=>i),upper=[0,5,50],level=i=>i>=12&&i<36?(i-12)%12:-1;
const plan=R.thoraxTopologyPlan(bones,level,upper,thoracic);
for(let n=0;n<12;n++){const ribs=bones.map((_,i)=>i).filter(i=>level(i)>=0&&level(i)<=n),ids=[...upper,...thoracic.slice(0,n+1),...ribs];if(n>=5)ids.push(79);assert.deepEqual(plan[n],[...new Set(ids)]);}
const f=()=>[[0,0,0],[1,0,0],[0,1,0],[0,0,1]].map(now=>({now})),nasal=f(),dental=f(),n=R.rigidRegionTracker(),d=R.rigidRegionTracker();
assert(n.changed('n',[nasal]));assert(d.changed('d',[dental]));
for(let i=0;i<100;i++){assert(!n.changed('n',[nasal]));assert(!d.changed('d',[dental]));}
dental[0].now[0]=1;assert(d.changed('d',[dental]));assert(!n.changed('n',[nasal]));dental[0].now[0]=0;assert(d.changed('d',[dental]));
const fn=src('engine.js').split('\n').find(l=>l.startsWith('function mp26InvalidatePose()'));
const run=new Function(fn+'\nlet ikProbe=true,mp26Enabled=true,c20PoseRevision=0,invalidations=0,airway={invalidatePose(){invalidations++}},mp26PoseStats={probes:0,commits:0,avoidedInvalidations:0};let nasalDirty=false,dentalDirty=false,c16Dirty=false,pubicDirty=false,labrumDirty=false,meniscusDirty=false,discDirty=false,cartilageDirty=false,muscleDirty=false,jointDirty=false,collisionVisualDirty=false;for(let i=0;i<100;i++)mp26InvalidatePose();const probe={revision:c20PoseRevision,invalidations,muscleDirty,jointDirty};ikProbe=false;mp26InvalidatePose();return {probe,commit:{revision:c20PoseRevision,invalidations,muscleDirty,jointDirty,nasalDirty,dentalDirty},stats:mp26PoseStats};')();
assert.deepEqual(run.probe,{revision:0,invalidations:0,muscleDirty:false,jointDirty:false});assert.deepEqual(run.commit,{revision:1,invalidations:1,muscleDirty:true,jointDirty:true,nasalDirty:false,dentalDirty:false});
assert.equal(run.stats.avoidedInvalidations,100);console.log('POSE_WORK '+JSON.stringify({topologyCases:12,unchangedRegionChecks:200,probes:100,commits:1,nasal:n.stats(),dental:d.stats()}));
