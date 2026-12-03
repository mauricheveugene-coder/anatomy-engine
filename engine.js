const c=document.getElementById('c'),r=document.getElementById('r'),ctx=r.getContext('2d'),sel=document.getElementById('sel'),height=document.getElementById('height'),gt=document.getElementById('heightTrack');let a=0,pitch=0,roll=0,savedPitch=0,savedRoll=0,selected=-1,selectedBones=new Set(),zoomMode=false,mag=1,panX=0,panY=0,savedAngle=0;const gl=c.getContext('webgl',{antialias:true});
// MP70: context loss invalidates all GPU handles; restart the whole runtime once.
function mp70Recovery({now,visible,online,readRestart,writeRestart,restart,notify}){
 let state='healthy',lost=0,restored=0,reloads=0;
 function attempt(manual=false){
  if(state==='healthy'||state==='reloading'||!visible())return false;
  if(!manual&&(state!=='restored'||!online()))return false;
  const time=now();let previous=null;try{previous=readRestart();}catch{}
  if(!manual&&(!Number.isFinite(time)||Number.isFinite(previous)&&time-previous<60000&&time>=previous)){notify('manual');return false;}
  // If persistence is unavailable, do not risk automatic restart loops.
  try{writeRestart(time);}catch{if(!manual){notify('manual');return false;}}
  state='reloading';reloads++;notify(state);restart();return true;
 }
 return {loss(event){event?.preventDefault();if(state==='reloading')return;state='lost';lost++;notify(state);},restore(){if(state!=='lost')return;state='restored';restored++;notify(state);attempt();},resume(){if(state==='restored')attempt();},manual(){return attempt(true);},stats:()=>({state,lost,restored,reloads})};
}
function mp70InstallRecovery(canvas){
 const notice=document.createElement('div');notice.hidden=true;notice.setAttribute('role','alert');notice.style.cssText='position:fixed;z-index:2147483645;left:50%;top:calc(env(safe-area-inset-top,0px) + 60px);transform:translateX(-50%);width:min(85vw,360px);padding:14px;background:#28282d;color:#fff;border:1px solid #e9a43c;border-radius:14px;font:14px system-ui;box-sizing:border-box;';
 const label=document.createElement('div'),button=document.createElement('button');button.textContent='Перезапустить движок';button.style.cssText='display:block;margin-top:10px;padding:8px 12px;border-radius:8px;background:#e9a43c;color:#181818;border:0;';
 notice.append(label,button);document.body.append(notice);
 const key='anatomy-webgl-restart-v1';
 const recovery=mp70Recovery({now:Date.now,visible:()=>!document.hidden,online:()=>navigator.onLine,readRestart:()=>{const v=sessionStorage.getItem(key);return v===null?null:Number(v);},writeRestart:v=>sessionStorage.setItem(key,String(v)),restart:()=>location.reload(),notify:state=>{notice.hidden=false;label.textContent=state==='lost'?'Графический контекст потерян. Ожидается восстановление.':state==='reloading'?'Восстановление движка…':'Графика восстановлена. Для восстановления ресурсов нужен перезапуск. Текущая поза будет сброшена.';button.disabled=state==='reloading';}});
 button.onclick=()=>recovery.manual();canvas.addEventListener('webglcontextlost',e=>recovery.loss(e));canvas.addEventListener('webglcontextrestored',()=>recovery.restore());document.addEventListener('visibilitychange',()=>recovery.resume());window.addEventListener('online',()=>recovery.resume());window.anatomyContextRecovery=()=>recovery.stats();
}

if(gl)mp70InstallRecovery(c);function mp70Blocked(){return gl.isContextLost()||window.anatomyContextRecovery?.().state!=='healthy';}function main(){let comparison=null;if(!gl){document.getElementById('info').textContent='WebGL недоступен';return}const {ext,globalIndices,v,indices}=AnatomyRenderer.prepareMesh(gl,raw,ix,bones);const referenceStatureMm=Math.max(...bones.map(b=>b[3][2]))-Math.min(...bones.map(b=>b[2][2]));if(!Number.isFinite(referenceStatureMm)||referenceStatureMm<=0)throw Error('Invalid skeletal stature');const statureFactor=()=>Number(height.value)*10/referenceStatureMm;const rigidParams=new URLSearchParams(location.search),rigidAllowed=rigidParams.get('c20opt')!=='0';
// MP55: shared non-preemptive admission control for heavy worker jobs.
function mp55WorkerBudget(limit=2,onRelease=()=>{},clock=()=>performance.now()){
 if(!(limit===Infinity||Number.isSafeInteger(limit)&&limit>0))throw Error('Invalid worker budget');
 const active=new Map(),waiting=[];let serial=0,peak=0,started=0,completed=0,deferred=0,canceled=0,waitTotal=0,waitMax=0,runTotal=0,runMax=0;const byKind=new Map();
 function grant(kind){
  const id=++serial,began=clock();active.set(id,kind);started++;peak=Math.max(peak,active.size);let released=false;
  return ()=>{if(released)return;released=true;active.delete(id);completed++;const elapsed=Math.max(0,clock()-began);runTotal+=elapsed;runMax=Math.max(runMax,elapsed);const g=byKind.get(kind)||{completed:0,totalRunMs:0,maxRunMs:0};g.completed++;g.totalRunMs+=elapsed;g.maxRunMs=Math.max(g.maxRunMs,elapsed);byKind.set(kind,g);pump();onRelease();};
 }
 function pump(){
  while(active.size<limit&&waiting.length){
   waiting.sort((a,b)=>b.priority-a.priority||a.order-b.order);
   const q=waiting.shift();let valid=false;try{valid=q.valid();}catch{}if(!valid){canceled++;q.reject(Error('Worker job obsolete'));continue;}const delay=Math.max(0,clock()-q.queuedAt);waitTotal+=delay;waitMax=Math.max(waitMax,delay);const release=grant(q.kind);
   Promise.resolve().then(()=>{if(!q.valid()){canceled++;throw Error('Worker job obsolete');}return q.task();}).then(q.resolve,q.reject).finally(release);
  }
 }
 function canAcquire(){return active.size<limit&&waiting.length===0;}
 function tryAcquire(kind){if(!canAcquire()){deferred++;return null;}return grant(kind);}
 function run(kind,priority,task,valid=()=>true){return new Promise((resolve,reject)=>{waiting.push({kind,priority,task,valid,resolve,reject,order:++serial,queuedAt:clock()});pump();});}
 return {canAcquire,tryAcquire,run,setLimit(value){if(!(value===Infinity||Number.isSafeInteger(value)&&value>0))throw Error('Invalid worker budget');if(value!==limit){limit=value;pump();}},stats:()=>({limit:limit===Infinity?null:limit,active:active.size,queued:waiting.length,peak,started,completed,deferred,canceled,totalWaitMs:waitTotal,maxWaitMs:waitMax,totalRunMs:runTotal,maxRunMs:runMax,completedByKind:Object.fromEntries([...byKind].map(([k,v])=>[k,{...v}])),byKind:[...active.values()],waiting:waiting.map(q=>q.kind)})};
}

// MP58a: measured foreground frame budget and bounded device benchmark.
function mp58FrameControl(){
 let pressure=0,slow=0,fast=0,last=null,lastTime=-Infinity,mean=0,frames=0,record=null;
 const cap=3600,groupCap=24,totalCap=12000;
 function summary(values){if(!values.length)return null;const a=values.slice().sort((x,y)=>x-y),p=q=>a[Math.min(a.length-1,Math.ceil(q*a.length)-1)];return {samples:a.length,mean:a.reduce((n,x)=>n+x,0)/a.length,p50:p(.5),p95:p(.95),p99:p(.99),max:a[a.length-1]};}
 function sample(now,cpu,target,interactive,scene){
  if(!Number.isFinite(now)||!Number.isFinite(cpu)||cpu<0||!Number.isFinite(target)||target<=0)return;
  const interval=1000/target,dt=last===null?null:now-last;last=now;lastTime=now;frames++;
  const contiguous=dt!==null&&dt>=0&&dt<=Math.max(100,interval*3);
  mean=frames===1||!contiguous?cpu:mean+(cpu-mean)*.15;
  if(!contiguous){slow=0;fast=0;if(dt===null||dt>500)pressure=0;}
  if(cpu>interval*.85||(interactive&&contiguous&&dt>interval*1.35)){slow++;fast=0;}
  else if(cpu<interval*.50&&(!interactive||!contiguous||dt<interval*1.2)){fast++;slow=0;}else{slow=fast=0;}
  if(slow>=4){pressure=Math.min(2,pressure+1);slow=0;}else if(fast>=45){pressure=Math.max(0,pressure-1);fast=0;}
  if(record){let key=scene+' @ '+target;if(!record.groups.has(key)&&record.groups.size>=groupCap-1)key='other scenes';const old=record.groups.get(key),g=old||{cpu:[],cadence:[],interactiveCadence:[],frames:0,interactiveFrames:0,gaps:0,interactiveLongGaps:0,overBudget:0};
   if(!old)record.groups.set(key,g);
   g.frames++;if(interactive)g.interactiveFrames++;if(cpu>interval)g.overBudget++;
   const store=record.stored<totalCap&&g.cpu.length<cap;if(store){g.cpu.push(cpu);record.stored++;}else record.omitted++;
   if(record.lastScene===key&&record.last!==null){const delta=now-record.last,continuous=delta>=0&&delta<=Math.max(100,interval*3);if(continuous){if(store)g.cadence.push(delta);}else g.gaps++;if(interactive&&record.lastInteractive&&delta>0){if(!continuous)g.interactiveLongGaps++;if(store)g.interactiveCadence.push(delta);}}
   record.last=now;record.lastScene=key;record.lastInteractive=interactive;
  }
 }
 function level(now){return now-lastTime>500?0:pressure;}
 function reset(){last=null;lastTime=-Infinity;pressure=slow=fast=0;mean=0;frames=0;if(record){record.last=null;record.lastScene=null;record.interrupted=true;}}
 function start(now){record={start:now,last:null,lastScene:null,lastInteractive:false,groups:new Map(),interrupted:false,stored:0,omitted:0,work:new Map()};}
 function work(kind,ms){if(!record||!Number.isFinite(ms)||ms<0)return;let a=record.work.get(kind);if(!a){a=[];record.work.set(kind,a);}if(a.length<cap)a.push(ms);}
 function stop(now){if(!record)return null;const r=record;record=null;return {durationMs:Math.max(0,now-r.start),interrupted:r.interrupted,sampleCapPerGroup:cap,totalSampleCap:totalCap,omittedFrameSamples:r.omitted,workMs:Object.fromEntries([...r.work].map(([k,v])=>[k,summary(v)])),groups:[...r.groups].map(([scene,g])=>({scene,frames:g.frames,interactiveFrames:g.interactiveFrames,idleOrLongGaps:g.gaps,interactiveLongGaps:g.interactiveLongGaps,overBudget:g.overBudget,cpuMs:summary(g.cpu),renderCadenceMs:summary(g.cadence),interactiveCadenceMs:summary(g.interactiveCadence),interactiveRenderedFps:g.interactiveCadence.length?1000/(g.interactiveCadence.reduce((n,x)=>n+x,0)/g.interactiveCadence.length):null})),measurement:'Main-thread draw wall time and rendered-frame intervals; not GPU/display FPS. General cadence excludes long gaps; interactive cadence includes them when both consecutive frames are interactive. Pose/IK work overlaps frame CPU time.'};}
 return {sample,level,reset,start,stop,work,recording:()=>!!record,stats:now=>({level:level(now),cpuEmaMs:mean,frames,ligamentSliceMs:[4,2,1][level(now)],maxLigamentBuilds:[8,4,2][level(now)],workerLimit:[2,1,1][level(now)]})};
}

const mp58Adaptive=rigidAllowed&&rigidParams.get('c20test')!=='1'&&rigidParams.get('frameBudget')!=='0',mp58Frame=mp58FrameControl();
const mp55Budget=mp55WorkerBudget(rigidAllowed&&rigidParams.get('c20test')!=='1'&&rigidParams.get('workerBudget')!=='0'?2:Infinity,()=>{if(showJoints&&jointDirty)mp51Continue();});window.anatomyWorkerBudget=()=>mp55Budget.stats();
function mp58Interactive(){return !!(cameraFrame||poseLoop||ikDrag||ikTarget||growthDrag||pointers.size);}
// MP73: distinguish full scenes, filtered scenes and diagnostic playback in device reports.
function mp73SceneKey(layers,selection,preset,playing){
 const selected=Object.entries(selection||{}).filter(([,ids])=>Array.isArray(ids)&&ids.length).sort(([a],[b])=>a.localeCompare(b)).map(([k,ids])=>k+':'+JSON.stringify(ids.map(String).sort()));
 return [layers,selected.length?'filters='+selected.join(';'):null,playing?'diagnostic='+String(preset)+' (24Hz pose cap)':null].filter(Boolean).join(' | ');
}
function mp58Scene(){const layers=[showSkeleton?'skeleton:'+ (comparison?.mode()||'original'):null,showMuscles?'muscles':null,showJoints?'ligaments':null,showCartilage?'cartilage':null,showCollision?'collision':null,showNerves?'nerves':null,organVisibility().some(Boolean)?'organs':null,...mp20OtherTissueButtons.filter(b=>b?.getAttribute('aria-pressed')==='true').map(b=>b.id),faceMuscles?.isSkinVisible()?'skin':null].filter(Boolean).join('+')||'empty';return mp73SceneKey(layers,window.anatomyStructureSelection?.(),poseSelect.value,poseLoop);}
function mp58UpdateLimit(now){if(mp58Adaptive&&rigidParams.get('workerBudget')!=='0')mp55Budget.setLimit(mp58Frame.stats(now).workerLimit);}
window.anatomyFrameBudget=()=>({enabled:mp58Adaptive,...mp58Frame.stats(performance.now()),worker:mp55Budget.stats()});
let mp73BenchmarkStartState=null;function mp73BenchmarkState(){return {utc:new Date().toISOString(),scene:mp58Scene(),sculpt:comparison?.benchmarkSnapshot?.()??null,profile:window.anatomyGraphicsProfile?.(),worker:mp55Budget.stats(),memory:window.anatomyMemory?.(),ligaments:window.anatomyLigamentWorker?.(),sdf:window.anatomyRegionalSdf?.(),viewport:[innerWidth,innerHeight],framebuffer:[c.width,c.height]};}window.anatomyBenchmarkStart=()=>{mp73BenchmarkStartState=mp73BenchmarkState();mp58Frame.start(performance.now());return true;};window.anatomyBenchmarkStop=()=>{const result=mp58Frame.stop(performance.now());if(!result)return null;const start=mp73BenchmarkStartState,end=mp73BenchmarkState();mp73BenchmarkStartState=null;return {...result,version:'MP73',userAgent:navigator.userAgent,screen:[screen.width,screen.height],pixelRatio:devicePixelRatio,query:location.search,profile:end.profile,worker:end.worker,memory:end.memory,ligaments:end.ligaments,sdf:end.sdf,start,end,notes:'Compare identical filters, motion and settings; diagnostic playback commits pose at up to 24 Hz, not a 60 FPS acceptance test.'};};
// MP61: fixed-size bone matrix palettes with static byte-sized vertex slots.
function mp61PaletteSlots(bones,vertices,count){
 if(!Number.isSafeInteger(count)||count<1||count>256||!Number.isSafeInteger(vertices)||vertices<0)throw Error('Invalid palette layout');
 const slots=new Uint8Array(vertices);
 for(let i=0;i<bones.length;i++){const a=bones[i][6],b=bones[i+1]?.[6]??vertices;if(!Number.isSafeInteger(a)||!Number.isSafeInteger(b)||a<0||b<a||b>vertices||i===0&&a!==0)throw Error('Invalid bone vertex range');slots.fill(i%count,a,b);}
 return slots;
}
function mp61PaletteCache(count){
 const groups=[];let rebuilds=0,reuses=0;
 function get(id,matrices){
  const g=Math.floor(id/count),first=g*count,last=Math.min(first+count,matrices.length),old=groups[g];
  if(old&&old.refs.length===last-first&&old.refs.every((m,i)=>m===matrices[first+i])){reuses++;return old.data;}
  const refs=matrices.slice(first,last),data=new Float32Array(count*16);
  for(let i=0;i<refs.length;i++){if(!refs[i]||refs[i].length!==16)throw Error('Missing bone matrix');data.set(refs[i],i*16);}
  groups[g]={refs,data};rebuilds++;return data;
 }
 return {get,stats:()=>({rebuilds,reuses,groups:groups.length})};
}

const mp80GpuAuto=rigidParams.get('gpuBones')===null&&rigidParams.get('mobilePerf')!=='0'&&(rigidParams.get('mobilePerf')==='1'||navigator.maxTouchPoints>0&&Math.min(screen.width,screen.height)<=600);
const mp80GpuRequested=rigidParams.get('gpuBones')==='1'||mp80GpuAuto;
const mp81PaletteRequested=rigidParams.get('gpuBonePalette')==='1';
let gpuBones=rigidAllowed&&mp80GpuRequested&&rigidParams.get('poseCache')!=='0'&&rigidParams.get('poseUpload')!=='0'&&rigidParams.get('c20test')!=='1'&&typeof AnatomyRenderer.skeletonPosePlan==='function',gpuDental=rigidAllowed&&(rigidParams.get('gpuDental')==='1'||(rigidParams.get('gpuDental')===null&&mp80GpuAuto&&gpuBones)),gpuEars=rigidAllowed&&rigidParams.get('gpuEars')==='1'&&typeof AnatomyRenderer.rigidPackedLocal==='function',p;let mp61Size=gpuBones&&ext&&mp81PaletteRequested?Math.max(0,Math.min(24,Math.floor((gl.getParameter(gl.MAX_VERTEX_UNIFORM_VECTORS)-16)/4))):0;if(mp61Size<2)mp61Size=0;let mp61Error=null;try{p=AnatomyRenderer.createProgram(gl,gpuDental||gpuEars||gpuBones,mp61Size);}catch(error){if(mp61Size){mp61Error=String(error.message||error);mp61Size=0;console.warn('Bone palette fallback',error);try{p=AnatomyRenderer.createProgram(gl,gpuDental||gpuEars||gpuBones);}catch(e){error=e;}}if(!p){if(!gpuDental&&!gpuEars&&!gpuBones)throw error;console.warn('GPU rigid fallback',error);gpuDental=gpuEars=gpuBones=false;p=AnatomyRenderer.createProgram(gl);}}const rigidEnabled=(gpuDental||gpuEars||gpuBones)?gl.getUniformLocation(p,'rigidEnabled'):null,rigidMatrix=(gpuDental||gpuEars||gpuBones)?gl.getUniformLocation(p,'rigidMatrix'):null,rigidNormalize=(gpuDental||gpuEars||gpuBones)?gl.getUniformLocation(p,'rigidNormalize'):null,rigidScratch=new Float32Array(16);if(gpuDental||gpuEars||gpuBones){gl.uniform1i(rigidEnabled,0);gl.uniform1i(rigidNormalize,0);}let mp61SlotBuffer=null,mp61SlotLoc=-1,mp61EnabledLoc=null,mp61MatrixLoc=null;const mp61Palette=mp61PaletteCache(mp61Size||1);if(mp61Size){try{mp61SlotLoc=gl.getAttribLocation(p,'boneSlot');mp61EnabledLoc=gl.getUniformLocation(p,'bonePaletteEnabled');mp61MatrixLoc=gl.getUniformLocation(p,'bonePalette[0]');if(mp61SlotLoc<0||mp61EnabledLoc===null||mp61MatrixLoc===null)throw Error('Missing palette shader locations');mp61SlotBuffer=gl.createBuffer();if(!mp61SlotBuffer)throw Error('Palette buffer unavailable');gl.bindBuffer(gl.ARRAY_BUFFER,mp61SlotBuffer);gl.bufferData(gl.ARRAY_BUFFER,mp61PaletteSlots(bones,v.length/6,mp61Size),gl.STATIC_DRAW);gl.disableVertexAttribArray(mp61SlotLoc);gl.vertexAttrib1f(mp61SlotLoc,0);gl.uniform1i(mp61EnabledLoc,0);}catch(error){mp61Error=String(error.message||error);if(mp61SlotBuffer)gl.deleteBuffer(mp61SlotBuffer);mp61SlotBuffer=null;mp61Size=0;}}const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,v,gpuBones?gl.STATIC_DRAW:gl.DYNAMIC_DRAW);const attrs=[['pos',0],['norm',12]].map(([n,o])=>[gl.getAttribLocation(p,n),o]);function bindOffset(base){for(const [loc,o] of attrs){gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,3,gl.FLOAT,false,24,base*24+o)}}bindOffset(0);const ib=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,ext?globalIndices:indices,gl.STATIC_DRAW);const u=n=>gl.getUniformLocation(p,n);const rot=u('rot'),tilt=u('tilt'),twist=u('twist'),scale=u('scale'),factor=u('factor'),tint=u('tint'),camera=u('camera');gl.enable(gl.DEPTH_TEST);gl.clearColor(.106,.106,.118,1);bones.forEach((b,i)=>sel.add(new Option(b[0],i)));const mp82BoneStats={requested:gpuBones&&rigidParams.get('boneShader')!=='0',enabled:false,frames:0,error:null,directRequested:rigidParams.get('boneRigidDirect')==='1',directEnabled:false,directError:null};
let mp82BoneProgram=null;
if(mp82BoneStats.requested&&typeof AnatomyRenderer.createBoneProgram==='function'){try{const locations={pos:attrs[0][0],norm:attrs[1][0],...(mp61Size?{boneSlot:mp61SlotLoc}:{})},program=(()=>{if(mp82BoneStats.directRequested){try{const direct=AnatomyRenderer.createBoneProgram(gl,mp61Size,locations,true);mp82BoneStats.directEnabled=true;return direct;}catch(error){mp82BoneStats.directError=String(error.message||error);}}return AnatomyRenderer.createBoneProgram(gl,mp61Size,locations);})(),uniforms=Object.fromEntries(['rot','tilt','twist','scale','factor','camera','tint','rigidEnabled','rigidNormalize','rigidMatrix','bonePaletteEnabled','bonePalette[0]'].map(n=>[n,gl.getUniformLocation(program,n)]));mp82BoneProgram={program,uniforms};mp82BoneStats.enabled=true;}catch(error){mp82BoneStats.error=String(error.message||error);}}
window.anatomyBoneShader=()=>({...mp82BoneStats});
function mp82DrawBones(view,visible,levels,lodCounts,ranges,normal,highlight){
 const q=mp82BoneProgram,u=q.uniforms;let triangles=0;
 try{
  gl.useProgram(q.program);gl.uniform2f(u.rot,Math.cos(view.a),Math.sin(view.a));gl.uniform2f(u.tilt,Math.cos(view.pitch),Math.sin(view.pitch));gl.uniform2f(u.twist,Math.cos(view.roll),Math.sin(view.roll));gl.uniform2f(u.scale,2*view.s/view.w,2*view.s/view.h);gl.uniform1f(u.factor,view.f);gl.uniform3f(u.camera,view.mag,2*view.panX/view.w,-2*view.panY/view.h);
  gl.uniform1i(u.rigidEnabled,mp61Size?0:1);gl.uniform1i(u.rigidNormalize,0);if(mp61Size){gl.uniform1i(u.bonePaletteEnabled,1);gl.bindBuffer(gl.ARRAY_BUFFER,mp61SlotBuffer);gl.enableVertexAttribArray(mp61SlotLoc);gl.vertexAttribPointer(mp61SlotLoc,1,gl.UNSIGNED_BYTE,false,0,0);}
  gl.bindBuffer(gl.ARRAY_BUFFER,buf);if(ext)bindOffset(0);let lastColor=null;
  const grouped=mp47BatchRanges((batch,writeMatrix)=>{if(!ext)bindOffset(batch.base);if(lastColor!==batch.color){gl.uniform3fv(u.tint,batch.color);lastColor=batch.color;}if(writeMatrix)gl.uniformMatrix4fv(mp61Size?u['bonePalette[0]']:u.rigidMatrix,false,batch.matrix);gl.drawElements(gl.TRIANGLES,batch.count,ext?gl.UNSIGNED_INT:gl.UNSIGNED_SHORT,batch.first*(ext?4:2));triangles+=batch.count/3;},!!ext&&!!(mp61Size||mp47BatchEnabled));
  for(let level=0;level<4;level++){if(!lodCounts[level])continue;grouped.flush();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,level?c20Lods.buffers[level-1]:ib);for(let i=0;i<bones.length;i++){if(!visible[i]||levels[i]!==level)continue;const B=bones[i],l=level?c20Lods.entries[i][level-1]:null,matrix=mp61Size?mp61Palette.get(i,mp47Matrices):mp47Matrices[i];for(const range of ranges(i,level,l?l.offset:B[4],l?l.count:B[5]))grouped.add(range.first,range.count,selectedBones.has(i)?highlight:normal,matrix,ext?0:B[6]);}grouped.flush();}
  mp82BoneStats.frames++;return {triangles,...grouped.stats()};
 }finally{if(mp61Size){gl.disableVertexAttribArray(mp61SlotLoc);gl.vertexAttrib1f(mp61SlotLoc,0);}gl.useProgram(p);gl.bindBuffer(gl.ARRAY_BUFFER,buf);bindOffset(0);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);}
}
const fpsMeter=document.getElementById('fpsMeter');let fpsStart=0,fpsFrames=0,fpsLast=0,fpsIdle=0;function countFrame(){const now=performance.now();if(!fpsLast||now-fpsLast>350){fpsStart=now;fpsFrames=0;fpsMeter.textContent='— FPS';}else{fpsFrames++;if(now-fpsStart>=500){fpsMeter.textContent=Math.round(fpsFrames*1000/(now-fpsStart))+' FPS';fpsStart=now;fpsFrames=0;}}fpsLast=now;clearTimeout(fpsIdle);fpsIdle=setTimeout(()=>{fpsMeter.textContent='— FPS';fpsLast=0;},700);}const c20Enabled=new URLSearchParams(location.search).get('c20opt')!=='0';let c20Bounds=null,c20Stats=null,c20Lods=null,c20LodError=null;let c20OcclusionEnabled=new URLSearchParams(location.search).get('c20occlusion')==='1';let c20OcclusionCache=null,c20ForceFullLod=false;const c20TestMode=new URLSearchParams(location.search).get('c20test')==='1';const c20Adaptive=AnatomyRenderer.adaptiveState(),c20AdaptiveEnabled=new URLSearchParams(location.search).get('c20adaptive')!=='0';const c20ZoomQuality=AnatomyRenderer.adaptiveZoomState(),c20ZoomStable=c20Enabled&&!c20TestMode&&new URLSearchParams(location.search).get('stableZoom')!=='0';const mobilePerfParam=new URLSearchParams(location.search).get('mobilePerf'),mobilePerf=c20Enabled&&c20AdaptiveEnabled&&mobilePerfParam!=='0'&&(mobilePerfParam==='1'||(!c20TestMode&&navigator.maxTouchPoints>0&&Math.min(screen.width,screen.height)<=600));const graphicsSelect=document.getElementById('graphicsProfile'),graphicsStatus=document.getElementById('graphicsProfileStatus'),graphicsDevice={touch:navigator.maxTouchPoints>0,width:screen.width,height:screen.height,dpr:devicePixelRatio||1,ua:navigator.userAgent};let graphicsMode='auto';try{graphicsMode=localStorage.getItem('anatomy.graphicsProfile')||'auto';}catch{}const profileAvailable=typeof AnatomyRenderer.graphicsProfile==='function';let graphicsProfile=profileAvailable?AnatomyRenderer.graphicsProfile(graphicsMode,graphicsDevice):null;const mp13Available=typeof AnatomyRenderer.graphicsCalibration==='function'&&typeof AnatomyRenderer.calibrateGraphics==='function'&&typeof AnatomyRenderer.calibratedProfile==='function';let mp13Calibration=mp13Available?AnatomyRenderer.graphicsCalibration():null;const mp32Available=typeof AnatomyRenderer.sustainedLoadState==='function'&&typeof AnatomyRenderer.sustainedLoadUpdate==='function'&&typeof AnatomyRenderer.sustainedLoadProfile==='function';let mp32Load=mp32Available?AnatomyRenderer.sustainedLoadState():null;function mp32Active(){return mp32Available&&graphicsActive()&&graphicsProfile.mode==='auto'&&!c20TestMode&&new URLSearchParams(location.search).get('sustainedLoad')!=='0';}window.anatomySustainedLoad=()=>({enabled:mp32Active(),...mp32Load,temperatureMeasured:false});function mp13Active(){return mp13Available&&graphicsActive()&&graphicsProfile.mode==='auto'&&!c20TestMode&&new URLSearchParams(location.search).get('autoCalibrate')!=='0';}function mp13Profile(){const p=mp13Active()?AnatomyRenderer.calibratedProfile(graphicsProfile,mp13Calibration):graphicsProfile;return mp32Active()?AnatomyRenderer.sustainedLoadProfile(graphicsProfile,p,mp32Load):p;}window.anatomyGraphicsCalibration=()=>({enabled:mp13Active(),...(mp13Calibration||{}),profile:mp13Profile()});function graphicsActive(){return profileAvailable&&c20Enabled&&c20AdaptiveEnabled&&mobilePerfParam!=='0'&&(!c20TestMode||mobilePerfParam==='1')&&(mobilePerf||graphicsProfile.mode!=='auto');}function graphicsLabel(){if(graphicsStatus&&graphicsProfile)graphicsStatus.textContent=({economy:'Экономия',balanced:'Баланс',iphone15pro:'iPhone 15 Pro · эталон',high:'Высокая чёткость'})[graphicsProfile.id]+(mp13Active()?' · Авто '+Math.round(mp13Calibration.factor*100)+'%':'')+(mp32Active()&&mp32Load.level?' · Нагрузка '+mp32Load.level+'/2':'');}if(graphicsSelect&&graphicsProfile){graphicsSelect.value=graphicsProfile.mode;graphicsLabel();graphicsSelect.addEventListener('change',()=>{graphicsProfile=AnatomyRenderer.graphicsProfile(graphicsSelect.value,graphicsDevice);if(mp13Available)mp13Calibration=AnatomyRenderer.graphicsCalibration();if(mp32Available)mp32Load=AnatomyRenderer.sustainedLoadState();Object.assign(c20Adaptive,AnatomyRenderer.adaptiveState());try{localStorage.setItem('anatomy.graphicsProfile',graphicsProfile.mode);}catch{}graphicsLabel();render();});}window.anatomyGraphicsProfile=()=>graphicsProfile?{...graphicsProfile,enabled:graphicsActive(),activePixelBudget:graphicsProfile.active}:null;const c20DynamicClusters=new Map(),c20BufferLengths=new Map(),mp15BoneChunks=new Map();const mp17Enabled=c20Enabled&&typeof AnatomyRenderer.buildCameraOcclusion==='function'&&typeof AnatomyRenderer.attachCameraOcclusion==='function'&&!c20TestMode&&new URLSearchParams(location.search).get('softOcclusion')!=='0';let mp17Cache=null;const mp20Profiler=typeof AnatomyRenderer.stageProfiler==='function'?AnatomyRenderer.stageProfiler():null;let mp20Profiling=new URLSearchParams(location.search).get('profileCpu')==='1';function mp28WorkProfiler(clock=()=>performance.now(),capacity=240){const groups=new Map();let enabled=false;function setEnabled(value){enabled=!!value;groups.clear();}function start(){return enabled?clock():null;}function finish(name,stamp){if(stamp===null||!enabled)return;const ms=Math.max(0,clock()-stamp);if(!Number.isFinite(ms))return;let g=groups.get(name);if(!g){g={values:new Float64Array(capacity),count:0,index:0,total:0,calls:0};groups.set(name,g);}g.values[g.index]=ms;g.index=(g.index+1)%capacity;g.count=Math.min(capacity,g.count+1);g.total+=ms;g.calls++;}function stats(){return Object.fromEntries([...groups].map(([name,g])=>{const values=Array.from(g.values.subarray(0,g.count)).sort((a,b)=>a-b);return [name,{calls:g.calls,totalMs:g.total,samples:g.count,meanMs:values.reduce((a,b)=>a+b,0)/g.count,p95Ms:values[Math.ceil(g.count*.95)-1],maxMs:values[g.count-1]}];}));}return {setEnabled,start,finish,stats};}
// MP28b: asynchronous WebGL1 elapsed GPU queries; never wait for the GPU.
function mp28GpuProfiler(gl,capacity=120,maxPending=4){
 let ext=null,initialized=false,enabled=false,failed=false,active=null,pending=[],values=[],discarded=0,skipped=0,reason=null;
 function clear(){if(ext&&!gl.isContextLost())for(const q of pending)try{ext.deleteQueryEXT(q);}catch{}pending=[];values=[];discarded=0;skipped=0;}
 function fail(e){failed=true;reason=String(e?.message||e);clear();}
 function setEnabled(v){enabled=!!v;clear();if(enabled&&!initialized){initialized=true;try{ext=gl.getExtension('EXT_disjoint_timer_query');if(!ext)reason='EXT_disjoint_timer_query unavailable';}catch(e){fail(e);}}}
 function poll(){if(!enabled||!ext||failed)return;try{if(gl.isContextLost()){pending=[];values=[];active=null;reason='WebGL context lost';return;}if(gl.getParameter(ext.GPU_DISJOINT_EXT)){discarded+=pending.length;for(const q of pending)ext.deleteQueryEXT(q);pending=[];values=[];return;}while(pending.length){const q=pending[0];if(!ext.getQueryObjectEXT(q,ext.QUERY_RESULT_AVAILABLE_EXT))break;const ns=ext.getQueryObjectEXT(q,ext.QUERY_RESULT_EXT);pending.shift();ext.deleteQueryEXT(q);if(Number.isFinite(ns)&&ns>=0){values.push(ns/1e6);if(values.length>capacity)values.shift();}else discarded++;}}catch(e){fail(e);}}
 function begin(){if(!enabled||!ext||failed||active||gl.isContextLost())return;poll();if(failed)return;if(pending.length>=maxPending){skipped++;return;}let q=null;try{if(gl.getParameter(ext.GPU_DISJOINT_EXT)){skipped++;return;}q=ext.createQueryEXT();if(!q){skipped++;return;}ext.beginQueryEXT(ext.TIME_ELAPSED_EXT,q);active=q;}catch(e){if(q)try{ext.deleteQueryEXT(q);}catch{}fail(e);}}
 function end(){if(!active)return;const q=active;active=null;try{if(gl.isContextLost())return;ext.endQueryEXT(ext.TIME_ELAPSED_EXT);pending.push(q);}catch(e){try{ext.deleteQueryEXT(q);}catch{}fail(e);}}
 function stats(){poll();const sorted=values.slice().sort((a,b)=>a-b),n=sorted.length;return {enabled,supported:initialized?!!ext&&!failed:null,reason,samples:n,pending:pending.length,discarded,skipped,meanMs:n?sorted.reduce((a,b)=>a+b,0)/n:null,p95Ms:n?sorted[Math.ceil(n*.95)-1]:null,maxMs:n?sorted[n-1]:null,scope:'WebGL elapsed query; excludes presentation and 2D overlay'};}
 return {setEnabled,begin,end,stats};
}
const mp28Gpu=mp28GpuProfiler(gl);mp28Gpu.setEnabled(mp20Profiling);const mp28Work=mp28WorkProfiler();mp28Work.setEnabled(mp20Profiling);window.anatomyPerformance=(enabled)=>{if(typeof enabled==='boolean'){mp20Profiling=enabled;mp20Profiler?.clear();mp28Work.setEnabled(enabled);mp28Gpu.setEnabled(enabled);}return {enabled:mp20Profiling,...(mp20Profiler?.stats()||{}),render:window.anatomyC20Render?.()||null,graphics:window.anatomyGraphicsCalibration?.()||null,power:window.anatomyPower?.()||null,poseWork:window.anatomyPoseWork?.()||null,workCpu:mp28Work.stats(),layerCosts:AnatomyRenderer.layerCostReport?.(mp28Work.stats(),mp12Fps()?1000/mp12Fps():null)||null,workGpu:mp28Gpu.stats(),cameraCache:{...mp28cCameraStats},triangleVisibility:AnatomyRenderer.triangleVisibilityCacheStats?.()||null,uniformWrites:{...mp28fUniformStats},memory:window.anatomyMemory?.()||null,physicsQueue:window.anatomyPhysicsQueue?.()||null,frameDependencies:window.anatomyFrameDependencies?.()||null,measurement:'CPU categories overlap; GPU timing is separate and optional; neither is display FPS'};};const mp15Enabled=c20Enabled&&typeof AnatomyRenderer.cameraBoneRanges==='function'&&new URLSearchParams(location.search).get('boneChunks')!=='0';const c20Transfer={bytes:0,fullUploads:0,partialUploads:0,calls:0,savedBytes:0,clusterLeavesRefit:0,clusterGroupsRefit:0,clusterLeavesSkipped:0,hierarchyReuses:0};let c20FrameView=null;
function c20Upload(buffer,data,ranges=null){const stamp=mp28Work.start();try{return mp28Upload(buffer,data,ranges);}finally{mp28Work.finish('geometryUploadAndBounds',stamp);}}function mp28Upload(buffer,data,ranges=null){gl.bindBuffer(gl.ARRAY_BUFFER,buffer);const result=AnatomyRenderer.uploadPacked(gl,data,c20BufferLengths.get(buffer),c20Enabled?ranges:null);c20BufferLengths.set(buffer,data.length);c20Transfer.bytes+=result.bytes;c20Transfer.calls+=result.calls;c20Transfer.savedBytes+=data.byteLength-result.bytes;if(result.full)c20Transfer.fullUploads++;else if(result.calls)c20Transfer.partialUploads++;if(c20Enabled){const update=AnatomyRenderer.updateTriangleClusters(data,c20DynamicClusters.get(buffer),result.full?null:result.plan);c20DynamicClusters.set(buffer,update.clusters);c20Transfer.clusterLeavesRefit+=update.leaves;c20Transfer.clusterGroupsRefit+=update.groups;c20Transfer.clusterLeavesSkipped+=update.clusters.length-update.leaves;if(update.reused)c20Transfer.hierarchyReuses++;}}
window.anatomyC20Transfers=()=>({...c20Transfer});function mp28dVisibleRanges(clusters,view){return typeof AnatomyRenderer.visibleTriangleRangesCached==='function'?AnatomyRenderer.visibleTriangleRangesCached(clusters,view):AnatomyRenderer.visibleTriangleRanges(clusters,view);}
function c20DrawDynamic(buffer,count,category){const clusters=c20DynamicClusters.get(buffer),use=c20Enabled&&c20FrameView&&clusters;const result=use?mp28dVisibleRanges(clusters,c20FrameView):{ranges:count?[{first:0,count}]:[],submitted:count,hidden:0};for(const range of result.ranges)gl.drawArrays(gl.TRIANGLES,range.first,range.count);const stats=c20Stats?.dynamic?.[category];if(stats){stats.fullTriangles+=count/3;stats.submittedTriangles+=result.submitted/3;stats.culledTriangles+=result.hidden/3;stats.drawCalls+=result.ranges.length;stats.clusters+=clusters?.length||0;}}const c20Previous=new Uint8Array(bones.length);if(c20Enabled)fetch('./bone-lod-c20.json').then(r=>{if(!r.ok)throw Error('LOD asset unavailable');return r.json();}).then(data=>{c20Lods=AnatomyRenderer.loadBoneLods(gl,data,raw,ix,bones,v.length/6,ext);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);render();}).catch(error=>{c20LodError=String(error.message||error);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);render();});window.anatomyC20Render=()=>c20Stats?{...c20Stats,cameraCull:AnatomyRenderer.cameraCullStats?.(gl)||null}:null;
if(c20TestMode){window.anatomyC20CacheStats=()=>({pose:c20PoseRevision,fields:c20FieldRevision,sdfRebuilds:c20SdfRebuilds,sdfCacheHits:c20SdfCacheHits,articularIdleHits:c20ArticularIdleHits,articularActive:c20ArticularActive});window.anatomyC20TendonCheck=()=>{const before=window.anatomyC20MuscleCache();if(!showMuscles||before.filter!==muscleFilter)throw Error('Muscle layer must be ready');muscleDirty=true;draw();return {before,after:window.anatomyC20MuscleCache()};};window.anatomyC20CacheCheck=()=>{draw();const before=window.anatomyC20CacheStats();draw();return {before,after:window.anatomyC20CacheStats()};};}if(c20TestMode)window.anatomyC20Capture=async(options={})=>{c20OcclusionEnabled=!!options.occlusion;c20ForceFullLod=!!options.fullLod;c20Previous.fill(0);if(options.view){const q=options.view;a=q.a||0;pitch=q.pitch||0;roll=q.roll||0;mag=q.mag||1;panX=q.panX||0;panY=q.panY||0;stopCamera();}await new Promise(ok=>requestAnimationFrame(ok));const start=performance.now();draw();const submitMs=performance.now()-start,pixels=new Uint8Array(c.width*c.height*4);gl.readPixels(0,0,c.width,c.height,gl.RGBA,gl.UNSIGNED_BYTE,pixels);let binary='';for(let i=0;i<pixels.length;i+=32768)binary+=String.fromCharCode(...pixels.subarray(i,i+32768));return {pixels:btoa(binary),width:c.width,height:c.height,submitMs,stats:JSON.parse(JSON.stringify(c20Stats))};};let fitEnvelope={width:1800,height:2100};
const mp28cCameraStats={fitBuilds:0,fitHits:0,projectionBuilds:0,projectionHits:0};let mp28cFit=null,mp28cProjected=null;
function mp28cFitEnvelope(bounds,angle,f){if(mp28cFit?.bounds===bounds&&Object.is(mp28cFit.angle,angle)&&Object.is(mp28cFit.f,f)){mp28cCameraStats.fitHits++;return mp28cFit.value;}const ca=Math.cos(angle),sa=Math.sin(angle);let extent=0,top=2100;for(const {lo,hi} of bounds){if(!lo.every(Number.isFinite)||!hi.every(Number.isFinite))continue;const x0=Math.min(ca*lo[0],ca*hi[0])+Math.min(sa*(lo[1]+100),sa*(hi[1]+100)),x1=Math.max(ca*lo[0],ca*hi[0])+Math.max(sa*(lo[1]+100),sa*(hi[1]+100));extent=Math.max(extent,Math.abs(x0),Math.abs(x1));top=Math.max(top,(hi[2]+70.48)*f+25);}const value={width:Math.max(350,2*extent*f+50),height:top};mp28cFit={bounds,angle,f,value};mp28cCameraStats.fitBuilds++;return value;}
function mp28cProject(bounds,view){const p=view.projection,key=[...p.x,...p.y,p.ox,p.oy,p.w,p.h];if(mp28cProjected?.bounds===bounds&&key.every((v,i)=>Object.is(v,mp28cProjected.key[i]))){mp28cCameraStats.projectionHits++;return mp28cProjected.value;}const value=bounds.map(b=>AnatomyRenderer.projectBounds(b,view));mp28cProjected={bounds,key,value};mp28cCameraStats.projectionBuilds++;return value;}
function fitViewScale(w,h,f){if(!zoomMode){if(!c20Bounds)c20Bounds=mp47LazyPositions?mp46Cache.bounds():AnatomyRenderer.posedBounds(pose,bones);fitEnvelope=mp28cFitEnvelope(c20Bounds,a,f);}const topInset=Math.min(56,h*.19),usable=Math.max(1,h*.94-topInset);return Math.max(.001,Math.min(Math.max(1,w-65)/fitEnvelope.width,usable/fitEnvelope.height));}
function draw(idleRefine=false){if(document.hidden||mp70Blocked())return;try{if(mp43Unified&&mp43Queued)mp43FlushPose();if(mp81UnifiedIK&&ikQueued)mp81FlushIK();return mp28Draw(idleRefine);}finally{mp28Gpu.end();mp45AfterDraw();if(mp50Streaming)mp50SdfQueue.observe();}}function mp28Draw(idleRefine=false){mp11Observe();if(!idleRefine)countFrame();const effectiveProfile=mp13Profile(),w=c.clientWidth,h=c.clientHeight,d=Math.min(devicePixelRatio||1,2),sceneD=graphicsActive()?Math.min(devicePixelRatio||1,effectiveProfile.dpr):d,f=statureFactor(),s=fitViewScale(w,h,f);if(w<=0||h<=0)return;const perf=mp20Profiling?mp20Profiler:null;perf?.begin();const baseQuality=c20Enabled?(c20ZoomStable?AnatomyRenderer.adaptiveZoomScale(c20ZoomQuality,mag):AnatomyRenderer.resolutionScale(mag)):1,loadFactor=mp13Active()?1:c20Enabled&&c20AdaptiveEnabled?(idleRefine?c20Adaptive.factor:AnatomyRenderer.updateAdaptive(c20Adaptive,performance.now(),mp12Fps()||60)):1,lodQuality=Math.max(.55,baseQuality*loadFactor),quality=graphicsActive()?AnatomyRenderer.profilePixelQuality(w,h,sceneD,lodQuality,baseQuality,idleRefine,effectiveProfile):mobilePerf?AnatomyRenderer.mobilePixelQuality(w,h,d,lodQuality,baseQuality,idleRefine):lodQuality,rd=sceneD*quality,cw=Math.max(1,Math.round(w*rd)),ch=Math.max(1,Math.round(h*rd));if(c.width!==cw||c.height!==ch){c.width=cw;c.height=ch;}const rw=Math.max(1,Math.round(w*d)),rh=Math.max(1,Math.round(h*d));if(r.width!==rw||r.height!==rh){r.width=rw;r.height=rh;}if(!idleRefine)mp28Gpu.begin();gl.viewport(0,0,c.width,c.height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.uniform2f(rot,Math.cos(a),Math.sin(a));gl.uniform2f(tilt,Math.cos(pitch),Math.sin(pitch));gl.uniform2f(twist,Math.cos(roll),Math.sin(roll));gl.uniform2f(scale,2*s/w,2*s/h);gl.uniform1f(factor,f);gl.uniform3f(camera,mag,2*panX/w,-2*panY/h);const normal=[.86,.80,.68],highlight=[.99,.70,.25];const view={a,pitch,roll,f,s,w,h,mag,panX,panY};view.projection=AnatomyRenderer.projection(view);c20FrameView=view;if(typeof AnatomyRenderer.beginCameraCull==='function')AnatomyRenderer.beginCameraCull(gl,view,c20Enabled);if(c20Enabled&&!c20Bounds&&showSkeleton)c20Bounds=mp47LazyPositions?mp46Cache.bounds():AnatomyRenderer.posedBounds(pose,bones);const projected=showSkeleton?(c20Enabled?mp28cProject(c20Bounds,view):bones.map(()=>({visible:true,pixelSpan:Infinity}))):[];const mp31Lod=typeof AnatomyRenderer.chooseBoneLodAdaptive==='function'&&typeof AnatomyRenderer.boneLodPixelScale==='function'&&new URLSearchParams(location.search).get('framebufferLod')!=='0'&&!c20TestMode,mp31PixelsPerMm=mp31Lod?AnatomyRenderer.boneLodPixelScale(f,s,mag,w,h,c.width,c.height):Math.abs(f*s*mag*d*lodQuality);const visible=projected.map(p=>p.visible),levels=projected.map((p,i)=>{const l=p.visible&&c20Lods&&!c20ForceFullLod?(mp31Lod?AnatomyRenderer.chooseBoneLodAdaptive:AnatomyRenderer.chooseBoneLod)(c20Lods.entries[i],mp31PixelsPerMm,p.pixelSpan,mag,selectedBones.has(i),c20Previous[i]):0;c20Previous[i]=l;return l;});const occlusion={hidden:[],tested:0,occluderTriangles:0,coveredTiles:0,cpuMs:0,cached:false};if(c20Enabled&&c20OcclusionEnabled&&showSkeleton){const key=[a,pitch,roll,f,s,w,h,mag,panX,panY,selected,...levels].join(',');if(c20OcclusionCache?.bounds===c20Bounds&&c20OcclusionCache.key===key){Object.assign(occlusion,c20OcclusionCache.result,{cpuMs:0,cached:true});}else{const result=AnatomyRenderer.boneOcclusion(mp46Cache.positions(),bones,indices,c20Bounds,projected,levels,view,selected);c20OcclusionCache={bounds:c20Bounds,key,result};Object.assign(occlusion,result);}}for(const id of occlusion.hidden)if(!selectedBones.has(id))visible[id]=false;let submitted=0,drawCalls=0,visibleFullTriangles=0;const mp15Frame={checkedChunks:0,culledTriangles:0,reusedBones:0,rebuiltBones:0},mp17Submitted=[],mp17Use=mp17Enabled&&!mp87CartilageFast()&&showSkeleton&&mag>=2&&(showMuscles||showJoints||showCartilage||showOrgans||showAirway||showNerves||organVisibility().some(Boolean)||mp20OtherTissueButtons.some(b=>b?.getAttribute('aria-pressed')==='true')||faceMuscles?.isSkinVisible());function mp17Record(i,level,ranges){if(mp17Use&&!level){const b=projected[i],area=Math.max(0,Math.min(w,b.maxX)-Math.max(0,b.minX))*Math.max(0,Math.min(h,b.maxY)-Math.max(0,b.minY));if(area>0)for(const q of ranges)mp17Submitted.push({id:i,first:q.first,count:q.count,area});}return ranges;}function mp15Ranges(i,level,offset,n){if(!mp15Enabled||level||c20ForceFullLod||mp47LazyPositions&&(mp79SkeletonOnly()||mp87CartilageFast()))return mp17Record(i,level,[{first:offset,count:n}]);const pr=projected[i];const q=AnatomyRenderer.cameraBoneRanges(mp15BoneChunks,i,pose,indices,bones[i],c20Bounds?.[i],pr,view,true,mp47LazyPositions?()=>mp46Cache.positions(i):null);mp15Frame.checkedChunks+=q.checked;mp15Frame.culledTriangles+=q.hidden/3;if(q.checked)mp15Frame[q.reused?'reusedBones':'rebuiltBones']++;return mp17Record(i,level,q.ranges);}const lodCounts=[0,0,0,0];for(let i=0;i<visible.length;i++)if(visible[i]){visibleFullTriangles+=bones[i][5]/3;lodCounts[levels[i]]++;}
perf?.mark('cameraAndBounds');let mp28fBoneColor=null;const setBoneColor=color=>{if(mp28fBoneColor!==color){gl.uniform3fv(tint,color);mp28fBoneColor=color;mp28fUniformStats.skeletonWrites++;}else mp28fUniformStats.skeletonSkipped++;};const batch=(first,count,color)=>{if(count>0){setBoneColor(color);gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_INT,first*4);submitted+=count/3;drawCalls++;}};gl.bindBuffer(gl.ARRAY_BUFFER,buf);
const v18Frame=showSkeleton?comparison?.draw(view,selectedBones,normal,highlight):null;if(v18Frame){submitted=v18Frame.triangles;drawCalls=v18Frame.calls;visibleFullTriangles=v18Frame.triangles;}else if(showSkeleton&&gpuBones&&mp82BoneProgram&&(mp79SkeletonOnly()||mp87CartilageFast())){const gs=mp82DrawBones(view,visible,levels,lodCounts,mp15Ranges,normal,highlight);submitted=gs.triangles;drawCalls=gs.calls;mp47Stats.frames++;mp47Stats.matrixWrites+=gs.matrixWrites;mp47Stats.lastMatrixWrites=gs.matrixWrites;mp47Stats.lastRanges=gs.ranges;mp47Stats.lastDrawCalls=gs.calls;mp47Stats.lastMergedRanges=gs.merged;mp47Stats.mergedRanges+=gs.merged;}else if(showSkeleton&&gpuBones&&mp61Size){const grouped=mp47BatchRanges((q,writeMatrix)=>{setBoneColor(q.color);if(writeMatrix)gl.uniformMatrix4fv(mp61MatrixLoc,false,q.matrix);gl.drawElements(gl.TRIANGLES,q.count,gl.UNSIGNED_INT,q.first*4);submitted+=q.count/3;drawCalls++;},true);gl.uniform1i(rigidEnabled,0);gl.uniform1i(rigidNormalize,0);gl.uniform1i(mp61EnabledLoc,1);gl.bindBuffer(gl.ARRAY_BUFFER,mp61SlotBuffer);gl.enableVertexAttribArray(mp61SlotLoc);gl.vertexAttribPointer(mp61SlotLoc,1,gl.UNSIGNED_BYTE,false,0,0);gl.bindBuffer(gl.ARRAY_BUFFER,buf);bindOffset(0);try{for(let level=0;level<4;level++){if(!lodCounts[level])continue;grouped.flush();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,level?c20Lods.buffers[level-1]:ib);for(let i=0;i<bones.length;i++){if(!visible[i]||levels[i]!==level)continue;const B=bones[i],l=level?c20Lods.entries[i][level-1]:null,palette=mp61Palette.get(i,mp47Matrices);for(const range of mp15Ranges(i,level,l?l.offset:B[4],l?l.count:B[5]))grouped.add(range.first,range.count,selectedBones.has(i)?highlight:normal,palette);}grouped.flush();}}finally{gl.uniform1i(mp61EnabledLoc,0);gl.disableVertexAttribArray(mp61SlotLoc);gl.vertexAttrib1f(mp61SlotLoc,0);gl.bindBuffer(gl.ARRAY_BUFFER,buf);bindOffset(0);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);}const gs=grouped.stats();mp47Stats.frames++;mp47Stats.matrixWrites+=gs.matrixWrites;mp47Stats.lastMatrixWrites=gs.matrixWrites;mp47Stats.lastRanges=gs.ranges;mp47Stats.lastDrawCalls=gs.calls;mp47Stats.lastMergedRanges=gs.merged;mp47Stats.mergedRanges+=gs.merged;}else if(showSkeleton&&gpuBones){const grouped=mp47BatchRanges((q,writeMatrix)=>{if(!ext)bindOffset(q.base);setBoneColor(q.color);if(writeMatrix)gl.uniformMatrix4fv(rigidMatrix,false,q.matrix);gl.drawElements(gl.TRIANGLES,q.count,ext?gl.UNSIGNED_INT:gl.UNSIGNED_SHORT,q.first*(ext?4:2));submitted+=q.count/3;drawCalls++;},mp47BatchEnabled&&!!ext);gl.uniform1i(rigidEnabled,1);gl.uniform1i(rigidNormalize,0);try{for(let level=0;level<4;level++){if(!lodCounts[level])continue;grouped.flush();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,level?c20Lods.buffers[level-1]:ib);if(ext)bindOffset(0);for(let i=0;i<bones.length;i++){if(!visible[i]||levels[i]!==level)continue;const B=bones[i],l=level?c20Lods.entries[i][level-1]:null;for(const range of mp15Ranges(i,level,l?l.offset:B[4],l?l.count:B[5]))grouped.add(range.first,range.count,selectedBones.has(i)?highlight:normal,mp47Matrices[i],ext?0:B[6]);}grouped.flush();}}finally{gl.uniform1i(rigidEnabled,0);gl.uniform1i(rigidNormalize,0);gl.bindBuffer(gl.ARRAY_BUFFER,buf);bindOffset(0);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);}const gs=grouped.stats();mp47Stats.frames++;mp47Stats.matrixWrites+=gs.matrixWrites;mp47Stats.lastMatrixWrites=gs.matrixWrites;mp47Stats.lastRanges=gs.ranges;mp47Stats.lastDrawCalls=gs.calls;mp47Stats.lastMergedRanges=gs.merged;mp47Stats.mergedRanges+=gs.merged;}else if(showSkeleton&&ext){bindOffset(0);for(let level=0;level<4;level++){if(!lodCounts[level])continue;gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,level?c20Lods.buffers[level-1]:ib);let first=0,count=0,color=normal;const flush=()=>{batch(first,count,color);count=0;};for(let i=0;i<bones.length;i++){const B=bones[i],nextColor=selectedBones.has(i)?highlight:normal;if(!visible[i]||levels[i]!==level)continue;const l=level?c20Lods.entries[i][level-1]:null,offset=l?l.offset:B[4],n=l?l.count:B[5];for(const range of mp15Ranges(i,level,offset,n)){if(count&&(first+count!==range.first||color!==nextColor))flush();if(!count){first=range.first;color=nextColor;}count+=range.count;}}flush();}}else if(showSkeleton){for(let i=0;i<bones.length;i++){if(!visible[i])continue;const B=bones[i],level=levels[i],l=level?c20Lods.entries[i][level-1]:null;gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,level?c20Lods.buffers[level-1]:ib);bindOffset(B[6]);setBoneColor(selectedBones.has(i)?highlight:normal);for(const range of mp15Ranges(i,level,l?l.offset:B[4],l?l.count:B[5])){gl.drawElements(gl.TRIANGLES,range.count,gl.UNSIGNED_SHORT,range.first*2);submitted+=range.count/3;drawCalls++;}}}gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);c20Stats={enabled:c20Enabled,zoom:mag,renderScale:quality,baseRenderScale:baseQuality,mobileProfile:mobilePerf,graphicsProfile:graphicsActive()?graphicsProfile.id:null,sceneDpr:sceneD,calibrationFactor:mp13Active()?mp13Calibration.factor:null,mobilePixelBudget:graphicsActive()?(idleRefine?effectiveProfile.idle:baseQuality>=1?effectiveProfile.zoom:effectiveProfile.active):mobilePerf?(baseQuality>=1?900000:650000):null,uncappedRenderScale:lodQuality,idleRefine,stableZoom:c20ZoomStable,zoomQualitySwitches:c20ZoomQuality.switches,adaptiveFactor:loadFactor,activeFrameMs:c20Adaptive.ema,canvasWidth:c.width,canvasHeight:c.height,overlayWidth:r.width,overlayHeight:r.height,fullPixels:rw*rh,renderPixels:c.width*c.height,totalBones:bones.length,visibleBones:visible.filter(Boolean).length,submittedBoneTriangles:submitted,totalBoneTriangles:v18Frame?v18Frame.triangles:indices.length/3,skeletonMode:v18Frame?'v18':gpuBones?'gpuBones':'original',visibleFullTriangles,boneDrawCalls:drawCalls,boneChunks:{enabled:mp15Enabled&&!c20ForceFullLod,...mp15Frame},lodReady:!!c20Lods,lodError:c20LodError,lodCounts,lodPixelScale:mp31PixelsPerMm,framebufferLod:mp31Lod,occlusion:{enabled:c20Enabled&&c20OcclusionEnabled,hiddenBones:occlusion.hidden.length,hiddenTriangles:occlusion.hidden.reduce((n,id)=>n+bones[id][5]/3,0),tested:occlusion.tested,coveredTiles:occlusion.coveredTiles,cpuMs:occlusion.cpuMs,cached:occlusion.cached,occluderTriangles:occlusion.occluderTriangles},dynamic:Object.fromEntries(['muscles','cartilage','dental'].map(k=>[k,{fullTriangles:0,submittedTriangles:0,culledTriangles:0,drawCalls:0,clusters:0}]))};perf?.mark('skeleton');if(mp17Use&&!v18Frame&&mp17Submitted.length){const key=[a,pitch,roll,f,s,w,h,mag,panX,panY,...mp17Submitted.flatMap(q=>[q.id,q.first,q.count])].join(',');const cached=mp17Cache?.bounds===c20Bounds&&mp17Cache.key===key;const coverage=cached?mp17Cache.coverage:AnatomyRenderer.buildCameraOcclusion(mp46Cache.positions(),indices,bones,mp17Submitted,view);if(!cached)mp17Cache={bounds:c20Bounds,key,coverage};AnatomyRenderer.attachCameraOcclusion(gl,view,coverage);c20Stats.softOcclusion={enabled:true,cached,coveredTiles:coverage.covered,sampledTriangles:coverage.sampled,cpuMs:cached?0:coverage.cpuMs};}else{mp17Cache=null;c20Stats.softOcclusion={enabled:false};}perf?.mark('occlusion');if(showSkeleton)drawDental();perf?.mark('teeth');if(showCartilage)drawCartilage();perf?.mark('cartilage');const airwayLayers={cartilage:showCartilage&&cartilageHas('airway'),organs:showAirway,ligaments:showJoints&&(!ligamentSelections.size||ligamentSelections.has('airway'))};{const stamp=mp28Work.start();airway.draw(airwayLayers);mp28Work.finish('airwayGeometry',stamp);const throat=mp28Work.start();softTissue.drawLarynx(airwayLayers);mp28Work.finish('larynxGeometry',throat);}softTissue.drawEyes();perf?.mark('airwayAndEyes');abdominalV45?.draw();perf?.mark('organsVesselsNervesLymph');if(showMuscles||faceMuscles?.isSkinVisible()){const status=document.getElementById('muscleRenderError');try{if(showMuscles){if(m39Atlas.isActive())m39Atlas.draw();else{drawMuscles();musclePreview?.draw(muscleSelections);jawMuscles?.draw(muscleSelections);faceMuscles?.draw(muscleSelections);}}faceMuscles?.drawSkin();status.hidden=true;status.textContent='';}catch(error){status.hidden=false;status.textContent='Мышцы: '+(error.message||String(error));console.error(error);}}else{document.getElementById('muscleRenderError').hidden=true;}perf?.mark('muscles');if(showJoints)drawJoints();perf?.mark('ligaments');if(showCollision)drawCollision();mp28Gpu.end();perf?.mark('collisionDebug');ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,w,h);if(zoomMode)drawIK();const rulerVisible=!(zoomMode||Math.abs(Math.sin(pitch))>.001||Math.cos(pitch)<0||Math.abs(Math.sin(roll))>.001||Math.cos(roll)<0);gt.hidden=!rulerVisible;if(!rulerVisible){perf?.end();return;}ctx.strokeStyle='#777';ctx.fillStyle='#bbb';ctx.font='10px system-ui';let floor=h*.94;growthScale=s*10;gt.style.left=(c.offsetLeft+w-44)+'px';gt.style.top=(c.offsetTop+floor-2100*s)+'px';gt.style.height=(2100*s)+'px';for(let cm=0;cm<=210;cm+=10){let y=floor-cm*10*s;ctx.beginPath();ctx.moveTo(w-32,y);ctx.lineTo(w-25,y);ctx.stroke();if(cm%20===0)ctx.fillText(cm,w-23,y+3)}if(growthDrag||document.activeElement===gt){ctx.save();ctx.fillStyle='#dfc28b';ctx.textAlign='right';ctx.font='600 11px system-ui';ctx.fillText(height.value+' см',w-37,floor-Number(height.value)*growthScale+4);ctx.restore()}ctx.strokeStyle='#666';ctx.beginPath();ctx.moveTo(8,floor);ctx.lineTo(w-36,floor);ctx.stroke();perf?.end();}let pending=false;const mp12Enabled=c20Enabled&&typeof AnatomyRenderer.frameScheduler==='function'&&!c20TestMode&&new URLSearchParams(location.search).get('frameLimit')!=='0';function mp79SkeletonOnly(){return showSkeleton&&!showMuscles&&!showJoints&&!showCartilage&&!showCollision&&!showNerves&&!organVisibility().some(Boolean)&&!mp20OtherTissueButtons.some(b=>b?.getAttribute('aria-pressed')==='true')&&!faceMuscles?.isSkinVisible();}
// MP87: compare the existing exact rigid GPU skeleton path with cartilage visible. Keep other tissue scenes and thermal policy unchanged.
function mp87CartilageFast(){return rigidParams.get('cartilageFast')==='1'&&!c20TestMode&&gpuBones&&mp47LazyPositions&&showSkeleton&&showCartilage&&!showMuscles&&!showJoints&&!showCollision&&!showNerves&&!showAirway&&!organVisibility().some(Boolean)&&!mp20OtherTissueButtons.some(b=>b?.getAttribute('aria-pressed')==='true')&&!faceMuscles?.isSkinVisible();}
window.anatomyCartilageFast=()=>({requested:rigidParams.get('cartilageFast')==='1',active:mp87CartilageFast(),compact:!!mp82BoneProgram,scope:'skeleton plus cartilage only; existing rigid GPU geometry; no CPU chunk/occlusion preparation; same cartilage contact solver and thermal cap'});
function mp79FrameTarget(active,economy,highLoad,skeletonOnly,jointScene=false){return active?(economy||highLoad&&!skeletonOnly&&!jointScene?30:60):0;}
function mp12Fps(){const active=mp12Enabled&&(graphicsActive()||mobilePerf);return mp79FrameTarget(active,graphicsProfile?.id==='economy',mp32Active()&&mp32Load.level===2,active&&mp79SkeletonOnly(),active&&showSkeleton&&(showCartilage||showJoints));}const c20Idle=AnatomyRenderer.idleRefinement(setTimeout,clearTimeout,()=>{if(!(mp12Scheduler?.pending()||pending)&&!document.hidden&&!gl.isContextLost())draw(true);});function mp12Draw(){if(document.hidden||mp70Blocked())return;const start=performance.now();mp58UpdateLimit(start);draw();const end=performance.now();if(mp58Adaptive||mp58Frame.recording()){mp58Frame.sample(start,end-start,mp12Fps()||60,mp58Interactive(),mp58Frame.recording()?mp58Scene():'');mp58UpdateLimit(end);}if(mp32Active()){const old=mp32Load.level;AnatomyRenderer.sustainedLoadUpdate(mp32Load,start,performance.now()-start,mp12Fps()||60);if(old!==mp32Load.level)graphicsLabel();}if(mp13Active()){const old=mp13Calibration.factor;AnatomyRenderer.calibrateGraphics(mp13Calibration,start,performance.now()-start,!!cameraFrame&&!poseLoop&&!ikDrag&&!ikTarget&&!growthDrag);if(old!==mp13Calibration.factor)graphicsLabel();}c20Idle.arm((mobilePerf||graphicsActive())&&c20Stats&&c20Stats.renderScale<c20Stats.uncappedRenderScale);}const mp12Scheduler=mp12Enabled?AnatomyRenderer.frameScheduler(requestAnimationFrame,cancelAnimationFrame,mp12Draw,mp12Fps,()=>document.hidden||gl.isContextLost()):null;function render(){c20Idle.cancel();if(document.hidden||mp70Blocked())return;if(mp12Scheduler){mp12Scheduler.invalidate();return;}if(!pending){pending=true;requestAnimationFrame(()=>{pending=false;mp12Draw();})}}document.addEventListener('visibilitychange',()=>{if(document.hidden){mp58Frame.reset();c20Idle.cancel();mp12Scheduler?.stop();if(mp13Available)AnatomyRenderer.calibrateGraphics(mp13Calibration,0,0,false);if(mp32Available)AnatomyRenderer.sustainedLoadUpdate(mp32Load,NaN,0);stopCamera();}else render();});window.anatomyPower=()=>({enabled:mp12Enabled,targetFps:mp12Fps()||null,profile:graphicsProfile?.id||null,sustainedLoad:window.anatomySustainedLoad(),hidden:document.hidden,...(mp12Scheduler?.stats()||{})});function info(){document.getElementById('h').value=height.value;const b=bones[selected];document.getElementById('info').textContent=selectedBones.size>1?'Выбрано костей: '+selectedBones.size:b?b[0]+' · '+b[1]+' · габариты (мм): '+b[3].map((x,i)=>Math.round((x-b[2][i])*statureFactor())).join(' × '):''}const pointers=new Map(),zoomButton=document.getElementById('zoom');let targetA=a,targetPitch=pitch,cameraFrame=0,cameraTime=0;function stopCamera(){if(cameraFrame)cancelAnimationFrame(cameraFrame);cameraFrame=0;cameraTime=0;targetA=a;targetPitch=pitch}function cameraStep(t){cameraFrame=0;const dt=cameraTime?Math.min(50,t-cameraTime):16.7;cameraTime=t;const k=1-Math.exp(-dt/45);a+=(targetA-a)*k;pitch+=(targetPitch-pitch)*k;if(Math.abs(targetA-a)+Math.abs(targetPitch-pitch)<.0005){a=targetA;pitch=targetPitch;cameraTime=0;render();return}render();cameraFrame=requestAnimationFrame(cameraStep)}function smoothRotate(dx,dy){const gain=.007/Math.sqrt(Math.max(1,mag));targetA+=dx*gain;if(zoomMode)targetPitch+=dy*gain;if(!cameraFrame){cameraTime=0;cameraFrame=requestAnimationFrame(cameraStep)}}function pair(){const [p,q]=pointers.values();return {x:(p.x+q.x)/2,y:(p.y+q.y)/2,d:Math.hypot(p.x-q.x,p.y-q.y),angle:Math.atan2(q.y-p.y,q.x-p.x)}}function zoomAt(old,next){const rect=c.getBoundingClientRect(),m=Math.max(.65,Math.min(10,mag*next.d/Math.max(old.d,1))),ratio=m/mag;panX=next.x-rect.left-rect.width/2-(old.x-rect.left-rect.width/2-panX)*ratio;panY=next.y-rect.top-rect.height/2-(old.y-rect.top-rect.height/2-panY)*ratio;mag=m}
function releaseCanvasPointer(id){
  if(c.hasPointerCapture(id))c.releasePointerCapture(id);
}
function cancelIKDrag(){
  const drag=ikDrag;
  ikDrag=null;
  ikTarget=null;
  if(drag){mp86ReleaseFeedback(false);releaseCanvasPointer(drag.id);}
}
function clearCameraPointers(){
  const ids=[...pointers.keys()];
  pointers.clear();
  for(const id of ids)releaseCanvasPointer(id);
}
zoomButton.onclick=()=>{
  stopCamera();
  zoomMode=!zoomMode;
  if(zoomMode){savedAngle=a;savedPitch=pitch;savedRoll=roll;}
  else{
    if(ikTarget)solveIK(ikTarget);
    cancelIKDrag();
    savePose();
    mag=1;panX=panY=0;a=savedAngle;pitch=savedPitch;roll=savedRoll;
  }
  stopCamera();
  clearCameraPointers();
  zoomButton.setAttribute('aria-pressed',String(zoomMode));
  render();
};
c.onpointerdown=e=>{
  if(e.button!==0||growthDrag||pointers.size>=2)return;
  if(ikDrag){
    // A second touch hands the gesture to the camera, including a pinch begun on a control.
    if(e.pointerType!=='touch'||ikDrag.type!=='touch')return;
    pointers.set(ikDrag.id,{x:ikDrag.x,y:ikDrag.y});
    ikDrag=null;
    ikTarget=null;
    mp86ReleaseFeedback(false);
  }else if(zoomMode&&!pointers.size&&startIK(e))return;
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  c.setPointerCapture(e.pointerId);
};
c.onpointermove=e=>{
  if(ikDrag?.id===e.pointerId){queueIK(e);return;}
  const old=pointers.get(e.pointerId);
  if(!old||(old.x===e.clientX&&old.y===e.clientY))return;
  const before=pointers.size===2?pair():null;
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(before){
    if(!zoomMode)return;
    stopCamera();zoomAt(before,pair());render();
  }else smoothRotate(old.x-e.clientX,old.y-e.clientY);
};
c.onpointerup=c.onpointercancel=c.onlostpointercapture=e=>{
  if(ikDrag?.id===e.pointerId){
    if(e.type==='pointerup'){
      queueIK(e);
      ikDrag=null;
      mp86ReleaseFeedback(true);
    }else cancelIKDrag();
  }
  pointers.delete(e.pointerId);
};
document.getElementById('resetView').onclick=()=>{
  clearCameraPointers();
  a=pitch=roll=savedAngle=savedPitch=savedRoll=0;mag=1;panX=panY=0;
  stopCamera();resetTPose();savePose();render();
};
c.addEventListener('wheel',e=>{
  if(!zoomMode)return;
  e.preventDefault();
  if(ikDrag)return;
  zoomAt({x:e.clientX,y:e.clientY,d:1},{x:e.clientX,y:e.clientY,d:Math.exp(-e.deltaY*.002)});
  render();
},{passive:false});
sel.onchange=()=>setStructureSelection('bone',sel.value==='-1'?[]:[sel.value]);height.oninput=()=>{growthVisual();info();render()};let ringOpacity=6;const ob=document.getElementById('opacityBtn'),op=document.getElementById('opacityPanel'),ot=document.getElementById('opacityTrack'),of=document.getElementById('opacityFill'),ok=document.getElementById('opacityKnob'),ov=document.getElementById('opacityValue');function opacityOpen(open){op.hidden=!open;ob.setAttribute('aria-expanded',String(open))}function setOpacity(v){ringOpacity=Math.round(Math.max(0,Math.min(100,v)));of.style.height=ringOpacity+'%';ok.style.bottom=ringOpacity+'%';ov.value=ringOpacity+'%';ot.setAttribute('aria-valuenow',String(ringOpacity));render()}ob.onclick=()=>opacityOpen(op.hidden);function opacityAt(y){const r=ot.getBoundingClientRect();setOpacity(100*(r.bottom-y)/Math.max(1,r.height))}ot.onpointerdown=e=>{e.preventDefault();ot.setPointerCapture(e.pointerId);opacityAt(e.clientY)};ot.onpointermove=e=>{if(ot.hasPointerCapture(e.pointerId))opacityAt(e.clientY)};ot.onkeydown=e=>{if(['ArrowUp','ArrowDown','Home','End'].includes(e.key)){e.preventDefault();setOpacity(e.key==='Home'?0:e.key==='End'?100:ringOpacity+(e.key==='ArrowUp'?1:-1))}else if(e.key==='Escape')opacityOpen(false)};document.addEventListener('pointerdown',e=>{if(!op.hidden&&!document.getElementById('toolsIsland').contains(e.target))opacityOpen(false)});of.style.height='6%';ok.style.bottom='6%';let growthScale=0,growthDrag=null;
function growthVisual(){gt.setAttribute('aria-valuenow',height.value);gt.setAttribute('aria-valuetext',height.value+' см')}
function setGrowth(v){const next=Math.max(140,Math.min(210,Math.round(v)));if(next!==Number(height.value)){height.value=String(next);growthVisual();info();render();window.anatomyRefreshOrganFit?.()}}
function rulerPoint(e){const rect=c.getBoundingClientRect();const y=(e.clientY-rect.top)*c.clientHeight/Math.max(1,rect.height);return (c.clientHeight*.94-y)/Math.max(.0001,growthScale)}
gt.onpointerdown=e=>{if(e.button!==0||growthDrag||pointers.size||ikDrag||gt.hidden||growthScale<=0)return;e.preventDefault();stopCamera();const point=rulerPoint(e),direct=point>=140;growthDrag={id:e.pointerId,point,start:direct?Math.max(140,Math.min(210,point)):Number(height.value),direct,moved:false};gt.setPointerCapture(e.pointerId);if(direct)setGrowth(growthDrag.start);render()};
gt.onpointermove=e=>{const drag=growthDrag;if(!drag||drag.id!==e.pointerId)return;const delta=rulerPoint(e)-drag.point;if(Math.abs(delta)*growthScale>=3)drag.moved=true;if(drag.direct||drag.moved)setGrowth(drag.start+delta)};
gt.onpointerup=e=>{const drag=growthDrag;if(!drag||drag.id!==e.pointerId)return;const delta=rulerPoint(e)-drag.point;if(drag.direct||drag.moved||Math.abs(delta)*growthScale>=3)setGrowth(drag.start+delta);else setGrowth(140);growthDrag=null;render()};
gt.onpointercancel=gt.onlostpointercapture=e=>{if(growthDrag?.id===e.pointerId){growthDrag=null;render()}};
gt.onfocus=gt.onblur=()=>render();
gt.onkeydown=e=>{if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Home','End'].includes(e.key)){e.preventDefault();setGrowth(e.key==='Home'?140:e.key==='End'?210:Number(height.value)+(['ArrowUp','ArrowRight'].includes(e.key)?1:-1))}};
growthVisual();const joints=[{"name": "Левый плечевой", "p": [158, -76, 1312], "ids": [77, 90, 99, 29, 30, 32, 33, 34, 61, 63, 65, 67, 69, 72, 76, 82, 89, 91, 96, 97, 98, 103, 108, 109, 111, 125, 126, 128, 129, 130], "lo": -30, "hi": 150, "d": -1}, {"name": "Левый локтевой", "p": [222, -77, 1040], "ids": [90, 99, 29, 30, 32, 33, 34, 61, 63, 65, 67, 69, 72, 76, 82, 89, 91, 96, 97, 98, 103, 108, 109, 111, 125, 126, 128, 129, 130], "lo": 0, "hi": 140, "d": -1}, {"name": "Левый лучезапястный", "p": [250, -106, 810], "ids": [29, 30, 32, 33, 34, 61, 63, 65, 67, 69, 72, 76, 82, 89, 91, 96, 97, 98, 103, 108, 109, 111, 125, 126, 128, 129, 130], "lo": -50, "hi": 60, "d": -1}, {"name": "Левый тазобедренный", "p": [87.8, -78.9, 811.2], "ids": [74, 95, 75, 88, 25, 26, 27, 28, 31, 62, 64, 66, 68, 70, 71, 73, 79, 81, 84, 93, 105, 106, 107, 110, 119, 123, 124, 127, 140, 141], "lo": -20, "hi": 110, "d": -1}, {"name": "Левый коленный", "p": [82, -82, 373], "ids": [95, 75, 88, 25, 26, 27, 28, 31, 62, 64, 66, 68, 70, 71, 73, 79, 81, 84, 93, 105, 106, 107, 110, 119, 123, 124, 127, 140, 141], "lo": 0, "hi": 125, "d": 1}, {"name": "Левый голеностопный", "p": [70, -79, -3], "ids": [25, 26, 27, 28, 31, 62, 64, 66, 68, 70, 71, 73, 79, 81, 84, 93, 105, 106, 107, 110, 119, 123, 124, 127, 140, 141], "lo": -35, "hi": 20, "d": -1}, {"name": "Правый плечевой", "p": [-158, -76, 1312], "ids": [172, 154, 193, 39, 40, 42, 43, 44, 104, 115, 116, 118, 134, 135, 137, 138, 139, 155, 157, 159, 161, 163, 166, 171, 177, 184, 185, 190, 191, 192], "lo": -30, "hi": 150, "d": -1}, {"name": "Правый локтевой", "p": [-222, -77, 1040], "ids": [154, 193, 39, 40, 42, 43, 44, 104, 115, 116, 118, 134, 135, 137, 138, 139, 155, 157, 159, 161, 163, 166, 171, 177, 184, 185, 190, 191, 192], "lo": 0, "hi": 140, "d": -1}, {"name": "Правый лучезапястный", "p": [-250, -106, 810], "ids": [39, 40, 42, 43, 44, 104, 115, 116, 118, 134, 135, 137, 138, 139, 155, 157, 159, 161, 163, 166, 171, 177, 184, 185, 190, 191, 192], "lo": -50, "hi": 60, "d": -1}, {"name": "Правый тазобедренный", "p": [-87.4, -79.0, 811.4], "ids": [169, 189, 170, 183, 35, 36, 37, 38, 41, 112, 113, 114, 117, 120, 122, 131, 132, 133, 136, 156, 158, 160, 162, 164, 165, 168, 174, 176, 179, 187], "lo": -20, "hi": 110, "d": -1}, {"name": "Правый коленный", "p": [-82, -82, 373], "ids": [189, 170, 183, 35, 36, 37, 38, 41, 112, 113, 114, 117, 120, 122, 131, 132, 133, 136, 156, 158, 160, 162, 164, 165, 168, 174, 176, 179, 187], "lo": 0, "hi": 125, "d": 1}, {"name": "Правый голеностопный", "p": [-70, -79, -3], "ids": [35, 36, 37, 38, 41, 112, 113, 114, 117, 120, 122, 131, 132, 133, 136, 156, 158, 160, 162, 164, 165, 168, 174, 176, 179, 187], "lo": -35, "hi": 20, "d": -1}];const rest=v.slice(),pose=new Float32Array(v.length);const mp8Enabled=c20Enabled&&typeof AnatomyRenderer.skeletonPosePlan==='function'&&new URLSearchParams(location.search).get('poseUpload')!=='0';let mp8Previous=null;const mp8Current=new Uint8Array(bones.length),mp8Stats={poses:0,bytes:0,savedBytes:0,fullUploads:0,partialUploads:0,skippedUploads:0,boundsRefit:0,boundsReused:0};window.anatomySkeletonTransfer=()=>({...mp8Stats,enabled:mp8Enabled});
// MP46: exact rigid command cache. Retain Float32 rounding at every transform.
// Anchors/IK still follow the original path; only unchanged mesh work is skipped.
// MP47: compose the exact ordered rigid commands into a column-major GPU matrix.
// MP47b: preserve index order and merge adjacent ranges only for identical GPU transforms and tint.
function mp47BatchRanges(submit,merge=true){
 let pending=null,lastMatrix=null;
 const stats={ranges:0,calls:0,merged:0,matrixWrites:0};
 function equal(a,b){return a===b||!!(a&&b&&a.length===b.length&&a.every((x,i)=>Object.is(x,b[i])));}
 function flush(){
  if(!pending)return;
  const q=pending;pending=null;
  const writeMatrix=!equal(lastMatrix,q.matrix);
  submit(q,writeMatrix);
  lastMatrix=q.matrix;stats.calls++;if(writeMatrix)stats.matrixWrites++;
 }
 function add(first,count,color,matrix,base=0){
  if(!count)return;
  stats.ranges++;
  if(merge&&pending&&pending.first+pending.count===first&&pending.color===color&&pending.base===base&&equal(pending.matrix,matrix)){
   pending.count+=count;stats.merged++;return;
  }
  flush();pending={first,count,color,matrix,base};
 }
 return {add,flush,stats:()=>({...stats})};
}

function mp47Compose(commands){
 let m=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
 for(const [A,B,C,D,E,F,G,H,I,px,py,pz,sx,sy,sz] of commands){
  const tx=px+sx-A*px-B*py-C*pz,ty=py+sy-D*px-E*py-F*pz,tz=pz+sz-G*px-H*py-I*pz;
  for(let col=0;col<4;col++){
   const j=col*4,x=m[j],y=m[j+1],z=m[j+2],w=m[j+3];
   m[j]=A*x+B*y+C*z+tx*w;m[j+1]=D*x+E*y+F*z+ty*w;m[j+2]=G*x+H*y+I*z+tz*w;
  }
 }
 return new Float32Array(m);
}

// MP47c: keep exact CPU positions, defer normals until a full CPU mesh is requested.
// MP47d: conservative Float32 bounds and demand-driven exact CPU positions.
function mp47CommandBounds(bounds,commands){
 let lo=bounds.lo.slice(),hi=bounds.hi.slice();
 for(const [A,B,C,D,E,F,G,H,I,px,py,pz,sx,sy,sz] of commands){
  const low=[lo[0]-px,lo[1]-py,lo[2]-pz],high=[hi[0]-px,hi[1]-py,hi[2]-pz];
  const rows=[[A,B,C,px,sx],[D,E,F,py,sy],[G,H,I,pz,sz]];
  for(let k=0;k<3;k++){
   const [a,b,c,p,t]=rows[k];
   lo[k]=Math.fround(Math.min(a*low[0],a*high[0])+Math.min(b*low[1],b*high[1])+Math.min(c*low[2],c*high[2])+p+t);
   hi[k]=Math.fround(Math.max(a*low[0],a*high[0])+Math.max(b*low[1],b*high[1])+Math.max(c*low[2],c*high[2])+p+t);
  }
 }
 return {lo,hi};
}

function mp46PoseCache(bones,rest,pose,matrices=null,deferNormals=false,deferPositions=false){
 let previous=null,current=null;const positionRevisions=new Float64Array(bones.length);const pendingNormals=new Uint8Array(bones.length),pendingPositions=new Uint8Array(bones.length);let restBounds=null,posedBounds=null;
 const stats={commits:0,rebuiltBones:0,reusedBones:0,resetBones:0,vertexTransforms:0,lastRebuiltBones:0,lastReusedBones:0,lastVertexTransforms:0,cpuNormalTransforms:0,deferredNormalTransforms:0,restoredNormalTransforms:0,normalMaterializations:0,lastDeferredNormalTransforms:0,deferredPositionTransforms:0,restoredPositionTransforms:0,positionMaterializations:0};
 function begin(){current=Array.from({length:bones.length},()=>[]);}
 function record(id,command){current[id].push(command);}
 function same(a,b){return a.length===b.length&&a.every((c,i)=>c.every((x,j)=>Object.is(x,b[i][j])));}
 function finish(changed){
  let rebuilt=0,reused=0,transforms=0,deferred=0,boundsCopied=false;
  if(deferPositions&&!restBounds)restBounds=AnatomyRenderer.posedBounds(rest,bones);
  for(let id=0;id<bones.length;id++){
   const commands=current[id];
   if(previous&&same(commands,previous[id])){reused++;continue;}
   changed[id]=1;rebuilt++;positionRevisions[id]++;
   if(matrices)matrices[id]=mp47Compose(commands);
   const start=bones[id][6]*6,end=id+1<bones.length?bones[id+1][6]*6:pose.length;
   if(deferPositions){if(!boundsCopied){posedBounds=posedBounds?posedBounds.slice():new Array(bones.length);boundsCopied=true;}posedBounds[id]=mp47CommandBounds(restBounds[id],commands);pendingPositions[id]=1;pendingNormals[id]=1;stats.deferredPositionTransforms+=(end-start)/6*commands.length;deferred+=(end-start)/6*commands.length;if(!commands.length)stats.resetBones++;continue;}
   pose.set(rest.subarray(start,end),start);
   pendingNormals[id]=deferNormals&&commands.length?1:0;
   if(!commands.length)stats.resetBones++;
   for(const [A,B,C,D,E,F,G,H,I,px,py,pz,sx,sy,sz] of commands){
    transforms+=(end-start)/6;
    if(deferNormals)deferred+=(end-start)/6;else stats.cpuNormalTransforms+=(end-start)/6;
    for(let i=start;i<end;i+=6){
     let x=pose[i]-px,y=pose[i+1]-py,z=pose[i+2]-pz;
     pose[i]=A*x+B*y+C*z+px+sx;pose[i+1]=D*x+E*y+F*z+py+sy;pose[i+2]=G*x+H*y+I*z+pz+sz;
     if(!deferNormals){x=pose[i+3];y=pose[i+4];z=pose[i+5];
     pose[i+3]=A*x+B*y+C*z;pose[i+4]=D*x+E*y+F*z;pose[i+5]=G*x+H*y+I*z;}
    }
   }
  }
  previous=current;current=null;stats.commits++;stats.rebuiltBones+=rebuilt;stats.reusedBones+=reused;stats.vertexTransforms+=transforms;stats.lastRebuiltBones=rebuilt;stats.lastReusedBones=reused;stats.lastVertexTransforms=transforms;stats.deferredNormalTransforms+=deferred;stats.lastDeferredNormalTransforms=deferred;
 }
 function positions(id){
  if(!deferPositions||!previous)return pose;
  const first=id===undefined?0:id,last=id===undefined?bones.length:id+1;
  for(let k=first;k<last;k++){
   if(!pendingPositions[k])continue;
   const start=bones[k][6]*6,end=k+1<bones.length?bones[k+1][6]*6:pose.length;
   pose.set(rest.subarray(start,end),start);
   for(const [A,B,C,D,E,F,G,H,I,px,py,pz,sx,sy,sz] of previous[k]){
    for(let i=start;i<end;i+=6){const x=pose[i]-px,y=pose[i+1]-py,z=pose[i+2]-pz;pose[i]=A*x+B*y+C*z+px+sx;pose[i+1]=D*x+E*y+F*z+py+sy;pose[i+2]=G*x+H*y+I*z+pz+sz;}
    stats.restoredPositionTransforms+=(end-start)/6;stats.vertexTransforms+=(end-start)/6;
   }
   pendingPositions[k]=0;stats.positionMaterializations++;
  }
  return pose;
 }
 function fullPose(){
  positions();
  if(!deferNormals||!previous)return pose;
  for(let id=0;id<bones.length;id++){
   if(!pendingNormals[id])continue;
   const start=bones[id][6]*6,end=id+1<bones.length?bones[id+1][6]*6:pose.length;
   for(const [A,B,C,D,E,F,G,H,I] of previous[id]){
    for(let i=start+3;i<end;i+=6){const x=pose[i],y=pose[i+1],z=pose[i+2];pose[i]=A*x+B*y+C*z;pose[i+1]=D*x+E*y+F*z;pose[i+2]=G*x+H*y+I*z;}
    stats.restoredNormalTransforms+=(end-start)/6;stats.cpuNormalTransforms+=(end-start)/6;
   }
   pendingNormals[id]=0;stats.normalMaterializations++;
  }
  return pose;
 }
 function pointAt(id,offset){
  if(!deferPositions||!previous||!pendingPositions[id])return [pose[offset],pose[offset+1],pose[offset+2]];
  let x=rest[offset],y=rest[offset+1],z=rest[offset+2];
  for(const [A,B,C,D,E,F,G,H,I,px,py,pz,sx,sy,sz] of previous[id]){
   const a=x-px,b=y-py,c=z-pz;
   x=Math.fround(A*a+B*b+C*c+px+sx);y=Math.fround(D*a+E*b+F*c+py+sy);z=Math.fround(G*a+H*b+I*c+pz+sz);
  }
  return [x,y,z];
 }
 return {begin,record,finish,positions,fullPose,pointAt,positionRevision:id=>positionRevisions[id],bounds:()=>posedBounds,stats:()=>({...stats,pendingNormalBones:pendingNormals.reduce((n,x)=>n+x,0),pendingPositionBones:pendingPositions.reduce((n,x)=>n+x,0)})};
}

const mp46Enabled=mp8Enabled&&!c20TestMode&&new URLSearchParams(location.search).get('poseCache')!=='0',mp47Matrices=gpuBones?new Array(bones.length):null,mp47LazyNormals=gpuBones&&rigidParams.get('gpuBoneLazyNormals')!=='0',mp47LazyPositions=mp47LazyNormals&&(rigidParams.get('gpuBoneLazyPositions')==='1'||mp80GpuAuto&&rigidParams.get('gpuBoneLazyPositions')!=='0'),mp46Cache=mp46PoseCache(bones,rest,pose,mp47Matrices,mp47LazyNormals,mp47LazyPositions),mp46Empty=new Uint8Array(bones.length);window.anatomyPoseCache=()=>({enabled:mp46Enabled,...mp46Cache.stats()});
const mp47BatchEnabled=rigidParams.get('gpuBoneBatch')!=='0';const mp47Stats={frames:0,matrixWrites:0,lastMatrixWrites:0,avoidedVertexBytes:0,lastRanges:0,lastDrawCalls:0,lastMergedRanges:0,mergedRanges:0};window.anatomyGpuBones=()=>({requested:mp80GpuRequested,automatic:mp80GpuAuto,enabled:gpuBones,cpuMirror:true,cpuPositionsExactOnDemand:true,lazyCpuPositions:mp47LazyPositions,conservativeBounds:mp47LazyPositions,lazyCpuNormals:mp47LazyNormals,normalWork:mp46Cache.stats(),batching:gpuBones&&mp47BatchEnabled&&!!ext,mode:gpuBones?(mp61Size?'matrix-palette':'per-bone-matrix'):'cpu',palette:{requested:mp81PaletteRequested,size:mp61Size,error:mp61Error,vertexSlotBytes:mp61Size?v.length/6:0,...mp61Palette.stats()},...mp47Stats});
const js=document.getElementById('joint'),bend=document.getElementById('bend'),out=document.getElementById('angle'),motion=document.getElementById('motion');
const {unit,sub}=AnatomyGeometry;
const center=id=>bones[id][2].map((x,i)=>(x+bones[id][3][i])/2);

const mode=(name,lo,hi,axis,ids,p)=>{let value=boundedAngle(0,lo,hi);return {name,lo,hi,axis,ids,p,get value(){return value},set value(v){value=boundedAngle(v,this.lo,this.hi)}};};
for(let k=0;k<12;k++){let j=joints[k],side=k<6?1:-1,t=k%6; j.m=[mode('Сгибание / разгибание',j.lo,j.hi,[j.d,0,0])];
if(t===0||t===3){j.m.push(mode('Отведение / приведение',-20,t===0?90:45,[0,-side,0]));j.m.push(mode('Осевое вращение',-45,45,unit(sub(joints[k+1].p,j.p)).map(x=>x*side)));}
if(t===2)j.m.push(mode('Боковой наклон',-20,30,[0,-side,0]));
if(t===5)j.m.push(mode('Наклон стопы',-15,20,[0,-side,0]));
if(t===1){const ulna=side===1?99:193,rad=side===1?90:154;const endCenter=(id,top)=>{const a=bones[id][2],b=bones[id][3],z=top?b[2]:a[2],sum=[0,0,0];let n=0;const start=bones[id][6]*6,end=id+1<bones.length?bones[id+1][6]*6:rest.length;for(let i=start;i<end;i+=6)if(Math.abs(rest[i+2]-z)<12){for(let h=0;h<3;h++)sum[h]+=rest[i+h];n++;}return n?sum.map(x=>x/n):center(id)};const pivot=endCenter(rad,true),dist=endCenter(ulna,false);j.m.push(mode('Пронация / супинация',-65,65,unit(sub(dist,pivot)).map(x=>x*side),[rad,...joints[k+1].ids],pivot));}
}
const skull=[45,46,78,80,83,85,86,87,94,100,102,121,173,175,178,180,181,182,188,194,196,197,200,201,202,203,204,205];
function extra(name,p,ids,m){joints.push({name,p,ids,m})}
extra('Шея',[0,-65,1355],[...skull,47,8,11,14,17,19,23,24],[mode('Наклон вперёд / назад',-30,35,[-1,0,0]),mode('Боковой наклон',-25,25,[0,1,0]),mode('Поворот',-55,55,[0,0,1])]);
const jawOpening=mode('Открытие',0,30,AnatomyJaw.data.axis);
extra('Нижняя челюсть',AnatomyJaw.data.pivot,[102],[jawOpening]);
// Parent transforms must run after child transforms in rest coordinates. Neck and jaw are separate from limbs.
const angles=joints.map(j=>j.m.map(()=>0));joints.forEach((j,i)=>js.add(new Option(j.name,i)));
function syncJoint(reset=true){const j=joints[+js.value];if(reset){motion.replaceChildren();j.m.forEach((m,i)=>motion.add(new Option(m.name,i)));}const m=j.m[+motion.value];bend.min=m.lo;bend.max=m.hi;bend.value=m.value;out.value=Math.round(m.value)}
function moveBones(ids,p,axis,t,shift=null){if(!t&&!shift)return;const footScope=ikProbe?mp78FootScope:null;if(footScope&&!ids.some(id=>footScope.byBone[id]))return;const co=Math.cos(t),si=Math.sin(t),[a,b,c]=axis,q=1-co;const A=co+a*a*q,B=a*b*q-c*si,C=a*c*q+b*si,D=b*a*q+c*si,E=co+b*b*q,F=b*c*q-a*si,G=c*a*q-b*si,H=c*b*q+a*si,I=co+c*c*q;const px=p[0],py=p[1],pz=p[2],sx=shift?shift[0]:0,sy=shift?shift[1]:0,sz=shift?shift[2]:0;const mp46Command=mp46Enabled&&!ikProbe?[A,B,C,D,E,F,G,H,I,px,py,pz,sx,sy,sz]:null;for(const id of ids){const group=footScope?footScope.byBone[id]:anchors[id];if(footScope){if(!group)continue;mp78PelvisStats.transformedAnchors+=group.length;}for(const anchor of group){const x=anchor.now[0]-px,y=anchor.now[1]-py,z=anchor.now[2]-pz;anchor.now[0]=A*x+B*y+C*z+px+sx;anchor.now[1]=D*x+E*y+F*z+py+sy;anchor.now[2]=G*x+H*y+I*z+pz+sz;}if(ikProbe)continue;if(mp46Command){mp46Cache.record(id,mp46Command);continue;}if(mp8Enabled)mp8Current[id]=1;const start=bones[id][6]*6,end=id+1<bones.length?bones[id+1][6]*6:pose.length;for(let i=start;i<end;i+=6){let x=pose[i]-px,y=pose[i+1]-py,z=pose[i+2]-pz;pose[i]=A*x+B*y+C*z+px+sx;pose[i+1]=D*x+E*y+F*z+py+sy;pose[i+2]=G*x+H*y+I*z+pz+sz;x=pose[i+3];y=pose[i+4];z=pose[i+5];pose[i+3]=A*x+B*y+C*z;pose[i+4]=D*x+E*y+F*z;pose[i+5]=G*x+H*y+I*z;}}}
const cervical=[23,24,8,11,14,17,19],lumbar=[4,6,9,12,15];
const lower=new Set([0,199,...joints[3].ids,...joints[9].ids]);
const upper=bones.map((_,i)=>i).filter(i=>!lower.has(i)&&!/hip bone|sacrum/i.test(bones[i][0])&&!lumbar.includes(i));
extra('Поясница',center(15),[...upper,...lumbar],[mode('Наклон вперёд / назад',-20,40,[-1,0,0]),mode('Боковой наклон',-20,20,[0,1,0]),mode('Поворот',-10,10,[0,0,1])]);js.add(new Option('Поясница',14));
// Coupled shoulder limits in slider coordinates; conservative envelope above 90 degrees.

for(const k of [0,6]){const [f,a]=joints[k].m; a.hi=180;const fd=Object.getOwnPropertyDescriptor(f,'value'),ad=Object.getOwnPropertyDescriptor(a,'value');Object.defineProperty(f,'hi',{get(){return shoulderFlexMax(a.value)},configurable:true});Object.defineProperty(f,'value',{get:fd.get,set(v){fd.set.call(f,Math.min(v,f.hi))},configurable:true});Object.defineProperty(a,'value',{get:ad.get,set(v){ad.set.call(a,v);if(f.value>f.hi)f.value=f.hi},configurable:true});}
// Keep the geometry-derived radioulnar axis from mode initialization.
for(const k of [1,7]){const m=joints[k].m[1];m.ulna=k===1?99:193;m.ulnaPivot=joints[k].p;}

// C22: the suspended hyoid follows the local cervical region, not the full skull excursion.
const hyoidNeckWeights=[[.12,.25,.70,.90,1,1,1],[.12,.25,.70,.90,1,1,1],[.06,.12,.65,.90,1,1,1]];
function distributed(ids,chain,m,weights,hyoidWeights=null){if(!m.value)return;for(let n=0;n<chain.length;n++){const id=chain[n],below=chain[n+1],p=below===undefined?center(id):center(id).map((x,i)=>(x+center(below)[i])/2),t=m.value*Math.PI/180*weights[n];moveBones([...ids,...chain.slice(0,n+1)],p,m.axis,t);if(hyoidWeights)moveBones([47],p,m.axis,t*hyoidWeights[n]);}}

const fingerGroups=[];
for(const side of ['left','right']){
 const hand={name:side==='left'?'Левая кисть':'Правая кисть',m:[]};
 for(const [digit,label] of [['thumb','Большой'],['index','Указательный'],['middle','Средний'],['ring','Безымянный'],['little','Мизинец']]){
  const ids=['Proximal','Middle','Distal'].map(part=>bones.findIndex(b=>b[0]===`${part} phalanx of ${side} ${digit}${digit==='thumb'?'':' finger'}`)).filter(i=>i>=0);
  const met=bones.findIndex(b=>b[0]===`${side==='left'?'Left':'Right'} ${['first','second','third','fourth','fifth'][['thumb','index','middle','ring','little'].indexOf(digit)]} metacarpal bone`);
  const m=mode(label,0,90,[1,0,0]);hand.m.push(m);fingerGroups.push({ids,met,m,side});
 }
 hand.m.push(mode('Сжать кисть',0,90,[1,0,0]));fingerGroups.filter(g=>g.side===side).forEach(g=>g.fist=hand.m[5]);joints.push(hand);js.add(new Option(hand.name,joints.length-1));
}
const {cross}=AnatomyGeometry;
function digitAxis(a,b,target){return unit(cross(unit(sub(b,a)),target));}
function fingerPose(){for(const g of fingerGroups){const {ids,met,m,fist}=g;if(met<0)continue;const angle=Math.max(m.value,fist.value);if(!angle)continue;const target=[0,-1,0];for(let n=ids.length-1;n>=0;n--){const a=center(n?ids[n-1]:met),b=center(ids[n]);const pivot=a.map((x,i)=>(x+b[i])/2);const limit=ids.length===2?(n?80:55):[85,100,65][n];moveBones(ids.slice(n),pivot,digitAxis(a,b,target),angle/90*limit*Math.PI/180);}}}


const thoracic=[5,7,10,13,16,18,20,21,22,1,2,3];
const thoraxUpper=upper.filter(i=>!thoracic.includes(i)&&!/rib|sternum/i.test(bones[i][0]));
const ribOrd=['first','second','third','fourth','fifth','sixth','seventh','eighth','ninth','tenth','eleventh','twelfth'];
const ribLevel=i=>ribOrd.findIndex(o=>bones[i][0].toLowerCase().includes(' '+o+' rib'));
const thorax={name:'Грудной отдел',m:[mode('Наклон вперёд / назад',-15,30,[-1,0,0]),mode('Боковой наклон',-20,20,[0,1,0]),mode('Поворот',-25,25,[0,0,1])]};
const pelvis={name:'Таз',p:[0,-80,810],m:[mode('Наклон вперёд / назад',-20,20,[1,0,0]),mode('Боковой наклон',-15,15,[0,1,0]),mode('Поворот',-25,25,[0,0,1])]};
for(const j of [thorax,pelvis]){joints.push(j);js.add(new Option(j.name,joints.length-1));}
const toeGroups=[];
for(const side of ['left','right']){const j={name:side==='left'?'Левая стопа — пальцы':'Правая стопа — пальцы',m:[]};for(const [n,d] of ['big','second','third','fourth','little'].entries()){const ids=['Proximal','Middle','Distal'].map(part=>bones.findIndex(b=>b[0]===`${part} phalanx of ${side} ${d} toe`)).filter(i=>i>=0);const met=bones.findIndex(b=>b[0]===`${side==='left'?'Left':'Right'} ${ribOrd[n]} metatarsal bone`);const m=mode(['Большой','Второй','Третий','Четвёртый','Мизинец'][n],-30,45,[1,0,0]);j.m.push(m);toeGroups.push({ids,met,m,side});}joints.push(j);js.add(new Option(j.name,joints.length-1));}
for(const g of fingerGroups.filter(g=>g.ids.length===2)){const j=joints.find(j=>j.name===(g.side==='left'?'Левая кисть':'Правая кисть'));g.opp=mode('Противопоставление большого пальца',0,40,[0,0,1]);j.m.push(g.opp);}
function digitsExtra(){for(const g of toeGroups){if(!g.m.value)continue;for(let n=g.ids.length-1;n>=0;n--){const a=center(n?g.ids[n-1]:g.met),b=center(g.ids[n]);moveBones(g.ids.slice(n),a.map((x,i)=>(x+b[i])/2),digitAxis(a,b,[0,0,-1]),g.m.value*Math.PI/180*(n?0.65:1));}}for(const g of fingerGroups){if(!g.opp||!g.opp.value)continue;const p=center(g.met);moveBones([g.met,...g.ids],p,digitAxis(p,center(g.ids[0]),sub(center(g.side==='left'?67:161),p)),g.opp.value*Math.PI/180);}}

// M37: conservative kinematic breathing of the original rib meshes.
// Posterior pivot estimated from actual mesh vertices near vertebral center.
// Pump/bucket axis and amplitudes are engineering approximations, not measured joint axes.
function m37Rotate(p,pivot,axis,t){
 const [x,y,z]=p.map((v,k)=>v-pivot[k]),[a,b,c]=axis,co=Math.cos(t),si=Math.sin(t),dot=a*x+b*y+c*z,q=1-co;
 return [pivot[0]+x*co+(b*z-c*y)*si+a*dot*q,pivot[1]+y*co+(c*x-a*z)*si+b*dot*q,pivot[2]+z*co+(a*y-b*x)*si+c*dot*q];
}
function m37Build(bones,vertices,thoracic){
 const ord=['first','second','third','fourth','fifth','sixth','seventh','eighth','ninth','tenth','eleventh','twelfth'],parts=[],sternum=bones.findIndex(b=>/^sternum$/i.test(b[0]));
 const center=b=>b[2].map((x,k)=>(x+b[3][k])/2);
 for(let id=0;id<bones.length;id++){
  const m=bones[id][0].toLowerCase().match(/^(left|right) (\w+) rib$/);if(!m)continue;
  const level=ord.indexOf(m[2])+1,vertebra=bones[thoracic[level-1]];if(level<1||!vertebra)continue;
  const start=bones[id][6]*6,end=id+1<bones.length?bones[id+1][6]*6:vertices.length;if(!Number.isInteger(start)||start<0||end>vertices.length||end<=start)continue;
  const side=m[1]==='left'?1:-1,target=center(vertebra),points=[];
  for(let i=start;i<end;i+=6){const p=[vertices[i],vertices[i+1],vertices[i+2]];if(p.every(Number.isFinite))points.push(p);}
  if(points.length<3)continue;
  let nearest=points[0],distance=Infinity,minY=Infinity;
  for(const p of points){const d=Math.hypot(...p.map((x,k)=>x-target[k]));if(d<distance){nearest=p;distance=d;}minY=Math.min(minY,p[1]);}
  const head=points.filter(p=>Math.hypot(...p.map((x,k)=>x-nearest[k]))<=5),tip=points.filter(p=>p[1]<=minY+5);
  const average=a=>[0,1,2].map(k=>a.reduce((sum,p)=>sum+p[k],0)/a.length),pivot=average(head),front=average(tip);
  const bucket=Math.max(.08,Math.min(.9,(level-2)/9)),pump=1-bucket*.75,axisRaw=[-pump,-side*bucket,0],norm=Math.hypot(...axisRaw),axis=axisRaw.map(x=>x/norm);
  const radius=Math.max(1,...points.map(p=>Math.hypot(...p.map((x,k)=>x-pivot[k]))));
  // Limit every vertex to a 6 mm chord from its neutral pose. First and floating ribs stay fixed.
  const degrees=level===1||level>=11?0:1.6+Math.min(level-2,8)*.12,angle=Math.min(degrees*Math.PI/180,2*Math.asin(Math.min(1,3/radius)));
  parts.push({id,level,side,pivot,front,axis,angle,radius,headDistance:distance});
 }
 return {parts,sternum};
}
function m37Commands(plan,phase){
 const b=Math.max(0,Math.min(1,Number.isFinite(phase)?phase:0)),ribs=plan.parts.filter(p=>p.angle>0).map(p=>({...p,t:p.angle*b,tipDelta:m37Rotate(p.front,p.pivot,p.axis,p.angle*b).map((x,k)=>x-p.front[k])}));
 const trueRibs=ribs.filter(p=>p.level>=2&&p.level<=6),mean=k=>trueRibs.reduce((n,p)=>n+p.tipDelta[k],0)/Math.max(1,trueRibs.length);
 const sternumShift=[0,Math.max(-4,Math.min(0,mean(1))),Math.max(0,Math.min(5,mean(2)))];
 return {phase:b,ribs,sternum:plan.sternum,sternumShift,maxBoundMm:Math.max(0,...ribs.map(p=>2*p.radius*Math.sin(p.t/2)))};
}
const m37Plan=m37Build(bones,rest,thoracic);
let m37Enabled=false,m37Phase=0,m37Frame=0,m37Target=0,m37Updates=0;
function m37Pose(){
 if(!m37Enabled||!m37Phase)return;
 const q=m37Commands(m37Plan,m37Phase);
 for(const p of q.ribs)moveBones([p.id],p.pivot,p.axis,p.t);
 if(q.sternum>=0&&q.sternumShift.some(Boolean))moveBones([q.sternum],[0,0,0],[1,0,0],0,q.sternumShift);
}
const mp43Unified=c20Enabled&&!c20TestMode&&new URLSearchParams(location.search).get('unifiedPose')!=='0';
const mp26cPoseQueueStats={requests:0,coalesced:0,flushes:0,breathUpdates:0,twistUpdates:0,empty:0,unifiedFlushes:0};let mp26cTwistPending=false,mp26cCapturePending=false,mp43Queued=false,mp43Flushing=false;
function mp43FlushPose(){
 if(!mp43Queued&&!m37Frame)return false;
 mp43Queued=false;m37Frame=0;
 const breath=m37Target!==m37Phase,twist=mp26cTwistPending,capture=mp26cCapturePending;
 mp26cTwistPending=false;mp26cCapturePending=false;
 if(!breath&&!twist){mp26cPoseQueueStats.empty++;return false;}
 if(breath){m37Phase=m37Target;m37Updates++;mp26cPoseQueueStats.breathUpdates++;}
 if(twist)mp26cPoseQueueStats.twistUpdates++;
 mp43Flushing=mp43Unified;
 try{applyPose();if(capture)captureFeet();mp26cPoseQueueStats.flushes++;if(mp43Unified)mp26cPoseQueueStats.unifiedFlushes++;return true;}finally{mp43Flushing=false;}
}
function mp26cQueuePose(){mp26cPoseQueueStats.requests++;if(mp43Queued||m37Frame){mp26cPoseQueueStats.coalesced++;return;}if(mp43Unified){mp43Queued=true;render();}else m37Frame=requestAnimationFrame(mp43FlushPose);}
function schedulePose(capture=false){mp26cTwistPending=true;mp26cCapturePending||=capture;mp26cQueuePose();}
function m37Schedule(value){if(!Number.isFinite(value))return;m37Target=m37Enabled?Math.round(Math.max(0,Math.min(1,value))*10)/10:0;if(m37Target===m37Phase)return;mp26cQueuePose();}
window.anatomyPhysicsQueue=()=>({...mp26cPoseQueueStats,unified:mp43Unified,pending:mp43Queued||!!m37Frame,twistPending:mp26cTwistPending,breathPending:m37Target!==m37Phase});
window.anatomyM37=()=>({enabled:m37Enabled,phase:m37Phase,target:m37Target,updates:m37Updates,registered:m37Plan.parts.length,moving:m37Plan.parts.filter(p=>p.angle>0).length,sternum:m37Plan.sternum,...m37Commands(m37Plan,m37Phase),method:'approximate posterior mesh pivots; 6 mm local chord cap; no validated collision/contact solver'});
window.anatomyM37Enable=()=>false;
window.anatomyM37Breath=()=>false;

let mp23ThoraxPlan=null;const mp23TopologyStats={builds:0,passes:0,reused:0};function mp23GetThoraxPlan(){if(mp23ThoraxPlan){mp23TopologyStats.reused++;return mp23ThoraxPlan;}const levels=bones.map((_,i)=>ribLevel(i)),sternum=bones.findIndex(b=>b[0]==='Sternum');mp23ThoraxPlan=Array.from({length:12},(_,n)=>{const ribs=[];for(let i=0;i<levels.length;i++)if(levels[i]>=0&&levels[i]<=n)ribs.push(i);const ids=[...thoraxUpper,...thoracic.slice(0,n+1),...ribs];if(n>=5)ids.push(sternum);return [...new Set(ids)];});mp23TopologyStats.builds++;return mp23ThoraxPlan;}function thoraxPose(){for(let mi=thorax.m.length-1;mi>=0;mi--){const m=thorax.m[mi];if(!m.value)continue;const plan=mp23GetThoraxPlan(),t=m.value*Math.PI/2160;mp23TopologyStats.passes++;for(let n=0;n<12;n++){const id=thoracic[n],below=thoracic[n+1]??4,p=center(id).map((x,i)=>(x+center(below)[i])/2);moveBones(plan[n],p,m.axis,t);}}}

function shoulderMotionAngle(k,mi){const j=joints[k],a=j.m[1].value; if(mi===0){const u=Math.max(0,Math.min(1,(a-90)/90));return j.m[0].value*(1-u*u*(3-2*u))*Math.PI/180;}const d=sub(joints[k+1].p,j.p),restTilt=Math.atan2(Math.abs(d[0]),-d[2])*180/Math.PI;return (a>0?a*(180-restTilt)/180:a)*Math.PI/180;}
let pelvisShift=[0,0,0];let ikProbe=false,kneeGeometryCorrected=true;
// Exact foot-only probe scope: normal committed poses still update every anchor.
let mp78FootScope=null,mp78FootScopeEnabled=rigidParams.get('pelvisProbeScope')!=='0';const mp78PelvisStats={solves:0,probes:0,scopedProbes:0,resetAnchors:0,transformedAnchors:0};let swallowLift=0,swallowPhaseValue=null;const currentSwallowState=()=>swallowPhaseValue===null?AnatomySoftTissue.larynxState(swallowLift):AnatomySoftTissue.swallowPhase(swallowPhaseValue);const swallowShift=value=>[0,-3*value,8*value];let c20PoseRevision=0;
// MP87.2: opt-in reuse of world-space anchors only from a successfully committed pose.
// Any probe, new anchor, failed commit or changed input invalidates eligibility.
let mp872Enabled=rigidParams.get('ikInitialProjection')==='1',mp872Stamp=null;
const mp872Track=mp872Enabled||rigidParams.get('pelvisProbeAudit')==='1';
const mp872Stats={initialReuses:0,fallbacks:0};
function mp872Inputs(){return [...joints.flatMap(j=>j.m.map(m=>m.value)),...pelvisShift,swallowLift,swallowPhaseValue,m37Phase,m37Enabled,kneeGeometryCorrected];}
function mp872SamePose(stamp,revision,inputs){return !!stamp&&stamp.revision===revision&&stamp.inputs.length===inputs.length&&stamp.inputs.every((v,i)=>Object.is(v,inputs[i]));}
function mp872MatchLive(stamp,revision,joints,shift,lift,phase,motion,enabled,knee){
 if(!stamp||stamp.revision!==revision)return false;
 const a=stamp.inputs;let i=0;
 for(const j of joints)for(const m of j.m){if(i>=a.length||!Object.is(a[i++],m.value))return false;}
 for(const v of shift){if(i>=a.length||!Object.is(a[i++],v))return false;}
 return i+5===a.length&&Object.is(a[i++],lift)&&Object.is(a[i++],phase)&&Object.is(a[i++],motion)&&Object.is(a[i++],enabled)&&Object.is(a[i],knee);
}
function mp872Fresh(){return mp872MatchLive(mp872Stamp,c20PoseRevision,joints,pelvisShift,swallowLift,swallowPhaseValue,m37Phase,m37Enabled,kneeGeometryCorrected);}
window.anatomyIKInitialProjection=()=>({enabled:mp872Enabled,...mp872Stats});
const mp22PoseStats={probes:0,commits:0,avoidedInvalidations:0};window.anatomyPoseWork=()=>({...mp22PoseStats,revision:c20PoseRevision,topology:{...mp23TopologyStats},rigidRegions:{...mp24RigidRegionStats},elasticRegions:{costal:{...mp24bStats.costal},disc:{...mp24bStats.disc}}});function applyPose(){const stamp=mp28Work.start(),kind=ikProbe?'poseProbe':'poseCommit',benchmark=mp58Frame.recording()?performance.now():null;try{if(mp872Track)mp872Stamp=null;const result=mp28ApplyPose();if(mp872Track&&!ikProbe)mp872Stamp={revision:c20PoseRevision,inputs:mp872Inputs()};return result;}finally{mp28Work.finish(kind,stamp);if(benchmark!==null)mp58Frame.work(kind,performance.now()-benchmark);}}function mp28ApplyPose(){if(ikProbe){mp22PoseStats.probes++;mp22PoseStats.avoidedInvalidations++;}else{mp22PoseStats.commits++;airway?.invalidatePose();c20PoseRevision++;if(!mp48Enabled){c16Dirty=true;pubicDirty=true;labrumDirty=true;meniscusDirty=true;}if(!mp44Enabled){discDirty=true;cartilageDirty=true;}muscleDirty=true;jointDirty=true;collisionVisualDirty=true;}const footScope=ikProbe?mp78FootScope:null;if(footScope){mp78PelvisStats.scopedProbes++;mp78PelvisStats.resetAnchors+=footScope.count;}for(const group of (footScope?footScope.groups:anchors))for(const a of group){a.now[0]=a.rest[0];a.now[1]=a.rest[1];a.now[2]=a.rest[2];}if(!ikProbe){if(mp46Enabled)mp46Cache.begin();else pose.set(rest);if(mp8Enabled)mp8Current.fill(0);}const fastFeet=!!footScope&&footScope===mp78PelvisProbeScope&&mp79FastFeet&&mp79FootFastEligible;if(fastFeet)mp79Stats.fastFootProbes++;else{fingerPose();digitsExtra();}for(let k=13;k>=0;k--){if(fastFeet&&![3,4,5,9,10,11].includes(k))continue;const j=joints[k];if(k===12){if(swallowLift)moveBones([47],[0,0,0],[1,0,0],0,swallowShift(swallowLift));for(let mi=j.m.length-1;mi>=0;mi--){const m=j.m[mi];distributed(skull,cervical,m,mi===2?[.12,.42,.12,.1,.09,.08,.07]:[.16,.08,.13,.16,.17,.16,.14],hyoidNeckWeights[mi]);}continue;}
for(const mi of ((k===0||k===6)?[2,0,1]:Array.from({length:j.m.length},(_,i)=>j.m.length-1-i))){const m=j.m[mi];let t=m.value*Math.PI/180;if((k===0||k===6)&&mi<2)t=shoulderMotionAngle(k,mi);if(!t)continue;const p=m.p||j.p,ids=m.ids||j.ids;if(k===13){const q=AnatomyJaw.pose(m.value);moveBones(ids,q.pivot,q.axis,t,q.shift);moveBones([47],q.pivot,q.axis,t*.12);continue;}if((k===0||k===6)&&mi<2&&m.value>0){const side=k===0?1:-1,sc=k===0?92:186,cl=k===0?60:167,cp=[side*13,-139,1320],ac=[side*139,-65,1332];const share=Math.max(0,t-20*Math.PI/180)*(mi===0?.20:.30);const elevation=share*.35,scAngle=share-elevation;const elevAxis=[0,-side,0];moveBones(ids,p,m.axis,t-(mi===0?0:share));moveBones([...ids,sc],ac,elevAxis,scAngle);if(mi===0){const pro=Math.min(1,t/(150*Math.PI/180))*.12;moveBones([...ids,sc,cl],cp,[0,0,-side],pro);}moveBones([...ids,sc,cl],cp,elevAxis,elevation);continue;}if((k===1||k===7)&&mi===1){moveBones(ids,p,m.axis,t);moveBones([m.ulna],m.ulnaPivot,m.axis,t*.10);continue;}const pat=k===4?88:k===10?183:-1;if(pat>=0){const g=AnatomyLigaments.kneeGeometryPose(k===4?'left':'right',p,m.value,kneeGeometryCorrected);moveBones(ids.filter(id=>id!==pat),g.tibiaPivot,m.axis,g.tibiaAngle);moveBones([pat],g.patellaPivot,m.axis,g.patellaAngle);}else moveBones(ids,p,m.axis,t);}}
if(!fastFeet){m37Pose();thoraxPose();const l=joints[14];for(let mi=l.m.length-1;mi>=0;mi--)distributed(upper,lumbar,l.m[mi],[.2,.2,.2,.2,.2]);}for(const m of [...pelvis.m].reverse()){const t=m.value*Math.PI/180;if(!t)continue;if(!fastFeet)for(let n=0;n<lumbar.length;n++){const id=lumbar[n],below=lumbar[n+1]??195,p=center(id).map((x,i)=>(x+center(below)[i])/2);moveBones([...upper,...lumbar.slice(0,n+1)],p,m.axis,-t*.16);}moveBones(allBoneIds,pelvis.p,m.axis,t);}if(pelvisShift.some(Boolean))moveBones(allBoneIds,[0,0,0],[1,0,0],0,pelvisShift);if(!ikProbe){if(mp46Enabled)mp46Cache.finish(mp8Current);mp24CheckRigidRegions();mp48CheckContacts();if(mp44Enabled)mp44CheckDependencies();gl.bindBuffer(gl.ARRAY_BUFFER,buf);if(mp8Enabled){const plan=AnatomyRenderer.skeletonPosePlan(bones,pose.length,mp46Enabled&&mp8Previous?mp46Empty:mp8Previous,mp8Current);if(gpuBones){mp47Stats.avoidedVertexBytes+=plan.bytes;mp8Stats.skippedUploads++;}else if(plan.ranges===null){gl.bufferSubData(gl.ARRAY_BUFFER,0,pose);mp8Stats.fullUploads++;}else if(plan.ranges.length){for(const q of plan.ranges)gl.bufferSubData(gl.ARRAY_BUFFER,q.start*4,pose.subarray(q.start,q.end));mp8Stats.partialUploads++;}else mp8Stats.skippedUploads++;mp8Stats.poses++;mp8Stats.bytes+=gpuBones?0:plan.bytes;mp8Stats.savedBytes+=pose.byteLength-(gpuBones?0:plan.bytes);if(c20Bounds){const n=plan.ids===null?bones.length:plan.ids.length;mp8Stats.boundsRefit+=n;mp8Stats.boundsReused+=bones.length-n;c20Bounds=mp47LazyPositions?mp46Cache.bounds():AnatomyRenderer.refitPoseBounds(pose,bones,c20Bounds,plan.ids);}if(!mp8Previous)mp8Previous=new Uint8Array(bones.length);mp8Previous.set(mp8Current);}else{gl.bufferSubData(gl.ARRAY_BUFFER,0,pose);c20Bounds=null;}if(!mp43Flushing)render()}}

let showMuscles=false,showSkeleton=true,muscleDirty=true,muscleCount=0;
const muscles=[],anchors=Array.from({length:bones.length},()=>[]),mbuf=gl.createBuffer();
function anchor(id,p){if(mp872Track)mp872Stamp=null;const a={rest:p,now:p.slice()};anchors[id].push(a);return a;}
let airway=null;
const jawCondyles=AnatomyJaw.data.centers.map(p=>anchor(102,p));const jawReference=AnatomyJaw.data.centers.map((p,i)=>anchor(i===0?188:94,p));window.anatomyJaw=()=>({angle:joints[13].m[0].value,command:AnatomyJaw.pose(joints[13].m[0].value),condyles:jawCondyles.map((p,i)=>({now:p.now.slice(),reference:jawReference[i].now.slice(),delta:p.now.map((x,k)=>x-jawReference[i].now[k])})),restResidualMm:AnatomyJaw.data.rest.max});
const dental=AnatomyDental.create(anatomyDentalData,anchor),dentalBuffer=gl.createBuffer();let dentalDirty=true,dentalCount=0,dentalRigidRanges=null,dentalRigidBytes=0,dentalRigidMatrixBytes=0;const dentalCpuCache={},dentalCpuStats={updates:0,transformed:0,reused:0};window.anatomyCpuDental=()=>({...dentalCpuStats});
window.anatomyDental=()=>({visible:showSkeleton,count:dental.teeth.length,fields:dental.fields.length,vertices:dentalCount,teeth:dental.teeth.map(t=>({id:t.id,parent:t.parent,center:AnatomyDental.transform(t.frame,t.center)}))});
window.anatomyGpuDental=()=>({enabled:gpuDental,staticBytes:dentalRigidBytes,matrixBytes:dentalRigidMatrixBytes,groups:dentalRigidRanges?.length||0});
function drawDental(){if(gpuDental){try{gl.bindBuffer(gl.ARRAY_BUFFER,dentalBuffer);if(!dentalRigidRanges){const batch=AnatomyDental.rigidBatch(dental);gl.bufferData(gl.ARRAY_BUFFER,batch.packed,gl.STATIC_DRAW);dentalRigidRanges=batch.ranges;if(typeof AnatomyRenderer.packedBounds==='function')for(const q of dentalRigidRanges)q.cameraBounds=AnatomyRenderer.packedBounds(batch.packed,6,q.first,q.count);dentalRigidBytes=batch.packed.byteLength;dentalCount=batch.packed.length/6;}dentalDirty=false;bindOffset(0);gl.uniform3f(tint,.94,.91,.83);gl.uniform1i(rigidEnabled,1);for(const q of dentalRigidRanges){const frame=frameNow(q.frame),stats=c20Stats?.dynamic?.dental;if(typeof AnatomyRenderer.cameraVisible==='function'&&typeof AnatomyRenderer.transformBounds==='function'&&!AnatomyRenderer.cameraVisible(gl,AnatomyRenderer.transformBounds(q.cameraBounds,frame),q.count/3)){if(stats){stats.fullTriangles+=q.count/3;stats.culledTriangles+=q.count/3;}continue;}gl.uniformMatrix4fv(rigidMatrix,false,AnatomyRenderer.rigidFrameMatrix(frame,rigidScratch));dentalRigidMatrixBytes+=64;gl.drawArrays(gl.TRIANGLES,q.first,q.count);if(stats){stats.fullTriangles+=q.count/3;stats.submittedTriangles+=q.count/3;stats.drawCalls++;}}}finally{gl.uniform1i(rigidEnabled,0);gl.bindBuffer(gl.ARRAY_BUFFER,buf);bindOffset(0);}return;}gl.bindBuffer(gl.ARRAY_BUFFER,dentalBuffer);if(dentalDirty){if(c20Enabled&&typeof AnatomyDental.verticesCached==='function'){const q=AnatomyDental.verticesCached(dental,dentalCpuCache);if(q.reset||q.ranges.length)c20Upload(dentalBuffer,q.packed,q.reset?null:q.ranges);dentalCount=q.packed.length/6;dentalCpuStats.updates++;dentalCpuStats.transformed+=q.transformed;dentalCpuStats.reused+=q.reused;}else{const v=AnatomyDental.vertices(dental);c20Upload(dentalBuffer,v);dentalCount=v.length/6;}dentalDirty=false;}bindOffset(0);gl.uniform3f(tint,.94,.91,.83);c20DrawDynamic(dentalBuffer,dentalCount,'dental');gl.bindBuffer(gl.ARRAY_BUFFER,buf);bindOffset(0);}
function muscle(name,id1,p1,id2,p2,r1,r2){muscles.push({name,a:anchor(id1,p1),b:anchor(id2,p2),r1,r2});}
for(const side of [1,-1]){const L=side===1, H=L?77:172,R=L?90:154,U=L?99:193,S=L?92:186,C=L?60:167,F=L?74:169,T=L?95:189,P=L?101:0,K=L?71:165;
const p=(x,y,z)=>[x*side,y,z];
muscle('Дельтовидная',C,p(125,-88,1340),H,p(193,-79,1195),38,30);
muscle('Дельтовидная задняя',S,p(135,-22,1325),H,p(193,-49,1195),30,25);
muscle('Бицепс',S,p(151,-95,1310),R,p(225,-109,1020),25,22);
muscle('Трицепс',S,p(145,-43,1300),U,p(222,-40,1040),30,25);
muscle('Большая грудная',198,p(28,-158,1270),H,p(177,-112,1280),42,25);
muscle('Широчайшая',P,p(90,-5,960),H,p(175,-40,1280),42,22);
muscle('Ягодичная',P,p(85,10,925),F,p(95,-8,735),53,43);
muscle('Прямая мышца бедра',P,p(104,-137,875),T,p(83,-126,350),38,32);
muscle('Латеральная широкая',F,p(117,-80,785),T,p(105,-110,365),40,32);
muscle('Задняя группа бедра',P,p(65,-5,785),T,p(82,-32,350),39,33);
muscle('Икроножная',F,p(82,-28,390),K,p(70,-24,-35),34,28);
muscle('Передняя большеберцовая',T,p(83,-120,340),T,p(70,-105,35),19,15);
}

let showJoints=false,jointDirty=true,jointCount=0;const ligamentSelections=new Set();
const jointShapes=[],jointBuf=gl.createBuffer();
function jointShape(name,id,p,r){if(id<0||!p.every(Number.isFinite))return;const a=anchor(id,p),axes=r.map((v,k)=>anchor(id,p.map((x,i)=>x+(i===k?v:0))));jointShapes.push({name,a,axes,r});}
for(let k=0;k<12;k++){const j=joints[k],t=k%6;const radii=[[19,19,19],[15,11,12],[9,7,9],[24,24,24],[18,15,15],[11,10,10]][t];if(t===0){continue;}else if(t===1){const side=Math.sign(j.p[0]);jointShape(j.name,j.ids[0],[side*210,-68,1042],[11,8,9]);}else jointShape(j.name,j.ids[0],j.p,radii);}
for(const g of [...fingerGroups,...toeGroups]){for(let n=0;n<g.ids.length;n++){const prev=n?g.ids[n-1]:g.met;if(prev<0)continue;const a=center(prev),b=center(g.ids[n]);jointShape(bones[g.ids[n]][0],g.ids[n],a.map((x,i)=>(x+b[i])/2),n?[2.8,2.8,2.8]:[4,3.5,4]);}}
for(const chain of [cervical,thoracic,lumbar])for(let n=0;n<chain.length-1;n++){const id=chain[n],a=center(id),b=center(chain[n+1]);jointShape(bones[id][0],id,a.map((x,i)=>(x+b[i])/2),[9,8,3]);}
// V6 experimental articular surfaces; approximate landmarks in mm.
const v6Articular=[];
for(const k of [0,6]){const j=joints[k],side=k===0?1:-1,h=j.ids[0],sc=k===0?92:186,p=j.p;
for(const [id,offset,r,sign,angle] of [[h,0,22,-side,1.05],[sc,-side*5,25,-side,0.65]]){
const c=p.map((x,i)=>x+(i===0?offset:0));const a=anchor(id,c),axes=[0,1,2].map(i=>anchor(id,c.map((x,l)=>x+(i===l?1:0))));v6Articular.push({a,axes,r,sign,angle});}}
// Reduced-order local cartilage compression; approximate opposing spherical caps.
function v6CartilageCompression(gap,thickness=2){const strain=Math.min(.3,Math.max(0,(thickness-gap)/thickness));return {strain,compression:thickness*strain,pressure:5e5*strain*(1+strain)};}
function v6CartilageTriangles(data){for(let idx=0;idx<v6Articular.length;idx++){const j=v6Articular[idx],other=v6Articular[idx^1],a=j.a.now,axes=j.axes.map(q=>sub(q.now,a));const oa=other.a.now,ox=unit(sub(other.axes[0].now,oa)).map(x=>x*other.sign);function v(i,k){const t=j.angle*i/8,p=2*Math.PI*k/24,n=[j.sign*Math.cos(t),Math.sin(t)*Math.cos(p),Math.sin(t)*Math.sin(p)];const normal=unit(a.map((_,h)=>axes.reduce((v,q,l)=>v+q[h]*n[l],0)));const base=a.map((x,h)=>x+j.r*normal[h]);const d=sub(base,oa),len=Math.hypot(...d),alignment=len>1e-8?d.reduce((v,x,h)=>v+x*ox[h],0)/len:-1;const gap=Math.abs(len-other.r);const c=alignment>=Math.cos(other.angle)?v6CartilageCompression(gap):{compression:0};const direction=idx%2===0?-1:1;return [...base.map((x,h)=>x+direction*c.compression*normal[h]),...normal];}for(let i=0;i<8;i++)for(let k=0;k<24;k++){const A=v(i,k),B=v(i+1,k),C=v(i+1,k+1),D=v(i,k+1);if(i>0)data.push(...A,...B,...D);data.push(...B,...C,...D);}}}
// Experimental registered-by-offset ligament bands; mm geometry, SI force.
const v6Bands=[];
for(const k of [0,6]){const j=joints[k],side=k===0?1:-1,sc=k===0?92:186;
for(const [name,a,b] of [['SGHL',[-12,-8,17],[8,-10,12]],['MGHL',[-15,-13,0],[10,-12,-8]],['IGHL anterior',[-12,-12,-15],[12,-10,-24]],['IGHL posterior',[-12,12,-15],[12,10,-24]],['CHL',[-18,0,24],[9,0,14]]]){
const point=q=>j.p.map((x,i)=>x+q[i]*(i===0?side:1));const A=anchor(sc,point(a)),B=anchor(j.ids[0],point(b));v6Bands.push({name,k,A,B,bones:[sc,j.ids[0]],slack:Math.hypot(...sub(B.rest,A.rest))/1000*1.05});}}
function v6BandState(a,b,slack){const d=sub(b,a),L=Math.hypot(...d)/1000,e=Math.max(0,L-slack),tension=e<.005?1000*e*e/.01:1000*(e-.0025);return {L,tension};}
// Slack bands use a curved centreline; taut bands straighten, with fixed bone anchors.
function v6BandCurve(a,z,slack){const d=sub(z,a),L=Math.hypot(...d),u=unit(d),ref=Math.abs(u[2])<.9?[0,0,1]:[0,1,0],v=unit([u[1]*ref[2]-u[2]*ref[1],u[2]*ref[0]-u[0]*ref[2],u[0]*ref[1]-u[1]*ref[0]]);const target=Math.max(L,slack*1000),N=12;const curve=h=>Array.from({length:N+1},(_,i)=>a.map((x,j)=>x+d[j]*i/N+v[j]*h*Math.sin(Math.PI*i/N)));const length=p=>p.slice(1).reduce((sum,q,i)=>sum+Math.hypot(...sub(q,p[i])),0);let lo=0,hi=target;for(let i=0;i<20;i++){const m=(lo+hi)/2;if(length(curve(m))<target)lo=m;else hi=m;}return {points:curve(target-L<1e-8?0:(lo+hi)/2),L,target};}
function v6BandTriangles(data,bands=v6Bands){for(const b of bands){if(ligamentSelections.size&&!ligamentSelections.has('shoulder:'+b.k+':'+b.name))continue;const visual=legacyVisualBands[v6Bands.indexOf(b)];if(visual){const packed=AnatomyLigaments.legacyVisualMesh(visual);for(const n of packed)data.push(n);}}}
function bandTorque(a,b,p,slack){const d=a.map((x,i)=>(x-b[i])/1000), L=Math.hypot(...d),e=Math.max(0,L-slack),t=e<.005?1000*e*e/.01:1000*(e-.0025),f=d.map(x=>L?t*x/L:0),r=b.map((x,i)=>(x-p[i])/1000);return {force:f,torque:[r[1]*f[2]-r[2]*f[1],r[2]*f[0]-r[0]*f[2],r[0]*f[1]-r[1]*f[0]],tension:t};}
window.v6ShoulderBandLoads=()=>[0,6].map(k=>({side:k,bands:v6Bands.filter(b=>b.k===k).map(b=>({name:b.name,...bandTorque(b.A.now,b.B.now,v6Articular[k===0?0:2].a.now,b.slack)}))}));
// V6 experimental generalized-coordinate feedback; radians, metres, seconds.

function v6ShoulderImpulse(k,activation=.35,duration=.1){if(![0,6].includes(k)||!Number.isFinite(activation)||activation<0||activation>1||!Number.isFinite(duration)||duration<=0||duration>.2)throw Error('Invalid V6 input');const m=joints[k].m[1],rad=Math.PI/180,lo=m.lo*rad,hi=m.hi*rad;const bands=v6Bands.filter(b=>b.k===k);const paths=muscles.filter(b=>b.name.startsWith('Дельтовидная')&&Math.sign(b.a.rest[0])===(k===0?1:-1));const all=[...bands,...paths];const lengths=()=>all.map(b=>Math.hypot(...sub(b.B?b.B.now:b.b.now,b.A?b.A.now:b.a.now))/1000);let q=m.value*rad,w=0;const start=q,dt=duration/Math.ceil(duration/.005),steps=Math.ceil(duration/.005);const oldProbe=ikProbe;let tau=0;try{ikProbe=true;for(let i=0;i<steps;i++){const a=Math.max(lo,q-.001),b=Math.min(hi,q+.001);if(b<=a)break;m.value=a/rad;applyPose();const la=lengths();m.value=b/rad;applyPose();const lb=lengths();m.value=q/rad;applyPose();const L=lengths();tau=0;for(let j=0;j<all.length;j++){const force=j<bands.length?v6BandState(all[j].A.now,all[j].B.now,all[j].slack).tension:activation*100;tau-=force*(lb[j]-la[j])/(b-a);}({q,w}=v6StepScalar(q,w,tau,dt,lo,hi));}m.value=q/rad;}finally{ikProbe=oldProbe;syncJoint(false);applyPose();}return {start:start/rad,end:q/rad,torque:tau,steps,bands:bands.length,musclePaths:paths.length};}
window.v6ShoulderImpulse=v6ShoulderImpulse;
window.v6LigamentDiagnostics=()=>v6Bands.map(b=>({name:b.name,side:b.k,...v6BandState(b.A.now,b.B.now,b.slack)}));

let v6CartilageEnd=0;
function drawLegacyJointMarkers(){if(jointDirty){const data=[];for(const j of jointShapes){const a=j.a.now,axes=j.axes.map(q=>sub(q.now,a));function vert(i,k){const t=Math.PI*i/8,p=2*Math.PI*k/12,n=[Math.sin(t)*Math.cos(p),Math.sin(t)*Math.sin(p),Math.cos(t)];const xyz=a.map((x,h)=>x+axes.reduce((v,q,l)=>v+q[h]*n[l],0));const normal=unit(a.map((_,h)=>axes.reduce((v,q,l)=>v+q[h]*n[l]/(j.r[l]*j.r[l]),0)));return [...xyz,...normal];}for(let i=0;i<8;i++)for(let k=0;k<12;k++){const A=vert(i,k),B=vert(i+1,k),C=vert(i+1,k+1),D=vert(i,k+1);data.push(...A,...B,...C,...A,...C,...D);}}v6CartilageTriangles(data);v6CartilageEnd=data.length/6;v6BandTriangles(data);gl.bindBuffer(gl.ARRAY_BUFFER,jointBuf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.DYNAMIC_DRAW);jointCount=data.length/6;jointDirty=false;}gl.bindBuffer(gl.ARRAY_BUFFER,jointBuf);bindOffset(0);gl.uniform3f(tint,.25,.58,.85);gl.drawArrays(gl.TRIANGLES,0,v6CartilageEnd);gl.uniform3f(tint,.88,.81,.65);gl.drawArrays(gl.TRIANGLES,v6CartilageEnd,jointCount-v6CartilageEnd);gl.bindBuffer(gl.ARRAY_BUFFER,buf);bindOffset(0);}
const kneeLigaments=AnatomyLigaments.create(bones,v,anchor);
const pclCandidates=AnatomyLigaments.createPclCandidates(bones,v,anchor);
const reviewedPclCandidates=AnatomyLigaments.createReviewedPclCandidates(bones,v,pclCandidates.bands,{left:joints[4].p,right:joints[10].p},anchor);
const elbowLigaments=AnatomyLigaments.createElbows(bones,v,anchor);
const jawLigaments=AnatomyLigaments.createJaw(bones,v,anchor,AnatomyJaw.data.centers);
const hipLigaments=AnatomyLigaments.createHips(bones,v,anchor,[joints[3].p,joints[9].p]);
const ankleLigaments=AnatomyLigaments.createAnkles(bones,v,anchor,[joints[5].ids,joints[11].ids]);
const handLigaments=AnatomyLigaments.createHands(bones,v,anchor,[joints[2].ids,joints[8].ids],fingerGroups);
const shoulderLigaments=AnatomyLigaments.createShoulders(bones,v,anchor);
const spineLigaments=AnatomyLigaments.createSpine(bones,v,anchor,[...cervical.slice(1),...thoracic,...lumbar,195]);
const axialEndLigaments=AnatomyLigaments.createAxialEnds(bones,v,anchor);
const cartilageMeshes=AnatomyCartilage.create(cartilageData,anchor,bones,v);
const thoraxLigaments=AnatomyLigaments.createThorax(bones,v,anchor,thoracic,cartilageMeshes);
window.anatomyCostalAttachments=()=>AnatomyCartilage.diagnostics(cartilageMeshes);
const ligamentGroups=[
 ['knee','Колено',{bands:kneeLigaments,errors:[]}],['elbow','Локоть',elbowLigaments],['jaw','Челюсть',jawLigaments],['hip','Тазобедренный сустав',hipLigaments],['ankle','Голеностоп',ankleLigaments],['hand','Кисть',handLigaments],['shoulder-girdle','Плечевой пояс',shoulderLigaments],['spine','Позвоночник',spineLigaments],['axial','Таз и шея',axialEndLigaments],['thorax','Грудная клетка',thoraxLigaments]
];
AnatomyLigaments.registerAttachments(ligamentGroups,bones,v,anchor,indices);
const legacyVisualBands=AnatomyLigaments.createLegacyVisualBands(v6Bands,bones,v,anchor,indices);
const legacyVisualGroup=['legacy-shoulder','Плечевые связки V6',{bands:legacyVisualBands}];
const ligamentMaterialProfiles=AnatomyLigaments.fibreMaterialProfiles(ligamentGroups.flatMap(([, ,g])=>[...g.bands,...(g.rings||[])]));
window.anatomyEnthesisPerformance=()=>AnatomyLigaments.footprintPerformance([...ligamentGroups,legacyVisualGroup]);
window.anatomySpinalSeamAudit=()=>AnatomyLigaments.spinalSeamAudit(spineLigaments);
window.anatomyEnthesisCoverage=()=>({version:'C49',groups:AnatomyLigaments.enthesisCoverage([...ligamentGroups,legacyVisualGroup]),legacyShoulderBands:v6Bands.length,clinicalValidated:false});
window.anatomyEnthesisDetails=(group=null)=>{const all=[...ligamentGroups,legacyVisualGroup];if(group!==null&&!all.some(([key])=>key===group))throw Error('Unknown ligament group');return AnatomyLigaments.enthesisDetails(all.filter(([key])=>group===null||key===group));};
window.anatomyLegacyShoulderVisualAudit=()=>legacyVisualBands.map(b=>({id:b.id,side:b.side,registration:b.visualRegistration,registrationMm:b.registrationMm,...AnatomyLigaments.auditTopology(AnatomyLigaments.legacyVisualMesh(b))}));
window.anatomyLigamentScaleAudit=(heightCm=Number(height.value),topology=true)=>AnatomyLigamentScaleAudit.inspect({bones,vertices:v,groups:ligamentGroups,ligaments:AnatomyLigaments,study:AnatomyLigamentStudyV1,heightCm,topology});
const ligamentKey=(group,b)=>group+':'+b.side+':'+b.id;
const ligamentVisible=(group,b)=>!ligamentSelections.size||ligamentSelections.has(ligamentKey(group,b));
// Opt-in preview only: limit the experiment to one anatomical group at a time.
let ligamentCorrectionGroup=null,ligamentMechanicsGroup=null,ligamentAutoContact=true;const ligamentIndividualKeys=new Set();
function ligamentOwnerDistance(field,p){
 if(!field||!sdfContainsWorld(field,...p))return null;
 const d=sdfWorldSample(field,...p);
 return Number.isFinite(d)?d:null;
}

// MP48b: only reuse deterministic clear/no-field contact results. Requery the
// original broad-phase region so a newly approaching bone cannot be missed.
function mp48LigamentLocalCache(){
 let saved=new WeakMap(),pending=new WeakMap(),flights=new WeakMap(),identities=new WeakMap(),identitySerial=0;
 const archiveLimit=Math.max(0,Math.min(4*1024*1024,Number(arguments[0])||0)),archive=new Map();let archiveBytes=0;
 const archiveKey=(b,key)=>identity(b)+':'+key;
 const identity=q=>{if(!q||typeof q!=='object')return q;if(!identities.has(q))identities.set(q,++identitySerial);return identities.get(q);};
 const stats={checks:0,reused:0,misses:0,recorded:0,clears:0,flightReused:0,regionalRevisionReused:0,archiveHits:0,archiveRestores:0,archiveEvictions:0};
 function snapshot(region,fields){
  if(!region||!region.min.every(Number.isFinite)||!region.max.every(Number.isFinite)||!Number.isFinite(region.pad)||fields.some(f=>!f.worldBounds))return null;
  return {region:{min:region.min.slice(),max:region.max.slice(),pad:region.pad},fields:fields.map(identity),grids:fields.map(f=>identity(f.d)),quant:fields.map(f=>f.quant),frames:fields.map(f=>JSON.stringify([f.contactOrigin,f.contactAxes,f.o,f.n,f.step,f.worldBounds]))};
 }
 function matches(q,query){
  const fields=query(q.region);
  return fields.length===q.fields.length&&fields.every((f,i)=>identity(f)===q.fields[i]&&identity(f.d)===q.grids[i]&&Object.is(f.quant,q.quant[i])&&JSON.stringify([f.contactOrigin,f.contactAxes,f.o,f.n,f.step,f.worldBounds])===q.frames[i]);
 }
 function key(b,base,poseRevision,fieldRevision,query,eligible){
  const fallback=JSON.stringify([base,poseRevision,fieldRevision]);stats.checks++;
  const q=saved.get(b);
  if(eligible&&q&&q.base===base&&matches(q,query)){
   stats.reused++;if(q.fieldRevision!==fieldRevision)stats.regionalRevisionReused++;
   pending.set(b,{base,fieldRevision,key:q.key});return {key:q.key,report:q.report};
  }
  saved.delete(b);
  if(eligible&&archiveLimit){
   for(const [id,entry] of archive){if(entry.band!==b||entry.base!==base||!matches(entry,query))continue;
    archive.delete(id);archive.set(id,entry);const {mesh,band,...metadata}=entry;saved.set(b,metadata);pending.set(b,{base,fieldRevision,key:entry.key});stats.archiveHits++;return {key:entry.key,report:entry.report,archived:true};
   }
  }
  const flight=flights.get(b);
  if(eligible&&flight&&flight.base===base&&matches(flight,query)){
   stats.flightReused++;pending.set(b,{base,fieldRevision,key:flight.key});return {key:flight.key,report:null};
  }
  stats.misses++;if(eligible)pending.set(b,{base,fieldRevision,key:fallback});else pending.delete(b);
  return {key:fallback,report:null};
 }
 function record(b,region,fields,report,eligible,mesh=null){
  const q=pending.get(b),s=eligible&&q?snapshot(region,fields):null;
  if(!s){saved.delete(b);return;}const entry={...q,...s,report};saved.set(b,entry);stats.recorded++;
  if(archiveLimit&&mesh&&mesh.length*4<=archiveLimit&&mesh.length>0&&mesh.length%18===0){
   const id=archiveKey(b,q.key),old=archive.get(id);if(old){archiveBytes-=old.mesh.byteLength;archive.delete(id);}
   const copy=new Float32Array(mesh);while(archive.size&&(archiveBytes+copy.byteLength>archiveLimit||archive.size>=64)){const k=archive.keys().next().value;archiveBytes-=archive.get(k).mesh.byteLength;archive.delete(k);stats.archiveEvictions++;}
   archive.set(id,{...entry,band:b,mesh:copy});archiveBytes+=copy.byteLength;
  }
 }
 function restore(b,signature){const q=pending.get(b),entry=archive.get(archiveKey(b,signature));if(!entry||q?.key!==signature||q.base!==entry.base)return null;archive.delete(archiveKey(b,signature));archive.set(archiveKey(b,signature),entry);stats.archiveRestores++;return {mesh:entry.mesh,report:entry.report};}
 function begin(b,region,fields,signature){
  const q=pending.get(b),s=q?.key===signature?snapshot(region,fields):null;
  if(s)flights.set(b,{...q,...s,b});else flights.delete(b);
 }
 function current(b,signature,query){const flight=flights.get(b);return !!(flight&&flight.key===signature&&pending.get(b)?.key===signature&&matches(flight,query));}
 return {key,record,restore,begin,current,finish(b){if(b)flights.delete(b);else flights=new WeakMap();},clear(){saved=new WeakMap();pending=new WeakMap();flights=new WeakMap();archive.clear();archiveBytes=0;stats.clears++;},stats:()=>({...stats,archiveBytes,archiveEntries:archive.size,archiveLimit})};
}

const mp48bEnabled=c20Enabled&&!c20TestMode&&new URLSearchParams(location.search).get('localLigamentReuse')!=='0',mp48bCache=mp48LigamentLocalCache(new URLSearchParams(location.search).get('ligamentGeometryWorker')==='3'&&new URLSearchParams(location.search).get('ligamentCanonicalReplay')!=='0'&&new URLSearchParams(location.search).get('ligamentStableContact')!=='0'&&new URLSearchParams(location.search).get('ligamentPoseArchive')!=='0'?4*1024*1024:0);
function mp48bNear({min,max,pad}){return (mp23Enabled?mp23SdfIndex.query(min,max,pad):shoulderFields.filter(f=>f.worldBounds&&f.worldBounds.every(([lo,hi],k)=>hi>=min[k]-pad&&lo<=max[k]+pad))).filter(f=>f.id>=0&&f.id<bones.length);}
// MP69: retain canonical corrected contact only if the local inputs are exact,
 // the job started without a temporal prior, and its final audit is known and clear.
function mp69ContactReusable(report,hadPrior,settling){
 return !!(report&&!hadPrior&&!settling&&!report.temporal?.accepted&&(report.status==='no-local-fields'||report.after?.penetratingSamples===0&&report.after?.unknownSamples===0));
}
const mp69StableReuse=mp48bEnabled&&new URLSearchParams(location.search).get('ligamentGeometryWorker')==='3'&&new URLSearchParams(location.search).get('ligamentStableContact')!=='0';
// MP72: canonical replay preserves the audit, including residual/unknown samples.
// No temporal prior or accepted temporal blend; exact geometry and local field identity are mandatory.
function mp72ContactReplayable(report,hadPrior,settling){
 if(!report||hadPrior||settling||report.temporal?.accepted)return false;
 if(report.status==='no-local-fields')return true;
 const a=report.after;
 return !!a&&Number.isSafeInteger(a.penetratingSamples)&&a.penetratingSamples>=0&&Number.isSafeInteger(a.unknownSamples)&&a.unknownSamples>=0;
}
const mp72Enabled=mp69StableReuse&&new URLSearchParams(location.search).get('ligamentCanonicalReplay')!=='0';
const mp69Stats={canonicalRecorded:0,canonicalReused:0,residualRecorded:0,unknownRecorded:0,residualReused:0,unknownReused:0};
function mp72Reusable(report,prior,settling){return mp72Enabled?mp72ContactReplayable(report,prior,settling):mp69ContactReusable(report,prior,settling);}
function mp72Recorded(report){report.canonicalLocalContact=true;mp69Stats.canonicalRecorded++;if(report.after?.penetratingSamples>0)mp69Stats.residualRecorded++;if(report.after?.unknownSamples>0)mp69Stats.unknownRecorded++;}
function mp48bSignature(b,parts,contact,correction=false,mode=null,N=0,S=0){
 if(!mp48bEnabled||!contact)return JSON.stringify([...parts,contact?c20PoseRevision:null,contact?c20FieldRevision:null]);
 const eligible=!correction&&(mp69StableReuse||!ligamentTemporalHistory.has(b))&&!ligamentSettlePending.has(b);
 const exact=mp69StableReuse&&mode?JSON.stringify([parts,mp61GeometryKey(b,mode,N,S)]):JSON.stringify(parts);
 const q=mp48bCache.key(b,exact,c20PoseRevision,c20FieldRevision,mp48bNear,eligible);
 if(q.report&&(ligamentContactReports.get(b)===q.report||q.archived)){if(q.archived){ligamentContactReports.set(b,q.report);ligamentTemporalHistory.delete(b);}q.report.poseRevision=c20PoseRevision;q.report.fieldRevision=c20FieldRevision;q.report.reusedLocalMesh=true;if(q.report.canonicalLocalContact){mp69Stats.canonicalReused++;if(q.report.after?.penetratingSamples>0)mp69Stats.residualReused++;if(q.report.after?.unknownSamples>0)mp69Stats.unknownReused++;}}
 return q.key;
}
window.anatomyLocalLigaments=()=>({enabled:mp48bEnabled,...mp48bCache.stats(),stableCorrected:mp69StableReuse,canonicalReplay:mp72Enabled,...mp69Stats,scope:'exact local dependencies; canonical replay preserves residual and unknown audit counts'});
function ligamentPushFor(b,individual=false,packed=null){
 const a=(b.A||b.path?.[0]).now,z=(b.B||b.path?.at(-1)).now,pad=Math.max(b.width,b.depth)+Math.abs(b.bow||0)+(['ACL','PCL','PCL-AL','PCL-PM'].includes(b.id)?14:8);
 const min=a.map((x,k)=>Math.min(x,z[k])),max=a.map((x,k)=>Math.max(x,z[k]));
 if(packed)for(let i=0;i<packed.length;i+=6)for(let k=0;k<3;k++){min[k]=Math.min(min[k],packed[i+k]);max[k]=Math.max(max[k],packed[i+k]);}
 const near=mp48bNear({min,max,pad});
 const push=createLigamentContactPush(near,individual);push.queryRegion={min,max,pad};
 return push;
}
const mp36ClearContact=typeof AnatomyLigaments.createClearContactCache==='function'&&c20Enabled&&new URLSearchParams(location.search).get('localLigamentContact')!=='0'?AnatomyLigaments.createClearContactCache():null;
const mp22ContactStats={scopes:0,hits:0,misses:0,vectorHits:0,vectorMisses:0,evictions:0};const ligamentContactReports=new WeakMap();let ligamentContactVisible=[];
let ligamentTemporalHistory=new WeakMap();const ligamentSettleRevision=new WeakMap(),ligamentSettlePending=new Set();let ligamentSettleTimer=null;
function resetLigamentTemporal(){mp64Epoch++;mp64Plan.clear();mp52Stop();mp48bCache.clear();ligamentTemporalHistory=new WeakMap();ligamentSettlePending.clear();if(ligamentSettleTimer!==null)clearTimeout(ligamentSettleTimer);ligamentSettleTimer=null;}
function scheduleLigamentSettle(b){
 ligamentSettlePending.add(b);if(ligamentSettleTimer!==null)clearTimeout(ligamentSettleTimer);
 ligamentSettleTimer=setTimeout(()=>{mp64Epoch++;ligamentSettleTimer=null;for(const item of ligamentSettlePending){ligamentTemporalHistory.delete(item);ligamentSettleRevision.set(item,(ligamentSettleRevision.get(item)||0)+1);}ligamentSettlePending.clear();jointDirty=true;if(showJoints)render();},180);
}
function automaticLigamentMesh(b,data,N,S,knownPush=null){
 if(!ligamentAutoContact)return data;
 const rawPush=knownPush||ligamentPushFor(b,false,data),push=c20Enabled&&typeof AnatomyLigaments.contactQueryScope==='function'?AnatomyLigaments.contactQueryScope(rawPush):rawPush,report={poseRevision:c20PoseRevision,fieldRevision:c20FieldRevision,nearFields:push.nearCount,id:b.id||b.name,side:b.side,bones:b.bones?.slice()||[]};
 let out=data,hadPrior=false;
 if(push.nearCount){
  out=mp36ClearContact?mp36ClearContact.run(b,data,N,S,rawPush.localFields,c20FieldRevision,r=>AnatomyLigaments.autoContactPacked(data,N,S,push,r),report):AnatomyLigaments.autoContactPacked(data,N,S,push,report);
  const now=performance.now();let h=ligamentTemporalHistory.get(b);
  if(!h||h.fieldRevision!==c20FieldRevision||h.poseRevision!==c20PoseRevision-1||now-h.time>250)h={};hadPrior=!!h.previous;
  if(!report.after?.unknownSamples&&(out!==data||h.previous))out=AnatomyLigaments.stabilizeContactPacked(data,out,N,S,push,h,report);
  if(h.previous&&!report.after?.unknownSamples){h.fieldRevision=c20FieldRevision;h.poseRevision=c20PoseRevision;h.time=now;ligamentTemporalHistory.set(b,h);}else ligamentTemporalHistory.delete(b);
  if(report.temporal?.accepted)scheduleLigamentSettle(b);else ligamentSettlePending.delete(b);
 }else{report.status='no-local-fields';ligamentTemporalHistory.delete(b);ligamentSettlePending.delete(b);}
 if(push.contactScopeStats){report.sharedQueryCache=push.contactScopeStats();for(const k of ['hits','misses','vectorHits','vectorMisses','evictions'])mp22ContactStats[k]+=report.sharedQueryCache[k];mp22ContactStats.scopes++;}const canonical=mp69StableReuse&&(mp72Enabled||out!==data)&&mp72Reusable(report,hadPrior,ligamentSettlePending.has(b));if(canonical)mp72Recorded(report);ligamentContactReports.set(b,report);if(mp48bEnabled)mp48bCache.record(b,rawPush.queryRegion,rawPush.localFields,report,canonical||!ligamentTemporalHistory.has(b)&&!ligamentSettlePending.has(b)&&(!rawPush.nearCount||(out===data&&report.after?.penetratingSamples===0&&report.after?.unknownSamples===0)),canonical?out:null);return out;
}
window.anatomyLigamentSurfaceReport=()=>{const fields=new Set(shoulderFields.filter(f=>f.id>=0&&f.id<bones.length).map(f=>f.id));const reports=(showJoints&&ligamentAutoContact?ligamentContactVisible:[]).map(({key,b})=>{const r=ligamentContactReports.get(b);return {key,id:b.id||b.name,side:b.side,missingAnchorFields:(b.bones||[]).filter(id=>!fields.has(id)),...(r&&r.poseRevision===c20PoseRevision&&r.fieldRevision===c20FieldRevision?r:{status:'not-currently-audited'})};});return {enabled:ligamentAutoContact,loadedBoneFields:fields.size,totalBones:bones.length,completeFieldCoverage:fields.size===bones.length,remainingModels:reports.filter(r=>r.after?.penetratingSamples>0).length,unknownModels:reports.filter(r=>!r.after||r.after.unknownSamples>0||r.missingAnchorFields.length>0).length,reports,clinicalValidated:false};};
window.anatomyLigamentAutoContact=(enabled)=>{if(enabled!==undefined){ligamentAutoContact=!!enabled;resetLigamentTemporal();jointDirty=true;render();}const count=new Set(shoulderFields.filter(f=>f.id>=0&&f.id<bones.length).map(f=>f.id)).size;return {enabled:ligamentAutoContact,loadedBoneFields:count,totalBones:bones.length,completeFieldCoverage:count===bones.length,clinicalValidated:false};};
window.anatomyLigamentCorrection=(group=null)=>{
 if(group!==null&&!ligamentGroups.some(([key])=>key===group))throw Error('Unknown ligament group');
 ligamentCorrectionGroup=group;jointDirty=true;render();
 return {group,enabled:group!==null,annularAndLegacyExcluded:true,maxDisplacementMm:group==='knee'?12:6,defaultDisplacementMm:6,experimentalCruciateRouting:group==='knee',clinicalValidated:false};
};
window.anatomyLigamentMechanics=(group=null)=>{
 if(group!==null&&!ligamentGroups.some(([key])=>key===group))throw Error('Unknown ligament group');
 ligamentMechanicsGroup=group;jointDirty=true;render();
 return {group,enabled:group!==null,clinicalValidated:false};
};
// Session-only individual calibration; does not mutate skeleton, anchors or joint ranges.
const ligamentLimitProfiles=new Map();
const ligamentLimitModels=new Map(ligamentGroups.flatMap(([group,,g])=>g.bands.map(b=>[ligamentKey(group,b),{group,b}])));
window.anatomyLigamentIndividualCorrection=(keys=[])=>{
 if(!Array.isArray(keys)||keys.length>4||keys.some(k=>!ligamentLimitModels.has(k)))throw Error('Select up to four supported ligament bands');
 ligamentIndividualKeys.clear();for(const key of keys)ligamentIndividualKeys.add(key);
 jointDirty=true;render();
 return {keys:[...ligamentIndividualKeys],sessionOnly:true,anchorsFixed:true,clinicalValidated:false};
};
window.anatomyLigamentSetLimit=(key,profile=null)=>{
 if(!ligamentLimitModels.has(key))throw Error('Unknown or unsupported ligament model');
 if(profile===null)ligamentLimitProfiles.delete(key);
 else ligamentLimitProfiles.set(key,AnatomyLigaments.validateLimit(profile));
 return {key,profile:ligamentLimitProfiles.get(key)||null,sessionOnly:true,blocksJoints:false};
};
window.anatomyLigamentLimits=({group=null}={})=>{
 if(group!==null&&!ligamentGroups.some(([key])=>key===group))throw Error('Unknown ligament group');
 const reports=[...ligamentLimitModels].filter(([,v])=>group===null||v.group===group).map(([key,{group,b}])=>({key,group,id:b.id,side:b.side,...AnatomyLigaments.limitState(b,ligamentLimitProfiles.get(key)||null)}));
 return {models:reports.length,calibrated:reports.filter(x=>x.status!=='uncalibrated').length,uncalibrated:reports.filter(x=>x.status==='uncalibrated').length,warnings:reports.filter(x=>x.status==='warning').length,overLimit:reports.filter(x=>x.status==='over-limit').length,reports,blocksJoints:false,clinicalValidated:false};
};
// Explicit on-demand interaction audit. Only current posed muscle geometry is admitted.
const ligamentTissueIndexCache=AnatomyLigaments.createTissueIndexCache(4);
let ligamentTissueRevision=0;
window.anatomyLigamentTissueCache=()=>({...ligamentTissueIndexCache.stats(),revision:ligamentTissueRevision});
window.anatomyLigamentMuscleContact=({group='elbow',radiusMm=2,mode='vertices',clearancePreview=false,clearanceMm=1}={})=>{
 if(!['elbow','shoulder-girdle'].includes(group))throw Error('Muscle contact audit currently supports shoulder and elbow');
 if(!Number.isFinite(radiusMm)||radiusMm<=0||radiusMm>10)throw Error('Invalid proximity radius');
 if(!['vertices','surface'].includes(mode))throw Error('Unknown tissue audit mode');
 if(clearancePreview&&(mode!=='surface'||!Number.isFinite(clearanceMm)||clearanceMm<=0||clearanceMm>radiusMm))throw Error('Invalid tissue clearance configuration');
 const sets=ligamentGroups.find(([key])=>key===group)[2],reports=[],coverage=[];
 if(!muscleDirty&&showMuscles)prepareSdfContact();
 const fields=clearancePreview?shoulderFields.filter(f=>Number.isInteger(f.id)&&f.id>=0&&f.id<bones.length):[];
 const completeBoneCoverage=clearancePreview&&new Set(fields.map(f=>f.id)).size===bones.length;
 const bonePenalty=p=>{if(!completeBoneCoverage)return null;let depth=0;for(const f of fields){const d=ligamentOwnerDistance(f,p);if(d!==null)depth=Math.max(depth,-d-.5);}return depth;};
 for(const [side,k] of [['left',0],['right',6]]){
  const meshes=anatomyMeshes.filter(m=>m.k===k),current=meshes.filter(m=>showMuscles&&!muscleDirty&&m.ligamentContactPose===c20PoseRevision&&m.ligamentContactFields===c20FieldRevision&&lastComputed.includes(m.name));
  const indexKey=JSON.stringify([ligamentTissueRevision,c20PoseRevision,c20FieldRevision,side,mode,radiusMm,current.map(m=>m.name)]);
  const index=ligamentTissueIndexCache.get(indexKey,()=>{
   const points=[],triangles=[];
   const point=(m,i)=>[m.pos[3*i],m.pos[3*i+1],m.pos[3*i+2]];
   const kind=(m,i)=>{const w=m.points[i*4+3],edge=Math.min(w,1-w),width=m.del?(w<.5?.009:.075):.23;return edge<width?'tendon-region':'muscle';};
   for(const m of current){
    if(mode==='vertices'){
     for(let i=0;i<m.pos.length/3;i++)points.push({point:point(m,i),kind:kind(m,i),mesh:m.name});
    }else{
     for(let i=0;i<m.faces.length;i+=3){
      const ids=[m.faces[i],m.faces[i+1],m.faces[i+2]],labels=ids.map(j=>kind(m,j));
      triangles.push({points:ids.map(j=>point(m,j)),kind:labels.every(x=>x===labels[0])?labels[0]:'mixed-region',mesh:m.name});
     }
    }
   }
   return mode==='surface'?AnatomyLigaments.triangleProximityIndex(triangles,radiusMm):AnatomyLigaments.proximityIndex(points,radiusMm);
  });
  coverage.push({side,availableMeshes:current.length,totalMeshes:meshes.length,indexedVertices:mode==='vertices'?index.indexed:0,indexedTriangles:mode==='surface'?index.indexed:0});
  for(const [list,ring] of [[sets.bands,false],[sets.rings||[],true]])for(const b of list.filter(b=>b.side===side)){
   const individual=ligamentIndividualKeys.has(ligamentKey(group,b));
   const result=index.indexed?AnatomyLigaments.bandProximity(b,index,ring,!ring&&(ligamentCorrectionGroup===group||individual)?ligamentPushFor(b,individual):null,ligamentMechanicsGroup===group):null;
   let clearance=null;
   if(clearancePreview){
    if(ring||!index.indexed||!completeBoneCoverage||current.length!==meshes.length)clearance={status:'unavailable',reason:ring?'annular-excluded':!completeBoneCoverage?'incomplete-bone-fields':'incomplete-muscle-coverage'};
    else{
     const data=AnatomyLigaments.mesh(b,12,10,ligamentPushFor(b,individual),ligamentMechanicsGroup===group);
     const {data:previewData,...summary}=AnatomyLigaments.tissueClearance(b,data,index,bonePenalty,clearanceMm);
     clearance=summary;
    }
   }
   reports.push({clearance,key:ligamentKey(group,b),side,status:!result?'unavailable':result.nearMuscle+result.nearTendon+result.nearMixed?'nearby-vertices':'none-sampled',...result,completeMuscleCoverage:current.length===meshes.length&&meshes.length>0});
  }
 }
 return {group,radiusMm,mode,coverage,reports,indexCache:ligamentTissueIndexCache.stats(),clearancePreview,clearanceMm:clearancePreview?clearanceMm:null,completeBoneCoverage:clearancePreview?completeBoneCoverage:null,previewOnly:true,poseRevision:c20PoseRevision,vertexProximityOnly:mode==='vertices',sampledSurfaceDistance:mode==='surface',signedPenetration:false,forceCoupling:false,clinicalValidated:false};
};
// On-demand geometry audit; no mutation of the current pose or render buffers.
window.anatomyLigamentAttachmentAudit=({group=null,corrected=false}={})=>{
 if(group!==null&&!ligamentGroups.some(([key])=>key===group))throw Error('Unknown ligament group');
 prepareSdfContact();
 const fields=new Map(shoulderFields.filter(f=>Number.isInteger(f.id)&&f.id>=0&&f.id<bones.length).map(f=>[f.id,f]));
 const sample=(id,p)=>ligamentOwnerDistance(fields.get(id),p),reports=[];
 for(const [key,,g] of ligamentGroups){
  if(group!==null&&key!==group)continue;
  for(const b of g.bands){
   reports.push({key:ligamentKey(key,b),group:key,...AnatomyLigaments.auditAttachment(b,sample,corrected?ligamentPushFor(b):null)});
  }
 }
 const endpoints=reports.flatMap(r=>r.attachments);
 return {models:reports.length,endpoints:endpoints.length,unknownEndpoints:endpoints.filter(a=>a.ownerFieldSampleMm===null).length,softEndpoints:endpoints.filter(a=>a.softTissueEndpoint).length,insideExitEndpoints:endpoints.filter(a=>a.insideSamples>0).length,corrected,reports,clinicalValidated:false};
};
window.anatomyLigamentGeometryAudit=({group=null,corrected=false,mechanics=false}={})=>{
 if(group!==null&&!ligamentGroups.some(([key])=>key===group))throw Error('Unknown ligament group');
 if(corrected)prepareSdfContact();
 const reports=[];
 for(const [key,,g] of ligamentGroups){
  if(group!==null&&key!==group)continue;
  for(const [list,ring] of [[g.bands,false],[g.rings||[],true]])for(const b of list){
   const data=ring?AnatomyLigaments.ringMesh(b):AnatomyLigaments.mesh(b,12,10,corrected?ligamentPushFor(b):null,mechanics);
   reports.push({key:ligamentKey(key,b),group:key,side:b.side,...AnatomyLigaments.auditTopology(data),registrationMm:b.registrationMm});
  }
 }
 return {models:reports.length,closed:reports.filter(r=>r.closed).length,flagged:reports.filter(r=>!r.closed||r.nonUnitNormals||r.reversedNormals).length,reports,corrected,mechanics,legacyShoulderBandsExcluded:true,selfIntersectionsVerified:false,clinicalValidated:false};
};
// Read-only measurement of actual corrected geometry; no implied clinical force.
window.anatomyLigamentTension=({group=null,corrected=false,mechanics=false,individualKeys=[]}={})=>{
 if(group!==null&&!ligamentGroups.some(([key])=>key===group))throw Error('Unknown ligament group');
 if(!Array.isArray(individualKeys)||individualKeys.length>4||individualKeys.some(k=>!ligamentLimitModels.has(k)))throw Error('Select up to four supported ligament bands');
 const selected=new Set(individualKeys);
 if(corrected||selected.size)prepareSdfContact();
 const reports=[];
 for(const [key,,g] of ligamentGroups){
  if(group!==null&&key!==group)continue;
  for(const b of g.bands){
   const modelKey=ligamentKey(key,b);
   if(selected.size&&!selected.has(modelKey))continue;
   const useCorrection=corrected||selected.has(modelKey);
   const data=useCorrection?AnatomyLigaments.mesh(b,12,10,ligamentPushFor(b,selected.has(modelKey)),mechanics):null;
   const m=data?{...AnatomyLigaments.measuredMechanics(b,data),...AnatomyLigaments.volumeMechanics(b,data)}:AnatomyLigaments.bandMechanics(b);
   reports.push({key:modelKey,group:key,id:b.id,side:b.side,...m,limit:AnatomyLigaments.limitState(b,ligamentLimitProfiles.get(modelKey)||null,m)});
  }
 }
 return {models:reports.length,slack:reports.filter(x=>x.phase==='slack').length,toe:reports.filter(x=>x.phase==='toe').length,linear:reports.filter(x=>x.phase==='linear').length,reports,corrected,mechanics,individualKeys:[...selected],annularAndLegacyExcluded:true,clinicalValidated:false};
};
// Read-only per-pose snapshot for a deterministic movement sweep. No temporal history
// is applied to rendering and no clinical limit is inferred from sampled offsets.
// Bone-attached axis markers follow the existing pose (including parent transforms).
const kneeRotationFrames=[['left',95,4,5],['right',189,10,11]].map(([side,id,k,a])=>({side,joint:k,pivot:anchor(id,joints[k].p),distal:anchor(id,joints[a].p),anterior:anchor(id,joints[k].p.map((x,i)=>x-(i===1?1:0)))}));
// Independent diagnostic preview; candidate bundles do not enter the render list.
window.anatomyPclFemoralSurfaceReview=()=>AnatomyLigaments.pclFemoralSurfaceReview(bones,v,pclCandidates.bands,{left:joints[4].p,right:joints[10].p});
window.anatomyPclTibialSurfaceReview=()=>AnatomyLigaments.pclTibialSurfaceReview(bones,v,pclCandidates.bands,{left:joints[4].p,right:joints[10].p});
window.anatomyPclBundlePreview=({side=null,collision=false,reviewed=false,dense=false,graph=false}={})=>{
 if(side!==null&&!['left','right'].includes(side))throw Error('Unknown knee side');
 const set=reviewed?reviewedPclCandidates:pclCandidates;
 const bands=set.bands.filter(b=>side===null||b.side===side);
 if(collision)prepareSdfContact();
 const fields=collision?shoulderFields.filter(f=>Number.isInteger(f.id)&&f.id>=0&&f.id<bones.length):[];
 const fieldIds=new Set(fields.map(f=>f.id)),complete=collision&&fieldIds.size===bones.length;
 const sample=p=>{
  let best=Infinity,boneId=null;
  for(const f of fields){const d=ligamentOwnerDistance(f,p);if(d!==null&&d<best){best=d;boneId=f.id;}}
  return Number.isFinite(best)?{distanceMm:best,boneId}:complete?100:null;
 };
 return {models:bands.length,reviewed,errors:set.errors.filter(e=>side===null||e.side===side),reports:bands.map(b=>{
  const data=AnatomyLigaments.mesh(b),push=complete?ligamentPushFor(b,true):null;
  const routed=push?AnatomyLigaments.mesh(b,12,10,push):data;
  const contacts=collision?{before:AnatomyLigaments.auditBand(b,sample),after:complete?AnatomyLigaments.auditBand(b,sample,false,.5,push):null,attachment:AnatomyLigaments.auditAttachment(b,(id,p)=>ligamentOwnerDistance(fields.find(f=>f.id===id),p),push),correctedTopology:AnatomyLigaments.auditTopology(routed),correctedPathMm:AnatomyLigaments.meshPath(b,routed).pathLengthMm,anchorsFixed:data.slice(-360).every((x,i)=>x===routed[routed.length-360+i])}:null;
  let denseReview=null,graphReview=null;
  if(dense&&complete){
   const initial=AnatomyLigaments.pclPackedAudit(data,sample),standard=AnatomyLigaments.pclPackedAudit(routed,sample),coarse=AnatomyLigaments.pclPackedAudit(routed,sample,false);
   const refined=AnatomyLigaments.refinePclDenseRoute(b,data,routed,push);
   const proposed=AnatomyLigaments.pclPackedAudit(refined.data,sample),proposedCoarse=AnatomyLigaments.pclPackedAudit(refined.data,sample,false);
   const accepted=refined.status==='refined'&&AnatomyLigaments.pclAuditNonRegression(standard,proposed)&&AnatomyLigaments.pclAuditNonRegression(coarse,proposedCoarse)&&proposed.sum<standard.sum-1e-6;
   const selected=accepted?refined.data:routed;
   denseReview={initial,standard,after:accepted?proposed:standard,coarseBefore:coarse,coarseAfter:accepted?proposedCoarse:coarse,accepted,status:accepted?'refined':refined.status==='refined'?'global-audit-rejected':refined.status,evaluated:refined.evaluated,anchorsFixed:data.slice(-360).every((x,i)=>x===selected[selected.length-360+i]),topology:AnatomyLigaments.auditTopology(selected),pathMm:AnatomyLigaments.meshPath(b,selected).pathLengthMm,previewOnly:true};
   if(graph){
    const solved=AnatomyLigaments.graphPclRoute(b,data,selected,push);
    const q=AnatomyLigaments.pclPackedAudit(solved.data,sample),c=AnatomyLigaments.pclPackedAudit(solved.data,sample,false);
    const accepted=solved.status==='refined'&&AnatomyLigaments.pclAuditNonRegression(denseReview.after,q)&&AnatomyLigaments.pclAuditNonRegression(denseReview.coarseAfter,c)&&q.sum<denseReview.after.sum-1e-6;
    const final=accepted?solved.data:selected;
    graphReview={before:denseReview.after,after:accepted?q:denseReview.after,accepted,status:accepted?'refined':solved.status==='refined'?'global-audit-rejected':solved.status,states:solved.states,evaluated:solved.evaluated,anchorsFixed:data.slice(-360).every((x,i)=>x===final[final.length-360+i]),topology:AnatomyLigaments.auditTopology(final),pathMm:AnatomyLigaments.meshPath(b,final).pathLengthMm,previewOnly:true};
   }
  }
  return {...AnatomyLigaments.diagnostics([b])[0],separationMm:b.separationMm,areaShare:b.areaShare,reviewShiftMm:b.reviewShiftMm||null,...AnatomyLigaments.motionSnapshot(b,data,data),topology:AnatomyLigaments.auditTopology(data),contacts,denseReview,graphReview};
 }),previewOnly:true,collisionChecked:collision,completeFieldCoverage:complete,clinicalValidated:false};
};
window.anatomyKneeCoupledPreview=({side}={})=>{
 const frame=kneeRotationFrames.find(f=>f.side===side);if(!frame)throw Error('Unknown knee side');
 const flexionDeg=joints[frame.joint].m[0].value;
 const angle=Math.max(0,Math.min(120,flexionDeg));
 if(Math.abs(flexionDeg-angle)>.01)return {side,flexionDeg,status:'outside-reference',reports:[],previewOnly:true};
 const anterior=sub(frame.anterior.now,frame.pivot.now);
 const bands=[...kneeLigaments,...reviewedPclCandidates.bands].filter(b=>b.side===side);
 return {side,flexionDeg,status:'compared',reports:bands.map(b=>AnatomyLigaments.kneeCoupledPreview(b,frame.pivot.now,frame.distal.now,anterior,angle)),previewOnly:true,clinicalValidated:false};
};
// Focused audit uses the application's existing knee assets and deformation
// engines in independent temporary states. No live pose, UI, or GPU mutations.
let kneeAuditAssets=null;
function loadKneeAuditAssets(){
 if(!kneeAuditAssets)kneeAuditAssets=Promise.all(['./articular-data.json','./meniscus-data.json'].map(url=>fetch(url).then(r=>{if(!r.ok)throw Error('Knee asset '+r.status);return r.json();}))).catch(e=>{kneeAuditAssets=null;throw e;});
 return kneeAuditAssets;
}
// Baseline toggle is restricted to diagnostics; normal rendering always uses corrected axes.
if(c20TestMode)window.anatomyKneeGeometryMode=(corrected)=>{
 if(typeof corrected!=='boolean')throw Error('Invalid knee geometry mode');
 if(kneeGeometryCorrected!==corrected){kneeGeometryCorrected=corrected;applyPose();}
 return {corrected:kneeGeometryCorrected};
};
window.anatomyKneeSystemAudit=async({side,includeGeometry=false,includeCoupled=true}={})=>{
 const f=kneeRotationFrames.find(q=>q.side===side);if(!f)throw Error('Unknown knee side');
 const [articular,meniscus]=await loadKneeAuditAssets();
 const angle=joints[f.joint].m[0].value;
 if(angle<0||angle>120)return {side,angle,status:'outside-reference',previewOnly:true};
 const femur=side==='left'?74:169,tibia=side==='left'?95:189,fibula=side==='left'?75:170,patella=side==='left'?88:183;
 const ids=[femur,tibia,fibula,patella],moved=new Set([tibia,fibula]);
 prepareSdfContact();
 const fields=new Map(shoulderFields.filter(q=>ids.includes(q.id)).map(q=>[q.id,q]));
 const missing=ids.filter(id=>!fields.has(id));
 if(missing.length)return {side,angle,status:'missing-fields',missing,previewOnly:true};
 const cartilage=articular.meshes.filter(m=>m.id.startsWith(side+':knee:'));
 const menisci=meniscus.meshes.filter(m=>m.id.startsWith(side+':'));
 if(cartilage.length!==3||menisci.length!==2)throw Error('Knee tissue inventory');
 const bands=[...kneeLigaments,...reviewedPclCandidates.bands].filter(b=>b.side===side);
 const pivot=f.pivot.now.slice(),distal=f.distal.now.slice(),anterior=sub(f.anterior.now,pivot);
 const poseRevision=c20PoseRevision,fieldRevision=c20FieldRevision;
 const scenario=coupled=>{
  const map=AnatomyLigaments.kneeCoupledTransform(side,pivot,distal,anterior,coupled?angle:0);
  const point=(id,p)=>moved.has(id)?map.point(p):p.slice();
  const vector=(id,p)=>moved.has(id)?map.vector(p):p.slice();
  const inverse=(id,p)=>moved.has(id)?map.inversePoint(p):p;
  const frame=id=>{const q=frameNow(articularFrames.get(id));return [point(id,q[0]),...q.slice(1).map(p=>vector(id,p))];};
  const frames=new Map(ids.map(id=>[id,frame(id)]));
  const toWorld=(id,p)=>{const q=frames.get(id);return q[0].map((x,k)=>x+q[1][k]*p[0]+q[2][k]*p[1]+q[3][k]*p[2]);};
  const sample=(id,p)=>{
   const q=fields.get(id);if(!q)return null;const original=inverse(id,p);
   if(!sdfContainsWorld(q,...original))return 100;
   const d=ligamentOwnerDistance(q,original);return Number.isFinite(d)?d:null;
  };
  const push=(q,...p)=>{const d=sdfPush(q,...inverse(q.id,p));return d?vector(q.id,d):null;};
  const minBone=p=>{const ds=ids.map(id=>sample(id,p));return ds.every(Number.isFinite)?Math.min(...ds):null;};
  const auditBone=(id,other)=>{
   const b=bones[id],end=(bones[id+1]?.[6]??v.length/6)*6,restPivot=joints[f.joint].p;
   let sampled=0,unknown=0,penetrating=0,maxDepthMm=0;
   for(let i=b[6]*6;i<end;i+=6){
    const p=Array.from(v.slice(i,i+3));if(Math.hypot(...sub(p,restPivot))>65)continue;
    const d=sample(other,toWorld(id,p));if(!Number.isFinite(d)){unknown++;continue;}
    sampled++;if(d<-.5){penetrating++;maxDepthMm=Math.max(maxDepthMm,-d);}
   }
   return {bone:id,opponent:other,sampled,unknown,penetrating,maxDepthMm};
  };
  const boneContacts=[auditBone(femur,tibia),auditBone(tibia,femur),auditBone(patella,femur),auditBone(femur,patella)];
  const surfaces=[],cartilageReports=[];
  // Optional actual skeletal triangles around the joint for paired test renders.
  // The cut boundary is intentional and is not included in the contact audit.
  if(includeGeometry)for(const id of ids){
   const b=bones[id],restPivot=joints[f.joint].p,packed=[];
   for(let i=b[4];i<b[4]+b[5];i+=3){
    const pts=[0,1,2].map(j=>Array.from(v.slice((indices[i+j]+b[6])*6,(indices[i+j]+b[6])*6+3)));
    if(pts.some(p=>Math.hypot(...sub(p,restPivot))>72))continue;
    const world=pts.map(p=>toWorld(id,p)),u=sub(world[1],world[0]),w=sub(world[2],world[0]);
    const n=unit([u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]]);
    for(const p of world)packed.push(...p,...n);
   }
   surfaces.push({id:String(id),kind:'bone',data:packed});
  }
  for(const m of cartilage){
   const state=AnatomyArticular.create(m),contact=AnatomyArticularContact.create(state);let status=null;
   // Same simulated settling interval for both scenarios, not a physiological load.
   for(let step=0;step<40;step++)status=AnatomyArticularContact.update(contact,{toWorld,sample,dt:.1,loadKey:'fixed'});
   const packed=[];
   for(let i=0;i<m.tri.length;i+=3){
    const pts=[0,1,2].map(j=>toWorld(m.bone,Array.from(state.pos.slice(m.tri[i+j]*3,m.tri[i+j]*3+3))));
    const u=sub(pts[1],pts[0]),w=sub(pts[2],pts[0]),n=unit([u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]]);
    for(const p of pts)packed.push(...p,...n);
   }
   surfaces.push({id:m.id,kind:'cartilage',data:packed});
   cartilageReports.push({id:m.id,bone:m.bone,...status,volumeMm3:Math.abs(AnatomyArticular.volume(state)),samples:m.baseVertexCount});
  }
  const clones=AnatomyMeniscus.create(meniscus).filter(m=>m.id.startsWith(side+':'));
  for(const m of clones){
   const data=AnatomyMeniscus.vertices([m],{frame,field:id=>fields.get(id),push,sample:(q,p)=>sample(q.id,p),flexion:()=>angle});
   surfaces.push({id:m.id,kind:'meniscus',data:Array.from(data)});
  }
  const indexes=['cartilage','meniscus'].map(kind=>AnatomyLigaments.kneeSurfaceIndex(surfaces.filter(q=>q.kind===kind)));
  const ligamentReports=bands.map(b=>{
   const virtual={...b,A:{...b.A,now:point(b.bones[0],b.A.now)},B:{...b.B,now:point(b.bones[1],b.B.now)},axis:{...b.axis,now:point(b.bones[0],b.axis.now)}};
   const data=AnatomyLigaments.mesh(virtual),bone=AnatomyLigaments.pclPackedAudit(data,minBone);
   if(includeGeometry)surfaces.push({id:b.id,kind:'ligament',data});
   return {id:b.id,chordMm:AnatomyLigaments.diagnostics([virtual])[0].lengthMm,pathMm:AnatomyLigaments.meshPath(virtual,data).pathLengthMm,bone,cartilageProximity:AnatomyLigaments.kneeSurfaceProximity(data,indexes[0]),meniscusProximity:AnatomyLigaments.kneeSurfaceProximity(data,indexes[1]),topology:AnatomyLigaments.auditTopology(data)};
  });
  return {coupled,reference:map.reference,shiftMm:map.shift,boneContacts,cartilage:cartilageReports,menisci:clones.map(m=>m.status),ligaments:ligamentReports,...(includeGeometry?{surfaces}:{}),forceCoupling:false,exactIntersection:false};
 };
 const baseline=scenario(false),coupled=includeCoupled?scenario(true):null;
 const ff=frameNow(articularFrames.get(femur)),rp=joints[f.joint].p;
 const renderPivot=ff[0].map((x,k)=>x+ff[1][k]*rp[0]+ff[2][k]*rp[1]+ff[3][k]*rp[2]);
 return {side,angle,poseRevision,fieldRevision,status:'compared',baseline,coupled,pivot,renderPivot,geometryCorrected:kneeGeometryCorrected,previewOnly:true,clinicalValidated:false,patellaUnchanged:true,tissuePressureSolved:false};
};
window.anatomyKneeRotationPreview=({side,internalDeg=18}={})=>{
 const frame=kneeRotationFrames.find(f=>f.side===side);if(!frame)throw Error('Unknown knee side');
 const reports=kneeLigaments.filter(b=>b.side===side).map(b=>AnatomyLigaments.kneeRotationPreview(b,frame.pivot.now,frame.distal.now,internalDeg));
 return {side,flexionDeg:joints[frame.joint].m[0].value,internalDeg,reports,previewOnly:true,boneCollisionChecked:false,clinicalValidated:false};
};
window.anatomyLigamentMotionSnapshot=({group,mechanics=true}={})=>{
 if(!ligamentGroups.some(([key])=>key===group))throw Error('Unknown ligament group');
 prepareSdfContact();
 const g=ligamentGroups.find(([key])=>key===group)[2];
 return {group,mechanics,poseRevision:c20PoseRevision,fieldRevision:c20FieldRevision,reports:g.bands.map(b=>{
  const baseline=AnatomyLigaments.mesh(b,12,10,null,mechanics),routed=AnatomyLigaments.mesh(b,12,10,ligamentPushFor(b),mechanics);
  return {key:ligamentKey(group,b),...AnatomyLigaments.motionSnapshot(b,baseline,routed)};
 }),annularExcluded:true,clinicalValidated:false};
};
// Explicit read-only stabilization preview. Reset history when SDF coverage changes.
window.anatomyLigamentStabilizationPreview=({group,mechanics=true,previous=null}={})=>{
 if(!ligamentGroups.some(([key])=>key===group))throw Error('Unknown ligament group');
 if(previous&&(previous.group!==group||previous.mechanics!==mechanics||!Array.isArray(previous.reports)))throw Error('Motion snapshot mismatch');
 prepareSdfContact();
 const g=ligamentGroups.find(([key])=>key===group)[2],fields=shoulderFields.filter(f=>Number.isInteger(f.id)&&f.id>=0&&f.id<bones.length);
 const complete=new Set(fields.map(f=>f.id)).size===bones.length,history=previous&&previous.fieldRevision===c20FieldRevision?previous:null;
 const bonePenalty=p=>{if(!complete)return null;let depth=0;for(const f of fields){const d=ligamentOwnerDistance(f,p);if(d!==null)depth=Math.max(depth,-d-.5);}return depth;};
 const reports=g.bands.map(b=>{
  const key=ligamentKey(group,b),baseline=AnatomyLigaments.mesh(b,12,10,null,mechanics),routed=AnatomyLigaments.mesh(b,12,10,ligamentPushFor(b),mechanics);
  const old=history?.reports.find(r=>r.key===key)||null;
  const {data,...summary}=AnatomyLigaments.stabilizeMotion(b,baseline,routed,old,bonePenalty);
  return {key,...AnatomyLigaments.motionSnapshot(b,baseline,data),stabilization:summary};
 });
 return {group,mechanics,fieldRevision:c20FieldRevision,poseRevision:c20PoseRevision,completeBoneCoverage:complete,historyReset:!!previous&&!history,reports,previewOnly:true,clinicalValidated:false};
};
window.anatomyLigamentMotionDelta=(a,b)=>{
 if(a.group!==b.group||a.mechanics!==b.mechanics||a.reports.length!==b.reports.length)throw Error('Motion snapshot mismatch');
 return {group:a.group,fieldRevisionChanged:a.fieldRevision!==b.fieldRevision,reports:b.reports.map(r=>{
  const previous=a.reports.find(p=>p.key===r.key);if(!previous)throw Error('Motion model mismatch');
  return {key:r.key,...AnatomyLigaments.motionDelta(previous,r)};
 }),clinicalValidated:false};
};
const ligamentPackedCache=AnatomyLigaments.createPackedCache(),mp9FibreCache=c20Enabled&&typeof AnatomyLigaments.createFibreLevelCache==='function'?AnatomyLigaments.createFibreLevelCache():null;const mp9FibreLevel=b=>mp9FibreCache?mp9FibreCache.get(b):AnatomyLigaments.fibreMaterialLevel(b);
// MP56: reuse immutable fibre-coordinate templates; bound CPU residency.
function mp56FibreTemplates(make,limit=4*1024*1024){
 const cache=new Map();let bytes=0,hits=0,misses=0,evictions=0;
 function get(spec){const key=JSON.stringify(spec);if(cache.has(key)){const q=cache.get(key);cache.delete(key);cache.set(key,q);hits++;return q;}
  misses++;const q=make(...spec);if(q.byteLength>limit)return q;
  while(bytes+q.byteLength>limit&&cache.size){const k=cache.keys().next().value;bytes-=cache.get(k).byteLength;cache.delete(k);evictions++;}
  cache.set(key,q);bytes+=q.byteLength;return q;
 }
 return {get,clear(){cache.clear();bytes=0;},stats:()=>({bytes,hits,misses,evictions,entries:cache.size,limit})};
}
// A newly allocated GPU buffer only needs data for ready meshes.
function mp56UploadLigaments(gl,data,ranges,readyRanges,allocate,pending){
 let bytes=0,calls=0,fullUploads=0,partialUploads=0,allocations=0;
 if(allocate&&pending){
  gl.bufferData(gl.ARRAY_BUFFER,data.byteLength,gl.DYNAMIC_DRAW);calls++;allocations++;
  for(const r of readyRanges){const start=r.first*6,end=start+r.count*6;gl.bufferSubData(gl.ARRAY_BUFFER,start*4,data.subarray(start,end));bytes+=(end-start)*4;calls++;}
  if(readyRanges.length)partialUploads++;
 }else if(allocate||ranges.length>32||ranges.reduce((n,r)=>n+r.count*4,0)>data.byteLength*.6){
  gl.bufferData(gl.ARRAY_BUFFER,data,gl.DYNAMIC_DRAW);bytes=data.byteLength;calls++;fullUploads++;
 }else if(ranges.length){
  for(const r of ranges){gl.bufferSubData(gl.ARRAY_BUFFER,r.start*4,data.subarray(r.start,r.start+r.count));bytes+=r.count*4;calls++;}partialUploads++;
 }
 return {bytes,calls,fullUploads,partialUploads,allocations};
}
const mp56Fibres=mp56FibreTemplates(AnatomyLigaments.fibreCoordinates);const ligamentTransfer={fullUploads:0,partialUploads:0,uploadCalls:0,uploadedBytes:0,avoidedBytes:0,idleDraws:0,lastRebuilt:0,lastReused:0,allocations:0};
let ligamentGpuReady=false,mp14LigamentClusters=null;
const ligamentFibreBuf=gl.createBuffer(),ligamentFibreLoc=gl.getAttribLocation(p,'fibreCoord'),ligamentFibreStrength=u('fibreStrength'),ligamentMaterial=u('ligamentMaterial'),ligamentStrain=u('ligamentStrain');let ligamentFibreKey='',ligamentFibreCount=0,ligamentDrawRuns=[],ligamentStrainRuns=[],ligamentStudyCount=0;
window.anatomyLigamentPerformance=()=>({...ligamentTransfer,...ligamentPackedCache.stats(),fibreTemplates:mp56Fibres.stats(),fibreCache:mp9FibreCache?.stats()||null,sharedContactQueries:{...mp22ContactStats},clearContactCache:mp36ClearContact?.stats()||null,triangles:jointCount/3,fibreVertices:ligamentFibreCount,material:'collagen-v6',overviewDrawRuns:ligamentDrawRuns.length,detailDrawRuns:ligamentStrainRuns.length,studyModels:ligamentStudyCount});
const mp28fUniformStats={skeletonWrites:0,skeletonSkipped:0,ligamentWrites:0,ligamentSkipped:0};
function mp28fDrawLigamentRuns(gl,runs,tint,strain,strength,fibres,detail,stats){let color=null,level=undefined,previousStrength=undefined,levelSet=false,strengthSet=false;for(const r of runs){if(strain!==null){const value=r.level/4;if(!levelSet||!Object.is(level,value)){gl.uniform1f(strain,value);level=value;levelSet=true;stats.ligamentWrites++;}else stats.ligamentSkipped++;}if(color!==r.color){const n=parseInt(r.color.slice(1),16);gl.uniform3f(tint,(n>>16)/255,((n>>8)&255)/255,(n&255)/255);color=r.color;stats.ligamentWrites++;}else stats.ligamentSkipped++;if(fibres){const value=(r.color==='#dfd2bd'?.055:.23)*detail;if(!strengthSet||!Object.is(previousStrength,value)){gl.uniform1f(strength,value);previousStrength=value;strengthSet=true;stats.ligamentWrites++;}else stats.ligamentSkipped++;}gl.drawArrays(gl.TRIANGLES,r.first,r.count);}}
// MP51: cooperative ligament construction; preserve exact meshes and SDF corrections.
const mp51Param=new URLSearchParams(location.search).get('ligamentBudget'),mp51Enabled=mp51Param!=='0'&&(!c20TestMode||mp51Param==='1');
// MP57: allocate conservative cluster metadata without scanning missing geometry.
// Only ready draw runs are ever submitted; unknown leaves cannot cull anything.
function mp57LigamentClusters(renderer,data,previous,full,ranges,readyRanges){
 if(!previous||full||previous.floatLength!==data.length){
  const n=data.length/6,step=256*3,clusters=[];
  for(let first=0;first<n;first+=step)clusters.push({first,count:Math.min(step,n-first),lo:[Infinity,Infinity,Infinity],hi:[-Infinity,-Infinity,-Infinity],finite:false});
  clusters.groups=[];
  for(let start=0;start<clusters.length;start+=8){const end=Math.min(start+8,clusters.length),last=clusters[end-1];clusters.groups.push({start,end,first:clusters[start].first,count:last.first+last.count-clusters[start].first,lo:[Infinity,Infinity,Infinity],hi:[-Infinity,-Infinity,-Infinity],finite:false});}
  clusters.floatLength=data.length;clusters.clusterFloats=step*6;
  previous=clusters;ranges=readyRanges.map(q=>({start:q.first*6,count:q.count*6}));
 }
 if(!ranges.length)return {clusters:previous,leaves:0,groups:0};
 return renderer.updateTriangleClusters(data,previous,ranges.map(q=>({start:q.start,end:q.start+q.count})));
}
// MP57: a worker completion requests a frame, rather than doing WebGL work in a message event.
function mp57FrameGate(request,cancel,allowed,draw){
 let frame=null,requested=0,coalesced=0,drawn=0;
 function queue(){if(!allowed())return false;if(frame!==null){coalesced++;return false;}requested++;frame=request(()=>{frame=null;if(allowed()){drawn++;draw();}});return true;}
 return {queue,cancel(){if(frame!==null){cancel(frame);frame=null;}},stats:()=>({requested,coalesced,drawn,pending:frame!==null})};
}
const mp57Frames=mp57FrameGate(requestAnimationFrame,cancelAnimationFrame,()=>showJoints&&jointDirty&&!document.hidden&&!mp70Blocked(),()=>render());
const mp57Stats={clusterLeaves:0,clusterGroups:0,clusterLayouts:0};
function mp51Continue(){mp57Frames.queue();}
function mp51ClipRuns(runs,ready){const out=[];let j=0;for(const r of runs){while(j<ready.length&&ready[j].first+ready[j].count<=r.first)j++;for(let k=j;k<ready.length&&ready[k].first<r.first+r.count;k++){const a=Math.max(r.first,ready[k].first),b=Math.min(r.first+r.count,ready[k].first+ready[k].count);if(b>a)out.push({...r,first:a,count:b-a});}}return out;}
window.anatomyLigamentQueue=()=>({enabled:mp51Enabled,motionPreview:mp74Enabled,budgetMs:mp58Adaptive?mp58Frame.stats(performance.now()).ligamentSliceMs:4,maxBuildsPerSlice:mp58Adaptive?mp58Frame.stats(performance.now()).maxLigamentBuilds:8,...ligamentPackedCache.stats(),frames:mp57Frames.stats(),visibilityTree:{...mp57Stats}});

// MP52: single-flight worker, current pose only, bounded resident SDF grids.
const mp52Param=new URLSearchParams(location.search).get('ligamentWorker'),mp52Enabled=mp51Enabled&&c20Enabled&&typeof Worker==='function'&&mp52Param!=='0'&&(!c20TestMode||mp52Param==='1');
// MP53: bounded SDF residency across ligament jobs, keyed by immutable grid identity.
function mp53GridResidency(limit=24*1024*1024){
 let resident=new Map(),tokens=new WeakMap(),serial=0;
 function plan(near){
  const next=new Map(resident),required=new Set(),fields=[];let bytes=0,sent=0,reused=0,evicted=0;
  for(const f of near){
   const grid=f.d;if(!ArrayBuffer.isView(grid)||!Number.isSafeInteger(grid.byteLength))return null;
   let token=tokens.get(grid);if(token===undefined){token='grid-'+(++serial);tokens.set(grid,token);}
   if(!required.has(token)){required.add(token);bytes+=grid.byteLength;if(bytes>limit)return null;}
   const prior=next.get(token);next.delete(token);next.set(token,grid);
   if(prior===grid){reused+=grid.byteLength;}else sent+=grid.byteLength;
   fields.push({token,id:f.id,o:f.o,n:f.n,step:f.step,quant:f.quant,d:prior===grid?undefined:grid,contactOrigin:f.contactOrigin,contactAxes:f.contactAxes,worldBounds:f.worldBounds});
  }
  let residentBytes=0;for(const grid of next.values())residentBytes+=grid.byteLength;
  for(const [token,grid] of next){if(residentBytes<=limit)break;if(required.has(token))continue;next.delete(token);residentBytes-=grid.byteLength;evicted++;}
  if(residentBytes>limit)return null;
  return {fields,retain:[...next.keys()],residentBytes,sent,reused,evicted,commit(){resident=next;}};
 }
 return {plan,clear(){resident.clear();tokens=new WeakMap();},bytes:()=>{let n=0;for(const q of resident.values())n+=q.byteLength;return n;}};
}

// MP54: bounded independent contact slots; one active or completed job per slot.
// MP63: metadata mirror of a bounded worker seed cache; never retains vertex data.
function mp63SeedDirectory(){
 const entries=new Map();let hits=0,misses=0;
 function sync(ids,entry){if(!Array.isArray(ids))return;const live=new Set(ids);for(const id of entries.keys())if(!live.has(id))entries.delete(id);if(entry&&live.has(entry.id))entries.set(entry.id,entry);}
 function find(b,geometryKey){for(const q of entries.values())if(q.b===b&&q.geometryKey===geometryKey){hits++;return q;}misses++;return null;}
 return {sync,find,clear(){entries.clear();},stats:()=>({entries:entries.size,bytes:[...entries.values()].reduce((n,q)=>n+q.size*(q.geometryMode==='study'?4:8),0),hits,misses})};
}
// MP66: mirror worker attachment surface residency with weak object identities.
function mp66SurfaceDirectory(){
 let ids=new WeakMap(),serial=0,resident=new Set(),sent=0,reused=0;
 function prepare(snapshot){
  let transferred=0,avoided=0;
  const frames=snapshot.attachmentFrames?.map(f=>{
   if(!f?.surfaceTriangles?.length)return f;
   const triangles=f.surfaceTriangles;let token=ids.get(triangles);
   if(token===undefined){token=++serial;ids.set(triangles,token);}
   if(resident.has(token)){avoided+=triangles.length;return {...f,surfaceToken:token,surfaceTriangles:undefined};}
   transferred+=triangles.length;return {...f,surfaceToken:token};
  });
  return {band:{...snapshot,attachmentFrames:frames},commit(){sent+=transferred;reused+=avoided;}};
 }
 return {prepare,sync(tokens){if(Array.isArray(tokens))resident=new Set(tokens);},clear(){ids=new WeakMap();resident.clear();},stats:()=>({resident:resident.size,trianglesSent:sent,trianglesReused:reused,coordinateBytesAvoided:reused*9*8})};
}
function mp54ContactSlots(count,makeResident){
 const slots=Array.from({length:count},()=>({worker:null,active:null,ready:null,resident:makeResident()}));
 return {slots,find(b){return slots.find(s=>s.active?.b===b||s.ready?.b===b);},free(){return slots.find(s=>!s.active&&!s.ready);},ready(){return slots.filter(s=>s.ready);},active(){return slots.filter(s=>s.active).length;},bytes(){return slots.reduce((n,s)=>n+s.resident.bytes(),0);}};
}

const mp54Count=mp52Enabled&&new URLSearchParams(location.search).get('ligamentPool')==='2'?2:1,mp54Limit=24*1024*1024/mp54Count,mp54Pool=mp54ContactSlots(mp54Count,()=>mp53GridResidency(mp54Limit));let mp52Failed=false,mp52Serial=0;for(const slot of mp54Pool.slots){slot.seeds=mp63SeedDirectory();slot.surfaces=mp66SurfaceDirectory();}
const mp52Stats={submitted:0,accepted:0,discarded:0,errors:0,gridBytes:0,meshBytes:0,residentBytes:0,gridReusedBytes:0,gridEvictions:0,localRevisionAccepted:0};
function mp52Stop(){mp48bCache.finish();for(const slot of mp54Pool.slots){if(slot.active){clearTimeout(slot.active.timer);slot.active.release();mp52Stats.discarded++;}if(slot.ready)mp52Stats.discarded++;slot.active=slot.ready=null;slot.worker?.terminate();slot.worker=null;slot.resident.clear();slot.seeds.clear();slot.surfaces.clear();}mp52Stats.residentBytes=0;}
function mp52Fail(error){mp52Stats.errors++;mp52Failed=true;mp52Stop();console.warn('Ligament worker fallback',error);if(showJoints){jointDirty=true;mp51Continue();}}
function mp52GetWorker(slot){
 if(slot.worker)return slot.worker;
 const w=new Worker('./ligament-contact-worker.js');slot.worker=w;
 w.onmessage=({data:q})=>{
  if(w!==slot.worker||!slot.active||q?.id!==slot.active.id)return;
  const job=slot.active;clearTimeout(job.timer);slot.active=null;job.release();
  if(job.stage==='geometry'){
   if(q.error||(job.retainMesh?!mp60ValidBounds(q.bounds,job.size):!(job.geometryMode==='study'?q.mesh instanceof Float32Array:q.mesh instanceof Float64Array)||q.mesh.length!==job.size||!q.mesh.every(Number.isFinite))){mp52Fail(q.error||'Invalid ligament geometry result');return;}
   if(job.surfaceCache)slot.surfaces.sync(q.surfaceIds);
   if(job.seedCache)slot.seeds.sync(q.seedIds,q.seedId===job.id?{id:job.id,b:job.b,geometryKey:job.geometryKey,geometryMode:job.geometryMode,size:job.size,bounds:q.bounds,footprints:q.footprints}:null);
   if(q.fused){
    if(!job.fused||!(q.mesh instanceof Float32Array)||q.mesh.length!==job.size||!q.report||!q.mesh.every(Number.isFinite)){mp52Fail('Invalid fused ligament result');return;}
    mp71Stats.completed++;mp71Stats.avoidedRoundTrips++;
    const same=job.pose===c20PoseRevision&&job.fields===c20FieldRevision&&job.geometryKey===mp61GeometryKey(job.b,job.geometryMode,job.N,job.S);
    if(showJoints&&same){
     const region=mp60Region(job.b,q.bounds),localFields=mp48bNear(region),expected=mp71ExactFields(job.fused.candidates,region);
     if(!mp71Contains(job.fused.envelope,region)||expected.length!==localFields.length||expected.some((f,i)=>f!==localFields[i])||q.report.nearFields!==localFields.length){mp52Fail('Fused contact coverage mismatch');return;}
     slot.ready={...job,...q,stage:'contact',region,localFields,crossReady:false};mp58Stats.accepted++;mp52Stats.submitted++;
    }else{mp71Stats.stale++;mp52Stats.discarded++;}
    if(showJoints){jointDirty=true;mp51Continue();}return;
   }
   if(job.fused)mp71Stats.envelopeMisses++;
   if(showJoints){
    const ready={...job,...q};mp58Stats.meshBytes+=q.mesh?.byteLength||0;
    if(mp64Fast&&mp64CanContinue(job,c20PoseRevision,c20FieldRevision,c20SdfPose,c20SdfFields,ligamentAutoContact&&!document.hidden&&mp55Budget.canAcquire()&&mp65CurrentGeometryJob(job),mp61GeometryKey)){
     const region=mp60Region(job.b,q.bounds),near=mp48bNear(region),bytes=near.reduce((n,f)=>n+(f.d.byteLength??f.d.length*8),0);
     if(bytes<=mp54Limit&&mp64SendContact(slot,job.b,job.N,job.S,job.signature,job.key,null,ready,region,near)){
      mp58ApplyFootprints(job.b,q.footprints);mp58Stats.accepted++;mp64Stats.fastContinued++;return;
     }
     mp64Stats.fastDeferred++;
    }
    if(!mp52Failed)slot.ready=ready;
   }else mp58Stats.discarded++;
   if(showJoints){jointDirty=true;mp51Continue();}return;
  }
  if(q.error||!(q.mesh instanceof Float32Array)||q.mesh.length!==job.size||!q.report){mp52Fail(q.error||'Invalid ligament worker result');return;}
  const same=job.pose===c20PoseRevision&&job.fields===c20FieldRevision,clear=job.crossEligible&&(!q.history&&(q.report.status==='no-local-fields'||q.report.after?.penetratingSamples===0&&q.report.after?.unknownSamples===0)||mp69StableReuse&&mp72Reusable(q.report,job.hadPrior,false));
  if(showJoints&&(same||clear)){slot.ready={...job,...q,crossReady:clear};}else{mp48bCache.finish(job.b);mp52Stats.discarded++;}
  if(showJoints){jointDirty=true;mp51Continue();}
 };
 w.onerror=()=>{if(w===slot.worker)mp52Fail('worker error');};
 w.onmessageerror=()=>{if(w===slot.worker)mp52Fail('message error');};
 return w;
}
window.anatomyLigamentWorker=()=>({enabled:mp52Enabled&&!mp52Failed,failed:mp52Failed,active:mp54Pool.active()>0,ready:mp54Pool.ready().length>0,workerSlots:mp54Count,activeJobs:mp54Pool.active(),readyJobs:mp54Pool.ready().length,...mp52Stats,policy:'exact or locally validated pose; independent slots; shared 24 MiB grid budget'});
// MP58: explicit immutable inputs for the high-resolution knee study mesher.
function mp58StudySnapshot(b,limit=12000){
 const count=(b.attachmentFrames||[]).reduce((n,f)=>n+(f?.surfaceTriangles?.length||0),0);if(count>limit)return null;
 const anchor=q=>q?{now:q.now.slice(),rest:q.rest?.slice()}:null;
 const frames=b.attachmentFrames?.map(f=>f?{frame:f.frame.map(anchor),normal:f.normal?.slice(),surfaceTriangles:f.surfaceTriangles,footprintCache:f.footprintCache,footprintStats:f.footprintStats,lastFootprint:f.lastFootprint,lastFootprintVertices:f.lastFootprintVertices,lastTransitionRings:f.lastTransitionRings,lastDisplacementMm:f.lastDisplacementMm}:null);
 return {id:b.id,side:b.side,A:anchor(b.A),B:anchor(b.B),axis:anchor(b.axis),restLength:b.restLength,bow:b.bow,width:b.width,depth:b.depth,attachmentFrames:frames,sharedSeams:b.sharedSeams?.map(q=>q?{center:anchor(q.center),x:anchor(q.x),y:anchor(q.y)}:null),surfaceProfile:b.surfaceProfile?{...b.surfaceProfile}:undefined,path:b.path?.map(anchor),origin:anchor(b.origin),nuchalNodes:b.nuchalNodes?.map(anchor),nuchalBackRefs:b.nuchalBackRefs?.map(anchor)};
}
function mp58ApplyFootprints(b,frames){
 for(let i=0;i<(frames?.length||0);i++){const f=b.attachmentFrames?.[i],q=frames[i];if(!f||!q)continue;
  for(const key of ['footprintCache','footprintStats','lastFootprint','lastFootprintVertices','lastTransitionRings','lastDisplacementMm'])if(q[key]!==undefined)f[key]=q[key];
 }
}
// MP60: exact mesh bounds instead of round-tripping an intermediate vertex buffer.
function mp60Region(b,bounds){
 const a=(b.A||b.path?.[0]).now,z=(b.B||b.path?.at(-1)).now,pad=Math.max(b.width,b.depth)+Math.abs(b.bow||0)+(['ACL','PCL','PCL-AL','PCL-PM'].includes(b.id)?14:8);
 return {min:a.map((x,k)=>Math.min(x,z[k],bounds.min[k])),max:a.map((x,k)=>Math.max(x,z[k],bounds.max[k])),pad};
}
// MP71: speculative envelope must contain the entire exact expanded mesh region.
function mp71Envelope(b){
 const anchors=[b.A,b.B,b.origin,...(b.path||[]),...(b.nuchalNodes||[])].filter(Boolean).map(a=>a.now);
 if(!anchors.length||anchors.some(p=>p.length!==3||!p.every(Number.isFinite)))return null;
 const min=[0,1,2].map(k=>Math.min(...anchors.map(p=>p[k]))),max=[0,1,2].map(k=>Math.max(...anchors.map(p=>p[k])));
 const pad=Math.max(b.width,b.depth)+Math.abs(b.bow||0)+(['ACL','PCL','PCL-AL','PCL-PM'].includes(b.id)?14:8)+8;
 return Number.isFinite(pad)?{min,max,pad}:null;
}
function mp71Contains(outer,inner){return !!outer&&!!inner&&[0,1,2].every(k=>Number.isFinite(outer.min[k]-outer.pad)&&Number.isFinite(outer.max[k]+outer.pad)&&Number.isFinite(inner.min[k]-inner.pad)&&Number.isFinite(inner.max[k]+inner.pad)&&inner.min[k]-inner.pad>=outer.min[k]-outer.pad&&inner.max[k]+inner.pad<=outer.max[k]+outer.pad);}
function mp71ExactFields(fields,region){return fields.filter(f=>f.worldBounds&&f.worldBounds.every(([lo,hi],k)=>hi>=region.min[k]-region.pad&&lo<=region.max[k]+region.pad));}
function mp60ValidBounds(q,size){return q&&q.size===size&&q.min?.length===3&&q.max?.length===3&&q.min.every((x,k)=>Number.isFinite(x)&&Number.isFinite(q.max[k])&&x<=q.max[k]);}
// MP61: separate geometry identity from the SDF/pose revision of contact.
function mp61GeometryIdentity(){
 const ids=new WeakMap();let serial=0;
 const ref=q=>{if(!q||typeof q!=='object')return null;if(!ids.has(q))ids.set(q,++serial);return ids.get(q);};
 const a=q=>q?[q.now,q.rest]:null;
 return (b,mode,N,S)=>JSON.stringify([mode,N,S,b.id,b.side,b.restLength,b.bow,b.width,b.depth,a(b.A),a(b.B),a(b.axis),a(b.origin),b.surfaceProfile,b.path?.map(a),b.nuchalNodes?.map(a),b.nuchalBackRefs?.map(a),b.sharedSeams?.map(q=>q?[a(q.center),a(q.x),a(q.y)]:null),b.attachmentFrames?.map(f=>f?[f.frame.map(a),f.normal,ref(f.surfaceTriangles)]:null)]);
}
function mp61GeometryMatches(q,b,mode,N,S,identity){return q.stage==='geometry'&&q.b===b&&q.geometryMode===mode&&q.geometryKey===identity(b,mode,N,S);}
const mp61GeometryKey=mp61GeometryIdentity();
const mp59Mode=new URLSearchParams(location.search).get('ligamentGeometryWorker'),mp58Enabled=mp52Enabled&&['1','2','3'].includes(mp59Mode),mp59Enabled=mp58Enabled&&['2','3'].includes(mp59Mode),mp60Enabled=mp59Enabled&&mp59Mode==='3',mp63Enabled=mp60Enabled&&new URLSearchParams(location.search).get('ligamentSeedCache')!=='0',mp63Limit=Math.floor(4*1024*1024/mp54Count);
const mp58Stats={submitted:0,accepted:0,discarded:0,meshBytes:0,retainedJobs:0,avoidedMeshBytes:0,geometryRevisionReused:0,seedReused:0,seedBuildsAvoided:0,byMode:{study:0,band:0,ring:0,legacy:0}};
window.anatomyLigamentGeometryWorker=()=>({enabled:mp58Enabled&&!mp52Failed,retained:mp60Enabled&&!mp52Failed,seedCache:mp63Enabled&&!mp52Failed,seedSlots:mp54Pool.slots.map(s=>s.seeds.stats()),...mp58Stats,scope:mp59Enabled?'all supported ligament meshes; original attachment fit':'high-resolution knee study only; original attachment fit'});
// MP64: memoize the draw plan only for identical scene revisions and controls.
function mp64PlanMemo(){
 let key=null,value=null,builds=0,hits=0;
 return {get(next,make){if(next!==null&&key===next&&value!==null){hits++;return value;}value=make();key=next;builds++;return value;},peek(){return value;},clear(){key=value=null;},stats:()=>({builds,hits,retained:!!value})};
}
function mp64CanContinue(job,pose,fields,sdfPose,sdfFields,allowed,identity){
 return !!(allowed&&job.retainMesh&&job.pose===pose&&job.fields===fields&&sdfPose===pose&&sdfFields===fields&&identity(job.b,job.geometryMode,job.N,job.S)===job.geometryKey);
}
const mp64Plan=mp64PlanMemo(),mp64Enabled=mp52Enabled&&new URLSearchParams(location.search).get('ligamentPlanCache')!=='0',mp64Fast=mp60Enabled&&new URLSearchParams(location.search).get('ligamentFastContinue')!=='0';let mp64Epoch=0;
const mp66Enabled=mp60Enabled&&new URLSearchParams(location.search).get('ligamentSurfaceCache')!=='0',mp66Limit=Math.floor(4096/mp54Count);
const mp71Enabled=mp60Enabled&&new URLSearchParams(location.search).get('ligamentFusedWorker')==='1',mp71Stats={submitted:0,completed:0,envelopeMisses:0,stale:0,avoidedRoundTrips:0,budgetFallbacks:0};
const mp74Enabled=mp60Enabled&&new URLSearchParams(location.search).get('ligamentMotionPreview')==='1';
const mp64Stats={fastContinued:0,fastDeferred:0};
function mp65CurrentGeometryJob(job){const entry=mp64Plan.peek()?.entryMap.get(job.key);return !!(entry&&entry.geometryBand===job.b&&entry.geometryMode===job.geometryMode&&entry.signature===job.signature&&job.controlEpoch===mp64Epoch);}
window.anatomyLigamentPipeline=()=>({plan:mp64Plan.stats(),fast:mp64Fast,surfaceCache:mp66Enabled,surfaceSlots:mp54Pool.slots.map(s=>s.surfaces.stats()),surfaceTriangleLimit:mp66Limit*mp54Count,fused:mp71Enabled,fusedStats:{...mp71Stats},...mp64Stats});
function mp61DiscardGeometry(slot,q){if(q?.stage==='geometry'&&q.retainMesh&&slot?.worker)try{slot.worker.postMessage({kind:'discardGeometry',geometryId:q.id});}catch{}}
function mp64SendContact(slot,b,N,S,signature,key,data,retained,region,near){
 const release=mp55Budget.tryAcquire('ligament');if(!release)return false;
 try{
  const w=mp52GetWorker(slot),plan=slot.resident.plan(near);if(!plan){release();return false;}const fields=plan.fields;
  const pose=c20PoseRevision,fieldRevision=c20FieldRevision,time=performance.now(),id=++mp52Serial;
  let history=ligamentTemporalHistory.get(b);
  if(!history||history.fieldRevision!==fieldRevision||history.poseRevision!==pose-1||time-history.time>250)history={};
  const report={poseRevision:pose,fieldRevision,nearFields:near.length,id:b.id||b.name,side:b.side,bones:b.bones?.slice()||[]};
  const job={id,b,key,signature,pose,fields:fieldRevision,time,release,size:retained?retained.size:data.length,region,localFields:near,hadPrior:!!history.previous,crossEligible:mp48bEnabled&&!history.previous&&!ligamentSettlePending.has(b)};
  if(job.crossEligible)mp48bCache.begin(b,job.region,near,signature);
  job.timer=setTimeout(()=>{if(slot.active===job)mp52Fail('timeout');},15000);slot.active=job;
  const arrayInput=retained?retained.geometryMode!=='study':Array.isArray(data),mesh=retained?null:arrayInput?new Float64Array(data):data.slice(),meshBytes=mesh?.byteLength||0;
  w.postMessage({kind:'contact',id,mesh,arrayInput,N,S,fields,retain:plan.retain,report,history,geometryId:retained?.stage==='geometry'?retained.id:undefined,seedId:retained?.stage==='seed'?retained.seedId:undefined},mesh?[mesh.buffer]:[]);
  if(retained){mp58Stats.retainedJobs++;mp58Stats.avoidedMeshBytes+=retained.size*(arrayInput?8:4)*2;}
  plan.commit();mp52Stats.residentBytes=mp54Pool.bytes();mp52Stats.gridBytes+=plan.sent;mp52Stats.gridReusedBytes+=plan.reused;mp52Stats.gridEvictions+=plan.evicted;mp52Stats.meshBytes+=meshBytes;mp52Stats.submitted++;return true;
 }catch(error){release();mp52Fail(error);return false;}
}
function mp52Mesh(b,N,S,signature,make,eligible=true,key=null,geometryMode='band'){
 if(!eligible||!mp52Enabled||mp52Failed||!ligamentAutoContact)return automaticLigamentMesh(b,make(),N,S);
 const replay=mp72Enabled?mp48bCache.restore(b,signature):null;
 if(replay&&replay.mesh.length===2*(N+1)*S*18){ligamentTemporalHistory.delete(b);replay.report.poseRevision=c20PoseRevision;replay.report.fieldRevision=c20FieldRevision;replay.report.reusedLocalMesh=true;ligamentContactReports.set(b,replay.report);return replay.mesh;}
 let prepared=null,retained=null;
 const own=mp54Pool.find(b);
 if(own?.ready){
  if(own.ready.stage==='geometry'&&!mp55Budget.canAcquire())return null;
  const q=own.ready;own.ready=null;
  if(q.stage==='geometry'){
   if(mp61GeometryMatches(q,b,geometryMode,N,S,mp61GeometryKey)){if(q.pose!==c20PoseRevision||q.fields!==c20FieldRevision)mp58Stats.geometryRevisionReused++;if(q.retainMesh)retained=q;else prepared=q.mesh instanceof Float64Array?Array.from(q.mesh):q.mesh;mp58ApplyFootprints(b,q.footprints);mp58Stats.accepted++;}else{mp61DiscardGeometry(own,q);mp58Stats.discarded++;}
  }else{
  const same=q.pose===c20PoseRevision&&q.fields===c20FieldRevision,local=!same&&q.crossReady&&mp48bCache.current(b,signature,mp48bNear);mp48bCache.finish(b);
  if(q.b===b&&q.signature===signature&&(same||local)){
   if(q.footprints)mp58ApplyFootprints(b,q.footprints);const report=q.report,h=q.history;if(local){report.poseRevision=c20PoseRevision;report.fieldRevision=c20FieldRevision;report.reusedLocalMesh=true;mp52Stats.localRevisionAccepted++;}
   if(h){h.fieldRevision=q.fields;h.poseRevision=q.pose;h.time=q.time;ligamentTemporalHistory.set(b,h);}else ligamentTemporalHistory.delete(b);
   if(report.temporal?.accepted)scheduleLigamentSettle(b);else ligamentSettlePending.delete(b);
   if(report.sharedQueryCache){for(const k of ['hits','misses','vectorHits','vectorMisses','evictions'])mp22ContactStats[k]+=report.sharedQueryCache[k];mp22ContactStats.scopes++;}
   const canonical=mp69StableReuse&&(mp72Enabled||!!h)&&mp72Reusable(report,q.hadPrior,ligamentSettlePending.has(b));if(canonical)mp72Recorded(report);ligamentContactReports.set(b,report);if(mp48bEnabled)mp48bCache.record(b,q.region,q.localFields,report,canonical||!h&&!ligamentSettlePending.has(b)&&(report.status==='no-local-fields'||report.after?.penetratingSamples===0&&report.after?.unknownSamples===0),canonical?q.mesh:null);mp52Stats.accepted++;return q.mesh;
  }
  mp52Stats.discarded++;
  }
 }
 if(own?.active)return null;let slot=retained?own:mp54Pool.free();if(!slot||!mp55Budget.canAcquire())return null;
 if(mp63Enabled&&!retained&&!prepared){const identity=mp61GeometryKey(b,geometryMode,N,S);for(const candidate of mp54Pool.slots){if(candidate.active||candidate.ready)continue;const seed=candidate.seeds.find(b,identity);if(seed){slot=candidate;retained={...seed,stage:'seed',seedId:seed.id};mp58ApplyFootprints(b,seed.footprints);mp58Stats.seedReused++;mp58Stats.seedBuildsAvoided++;break;}}}
 // Exact packed bounds still determine the SDF broad phase.
 if(!prepared&&!retained&&mp58Enabled&&(geometryMode==='study'||mp59Enabled)){
  const snapshot=mp58StudySnapshot(b);
  if(snapshot){
   const release=mp55Budget.tryAcquire('ligamentGeometry');if(!release)return null;
   try{
    const w=mp52GetWorker(slot),id=++mp52Serial,job={id,b,key,signature,pose:c20PoseRevision,fields:c20FieldRevision,release,size:2*(N+1)*S*18,stage:'geometry',geometryMode,N,S,controlEpoch:mp64Epoch,geometryKey:mp61GeometryKey(b,geometryMode,N,S),retainMesh:mp60Enabled,seedCache:mp63Enabled,surfaceCache:mp66Enabled};
    job.timer=setTimeout(()=>{if(slot.active===job)mp52Fail('geometry timeout');},15000);slot.active=job;
    const surfacePlan=mp66Enabled?slot.surfaces.prepare(snapshot):null;
    let fusion=null,gridPlan=null;
    if(mp71Enabled){
     const envelope=mp71Envelope(b);
     if(envelope){const candidates=mp48bNear(envelope);gridPlan=slot.resident.plan(candidates);
      if(gridPlan){
       const time=performance.now(),pose=c20PoseRevision,fieldRevision=c20FieldRevision;
       let history=ligamentTemporalHistory.get(b);if(!history||history.fieldRevision!==fieldRevision||history.poseRevision!==pose-1||time-history.time>250)history={};
       job.time=time;job.hadPrior=!!history.previous;job.fused={envelope,candidates};
       fusion={envelope,fields:gridPlan.fields,retain:gridPlan.retain,report:{poseRevision:pose,fieldRevision,id:b.id||b.name,side:b.side,bones:b.bones?.slice()||[]},history};
      }else mp71Stats.budgetFallbacks++;
     }
    }
    w.postMessage({kind:'geometry',id,band:surfacePlan?.band||snapshot,N,S,mode:geometryMode,retainMesh:mp60Enabled,seedLimit:mp63Enabled?mp63Limit:0,surfaceLimit:mp66Enabled?mp66Limit:0,fusion});surfacePlan?.commit();
    if(gridPlan){gridPlan.commit();mp71Stats.submitted++;mp52Stats.residentBytes=mp54Pool.bytes();mp52Stats.gridBytes+=gridPlan.sent;mp52Stats.gridReusedBytes+=gridPlan.reused;mp52Stats.gridEvictions+=gridPlan.evicted;}mp58Stats.submitted++;mp58Stats.byMode[geometryMode]++;return null;
   }catch(error){release();mp52Fail(error);return automaticLigamentMesh(b,make(),N,S);}
  }
 }
 const data=retained?null:prepared||make(),region=retained?mp60Region(b,retained.bounds):null,raw=retained?null:ligamentPushFor(b,false,data);
 const near=retained?mp48bNear(region):raw.localFields;
 if(!retained&&!raw.nearCount)return automaticLigamentMesh(b,data,N,S,raw);
 const bytes=near.reduce((n,f)=>n+(f.d.byteLength??f.d.length*8),0);
 if(bytes>mp54Limit){mp61DiscardGeometry(slot,retained);return automaticLigamentMesh(b,data||make(),N,S);}
 if(mp64SendContact(slot,b,N,S,signature,key,data,retained,region||raw.queryRegion,near))return null;
 mp61DiscardGeometry(slot,retained);return automaticLigamentMesh(b,data||make(),N,S);
}
document.addEventListener('visibilitychange',()=>{if(document.hidden){mp57Frames.cancel();mp52Stop();}else if(showJoints&&jointDirty)mp51Continue();});

function drawJoints(){
 if(jointDirty){
  if(ligamentAutoContact||ligamentCorrectionGroup!==null||ligamentIndividualKeys.size)prepareSdfContact();
  const planKey=mp64Enabled?JSON.stringify([c20PoseRevision,c20FieldRevision,mp64Epoch,ligamentAutoContact,ligamentCorrectionGroup,ligamentMechanicsGroup,[...ligamentSelections],[...ligamentIndividualKeys]]):null;
  const plan=mp64Plan.get(planKey,()=>{
  const entries=[],fibreSpecs=[],colors=[],levels=[];ligamentStudyCount=0;ligamentContactVisible=[];
  const materialProfiles=ligamentMaterialProfiles;
  for(const [key,,g] of ligamentGroups){
   const groupCorrection=key===ligamentCorrectionGroup,mechanics=key===ligamentMechanicsGroup;
   for(const b of g.bands){
    if(!ligamentVisible(key,b))continue;
    const individual=ligamentIndividualKeys.has(ligamentKey(key,b)),correction=groupCorrection||individual;
    const profile=key==='knee'&&typeof AnatomyLigamentStudyV1!=='undefined'?AnatomyLigamentStudyV1.profiles[b.id]:null;
    const study=!!profile&&!correction&&!mechanics,nuchal=!!b.nuchalNodes,N=study?40:nuchal?28:12,S=study?40:nuchal?20:10;
    const signature=mp48bSignature(b,[b.A.now,b.B.now,b.axis.now,b.nuchalNodes?.map(n=>n.now),b.nuchalBackRefs?.map(n=>n.now),b.attachmentFrames?.map(f=>f?.frame.map(a=>a.now)),b.sharedSeams?.map(q=>[q.center?.now,q.x.now,q.y.now]),mechanics,individual,study,ligamentAutoContact,ligamentSettleRevision.get(b)||0],correction||ligamentAutoContact,correction||mechanics,study?'study':'band',N,S);
    if(!mechanics)ligamentContactVisible.push({key:ligamentKey(key,b),b});
    entries.push({key:ligamentKey(key,b),size:2*(N+1)*S*18,signature,geometryBand:!correction&&!mechanics&&ligamentAutoContact?b:null,geometryMode:study?'study':'band',N,S,preview:mp74Enabled&&study&&ligamentSelections.size===1&&ligamentAutoContact?()=>AnatomyLigamentStudyV1.packed(b,N,S):null,build:sig=>{const make=()=>study?AnatomyLigamentStudyV1.packed(b,N,S):AnatomyLigaments.mesh(b,N,S,correction?ligamentPushFor(b,individual):null,mechanics);return mechanics?make():mp52Mesh(b,N,S,sig,make,!correction,ligamentKey(key,b),study?'study':'band');}});
    fibreSpecs.push([N,S,study?profile.width[2]/2:b.width,study?profile.depth[2]/2:b.depth,true,false,materialProfiles.get(b)]);
    levels.push(mp9FibreLevel(b));colors.push(profile?profile.color:nuchal?'#dfd2bd':key==='spine'&&/-LF-/.test(b.id)?'#d8c38b':'#eee7d9');if(study)ligamentStudyCount++;
   }
   for(const b of g.rings||[]){
    if(!ligamentVisible(key,b))continue;
    ligamentContactVisible.push({key:ligamentKey(key,b),b});
    entries.push({key:ligamentKey(key,b),size:20*b.path.length*18,geometryBand:ligamentAutoContact?b:null,geometryMode:'ring',N:b.path.length-1,S:10,signature:mp48bSignature(b,[b.path.map(a=>a.now),b.axis.now,b.origin.now,b.attachmentFrames?.map(f=>f?.frame.map(a=>a.now)),ligamentAutoContact,ligamentSettleRevision.get(b)||0],ligamentAutoContact,false,'ring',b.path.length-1,10),build:sig=>mp52Mesh(b,b.path.length-1,10,sig,()=>AnatomyLigaments.ringMesh(b),true,ligamentKey(key,b),'ring')});fibreSpecs.push([b.path.length-1,10,b.width,b.depth,true,false,materialProfiles.get(b)]);levels.push(mp9FibreLevel(b));colors.push('#eee7d9');
   }
  }
  for(const b of v6Bands){
   const key='shoulder:'+b.k+':'+b.name;
   if(ligamentSelections.size&&!ligamentSelections.has(key))continue;
   const visual=legacyVisualBands[v6Bands.indexOf(b)];ligamentContactVisible.push({key,b:visual});entries.push({key,size:208*18,geometryBand:ligamentAutoContact?visual:null,geometryMode:'legacy',N:12,S:8,signature:mp48bSignature(visual,[visual.A.now,visual.B.now,visual.axis.now,visual.attachmentFrames?.map(f=>f?.frame.map(a=>a.now)),ligamentAutoContact,ligamentSettleRevision.get(visual)||0],ligamentAutoContact,false,'legacy',12,8),build:sig=>mp52Mesh(visual,12,8,sig,()=>AnatomyLigaments.legacyVisualMesh(visual),true,key,'legacy')});fibreSpecs.push([12,8,1.6,1.6,true,false]);levels.push(mp9FibreLevel(visual));colors.push('#eee7d9');
  }
  return {entries,fibreSpecs,entryMap:new Map(entries.map(e=>[e.key,e])),fibreKey:JSON.stringify(entries.map((x,i)=>[x.key,x.size,fibreSpecs[i]])),baseRuns:AnatomyLigaments.fibreDrawRuns(entries,colors),strainRuns:AnatomyLigaments.fibreDrawRuns(entries,colors,levels)};
  });
  const {entries,fibreSpecs,entryMap,fibreKey}=plan;let preferred=null;for(const slot of mp54Pool.ready()){const q=slot.ready,e=entryMap.get(q.key);if(e&&!ligamentPackedCache.isCurrent(e.key,e.size,e.signature)&&(q.stage==='geometry'?e.geometryBand&&mp61GeometryMatches(q,e.geometryBand,e.geometryMode,e.N,e.S,mp61GeometryKey):e.signature===q.signature)){if(!preferred&&(q.stage!=='geometry'||mp55Budget.canAcquire()))preferred=e;}else{slot.ready=null;mp61DiscardGeometry(slot,q);mp48bCache.finish(q.b);if(q.stage==='geometry')mp58Stats.discarded++;else mp52Stats.discarded++;}}
  const {data,full,ranges,rebuilt,reused,pending,readyRanges,previewRanges,displayRanges}=ligamentPackedCache.update(entries,mp51Enabled?{budgetMs:mp58Adaptive?mp58Frame.stats(performance.now()).ligamentSliceMs:4,maxBuilds:mp58Adaptive?mp58Frame.stats(performance.now()).maxLigamentBuilds:8,priorityKey:preferred?.key,skipWaiting:mp52Enabled&&!mp52Failed,maxAttempts:mp52Enabled&&!mp52Failed?8:Infinity,immutablePlan:mp64Enabled,allowPreview:mp74Enabled&&ligamentSelections.size===1}:undefined);
  if(c20Enabled){
   if(full||!mp14LigamentClusters)mp57Stats.clusterLayouts++;
   const q=mp57LigamentClusters(AnatomyRenderer,data,mp14LigamentClusters,full,ranges,displayRanges);
   mp14LigamentClusters=q.clusters;mp57Stats.clusterLeaves+=q.leaves;mp57Stats.clusterGroups+=q.groups;
  }
  if(fibreKey!==ligamentFibreKey){
   const coords=new Float32Array(data.length/2);let offset=0;
   for(const spec of fibreSpecs){const part=mp56Fibres.get(spec);coords.set(part,offset);offset+=part.length;}
   if(offset!==coords.length)throw Error('Ligament fibre layout mismatch');
   gl.bindBuffer(gl.ARRAY_BUFFER,ligamentFibreBuf);gl.bufferData(gl.ARRAY_BUFFER,coords,gl.STATIC_DRAW);
   ligamentFibreKey=fibreKey;ligamentFibreCount=offset/3;
  }
  ligamentDrawRuns=plan.baseRuns;ligamentStrainRuns=plan.strainRuns;if(pending){ligamentDrawRuns=mp51ClipRuns(ligamentDrawRuns,readyRanges);ligamentStrainRuns=mp51ClipRuns(ligamentStrainRuns,readyRanges);if(previewRanges.length){const provisional=previewRanges.map(r=>({...r,color:'#d5a25e',level:0}));ligamentDrawRuns=ligamentDrawRuns.concat(provisional);ligamentStrainRuns=ligamentStrainRuns.concat(provisional);}}
  gl.bindBuffer(gl.ARRAY_BUFFER,jointBuf);
  const transfer=mp56UploadLigaments(gl,data,ranges,displayRanges,!ligamentGpuReady||full,pending);
  ligamentGpuReady=true;ligamentTransfer.fullUploads+=transfer.fullUploads;ligamentTransfer.partialUploads+=transfer.partialUploads;ligamentTransfer.allocations+=transfer.allocations;ligamentTransfer.uploadCalls+=transfer.calls;
  ligamentTransfer.uploadedBytes+=transfer.bytes;ligamentTransfer.avoidedBytes+=data.byteLength-transfer.bytes;
  ligamentTransfer.lastRebuilt=rebuilt;ligamentTransfer.lastReused=reused;
  jointCount=data.length/6;jointDirty=pending>0;if(jointDirty&&(mp54Pool.ready().some(s=>s.ready.stage!=='geometry'||mp55Budget.canAcquire())||mp55Budget.canAcquire()&&(!mp54Pool.active()||mp54Pool.free())))mp51Continue();
 }else ligamentTransfer.idleDraws++;
 gl.bindBuffer(gl.ARRAY_BUFFER,jointBuf);bindOffset(0);
 gl.uniform3f(tint,.94,.925,.885);
 const view=c20FrameView,rawDetail=view?Math.max(0,Math.min(1,(Math.abs(view.f*view.s*view.mag)*1.8-.45)/1.5)):0,detail=rawDetail*rawDetail*(3-2*rawDetail);
 const fibres=ligamentFibreLoc>=0&&ligamentFibreStrength!==null&&ligamentFibreCount===jointCount;
 if(fibres){gl.bindBuffer(gl.ARRAY_BUFFER,ligamentFibreBuf);gl.enableVertexAttribArray(ligamentFibreLoc);gl.vertexAttribPointer(ligamentFibreLoc,3,gl.FLOAT,false,0,0);gl.uniform1f(ligamentFibreStrength,.23*detail);}
 try{if(ligamentMaterial!==null)gl.uniform1f(ligamentMaterial,1);const runs=c20Enabled&&mp14LigamentClusters&&c20FrameView&&typeof AnatomyRenderer.intersectDrawRanges==='function'?AnatomyRenderer.intersectDrawRanges(fibres&&detail>0?ligamentStrainRuns:ligamentDrawRuns,mp28dVisibleRanges(mp14LigamentClusters,c20FrameView).ranges):(fibres&&detail>0?ligamentStrainRuns:ligamentDrawRuns);mp28fDrawLigamentRuns(gl,runs,tint,ligamentStrain,ligamentFibreStrength,fibres,detail,mp28fUniformStats);}
 finally{if(ligamentStrain!==null)gl.uniform1f(ligamentStrain,0);if(ligamentMaterial!==null)gl.uniform1f(ligamentMaterial,0);if(fibres){gl.uniform1f(ligamentFibreStrength,0);gl.disableVertexAttribArray(ligamentFibreLoc);gl.vertexAttrib3f(ligamentFibreLoc,0,0,0);}gl.bindBuffer(gl.ARRAY_BUFFER,buf);bindOffset(0);}
}
window.anatomyLigaments=()=>({visible:showJoints,triangles:showJoints?jointCount/3:0,knees:AnatomyLigaments.diagnostics(kneeLigaments),elbows:AnatomyLigaments.elbowDiagnostics(elbowLigaments),elbowErrors:elbowLigaments.errors,jaw:AnatomyLigaments.diagnostics(jawLigaments.bands),jawErrors:jawLigaments.errors,hips:AnatomyLigaments.diagnostics(hipLigaments.bands),hipErrors:hipLigaments.errors,ankles:AnatomyLigaments.diagnostics(ankleLigaments.bands),ankleErrors:ankleLigaments.errors,hands:AnatomyLigaments.diagnostics(handLigaments.bands),handErrors:handLigaments.errors,shoulders:AnatomyLigaments.diagnostics(shoulderLigaments.bands),shoulderErrors:shoulderLigaments.errors,spine:AnatomyLigaments.diagnostics(spineLigaments.bands),spineErrors:spineLigaments.errors,axialEnds:AnatomyLigaments.diagnostics(axialEndLigaments.bands),axialEndErrors:axialEndLigaments.errors,thorax:AnatomyLigaments.diagnostics(thoraxLigaments.bands),thoraxErrors:thoraxLigaments.errors,legacyShoulderBands:v6Bands.length,selected:[...ligamentSelections],clinicalValidated:false});
// Explicit, read-only audit of current posed ligament surfaces against loaded bone SDFs.
window.anatomyLigamentCollisionAudit=({group=null,toleranceMm=0.5,corrected=false,mechanics=false,individualKeys=[]}={})=>{
 if(!Array.isArray(individualKeys)||individualKeys.length>4||individualKeys.some(k=>!ligamentLimitModels.has(k)))throw Error('Select up to four supported ligament bands');
 const selected=new Set(individualKeys);
 if(group!==null&&!ligamentGroups.some(([key])=>key===group))throw Error('Unknown ligament group');
 prepareSdfContact();
 const fields=shoulderFields.filter(f=>Number.isInteger(f.id)&&f.id>=0&&f.id<bones.length);
 const fieldIds=new Set(fields.map(f=>f.id)),complete=fieldIds.size===bones.length;
 const sample=p=>{
  let best=Infinity,seen=false,boneId=null;
  for(const f of fields){
   if(!sdfContainsWorld(f,...p))continue;
   const q=p.map((x,k)=>x-f.contactOrigin[k]);
   const d=sdfSample(f,...f.contactAxes.map(a=>a.reduce((v,x,k)=>v+x*q[k],0)));
   if(Number.isFinite(d)){seen=true;if(d<best){best=d;boneId=f.id;}}
  }
  return seen?{distanceMm:best,boneId}:complete?100:null;
 };
 const reports=[];
 for(const [key,,g] of ligamentGroups){
  if(group!==null&&key!==group)continue;
  for(const [list,ring] of [[g.bands,false],[g.rings||[],true]])for(const b of list){
   const modelKey=ligamentKey(key,b);if(selected.size&&!selected.has(modelKey))continue;
   reports.push({key:modelKey,group:key,...AnatomyLigaments.auditBand(b,sample,ring,toleranceMm,!ring&&(corrected||selected.size)?ligamentPushFor(b,selected.has(modelKey)):null,mechanics&&!ring),missingAnchorFields:[...new Set(b.bones)].filter(id=>!fieldIds.has(id))});
  }
 }
 return {corrected,mechanics,models:reports.length,loadedBoneFields:fieldIds.size,totalBones:bones.length,completeFieldCoverage:complete,flaggedModels:reports.filter(x=>x.penetrating>0).length,unknownSamples:reports.reduce((n,x)=>n+x.unknown,0),reports,legacyShoulderBandsExcluded:true,clinicalValidated:false};
};
const jointToggle=document.getElementById('jointLayer');jointToggle.onclick=()=>{showJoints=!showJoints;if(!showJoints)mp52Stop();if(!showJoints)mp57Frames.cancel();jointToggle.setAttribute('aria-pressed',String(showJoints));render();};

const anatomyMeshes=anatomyMeshData.filter(([name])=>/FJ(?:146[78]|151[23]|147[789]|1480)M?\.obj$/.test(name)).map(([name,a,b,v,f])=>{const decode=x=>AnatomyRenderer.decodeBase64(x).buffer;const points=new Float32Array(decode(v)),faces=new Uint32Array(decode(f));const frame=id=>[[0,0,0],[1,0,0],[0,1,0],[0,0,1]].map(p=>anchor(id,p));const left=name.includes('M.obj'),h=left?77:172,k=left?0:6;return {name,points,faces,A:frame(a),B:frame(b),H:frame(h),k,del:/FJ146[78]|FJ1513/.test(name),bic:/FJ1512|FJ1478/.test(name),pos:new Float32Array(points.length/4*3)};});
for(const m of anatomyMeshes){const p=m.points,n=p.length/4;let lo=[0,0,0],hi=[0,0,0],nl=0,nh=0;const adj=Array.from({length:n},()=>new Set());for(let i=0;i<m.faces.length;i+=3){const a=m.faces[i],b=m.faces[i+1],c=m.faces[i+2];adj[a].add(b).add(c);adj[b].add(a).add(c);adj[c].add(a).add(b);}for(let i=0;i<n;i++){const w=p[i*4+3];if(w<.25){nl++;for(let k=0;k<3;k++)lo[k]+=p[i*4+k];}if(w>.75){nh++;for(let k=0;k<3;k++)hi[k]+=p[i*4+k];}}m.lo=lo.map((x,k)=>nl?x/nl:p[k]);m.hi=hi.map((x,k)=>nh?x/nh:p[k]);m.adj=adj.map(a=>Uint32Array.from(a));m.tmp=new Float32Array(n*3);}
// Bone-local fitted ellipsoid proxies, segmented along the longest bounding axis.
let collisionVisualDirty=true;
const mp23SdfIndex=typeof createSdfBroadPhase==='function'?createSdfBroadPhase():null;const mp23Enabled=c20Enabled&&!!mp23SdfIndex&&new URLSearchParams(location.search).get('sdfTree')!=='0';window.anatomySdfBroadPhase=()=>({enabled:mp23Enabled,...mp23SdfIndex?.stats()});function sdfCandidates(pos){const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];for(let i=0;i<pos.length;i+=3)for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],pos[i+k]);hi[k]=Math.max(hi[k],pos[i+k]);}return mp23Enabled?mp23SdfIndex.query(lo,hi,12):shoulderFields.filter(f=>f.worldBounds&&f.worldBounds.every(([a,b],k)=>b>=lo[k]-12&&a<=hi[k]+12));}
const mp33LazySdf=typeof AnatomyRenderer.lazySdfFields==='function'?AnatomyRenderer.lazySdfFields([...shoulderFieldData,...forearmFieldData,...lowerBodyFieldData],anchor,x=>AnatomyRenderer.decodeBase64(x),c20Enabled&&!c20TestMode&&new URLSearchParams(location.search).get('lazySdf')!=='0'):null;
const shoulderFields=mp33LazySdf?mp33LazySdf.fields:[...shoulderFieldData,...forearmFieldData,...lowerBodyFieldData].map(([id,o,n,data])=>({id,o,n,d:new Int16Array(AnatomyRenderer.decodeBase64(data).buffer),frame:[[0,0,0],[1,0,0],[0,1,0],[0,0,1]].map(p=>anchor(id,p))}));
window.anatomyStartupSdf=()=>mp33LazySdf?.stats()||null;

// Register lightweight pose frames before the first pose, without decoding regional grids.
shoulderFields.push(...dental.fields);
const baseSdfCount=shoulderFields.length,regionIds={"cervical":[8,11,14,17,19,23,24],"thoracic":[1,2,3,5,7,10,13,16,18,20,21,22],"lumbar":[4,6,9,12,15],"ribsLeft":[48,49,50,51,52,53,54,55,56,57,58,59],"ribsRight":[142,143,144,145,146,147,148,149,150,151,152,153],"sternum":[198],"sacral":[195,199],"handLeft":[29,30,32,33,34,61,63,65,67,69,72,76,82,89,91,96,97,98,103,108,109,111,125,126,128,129,130],"handRight":[39,40,42,43,44,104,115,116,118,134,135,137,138,139,155,157,159,161,163,166,171,177,184,185,190,191,192],"footLeft":[25,26,27,28,31,62,64,66,68,70,71,73,79,81,84,93,105,106,107,110,119,123,124,127,140,141],"footRight":[35,36,37,38,41,112,113,114,117,120,122,131,132,133,136,156,158,160,162,164,165,168,174,176,179,187],"cranial":[45,46,78,80,83,85,86,87,94,100,121,173,175,178,180,181,182,188,194,196,197],"mandible":[102],"ossicles":[200,201,202,203,204,205],"hyoid":[47],"clavicles":[60,167]},regionalFrames=new Map(Object.values(regionIds).flat().map(id=>[id,[[0,0,0],[1,0,0],[0,1,0],[0,0,1]].map(p=>anchor(id,p))]));
let regionError='',regionalTask=null,regionalFetches=0,c20FieldRevision=0;
const regionalLoader=AnatomySdfRegions.create({maxBytes:24*1024*1024,runWorker:task=>mp55Budget.run('sdf',10,task),onChange(){c20FieldRevision++;if(ligamentAutoContact||ligamentCorrectionGroup!==null||ligamentIndividualKeys.size)jointDirty=true;const prior=new Map(shoulderFields.slice(baseSdfCount).map(f=>[f.id,f]));shoulderFields.splice(baseSdfCount);for(const f of regionalLoader.fields()){const frame=regionalFrames.get(f.id),old=prior.get(f.id);if(frame){if(old&&old.d===f.d){shoulderFields.push(old);prior.delete(f.id);}else shoulderFields.push({...f,frame});}}for(const old of prior.values())sdfSurfaceCache.delete(old);c16Dirty=true;muscleDirty=true;labrumDirty=true;meniscusDirty=true;collisionVisualDirty=true;updateSdfStatus();render();}});
function updateSdfStatus(){const count=new Set(shoulderFields.map(f=>f.id)).size,el=document.getElementById('collisionLegend');el.textContent=regionError?'SDF · ошибка загрузки': 'SDF · '+count+'/'+(bones.length+dental.teeth.length);el.style.color='#49e879';}
// MP50a: demand-driven, single-flight streaming with foreground interaction priority.
function mp50StreamQueue({keys,loaded,load,demand,busy,blocked,schedule,cancel,onError,onState}){
 const attempted=new Set();let timer=null,running=false,forced=false,wasDemanded=false,failed=false,finished=false,stopped=false;
 const stats={started:0,completed:0,paused:0,errors:0,passes:0};
 function active(){return forced||demand();}
 function resetPass(){attempted.clear();for(const k of loaded())attempted.add(k);failed=false;finished=false;stats.passes++;}
 function queue(delay=0){if(stopped||timer!==null||running||!active()||blocked()||failed||finished)return;timer=schedule(()=>{timer=null;void step();},delay);}
 function observe(){
  const wanted=active();
  if(!wanted){wasDemanded=false;if(timer!==null){cancel(timer);timer=null;}return;}
  if(!wasDemanded){wasDemanded=true;resetPass();}
  queue();
 }
 async function step(){
  if(stopped||running||!active()||blocked()||failed||finished)return;
  if(busy()){stats.paused++;queue(120);return;}
  for(const k of loaded())attempted.add(k);
  const key=keys.find(k=>!attempted.has(k));
  if(key===undefined){forced=false;finished=true;onState();return;}
  attempted.add(key);running=true;stats.started++;onState();
  try{await load(key);stats.completed++;}
  catch(error){failed=true;forced=false;stats.errors++;onError(error);}
  finally{running=false;onState();if(!failed)queue(0);}
 }
 return {observe,force(){forced=true;wasDemanded=true;resetPass();queue();},stop(){stopped=true;if(timer!==null){cancel(timer);timer=null;}},stats:()=>({...stats,active:active(),running,pending:timer!==null,attempted:attempted.size,failed,finished,forced})};
}

function preloadSdf(){if(mp50Streaming){mp50SdfQueue.force();return;}if(regionalTask)return regionalTask;regionError='';const priority=['clavicles','sternum','cervical','thoracic','lumbar','sacral',...Object.keys(regionIds)];regionalTask=(async()=>{for(const key of new Set(priority)){if(regionalLoader.loaded().includes(key))continue;try{regionalFetches++;await regionalLoader.load(key);await new Promise(r=>setTimeout(r,0));}catch(e){regionError=String(e.message||e);console.warn('SDF load:',regionError);break;}}})().finally(()=>{regionalTask=null;updateSdfStatus();render();});updateSdfStatus();return regionalTask;}
window.anatomyRegionalSdf=()=>({loaded:regionalLoader.loaded(),decodedBytes:regionalLoader.bytes(),memory:regionalLoader.stats(),frameCache:{updates:sdfFrameUpdates,reuses:sdfFrameReuses},error:regionError,fieldIds:shoulderFields.slice(baseSdfCount).map(f=>f.id),ready:new Set(shoulderFields.map(f=>f.id)).size===bones.length+dental.teeth.length,fetches:regionalFetches});
const mp50Streaming=c20Enabled&&!c20TestMode&&rigidParams.get('assetStreaming')!=='0';
function mp50SdfDemand(){return showCollision||showMuscles||showJoints||showCartilage||showAirway||showOrgans||showNerves||organVisibility().some(Boolean)||mp20OtherTissueButtons.some(b=>b?.getAttribute('aria-pressed')==='true');}
const mp50SdfQueue=mp50StreamQueue({keys:[...new Set(['clavicles','sternum','cervical','thoracic','lumbar','sacral',...Object.keys(regionIds)])],loaded:()=>regionalLoader.loaded(),load:key=>{regionalFetches++;return regionalLoader.load(key);},demand:mp50SdfDemand,busy:()=>mp58Interactive()||(mp58Adaptive&&mp58Frame.level(performance.now())>=2),blocked:()=>document.hidden||gl.isContextLost(),schedule:setTimeout,cancel:clearTimeout,onError:error=>{regionError=String(error.message||error);console.warn('SDF streaming:',regionError);},onState:updateSdfStatus});
window.anatomyAssetStreaming=()=>({enabled:mp50Streaming,regionalSdf:mp50SdfQueue.stats(),resident:regionalLoader.loaded(),scope:'regional SDF only'});window.anatomyLoadRegionalSdf=()=>{regionError='';preloadSdf();return window.anatomyAssetStreaming();};
function requestSelectedSdf(){if(mp50Streaming){mp50SdfQueue.observe();return;}if(regionError)preloadSdf();}
// Camera-only frames must not rebuild world-space collision bounds.
let c20SdfPose=-1,c20SdfFields=-1,c20SdfRebuilds=0,c20SdfCacheHits=0;const sdfFrameCache=new WeakMap();let sdfFrameUpdates=0,sdfFrameReuses=0;
function prepareSdfContact(){const stamp=mp28Work.start();try{return mp28PrepareSdfContact();}finally{mp28Work.finish('sdfPrepare',stamp);}}function mp28PrepareSdfContact(){if(c20Enabled&&c20SdfPose===c20PoseRevision&&c20SdfFields===c20FieldRevision){c20SdfCacheHits++;return;}for(const f of shoulderFields){if(refreshSdfFrame(f,sdfFrameCache,!c20Enabled))sdfFrameUpdates++;else sdfFrameReuses++;}if(mp23Enabled)mp23SdfIndex.refresh(shoulderFields);c20SdfPose=c20PoseRevision;c20SdfFields=c20FieldRevision;c20SdfRebuilds++;}
// MP50d: conservative per-muscle spatial cells preserve exact SDF candidate order.
function mp50MuscleCells(near,stats,cellSize=16,limit=2048){
 const cells=new Map();
 function candidates(x,y,z){
  if(!Number.isFinite(x)||!Number.isFinite(y)||!Number.isFinite(z))return near;
  const i=Math.floor(x/cellSize),j=Math.floor(y/cellSize),k=Math.floor(z/cellSize);
  if(![i,j,k].every(Number.isSafeInteger)||Math.max(Math.abs(i),Math.abs(j),Math.abs(k))>1e8)return near;
  const key=i+','+j+','+k;
  if(cells.has(key)){stats.cellHits++;return cells.get(key);}
  if(cells.size>=limit){stats.cellFallbacks++;return near;}
  const lo=[i*cellSize,j*cellSize,k*cellSize],hi=lo.map(v=>v+cellSize);
  const local=near.filter(f=>{const b=f.worldBounds;if(!Array.isArray(b)||b.length!==3||b.some(q=>!Array.isArray(q)||q.length!==2||!q.every(Number.isFinite)||q[0]>q[1]))return true;return b.every(([a,z],n)=>z>=lo[n]&&a<=hi[n]);});
  cells.set(key,local);stats.cells++;return local;
 }
 return candidates;
}
function mp50ResolveMuscle(m,near,contains,push,stats,enabled){
 const pos=m.pos,local=enabled&&near.length>=8?mp50MuscleCells(near,stats):null;
 for(let i=0;i<pos.length;i+=3){
  const w=m.points[i/3*4+3];if(Math.min(w,1-w)<=(m.del?.001:.02))continue;
  const free=Math.min(1,Math.max(0,(Math.min(w,1-w)-(m.del?.001:.02))/(m.del?.009:.025)));
  for(let pass=0;pass<(m.del?5:3);pass++){
   const x=pos[i],y=pos[i+1],z=pos[i+2],fields=local?local(x,y,z):near;
   let best=0,bx=0,by=0,bz=0;
   stats.baselineChecks+=near.length;stats.candidateChecks+=fields.length;
   for(const f of fields){if(!contains(f,x,y,z))continue;const v=push(f,x,y,z);if(v){const d=v[0]*v[0]+v[1]*v[1]+v[2]*v[2];if(d>best){best=d;[bx,by,bz]=v;}}}
   if(!best)break;
   pos[i]+=bx*free;pos[i+1]+=by*free;pos[i+2]+=bz*free;
  }
 }
}

const mp50MuscleLocal=c20Enabled&&!c20TestMode&&rigidParams.get('muscleCells')!=='0',mp50MuscleStats={cells:0,cellHits:0,cellFallbacks:0,baselineChecks:0,candidateChecks:0,passes:0};
window.anatomyMuscleSpatial=()=>({enabled:mp50MuscleLocal,...mp50MuscleStats,avoidedChecks:mp50MuscleStats.baselineChecks-mp50MuscleStats.candidateChecks});
function resolveCollision(m){mp50MuscleStats.passes++;mp50ResolveMuscle(m,sdfCandidates(m.pos),sdfContainsWorld,sdfPush,mp50MuscleStats,mp50MuscleLocal);}

let showCollision=false, sdfVisualCount=0;
const sdfVisualBuf=gl.createBuffer(), sdfSurfaceCache=new Map();
const collisionToggle=document.getElementById('collisionLayer');
collisionToggle.onclick=()=>{showCollision=!showCollision;collisionToggle.setAttribute('aria-pressed',String(showCollision));document.getElementById('collisionLegend').hidden=!showCollision;if(showCollision){if(!mp50Streaming)preloadSdf();else mp50SdfQueue.observe();}else if(c20Enabled){sdfSurfaceCache.clear();gl.bindBuffer(gl.ARRAY_BUFFER,sdfVisualBuf);gl.bufferData(gl.ARRAY_BUFFER,0,gl.DYNAMIC_DRAW);gl.bindBuffer(gl.ARRAY_BUFFER,buf);bindOffset(0);sdfVisualCount=0;collisionVisualDirty=true;}render();};
// Sample zero crossings of the actual signed field, not its bounding box.
function sdfSurface(f){
 if(sdfSurfaceCache.has(f))return sdfSurfaceCache.get(f);
 // Store packed double precision local coordinates, preserving the original
 // interpolation before final Float32 GPU conversion.
 let points=new Float64Array(3072),used=0;
 const [nx,ny,nz]=f.n,at=(i,j,k)=>f.d[(i*ny+j)*nz+k];
 for(let i=0;i<nx-1;i+=2)for(let j=0;j<ny-1;j+=2)for(let k=0;k<nz-1;k+=2){
  const a=[i,j,k],d=at(i,j,k);
  for(let axis=0;axis<3;axis++){const b=a.slice();b[axis]++;const q=at(...b);if((d<0)===(q<0)||d===q)continue;
   if(used+3>points.length){const next=new Float64Array(points.length*2);next.set(points);points=next;}
   const step=f.step||2;for(let l=0;l<3;l++)points[used+l]=f.o[l]+step*a[l];points[used+axis]+=step*d/(d-q);used+=3;
  }
 }
 const packed=points.slice(0,used);sdfSurfaceCache.set(f,packed);return packed;
}
function drawCollision(){
 if(collisionVisualDirty||!sdfVisualCount){
  prepareSdfContact();
  const surfaces=shoulderFields.map(f=>[f,sdfSurface(f)]);
  const green=new Float32Array(surfaces.reduce((n,[,points])=>n+points.length*4,0));let o=0;
  for(const [f,points] of surfaces){const origin=f.contactOrigin,axes=f.contactAxes,step=Math.min(.8,(f.step||2)*.4);
   for(let i=0;i<points.length;i+=3){const px=points[i],py=points[i+1],pz=points[i+2];
    const x=origin[0]+((axes[0][0]*px+axes[1][0]*py)+axes[2][0]*pz),y=origin[1]+((axes[0][1]*px+axes[1][1]*py)+axes[2][1]*pz),z=origin[2]+((axes[0][2]*px+axes[1][2]*py)+axes[2][2]*pz);
    green[o++]=x;green[o++]=y;green[o++]=z;green[o++]=0;green[o++]=0;green[o++]=1;green[o++]=x+step;green[o++]=y;green[o++]=z;green[o++]=0;green[o++]=0;green[o++]=1;
   }
  }
  gl.bindBuffer(gl.ARRAY_BUFFER,sdfVisualBuf);gl.bufferData(gl.ARRAY_BUFFER,green,gl.DYNAMIC_DRAW);sdfVisualCount=green.length/6;collisionVisualDirty=false;
 }
 gl.disable(gl.DEPTH_TEST);
 try{gl.bindBuffer(gl.ARRAY_BUFFER,sdfVisualBuf);bindOffset(0);gl.uniform3f(tint,.1,1,.25);gl.drawArrays(gl.LINES,0,sdfVisualCount);}
 finally{gl.enable(gl.DEPTH_TEST);gl.bindBuffer(gl.ARRAY_BUFFER,buf);bindOffset(0);}
}
window.anatomyCollisionVisual=()=>({enabled:showCollision,red:0,green:sdfVisualCount,surfaceCacheBytes:[...sdfSurfaceCache.values()].reduce((n,p)=>n+p.byteLength,0),visualBufferBytes:sdfVisualCount*24,fieldIds:shoulderFields.map(f=>f.id),resolutions:shoulderFields.map(f=>[f.id,f.step||2])});
const tendonMaskLoc=gl.getAttribLocation(p,'tendonMask');const muscleGroups=AnatomyMuscleGroups.create(anatomyMeshes);const v6MeshOrder=muscleGroups.flatMap(g=>g.segments);window.anatomyMuscleGroups=()=>AnatomyMuscleGroups.describe(muscleGroups);const muscleSelect=document.getElementById("muscleSelect");let muscleFilter="all";const muscleSelections=new Set();const muscleRoleSets=new Map();for(const g of muscleGroups){if(!muscleRoleSets.has(g.role))muscleRoleSets.set(g.role,new Set());for(const m of g.segments)muscleRoleSets.get(g.role).add(m);}const visibleMuscle=m=>!muscleSelections.size||[...muscleSelections].some(k=>muscleRoleSets.get(k)?.has(m));const computedMuscle=m=>visibleMuscle(m)||(muscleSelections.has("triceps")&&m.del);let lastComputed=[];window.anatomyMuscleSelection=()=>({filter:muscleFilter,computed:lastComputed.slice(),visible:v6MeshOrder.filter(visibleMuscle).map(m=>m.name)});muscleSelect.onchange=()=>setStructureSelection("muscle",muscleSelect.value==="all"?[]:[muscleSelect.value]);
const tendonMaskBuffer=gl.createBuffer();const tendonMaskCapacity=anatomyMeshes.reduce((n,m)=>n+m.faces.length,0);let tendonMaskData=null,mp9TendonCache=new WeakMap(),mp11TendonGpuBytes=0;let mp9TendonBuilds=0,mp9TendonHits=0,mp9TendonBytes=0;let tendonMaskFilter=null,tendonMaskUploads=0,tendonMaskReuses=0;function updateTendonMask(){if(c20Enabled&&tendonMaskFilter===muscleFilter){tendonMaskReuses++;return;}if(!tendonMaskData)tendonMaskData=new Float32Array(tendonMaskCapacity);let off=0;for(const m of v6MeshOrder){if(!visibleMuscle(m))continue;if(c20Enabled&&typeof AnatomyRenderer.tendonVertexMask==='function'){let mask=mp9TendonCache.get(m);if(!mask){mask=AnatomyRenderer.tendonVertexMask(m.points,m.del);mp9TendonCache.set(m,mask);mp9TendonBuilds++;mp9TendonBytes+=mask.byteLength;}else mp9TendonHits++;for(const i of m.faces)tendonMaskData[off++]=mask[i];}else{for(const i of m.faces){const w=Math.max(0,Math.min(1,m.points[i*4+3])),d=Math.min(w,1-w),width=m.del?(w<.5?.009:.075):.23,t=Math.max(0,Math.min(1,(width-d)/(width-(m.del?.001:.055))));tendonMaskData[off++]=t*t*t*(10+t*(-15+6*t));}}}gl.bindBuffer(gl.ARRAY_BUFFER,tendonMaskBuffer);gl.bufferData(gl.ARRAY_BUFFER,tendonMaskData.subarray(0,off),gl.STATIC_DRAW);mp11TendonGpuBytes=off*4;tendonMaskFilter=muscleFilter;tendonMaskUploads++;gl.bindBuffer(gl.ARRAY_BUFFER,buf);}window.anatomyC20MuscleCache=()=>({filter:tendonMaskFilter,uploads:tendonMaskUploads,reuses:tendonMaskReuses,vertexMaskBuilds:mp9TendonBuilds,vertexMaskHits:mp9TendonHits,vertexMaskBytes:mp9TendonBytes});
// MP62: immutable rest-coordinate terms; keep double precision and operation order.
function mp62MuscleRestCache(limit=8*1024*1024){
 let entries=new Map(),bytes=0;const stats={hits:0,builds:0,evictions:0,bypassed:0,verticesReused:0};
 function get(m,P,Q){
  if(m.del)return null;
  const p=m.points,n=p.length/4,key=[...P,...Q,!!m.bic],old=entries.get(m);
  if(old&&old.points===p&&old.key.every((x,i)=>Object.is(x,key[i]))){entries.delete(m);entries.set(m,old);stats.hits++;stats.verticesReused+=n;return old.values;}
  if(old){entries.delete(m);bytes-=old.values.byteLength;}
  const stride=8,need=n*stride*8;
  if(!Number.isSafeInteger(need)||need>limit){stats.bypassed++;return null;}
  while(bytes+need>limit&&entries.size){const k=entries.keys().next().value;bytes-=entries.get(k).values.byteLength;entries.delete(k);stats.evictions++;}
  const values=new Float64Array(n*stride),dx=Q[0]-P[0],dy=Q[1]-P[1],dz=Q[2]-P[2],ll=dx*dx+dy*dy+dz*dz;
  const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
  for(let i=0,k=0;i<p.length;i+=4,k+=stride){
   const t=((p[i]-P[0])*dx+(p[i+1]-P[1])*dy+(p[i+2]-P[2])*dz)/ll;
   values[k]=t;values[k+1]=Math.max(0,Math.min(1,p[i+3]));values[k+2]=smooth((t-.06)/.22);values[k+3]=smooth((.98-t)/.22);values[k+4]=smooth(t/.10);values[k+5]=smooth((1-t)/.12);
   if(m.bic){const q=smooth((t-.03)/.94);values[k+6]=Math.pow(1-q,2.1);values[k+7]=Math.pow(q,2.6);}
  }
  entries.set(m,{points:p,key,values});bytes+=need;stats.builds++;return values;
 }
 return {get,clear(){entries.clear();bytes=0;},stats:()=>({...stats,bytes,entries:entries.size,limit})};
}

const mp62RestEnabled=c20Enabled&&!c20TestMode&&rigidParams.get('muscleRestCache')!=='0',mp62Rest=mp62MuscleRestCache();window.anatomyMuscleRestCache=()=>({enabled:mp62RestEnabled,...mp62Rest.stats()});
// MP62: compare each referenced vertex once against its previous packed position.
function mp62PackedCompare(limit=2*1024*1024){
 let entries=new Map(),bytes=0;const stats={builds:0,hits:0,evictions:0,checks:0,visited:0,baseline:0};
 function get(m){
  const old=entries.get(m);if(old&&old.faces===m.faces&&old.length===m.pos.length){entries.delete(m);entries.set(m,old);stats.hits++;return old.pairs;}
  if(old){entries.delete(m);bytes-=old.pairs.byteLength;}
  const n=m.pos.length/3,upper=Math.min(n,m.faces.length)*8;if(!Number.isSafeInteger(n)||upper>limit||n*4>limit)return null;
  const first=new Int32Array(n);first.fill(-1);let count=0;
  for(let i=0;i<m.faces.length;i++){const v=m.faces[i];if(!Number.isSafeInteger(v)||v<0||v>=n||i>0x7fffffff)return null;if(first[v]<0){first[v]=i;count++;}}
  const pairs=new Uint32Array(count*2);let j=0;for(let i=0;i<m.faces.length;i++){const v=m.faces[i];if(first[v]===i){pairs[j++]=v*3;pairs[j++]=i*6;}}
  while(bytes+pairs.byteLength>limit&&entries.size){const k=entries.keys().next().value;bytes-=entries.get(k).pairs.byteLength;entries.delete(k);stats.evictions++;}
  entries.set(m,{faces:m.faces,length:m.pos.length,pairs});bytes+=pairs.byteLength;stats.builds++;return pairs;
 }
 function matches(m,out,off,fallback){
  const p=get(m);if(!p||off<0||off+m.faces.length*6>out.length)return fallback(m.pos,m.faces,out,off);
  stats.checks++;stats.baseline+=m.faces.length;
  for(let i=0;i<p.length;i+=2){const q=p[i],v=off+p[i+1];stats.visited++;if(!Object.is(out[v],m.pos[q])||!Object.is(out[v+1],m.pos[q+1])||!Object.is(out[v+2],m.pos[q+2]))return false;}
  return true;
 }
 return {matches,clear(){entries.clear();bytes=0;},stats:()=>({...stats,bytes,entries:entries.size,limit})};
}

const mp62Compare=mp62PackedCompare(),mp62CompareEnabled=c20Enabled&&!c20TestMode&&rigidParams.get('muscleUniqueCompare')!=='0';window.anatomyMuscleUniqueCompare=()=>({enabled:mp62CompareEnabled,...mp62Compare.stats()});
const muscleDataCapacity=tendonMaskCapacity*6;let muscleData=null;const mp10Enabled=c20Enabled&&typeof AnatomyRenderer.musclePackedMatches==='function'&&typeof AnatomyRenderer.packMuscleTriangles==='function';let mp10Layout=null;const mp10Stats={passes:0,packedMeshes:0,reusedMeshes:0,packedTriangles:0,reusedTriangles:0,requestedBytes:0,fullLayouts:0};window.anatomyMusclePacking=()=>({...mp10Stats,enabled:mp10Enabled});
// Muscle Engine V2: independent curved fibre guide, local cross-section transport.
// V3: anatomical roles; activation is a pose-driven estimate, not EMG.
const muscleRoles={FJ1468:'anterior',FJ1467:'middle',FJ1513:'posterior',FJ1512:'biceps',FJ1478:'biceps',FJ1480:'triceps',FJ1477:'triceps',FJ1479:'triceps'};
// Original reduced-order muscle physiology; dimensionless force, not clinical calibration.
const muscleProfiles={anterior:{flex:1,abd:.25,rot:.2},middle:{abd:1},posterior:{flex:-1,abd:.15,rot:-.2},biceps:{elbow:1},triceps:{elbow:-1}};
function deltoidRecruitment(f,a,r){const clamp=x=>Math.max(0,Math.min(1,x));const elevation=clamp(Math.max(0,a)/1.8),forward=clamp(Math.max(0,f)),back=clamp(Math.max(0,-f)),common=.04+.12*Math.max(elevation,forward,back);return {anterior:clamp(common+.76*forward+.25*elevation+.10*Math.max(0,r)),middle:clamp(common+.80*elevation+.12*forward+.10*back),posterior:clamp(common+.76*back+.22*elevation+.10*Math.max(0,-r))};}
const v6Activation=new Map();
function recruitment(m){if(m.del&&v6Activation.has(m.k))return v6Activation.get(m.k);const j=joints[m.k].m,e=joints[m.k+1].m,cl=x=>Math.max(0,Math.min(1,x)),role=muscleRoles[m.name.match(/FJ\d+/)[0]],p=muscleProfiles[role]||{},f=j[0].value/100,a=j[1].value/100,r=j[2].value/90,b=e[0].value/140;if(m.del)return deltoidRecruitment(f,a,r)[role];const demand=(p.flex||0)*f+(p.abd||0)*a+(p.rot||0)*r+(p.elbow||0)*b;const elbow=role==='biceps'||role==='triceps';const stabilization=.035+.10*cl(elbow?Math.abs(b):Math.hypot(f,a,r));const opposing=elbow?(role==='triceps'?.12*Math.max(0,b):.08*Math.max(0,-b)):.06*Math.abs(f);return cl(stabilization+opposing+(1-stabilization)*Math.max(0,demand));}
// Experimental fascicle architecture: normalized geometry, not measured patient parameters.
const fascicleProfiles={anterior:{angles:[15],weights:[1]},middle:{angles:[-28,-18,0,18,28],weights:[.15,.22,.26,.22,.15]},posterior:{angles:[15],weights:[1]},biceps:{angles:[8],weights:[1]},triceps:{angles:[15,22],weights:[.5,.5]}};
// Reduced-order series elastic tendon / fascicle equilibrium. Parameters are provisional.
const tendonProfiles={anterior:{fraction:.10,k:14},middle:{fraction:.11,k:15},posterior:{fraction:.10,k:14},biceps:{fraction:.32,k:13},triceps:{fraction:.30,k:14}};
function adaptiveTendon(m,tp,restLength){
 const bic=m.bic, j=joints[m.k].m,e=joints[m.k+1].m;
 const shoulder=Math.min(1,Math.hypot(j[0].value,j[1].value)/180),elbow=Math.min(1,Math.abs(e[0].value)/140);
 if(m.del){const role=muscleRoles[m.name.match(/FJ\d+/)[0]],f=tp.fraction,proximal=.009,distal=f-proximal,kA=48,kB=62;return {proximal,distal,kA,kB,k:f/(proximal/kA+distal/kB),maxA:.035,maxB:.03};}if(bic){const f=tp.fraction,proximal=f*.55,distal=f-proximal,kA=65,kB=75;return {proximal,distal,kA,kB,k:f/(proximal/kA+distal/kB),maxA:.035,maxB:.03};}
 const f=tp.fraction, proximal=f*(bic?.55:.5),distal=f-proximal;
 const kA=tp.k*(bic?.55:1)/(1+.65*shoulder),kB=tp.k*(bic?.48:1)/(1+.65*elbow);
 return {proximal,distal,kA,kB,k: f/(proximal/kA+distal/kB),maxA:bic?.16:.10,maxB:bic?.18:.10};
}
function musclePhysics(m,restLength,length,activation){
 const role=muscleRoles[m.name.match(/FJ\d+/)[0]],profile=fascicleProfiles[role]||{angles:[0],weights:[1]},tp=tendonProfiles[role]||{fraction:.2,k:22},adaptive=adaptiveTendon(m,tp,restLength);
 const pathRatio=Math.max(.35,Math.min(2.5,length/Math.max(1e-6,restLength))),prev=m.physics,now=performance.now(),dt=prev?Math.max(.016,(now-prev.time)/1000):0;
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 const evaluate=(strain)=>{const axial=clamp((pathRatio-tp.fraction*(1+strain))/(1-tp.fraction),.35,2.5);let force=0,ratio=0,activeLength=0,passive=0;const groups=profile.angles.map((angle,i)=>{const a=angle*Math.PI/180,c=Math.cos(a),q=Math.sin(a),r=Math.hypot(axial*c,q/Math.sqrt(axial)),fl=Math.exp(-(((r-1)/.45)**2)),fp=Math.min(1.5,Math.max(0,r-1)**2*3),w=profile.weights[i],tension=activation*fl+fp;force+=w*tension*c;ratio+=w*r;activeLength+=w*fl;passive+=w*fp;return {angle,weight:w,ratio:r,activeLength:fl,passive:fp,tension};});return {axial,force,ratio,activeLength,passive,groups};};
 let lo=0,hi=Math.min(adaptive.maxA*adaptive.kA/adaptive.k,adaptive.maxB*adaptive.kB/adaptive.k);for(let i=0;i<10;i++){const mid=(lo+hi)/2;if(adaptive.k*mid<evaluate(mid).force)lo=mid;else hi=mid;}const tendonStrain=(lo+hi)/2,sol=evaluate(tendonStrain),ratio=sol.ratio;
 const velocity=prev&&dt<.5?clamp((ratio-prev.ratio)/dt,-3,3):0,velocityFactor=velocity<0?1/(1-.35*velocity):1+.25*velocity/(1+velocity),effectiveActivation=clamp(activation,0,1);let tension=0;for(const g of sol.groups){g.tension=effectiveActivation*g.activeLength*velocityFactor+g.passive;tension+=g.weight*g.tension;}
 const areaRatio=1/sol.axial,state={time:now,velocity,velocityFactor,length,restLength,pathRatio,ratio,activation:effectiveActivation,activeLength:sol.activeLength,passive:sol.passive,tension,areaRatio,radiusScale:Math.sqrt(areaRatio),groups:sol.groups,tendonStrain,tendonLength:restLength*tp.fraction*(1+tendonStrain),fibreAxialLength:restLength*(1-tp.fraction)*sol.axial,proximalFraction:adaptive.proximal,distalFraction:adaptive.distal,proximalStrain:tendonStrain*adaptive.k/adaptive.kA,distalStrain:tendonStrain*adaptive.k/adaptive.kB,proximalStiffness:adaptive.kA,distalStiffness:adaptive.kB,equilibriumResidual:adaptive.k*tendonStrain-sol.force};m.physics=state;return state;
}
function bundleGuideV5(m,A,H,transform){
 const map=(M,p)=>p.map((_,k)=>transform(M,...p,k)), mix=(a,b,t)=>a.map((x,k)=>x+(b[k]-x)*t), dot=(a,b)=>a.reduce((s,x,k)=>s+x*b[k],0), unit=a=>{const l=Math.hypot(...a)||1;return a.map(x=>x/l)}, cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]], smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)};
 const U=unit(sub(m.hi,m.lo)), L=Math.hypot(...sub(m.hi,m.lo))||1, E=unit(cross(U,Math.abs(U[1])<.9?[0,1,0]:[1,0,0])), F=cross(U,E), N=24, B=5;
 if(!m.bundleRest){const bins=Array.from({length:B},()=>({lo:[0,0,0],hi:[0,0,0],nl:0,nh:0}));let min=Infinity,max=-Infinity;for(let i=0;i<m.points.length;i+=4){const p=Array.from(m.points.subarray(i,i+3)),x=dot(sub(p,m.lo),E);min=Math.min(min,x);max=Math.max(max,x);}for(let i=0;i<m.points.length;i+=4){const p=Array.from(m.points.subarray(i,i+3)),w=m.points[i+3],b=bins[Math.min(B-1,Math.floor(B*(dot(sub(p,m.lo),E)-min)/(max-min||1)))];if(w<.12||w>.88){const key=w<.12?'lo':'hi';b[key]=b[key].map((x,k)=>x+p[k]);b[w<.12?'nl':'nh']++;}}for(const b of bins){b.lo=b.nl?b.lo.map(x=>x/b.nl):m.lo;b.hi=b.nh?b.hi.map(x=>x/b.nh):m.hi;}m.bundleRest={bins,min,max};}
 const {bins,min,max}=m.bundleRest, paths=[];let totalRest=0,totalPose=0;
 for(const b of bins){const a=map(A,b.lo),z=map(H,b.hi),restLen=Math.hypot(...sub(b.hi,b.lo))||1, pts=[];for(let i=0;i<=N;i++){const t=i/N,r=mix(b.lo,b.hi,t);pts.push(mix(map(A,r),map(H,r),t));}pts[0]=a;pts[N]=z;
 const candidates=sdfCandidates(new Float32Array(pts.flat()));for(let pass=0;pass<12;pass++){for(let i=1;i<N;i++){let p=mix(pts[i],mix(pts[i-1],pts[i+1],.5),.55);for(const f of candidates){if(!sdfContainsWorld(f,...p))continue;const push=sdfPush(f,...p);if(push)p=p.map((x,k)=>x+push[k]);}pts[i]=p;}}
 const arc=pts.slice(1).reduce((s,p,i)=>s+Math.hypot(...sub(p,pts[i])),0)||restLen;totalRest+=restLen;totalPose+=arc;paths.push({b,pts,restLen,arc});}
 const phys=musclePhysics(m,totalRest/B,totalPose/B,recruitment(m));m.bundlePaths=paths.map(p=>p.pts);for(let k=0;k<paths.length;k++){const path=paths[k];path.v6=v6BundleState(path.restLen,path.arc,phys.activation,(phys.groups[k]?.angle||0)*Math.PI/180);}
 return (p,w)=>{const u=Math.max(0,Math.min(1,w)),band=Math.max(0,Math.min(B-1,(dot(sub(p,m.lo),E)-min)/(max-min||1)*B-.5)),bi=Math.floor(band),bj=Math.min(B-1,bi+1),f=band-bi;
 const sample=path=>{const t=v6MaterialCoordinate(u,path.restLen,path.arc,path.v6)*N,i=Math.min(N-1,Math.floor(t)),c=mix(path.pts[i],path.pts[i+1],t-i),r=mix(path.b.lo,path.b.hi,u),R=unit(sub(path.b.hi,path.b.lo)),V=unit(sub(path.pts[Math.min(N,i+2)],path.pts[Math.max(0,i-1)])),axis=cross(R,V),co=Math.max(-1,Math.min(1,dot(R,V))),sn=Math.hypot(...axis),K=sn>1e-8?axis.map(x=>x/sn):unit(cross(R,Math.abs(R[1])<.9?[0,1,0]:[1,0,0])),d=sub(p,r),ax=dot(d,R),scale=1+(Math.max(.75,Math.min(1.4,path.v6.radius))-1)*Math.sin(Math.PI*u),v=d.map((x,k)=>(x-ax*R[k])*scale+ax*R[k]),kv=cross(K,v),rot=v.map((x,k)=>x*co+kv[k]*sn+K[k]*dot(K,v)*(1-co));return c.map((x,k)=>x+rot[k]);};const out=mix(sample(paths[bi]),sample(paths[bj]),f),pin=smooth(u/.025)*smooth((1-u)/.035);return mix(map(u<.5?A:H,p),out,pin);};
}

function fibreGuide(m,A,H,transform){
 const {rotate}=AnatomyGeometry;

 const role=muscleRoles[m.name.match(/FJ\d+/)[0]], act=recruitment(m), strong=role==='anterior'||role==='middle'; const N=16, dot=(a,b)=>a.reduce((v,x,k)=>v+x*b[k],0), unit=a=>{const l=Math.hypot(...a)||1;return a.map(x=>x/l)}, mix=(a,b,t)=>a.map((x,k)=>x+(b[k]-x)*t), map=(M,p)=>p.map((_,k)=>transform(M,...p,k));
 const d=sub(m.hi,m.lo), L=Math.hypot(...d)||1, U=unit(d), rest=[], posed=[];
 const shoulder=joints[m.k].p, head=map(H,shoulder), side=m.k===0?1:-1; const outward=unit([side,role==='anterior'?-.65:role==='posterior'?.75:0,.12]); const direction=unit(outward.map((_,k)=>H[1][k]*outward[0]+H[2][k]*outward[1]+H[3][k]*outward[2])); const clearance=role==='middle'?32:role==='anterior'?28:25;
 for(let i=0;i<=N;i++){const t=i/N;const p=mix(m.lo,m.hi,t);rest.push(p);const w=t;const q=mix(map(A,p),map(H,p),w);const delta=sub(q,head),dist=Math.hypot(...delta);const restDist=Math.hypot(...sub(p,shoulder));const target=Math.min(clearance,restDist+2*Math.sin(Math.PI*t));const envelope=Math.sin(Math.PI*t)**1.5;const push=Math.max(0,target-dist)*envelope;const normal=unit(delta.map((x,k)=>x+direction[k]*Math.max(0,12-dist)));posed.push(q.map((x,k)=>x+normal[k]*push));}
 const arc=posed.slice(1).reduce((sum,p,i)=>sum+Math.hypot(...sub(p,posed[i])),0)||L; const phys=musclePhysics(m,L,arc,act); const localArchitecture=(radial,u)=>{if(role!=='middle')return 1;const transverse=dot(radial,outward),width=Math.max(1,Math.hypot(...radial)),band=Math.max(0,Math.min(4,2+2*transverse/width)),i=Math.min(3,Math.floor(band)),f=band-i;const g=phys.groups[i],h=phys.groups[i+1],r=g.ratio+(h.ratio-g.ratio)*f;return 1+Math.max(-.06,Math.min(.06,.45*(Math.sqrt(phys.ratio/r)-1)))*Math.sin(Math.PI*u)**2;}; const globalScale=Math.max(.81,Math.min(1.38,phys.radiusScale)); const frames=[];for(let i=0;i<=N;i++){const a=Math.max(0,i-1),b=Math.min(N,i+1),D=sub(posed[b],posed[a]),V=unit(D),c=Math.max(-1,Math.min(1,dot(U,V)));let q=[U[1]*V[2]-U[2]*V[1],U[2]*V[0]-U[0]*V[2],U[0]*V[1]-U[1]*V[0],1+c];if(q[3]<1e-6)q=Math.abs(U[0])<.9?[0,U[2],-U[1],0]:[-U[2],0,U[0],0];q=unit(q);const ref=unit([0,1,0].map((x,k)=>x-U[k]*U[1]));const carried=rotate(ref,q);const boneRef=ref.map((_,k)=>H[1][k]*ref[0]+H[2][k]*ref[1]+H[3][k]*ref[2]);const proj=unit(boneRef.map((x,k)=>x-V[k]*dot(boneRef,V)));const cross=[carried[1]*proj[2]-carried[2]*proj[1],carried[2]*proj[0]-carried[0]*proj[2],carried[0]*proj[1]-carried[1]*proj[0]];const twist=Math.atan2(dot(cross,V),dot(carried,proj))*Math.sin(Math.PI*i/N)*(role==='middle'?.55:.35);const tq=[...V.map(x=>x*Math.sin(twist/2)),Math.cos(twist/2)];frames.push({q,tq,scale:Math.sqrt(Math.max(.55,Math.min(1.65,L*(b-a)/N/(Math.hypot(...D)||1))))});}
 return (p,w)=>{const t=dot(sub(p,m.lo),U)/L,u=Math.max(0,Math.min(1,t)),i=Math.min(N-1,Math.floor(u*N)),f=u*N-i,base=mix(rest[i],rest[i+1],f),r=sub(p,base),F=frames[i],G=frames[i+1],axial=dot(r,U),radial=r.map((x,k)=>x-axial*U[k]),scaled=S=>rotate(rotate(radial.map((x,k)=>x*(1+deltoidBelly(u,phys)*((strong?Math.max(.76,Math.min(1.38,.88*globalScale+.12*S.scale))*(1+.075*phys.tension*Math.sin(Math.PI*u))*localArchitecture(radial,u):S.scale)-1))+axial*U[k]),S.q),S.tq),v=mix(scaled(F),scaled(G),f),eu=elasticCoordinate(u,phys),ei=Math.min(N-1,Math.floor(eu*N)),center=mix(posed[ei],posed[ei+1],eu*N-ei),out=center.map((x,k)=>x+v[k]);const pin=Math.max(0,Math.min(1,w<.5?(w-.001)/.018:(1-w-.012)/.035));const end=map(w<.5?A:H,p);return mix(end,out,pin*pin*(3-2*pin));};
}
// Local soft-tissue layering: deltoid outer envelope, proximal triceps only.
function shoulderEnvelope(m,H,P,Q){
 const d=sub(Q,P),L=Math.hypot(...d),u=d.map(x=>x/L),ref=[0,1,0],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>{const n=Math.hypot(...a)||1;return a.map(x=>x/n)},e=unit(cross(u,ref)),f=cross(u,e);
 const local=(x,y,z)=>{const a=[x-H[0][0],y-H[0][1],z-H[0][2]];return H.slice(1).map((b,k)=>dot(a,b)-P[k]);};
 const polar=a=>{const t=dot(a,u),x=dot(a,e),y=dot(a,f);return [t,Math.atan2(y,x),Math.hypot(x,y)];};
 const N=48,S=5,grid=new Map();
 for(const dm of anatomyMeshes){if(!dm.del||dm.k!==m.k)continue;for(let i=0;i<dm.pos.length;i+=3){const [t,a,r]=polar(local(dm.pos[i],dm.pos[i+1],dm.pos[i+2]));if(t< -35||t>L*.65||r<5)continue;const j=Math.floor(t/S),k=Math.floor((a+Math.PI)/(2*Math.PI)*N)%N,key=j*N+k;grid.set(key,Math.max(grid.get(key)||0,r));}}
 return {L,u,local,polar,grid,N,S};
}
const shoulderCache=new Map();
function layerTriceps(m,H,P,Q){if(muscleRoles[m.name.match(/FJ\d+/)[0]]!=='triceps')return;let envelope=shoulderCache.get(m.k);if(!envelope){envelope=shoulderEnvelope(m,H,P,Q);shoulderCache.set(m.k,envelope);}const {L,u,local,polar,grid,N,S}=envelope,p=m.pos;const delta=m.contactDelta||(m.contactDelta=new Float32Array(p.length));delta.fill(0);
 for(let i=0;i<p.length;i+=3){const a=local(p[i],p[i+1],p[i+2]),[t,ang,r]=polar(a);if(t< -25||t>L*.55||r<1)continue;const j=Math.floor(t/S),k=Math.floor((ang+Math.PI)/(2*Math.PI)*N)%N;let sum=0,n=0;for(let dj=-1;dj<=1;dj++)for(let dk=-1;dk<=1;dk++){const v=grid.get((j+dj)*N+(k+dk+N)%N);if(v!==undefined){sum+=v;n++;}}if(n<3)continue;const cap=sum/n-1.2;if(cap<5||r<=cap)continue;const fade=Math.max(0,Math.min(1,(L*.55-t)/20)),pin=Math.min(1,Math.min(m.points[i/3*4+3],1-m.points[i/3*4+3])*12),amount=Math.min(15,r-cap)*fade*pin;const radial=a.map((x,k)=>(x-u[k]*t)/r);for(let k=0;k<3;k++)delta[i+k]=-amount*(H[1][k]*radial[0]+H[2][k]*radial[1]+H[3][k]*radial[2]);}
 for(let i=0;i<m.adj.length;i++){const ns=m.adj[i],w=m.points[i*4+3],pin=Math.max(0,Math.min(1,Math.min(w,1-w)*12));for(let k=0;k<3;k++){let sum=0;for(const j of ns)sum+=delta[j*3+k];p[i*3+k]+=pin*(.75*delta[i*3+k]+.25*sum/Math.max(1,ns.length));}}
}
// Geometric volume correction: signed tetrahedral volume and pinned gradient.
function bellyWeight(w){const t=Math.max(0,Math.min(1,(Math.min(w,1-w)-.10)/.22));return t*t*(3-2*t);}
function localSections(m){const N=8,p=m.pos,r=m.points,n=p.length/3;if(!m.sectionCache){const ids=new Uint8Array(n),count=new Uint32Array(N),base=new Float64Array(N*3),rad=new Float64Array(N);for(let i=0;i<n;i++){const b=Math.min(N-1,Math.floor(Math.max(0,Math.min(1,r[i*4+3]))*N));ids[i]=b;count[b]++;for(let k=0;k<3;k++)base[b*3+k]+=r[i*4+k];}for(let b=0;b<N;b++)for(let k=0;k<3;k++)base[b*3+k]/=Math.max(1,count[b]);for(let i=0;i<n;i++){const b=ids[i];for(let k=0;k<3;k++)rad[b]+=(r[i*4+k]-base[b*3+k])**2;}m.sectionCache={ids,count,base,rad,cur:new Float64Array(N*3),rr:new Float64Array(N),gain:new Float64Array(N)};}const {ids,count,base,rad,cur,rr,gain}=m.sectionCache;cur.fill(0);rr.fill(0);gain.fill(0);for(let i=0;i<n;i++)for(let k=0;k<3;k++)cur[ids[i]*3+k]+=p[i*3+k];for(let b=0;b<N;b++)for(let k=0;k<3;k++)cur[b*3+k]/=Math.max(1,count[b]);for(let i=0;i<n;i++){const b=ids[i];for(let k=0;k<3;k++)rr[b]+=(p[i*3+k]-cur[b*3+k])**2;}for(let b=1;b<N-1;b++){if(count[b]<6||count[b-1]<3||count[b+1]<3||rr[b]<1e-6)continue;const a=(b-1)*3,c=(b+1)*3,L=Math.hypot(base[c]-base[a],base[c+1]-base[a+1],base[c+2]-base[a+2]),l=Math.hypot(cur[c]-cur[a],cur[c+1]-cur[a+1],cur[c+2]-cur[a+2]);if(L<1e-5||l<1e-5)continue;gain[b]=Math.max(-.08,Math.min(.08,(Math.sqrt(rad[b]*L/(rr[b]*l))-1)*.35));}for(let i=0;i<n;i++){const b=ids[i],w=Math.max(0,Math.min(1,r[i*4+3])),x=Math.max(0,Math.min(N-1,w*N-.5)),lo=Math.floor(x),hi=Math.min(N-1,lo+1),f=(gain[lo]+(gain[hi]-gain[lo])*(x-lo))*Math.sin(Math.PI*w)**2;const a=Math.max(0,b-1)*3,c=Math.min(N-1,b+1)*3,dx=cur[c]-cur[a],dy=cur[c+1]-cur[a+1],dz=cur[c+2]-cur[a+2],ll=dx*dx+dy*dy+dz*dz;if(ll<1e-6)continue;const q=i*3,rx=p[q]-cur[b*3],ry=p[q+1]-cur[b*3+1],rz=p[q+2]-cur[b*3+2],t=(rx*dx+ry*dy+rz*dz)/ll;const X=rx-t*dx,Y=ry-t*dy,Z=rz-t*dz,response=m.del?0:Math.max(-.18,Math.min(.26,(m.physics.radiusScale-1)*.65))*bellyWeight(w),total=(f+response)*(m.bic?bellyWeight(w):1),g=Math.sign(total)*Math.min(Math.abs(total),3/(Math.hypot(X,Y,Z)||1));p[q]+=X*g;p[q+1]+=Y*g;p[q+2]+=Z*g;}}
function stabilizeFibres(m){const p=m.pos,r=m.points;if(!m.edgeRest)m.edgeRest=m.adj.map((ns,i)=>Float64Array.from(ns,j=>Math.hypot(r[j*4]-r[i*4],r[j*4+1]-r[i*4+1],r[j*4+2]-r[i*4+2])));for(let i=0;i<m.adj.length;i++){const w=Math.max(0,Math.min(1,r[i*4+3])),pin=bellyWeight(w),ns=m.adj[i];let x=0,y=0,z=0,n=0;for(let h=0;h<ns.length;h++){const j=ns[h],a=i*3,b=j*3,dx=p[b]-p[a],dy=p[b+1]-p[a+1],dz=p[b+2]-p[a+2],len=Math.hypot(dx,dy,dz),rest=m.edgeRest[i][h];if(rest<.01||len<1e-6)continue;const q=Math.max(0,Math.min(.5,1-1.35*rest/len));x+=dx*q;y+=dy*q;z+=dz*q;n++;}const a=i*3,f=.25*pin/Math.max(1,n),scale=Math.min(f,.65/(Math.hypot(x,y,z)||1));m.tmp[a]=p[a]+x*scale;m.tmp[a+1]=p[a+1]+y*scale;m.tmp[a+2]=p[a+2]+z*scale;}p.set(m.tmp);}
function independentTendon(m,A,B,H,map,phys){return (p,u)=>{const a=phys.proximalFraction,b=1-phys.distalFraction;if(u>=a&&u<=b)return null;const t=Math.max(0,Math.min(1,u<a?u/a:(1-u)/(1-b))),q=t*t*(3-2*t),C=map(u<a?A:B,p),D=map(H,p);return C.map((x,k)=>x+(D[k]-x)*q);};}

// MP11: retain source meshes, collision fields and posed tissue, evict only derived render storage.
const mp11Enabled=c20Enabled&&typeof AnatomyRenderer.layerMemoryManager==='function'&&(!c20TestMode||new URLSearchParams(location.search).get('memoryTrim')==='1'),mp11=mp11Enabled?AnatomyRenderer.layerMemoryManager(setTimeout,clearTimeout,8000):null;
function mp11MuscleBytes(){return {cpu:(muscleData?.byteLength||0)+(tendonMaskData?.byteLength||0)+mp9TendonBytes+mp62Rest.stats().bytes+mp62Compare.stats().bytes,gpu:(c20BufferLengths.get(mbuf)||0)*4+mp11TendonGpuBytes};}
function mp11LigamentBytes(){return {cpu:ligamentPackedCache.stats().bytes+mp56Fibres.stats().bytes+mp48bCache.stats().archiveBytes,gpu:(ligamentGpuReady?jointCount*24:0)+ligamentFibreCount*12};}
function mp11EmptyBuffer(buffer){gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,0,gl.DYNAMIC_DRAW);c20BufferLengths.delete(buffer);c20DynamicClusters.delete(buffer);}
function mp11ReleaseMuscles(){if(showMuscles||gl.isContextLost())return 0;const b=mp11MuscleBytes();mp11EmptyBuffer(mbuf);mp11EmptyBuffer(tendonMaskBuffer);muscleData=null;tendonMaskData=null;mp62Rest.clear();mp62Compare.clear();mp9TendonCache=new WeakMap();mp9TendonBytes=0;mp11TendonGpuBytes=0;mp10Layout=null;tendonMaskFilter=null;muscleCount=0;muscleDirty=true;gl.bindBuffer(gl.ARRAY_BUFFER,buf);bindOffset(0);return b.cpu+b.gpu;}
function mp11ReleaseLigaments(){if(showJoints||gl.isContextLost()||typeof ligamentPackedCache.clear!=='function')return 0;const b=mp11LigamentBytes();mp52Stop();mp11EmptyBuffer(jointBuf);mp11EmptyBuffer(ligamentFibreBuf);ligamentPackedCache.clear();mp64Plan.clear();mp56Fibres.clear();mp48bCache.clear();mp14LigamentClusters=null;ligamentGpuReady=false;ligamentFibreKey='';ligamentFibreCount=0;ligamentDrawRuns=[];ligamentStrainRuns=[];jointCount=0;jointDirty=true;gl.bindBuffer(gl.ARRAY_BUFFER,buf);bindOffset(0);return b.cpu+b.gpu;}
// MP27a: evict only derived render storage, never source meshes or contact state.
const mp27Kinds=['costal','disc','nasal','labrum','meniscus','c16','pubic','articular'];const mp27ReleaseStats=Object.fromEntries(mp27Kinds.map(k=>[k,0]));
function mp27RegionBuffer(kind){switch(kind){case 'costal':return cartilageBuffer;case 'disc':return discBuffer;case 'nasal':return nasalBuffer;case 'labrum':return labrumBuffer;case 'meniscus':return meniscusBuffer;case 'c16':return c16Buffer;case 'pubic':return pubicBuffer;case 'articular':return articularBuffer;default:throw Error('Unknown cartilage buffer');}}
function mp27RegionVisible(kind){return showCartilage&&(kind==='c16'?(cartilageHas('temporomandibular')||cartilageHas('sternoclavicular')):kind==='pubic'?cartilageHas('pubic-symphysis'):kind==='articular'?cartilageArticular():cartilageHas(kind));}
function mp27RegionBytes(kind){const cache=mp24bCaches[kind];return {cpu:kind==='articular'?((articularPacked?.byteLength||0)+articularMeshes.reduce((n,e)=>n+(e.mp874Cache?.positions?.byteLength||0)+(e.mp874Cache?.data?.byteLength||0),0)):(cache?.data?.byteLength||0),gpu:(c20BufferLengths.get(mp27RegionBuffer(kind))||0)*4};}
function mp27ReleaseRegion(kind){if(mp27RegionVisible(kind)||gl.isContextLost())return 0;const b=mp27RegionBytes(kind);if(!b.cpu&&!b.gpu)return 0;mp11EmptyBuffer(mp27RegionBuffer(kind));switch(kind){case 'costal':mp24bCaches.costal={};cartilageCount=0;cartilageDirty=true;break;case 'disc':mp50Disc.discard();mp24bCaches.disc={};discCount=0;discDirty=true;break;case 'nasal':nasalCount=0;nasalDirty=true;break;case 'labrum':labrumCount=0;labrumDirty=true;break;case 'meniscus':meniscusCount=0;meniscusDirty=true;break;case 'c16':c16Count=0;c16Dirty=true;break;case 'pubic':pubicCount=0;pubicDirty=true;break;case 'articular':articularPacked=null;articularPackedFilter=null;articularCount=0;articularFilterDirty=true;mp874Groups=[];for(const entry of articularMeshes){if(entry.packed===entry.mp874Cache?.data)entry.packed=null;entry.mp874Cache=null;entry.dirty=true;}break;}gl.bindBuffer(gl.ARRAY_BUFFER,buf);bindOffset(0);mp27ReleaseStats[kind]++;return b.cpu+b.gpu;}
function mp27ObserveRegions(){for(const kind of mp27Kinds)mp11.observe('cartilage:'+kind,()=>mp27RegionVisible(kind),()=>{const b=mp27RegionBytes(kind);return b.cpu+b.gpu>0;},()=>mp27ReleaseRegion(kind));}
function mp11Observe(){if(!mp11)return;mp27ObserveRegions();mp11.observe('muscles',()=>showMuscles,()=>{const b=mp11MuscleBytes();return b.cpu+b.gpu>0;},mp11ReleaseMuscles);mp11.observe('ligaments',()=>showJoints,()=>{const b=mp11LigamentBytes();return b.cpu+b.gpu>0;},mp11ReleaseLigaments);}
// MP45a: shared soft budget; existing idle timers remain a fallback.
const mp45Budget=mp11Enabled&&typeof AnatomyRenderer.memoryBudget==='function'?AnatomyRenderer.memoryBudget(gl):null;
const mp45Bytes=fn=>()=>{const b=fn();return b.cpu+b.gpu;};
if(mp45Budget){
 // MP45c: retain recently hidden derived buffers for 1.5 s, except under urgent pressure.
 mp45Budget.setPolicy({graceMs:1500,emergencyRatio:1.25});
 mp45Budget.register('muscles',{bytes:mp45Bytes(mp11MuscleBytes),visible:()=>showMuscles,release:mp11ReleaseMuscles});
 mp45Budget.register('ligaments',{bytes:mp45Bytes(mp11LigamentBytes),visible:()=>showJoints,release:mp11ReleaseLigaments});
 for(const kind of mp27Kinds)mp45Budget.register('cartilage:'+kind,{bytes:mp45Bytes(()=>mp27RegionBytes(kind)),visible:()=>mp27RegionVisible(kind),release:()=>mp27ReleaseRegion(kind)});
 mp45Budget.register('sdf:regional',{bytes:()=>regionalLoader.bytes()});
 // MP45b: reclaim deterministic caches only when their owning layers are hidden.
 mp45Budget.register('organs:uploadScratch',{bytes:()=>AnatomyRenderer.organUploadStats(gl)?.scratchBytes||0,visible:()=>organVisibility().some(Boolean)||showNerves||mp20OtherTissueButtons.some(b=>b?.getAttribute('aria-pressed')==='true')||!!faceMuscles?.isSkinVisible(),release:()=>AnatomyRenderer.clearOrganUploadScratch(gl)});
 mp45Budget.register('ligaments:clearContact',{bytes:()=>mp36ClearContact?.stats().bytes||0,visible:()=>showJoints,release:()=>mp36ClearContact?.clear()});
 for(const kind of ['skin','atlas','restTargets'])mp45Budget.register('musclePreview:'+kind,{bytes:()=>musclePreview?.memoryCacheBytes(kind)||0,visible:()=>showMuscles,release:()=>musclePreview?.clearMemoryCache(kind)});
 mp45Budget.register('sdf:visualization',{bytes:()=>{let bytes=sdfVisualCount*24;for(const p of sdfSurfaceCache.values())bytes+=p.byteLength;return bytes;}});

}
let mp45Timer=null,mp45Due=Infinity;
function mp45Schedule(delay){const due=performance.now()+delay;if(mp45Timer!==null){if(mp45Due<=due)return;clearTimeout(mp45Timer);}mp45Due=due;mp45Timer=setTimeout(()=>{mp45Timer=null;mp45Due=Infinity;if(document.hidden||gl.isContextLost())return;const state=mp45Budget.enforce();if(state.nextCheckMs!==null)mp45Schedule(state.nextCheckMs);},delay);}
function mp45AfterDraw(){if(!mp45Budget)return;mp45Budget.observe();mp45Schedule(250);}
window.anatomyMemory=()=>({sharedBudget:mp45Budget?.stats()||null,enabled:mp11Enabled,delayMs:8000,muscles:mp11MuscleBytes(),ligaments:mp11LigamentBytes(),sdfDecodedBytes:regionalLoader.bytes(),sdfFieldsPreserved:true,cartilage:Object.fromEntries(mp27Kinds.map(k=>[k,{...mp27RegionBytes(k),releases:mp27ReleaseStats[k]}])),...(mp11?.stats()||{})});
function drawMuscles(){if(muscleDirty){if(!muscleData)muscleData=new Float32Array(muscleDataCapacity);ligamentTissueRevision++;ligamentTissueIndexCache.clear();shoulderCache.clear();prepareSdfContact();lastComputed=[];let off=0;const layout=mp10Enabled?v6MeshOrder.filter(visibleMuscle):[],sameLayout=mp10Enabled&&mp10Layout&&layout.length===mp10Layout.length&&layout.every((m,i)=>m===mp10Layout[i]);mp10Layout=null;const mp10Ranges=[];for(const m of v6MeshOrder){if(!computedMuscle(m))continue;lastComputed.push(m.name);const p=m.points,pos=m.pos;const matrix=fr=>{const o=fr[0].now;return [o,...fr.slice(1).map(a=>sub(a.now,o))]};const A=matrix(m.A),B=matrix(m.B),H=matrix(m.H);const j=joints[m.k],e=joints[m.k+1],activity=Math.min(1,(Math.abs(j.m[0].value)+Math.abs(j.m[1].value)+Math.abs(e.m[0].value))/65);const transform=(M,x,y,z,k)=>M[0][k]+M[1][k]*x+M[2][k]*y+M[3][k]*z;const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};const P=j.p,Q=e.p,dx=Q[0]-P[0],dy=Q[1]-P[1],dz=Q[2]-P[2],ll=dx*dx+dy*dy+dz*dz;const restTerms=mp62RestEnabled?mp62Rest.get(m,P,Q):null;const activation=recruitment(m);const mapPoint=(M,p)=>p.map((_,k)=>transform(M,...p,k));const armPhysics=m.del?null:musclePhysics(m,Math.hypot(...sub(m.hi,m.lo)),Math.hypot(...sub(mapPoint(B,m.hi),mapPoint(A,m.lo))),activation);const armAxis=m.del?null:sub(mapPoint(B,m.hi),mapPoint(A,m.lo)),armAxisLen=armAxis?Math.hypot(...armAxis)||1:1;const tendon=m.bic?independentTendon(m,A,B,H,mapPoint,armPhysics):null;const fibre=m.del?(/FJ1467/.test(m.name)?bundleGuideV5(m,A,H,transform):fibreGuide(m,A,H,transform)):null;if(m.del&&!fibre){const d=sub(m.hi,m.lo),L=Math.hypot(...d)||1,U=d.map(x=>x/L),a=m.lo.map((_,k)=>transform(A,...m.lo,k)),b=m.hi.map((_,k)=>transform(H,...m.hi,k)),D=sub(b,a),len=Math.hypot(...D)||1,V=D.map(x=>x/len),dot=U.reduce((n,x,k)=>n+x*V[k],0);let q=[U[1]*V[2]-U[2]*V[1],U[2]*V[0]-U[0]*V[2],U[0]*V[1]-U[1]*V[0],1+dot];if(q[3]<1e-6)q=Math.abs(U[0])<.9?[0,U[2],-U[1],0]:[-U[2],0,U[0],0];const norm=Math.hypot(...q)||1;q=q.map(x=>x/norm);const rot=(x,y,z)=>{const [a,b,c,w]=q,tx=2*(b*z-c*y),ty=2*(c*x-a*z),tz=2*(a*y-b*x);return [x+w*tx+b*tz-c*ty,y+w*ty+c*tx-a*tz,z+w*tz+a*ty-b*tx]};m.delFrame={a,D,U,L,rot,scale:1/Math.sqrt(Math.max(.45,Math.min(1.7,len/L)))};}for(let i=0,v=0,k0=0;i<p.length;i+=4,v+=3,k0+=8){const x=p[i],y=p[i+1],z=p[i+2],w=p[i+3],t=restTerms?restTerms[k0]:((x-P[0])*dx+(y-P[1])*dy+(z-P[2])*dz)/ll;const u=restTerms?restTerms[k0+1]:Math.max(0,Math.min(1,w));const body=m.del?0:activity*(restTerms?restTerms[k0+2]:smooth((t-.06)/.22))*(restTerms?restTerms[k0+3]:smooth((.98-t)/.22))*.65;const wa=(1-w)*(1-body),wb=w*(1-body),wh=body;
if(fibre){const result=fibre([x,y,z],u);pos.set(result,v);}else if(m.del){const c=m.delFrame;const t=( (x-m.lo[0])*c.U[0]+(y-m.lo[1])*c.U[1]+(z-m.lo[2])*c.U[2])/c.L;const rx=x-m.lo[0]-c.U[0]*t*c.L,ry=y-m.lo[1]-c.U[1]*t*c.L,rz=z-m.lo[2]-c.U[2]*t*c.L;const q=c.rot(rx,ry,rz);const scale=1+(c.scale-1)*Math.min(1,Math.max(0,Math.min(t,1-t)*12));for(let k=0;k<3;k++)pos[v+k]=c.a[k]+c.D[k]*t+q[k]*scale;
}else if(m.bic){const q=restTerms?0:m.del?smooth(u):smooth((t-.03)/.94);const sa=restTerms?restTerms[k0+6]:m.del?1-q:Math.pow(1-q,2.1),sb=restTerms?restTerms[k0+7]:m.del?0:Math.pow(q,2.6);const cx=m.del?m.lo[0]+(m.hi[0]-m.lo[0])*u:P[0]+dx*t,cy=m.del?m.lo[1]+(m.hi[1]-m.lo[1])*u:P[1]+dy*t,cz=m.del?m.lo[2]+(m.hi[2]-m.lo[2])*u:P[2]+dz*t;const blend=(col,k)=>H[col][k]+sa*(A[col][k]-H[col][k])+sb*(B[col][k]-H[col][k]);let ex=blend(1,0),ey=blend(1,1),ez=blend(1,2),el=Math.hypot(ex,ey,ez)||1;ex/=el;ey/=el;ez/=el;let fx=blend(2,0),fy=blend(2,1),fz=blend(2,2),d=ex*fx+ey*fy+ez*fz;fx-=d*ex;fy-=d*ey;fz-=d*ez;let fl=Math.hypot(fx,fy,fz)||1;fx/=fl;fy/=fl;fz/=fl;const gx=ey*fz-ez*fy,gy=ez*fx-ex*fz,gz=ex*fy-ey*fx;const rx=x-cx,ry=y-cy,rz=z-cz;for(let k=0;k<3;k++){const hv=transform(H,cx,cy,cz,k);pos[v+k]=hv+sa*(transform(A,cx,cy,cz,k)-hv)+sb*(transform(B,cx,cy,cz,k)-hv);}pos[v]+=ex*rx+fx*ry+gx*rz;pos[v+1]+=ey*rx+fy*ry+gy*rz;pos[v+2]+=ez*rx+fz*ry+gz*rz;}
else{const cx=P[0]+dx*t,cy=P[1]+dy*t,cz=P[2]+dz*t;const blend=(col,k)=>A[col][k]*wa+B[col][k]*wb+H[col][k]*wh;let ex=blend(1,0),ey=blend(1,1),ez=blend(1,2),el=Math.hypot(ex,ey,ez)||1;ex/=el;ey/=el;ez/=el;let fx=blend(2,0),fy=blend(2,1),fz=blend(2,2),dot=ex*fx+ey*fy+ez*fz;fx-=dot*ex;fy-=dot*ey;fz-=dot*ez;let fl=Math.hypot(fx,fy,fz)||1;fx/=fl;fy/=fl;fz/=fl;const gx=ey*fz-ez*fy,gy=ez*fx-ex*fz,gz=ex*fy-ey*fx;const rx=x-cx,ry=y-cy,rz=z-cz;for(let k=0;k<3;k++)pos[v+k]=transform(A,cx,cy,cz,k)*wa+transform(B,cx,cy,cz,k)*wb+transform(H,cx,cy,cz,k)*wh;pos[v]+=ex*rx+fx*ry+gx*rz;pos[v+1]+=ey*rx+fy*ry+gy*rz;pos[v+2]+=ez*rx+fz*ry+gz*rz;}if(!m.del&&!m.bic){const eu=elasticCoordinate(u,armPhysics),delta=(eu-u)*armPhysics.length;for(let k=0;k<3;k++)pos[v+k]+=delta*armAxis[k]/armAxisLen;}if(m.bic&&t>.08&&t<.82){const gain=Math.max(-.035,Math.min(.10,.30*(armPhysics.radiusScale-1)+.045*armPhysics.tension))*Math.sin(Math.PI*(t-.08)/.74)**2;const cx=P[0]+dx*t,cy=P[1]+dy*t,cz=P[2]+dz*t;for(let k=0;k<3;k++)pos[v+k]+=gain*(H[1][k]*(x-cx)+H[2][k]*(y-cy)+H[3][k]*(z-cz));}if(!m.del&&activity>0&&t>.04&&t<.96){const cx=P[0]+dx*t,cy=P[1]+dy*t,cz=P[2]+dz*t;const rx=x-cx,ry=y-cy,rz=z-cz,rr=Math.hypot(rx,ry,rz);const radius=Math.min(rr, m.del?29:19)*Math.min(1,activity*2)*(restTerms?restTerms[k0+4]:smooth(t/.10))*(restTerms?restTerms[k0+5]:smooth((1-t)/.12));const hx=transform(H,cx,cy,cz,0),hy=transform(H,cx,cy,cz,1),hz=transform(H,cx,cy,cz,2);const ux=pos[v]-hx,uy=pos[v+1]-hy,uz=pos[v+2]-hz;const ax=H[1][0]*dx+H[2][0]*dy+H[3][0]*dz,ay=H[1][1]*dx+H[2][1]*dy+H[3][1]*dz,az=H[1][2]*dx+H[2][2]*dy+H[3][2]*dz;const proj=(ux*ax+uy*ay+uz*az)/ll;let nx=ux-proj*ax,ny=uy-proj*ay,nz=uz-proj*az;let len=Math.hypot(nx,ny,nz);if(len<radius&&rr>1e-5){const bx=H[1][0]*rx+H[2][0]*ry+H[3][0]*rz,by=H[1][1]*rx+H[2][1]*ry+H[3][1]*rz,bz=H[1][2]*rx+H[2][2]*ry+H[3][2]*rz;const f=(radius-len)/rr;pos[v]+=bx*f;pos[v+1]+=by*f;pos[v+2]+=bz*f;}}if(tendon){const target=tendon([x,y,z],u);if(target){const edge=u<armPhysics.proximalFraction?u/armPhysics.proximalFraction:(1-u)/armPhysics.distalFraction;const f=1-smooth(Math.max(0,(edge-.65)/.35));for(let k=0;k<3;k++)pos[v+k]+=(target[k]-pos[v+k])*f;}} }if((m.del||m.bic)&&activity>0){for(let pass=0;pass<1;pass++){for(let i=0;i<m.adj.length;i++){const ns=m.adj[i],w=p[i*4+3],f=(m.del?(/FJ1467/.test(m.name)?.10:.10):.12)*activity*(m.bic?bellyWeight(w):1)*Math.sin(Math.PI*Math.max(0,Math.min(1,w)));for(let k=0;k<3;k++){let d=0;for(const j of ns)d+=pos[j*3+k]-pos[i*3+k];m.tmp[i*3+k]=pos[i*3+k]+f*d/Math.max(1,ns.length);}}pos.set(m.tmp);}}if(activity>0&&!/FJ1467/.test(m.name)){stabilizeFibres(m);localSections(m);}preserveVolume(m);resolveCollision(m);layerTriceps(m,H,P,Q);for(let i=0;i<p.length;i+=4){const w=p[i+3],edge=Math.min(w,1-w);const limit=m.del?(w<.5?.002:.018):.045;if(edge>=limit)continue;const q=i/4*3,M=w<.5?A:(m.del?H:B),f=1-smooth(edge/limit);for(let k=0;k<3;k++)pos[q+k]+=(transform(M,p[i],p[i+1],p[i+2],k)-pos[q+k])*f;}resolveCollision(m);if(m.del&&m.volumeClosed&&Math.abs(m.restVolume)>1){const before=meshVolume(m.pos,m.faces);if(Math.abs(before/m.restVolume-1)>.03){const saved=m.volumeBackup||(m.volumeBackup=new Float32Array(m.pos.length));saved.set(m.pos);preserveVolume(m);resolveCollision(m);const after=meshVolume(m.pos,m.faces);if(!Number.isFinite(after)||Math.abs(after-m.restVolume)>=Math.abs(before-m.restVolume))m.pos.set(saved);}}m.finalVolume=meshVolume(m.pos,m.faces);m.ligamentContactPose=c20PoseRevision;m.ligamentContactFields=c20FieldRevision;if(!visibleMuscle(m))continue;if(mp10Enabled){const size=m.faces.length*6,unchanged=sameLayout&&(mp62CompareEnabled?mp62Compare.matches(m,muscleData,off,AnatomyRenderer.musclePackedMatches):AnatomyRenderer.musclePackedMatches(pos,m.faces,muscleData,off));if(unchanged){off+=size;mp10Stats.reusedMeshes++;mp10Stats.reusedTriangles+=m.faces.length/3;}else{const start=off;off=AnatomyRenderer.packMuscleTriangles(pos,m.faces,muscleData,off);if(off>start)mp10Ranges.push({start,end:off});mp10Stats.packedMeshes++;mp10Stats.packedTriangles+=m.faces.length/3;}}else{for(let i=0;i<m.faces.length;i+=3){const a=m.faces[i]*3,b=m.faces[i+1]*3,c=m.faces[i+2]*3;const ux=pos[b]-pos[a],uy=pos[b+1]-pos[a+1],uz=pos[b+2]-pos[a+2],vx=pos[c]-pos[a],vy=pos[c+1]-pos[a+1],vz=pos[c+2]-pos[a+2];let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;const l=Math.hypot(nx,ny,nz)||1;nx/=l;ny/=l;nz/=l;for(let k=0;k<3;k++){const q=m.faces[i+k]*3;muscleData[off++]=pos[q];muscleData[off++]=pos[q+1];muscleData[off++]=pos[q+2];muscleData[off++]=nx;muscleData[off++]=ny;muscleData[off++]=nz;}}}}gl.bindBuffer(gl.ARRAY_BUFFER,mbuf);c20Upload(mbuf,muscleData.subarray(0,off),sameLayout?mp10Ranges:null);if(mp10Enabled){mp10Stats.passes++;mp10Stats.requestedBytes+=sameLayout?mp10Ranges.reduce((n,q)=>n+(q.end-q.start)*4,0):off*4;if(!sameLayout)mp10Stats.fullLayouts++;mp10Layout=layout;}muscleCount=off/6;updateTendonMask();muscleDirty=false;window.anatomyMuscleDiagnostics=()=>anatomyMeshes.filter(visibleMuscle).map(m=>({name:m.name,role:muscleRoles[m.name.match(/FJ\d+/)[0]],...m.physics,volumeClosed:m.volumeClosed,restVolume:Math.abs(m.restVolume),volumeBeforeRatio:m.volumeBefore/m.restVolume,volumeRatio:m.finalVolume/m.restVolume}));}gl.bindBuffer(gl.ARRAY_BUFFER,mbuf);bindOffset(0);gl.uniform3f(tint,.64,.19,.16);gl.bindBuffer(gl.ARRAY_BUFFER,tendonMaskBuffer);gl.enableVertexAttribArray(tendonMaskLoc);gl.vertexAttribPointer(tendonMaskLoc,1,gl.FLOAT,false,0,0);c20DrawDynamic(mbuf,muscleCount,'muscles');gl.disableVertexAttribArray(tendonMaskLoc);gl.vertexAttrib1f(tendonMaskLoc,0);gl.bindBuffer(gl.ARRAY_BUFFER,buf);bindOffset(0);}
// MP88: boneEnvelope reads only position components in the specified ranges.
const mp88AirwayIds=[...cervical,...thoracic.slice(0,5)],mp88AirwayScoped=rigidParams.get('cartilageAirway')==='1';
function mp88AirwayPose(){if(!mp88AirwayScoped||!mp46Enabled)return mp46Cache.fullPose();for(const id of mp88AirwayIds)mp46Cache.positions(id);return pose;}
const organOrigin=[0,-102,1387.2],organFrame=[organOrigin,...[0,1,2].map(k=>organOrigin.map((x,i)=>x+(i===k?10:0)))].map(p=>anchor(47,p));
const bronchOrigin=[0,-105,1279.6],bronchFrame=[bronchOrigin,...[0,1,2].map(k=>bronchOrigin.map((x,i)=>x+(i===k?10:0)))].map(p=>anchor(thoracic[3],p));
// Exact dependency snapshot: local anchors, every bone read by clearance, hyoid and all swallow-state fields.
function mp88AirwayKey(){if(!mp88AirwayScoped||!mp46Enabled)return null;return [...organFrame.flatMap(a=>a.now),...bronchFrame.flatMap(a=>a.now),...mp88AirwayIds.map(id=>mp46Cache.positionRevision(id)),mp46Cache.positionRevision(47),...Object.values(currentSwallowState())];}
if(rigidParams.get('cartilageAirwayAudit')==='1')window.anatomyAirwayPoseAudit=()=>{const scoped=mp88AirwayPose(),ranges=mp88AirwayIds.map(id=>({id,start:bones[id][6]*6,end:id+1<bones.length?bones[id+1][6]*6:pose.length})),saved=ranges.map(({start,end})=>{const out=new Float32Array((end-start)/2);for(let i=start,j=0;i<end;i+=6,j+=3){out[j]=scoped[i];out[j+1]=scoped[i+1];out[j+2]=scoped[i+2];}return out;}),full=mp46Cache.fullPose();let checked=0,different=0;for(let k=0;k<ranges.length;k++){const {start,end}=ranges[k],q=saved[k];for(let i=start,j=0;i<end;i+=6,j+=3)for(let n=0;n<3;n++){checked++;if(!Object.is(q[j+n],full[i+n]))different++;}}return {bones:ranges.length,checked,different};};
airway=AnatomyOrgans.create({poseDependency:mp88AirwayKey,breathingEnabled:false,gl,frame:organFrame,bronchFrame,swallowState:currentSwallowState,useV13:true,primaryWalls:true,lowerFit:true,airwayV18:true,clearance:lower=>{const stamp=mp28Work.start();try{return AnatomyOrgans.boneEnvelope(mp88AirwayPose(),bones,mp88AirwayIds,lower);}finally{mp28Work.finish('airwayEnvelope',stamp);}},larynxDemand:(query,upper,state)=>softTissue.larynxDemand(query,state),bindOffset,restore:()=>{gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);bindOffset(0);},tint,render,status:document.getElementById("organRenderError")});window.anatomyAirway=window.anatomyAirwayCartilage=()=>airway.diagnostics();
const tissueFrame=id=>[[0,0,0],[1,0,0],[0,1,0],[0,0,1]].map(q=>anchor(id,q));
const softTissue=AnatomySoftTissue.create({localPoseCache:rigidParams.get('cartilageLarynxCache')==='1',gl,mainProgram:p,headFrame:tissueFrame(46),larynxFrame:tissueFrame(47),swallowState:currentSwallowState,larynxOffset:()=>airway.larynxOffset(),restore:()=>{gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);bindOffset(0);},render,status:document.getElementById('eyeRenderError')});
let abdominalV45=null;try{if(typeof AnatomyLymphaticV110!=='undefined'||typeof AnatomyNervousV100!=='undefined'||typeof AnatomyVascularV90!=='undefined'||typeof AnatomyVascularV80!=='undefined'||typeof AnatomyOrgansV70!=='undefined'||typeof AnatomyThoracicV60!=='undefined'||typeof AnatomyAbdominalV50!=='undefined'||typeof AnatomyAbdominalV45!=='undefined'){const abdominalAPI=typeof AnatomyLymphaticV110!=='undefined'?AnatomyLymphaticV110:typeof AnatomyNervousV100!=='undefined'?AnatomyNervousV100:typeof AnatomyVascularV90!=='undefined'?AnatomyVascularV90:typeof AnatomyVascularV80!=='undefined'?AnatomyVascularV80:typeof AnatomyOrgansV70!=='undefined'?AnatomyOrgansV70:typeof AnatomyThoracicV60!=='undefined'?AnatomyThoracicV60:typeof AnatomyAbdominalV50!=='undefined'?AnatomyAbdominalV50:AnatomyAbdominalV45;abdominalV45=abdominalAPI.create({gl,bones,center,lumbar,thoracic,joints,anchor,layerProfiler:mp28Work,bonePose:()=>mp46Cache.fullPose(),boneIndices:indices,bindOffset,restore:()=>{gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);bindOffset(0);},tint,render,breathingEnabled:false,button:document.getElementById('abdominalV45Toggle'),status:document.getElementById('abdominalV45Status')});window.anatomyAbdominalV45=window.anatomyAbdominalV50=window.anatomyOrgansV60=window.anatomyOrgansV70=window.anatomyOrgansV80=window.anatomyOrgansV90=window.anatomyOrgansV100=window.anatomyOrgansV110=()=>abdominalV45.diagnostics();window.anatomyOrganAuditV110=()=>abdominalV45.audit?.();window.anatomyOrganAuditV120=options=>abdominalV45.auditSurfaces?.(options);window.anatomyOrganReviewV130=options=>abdominalV45.reviewContacts?.(options);window.anatomyBoneAuditV141=options=>abdominalV45.auditBones?.(options);
window.anatomyOrganFitV143=(options={})=>{const f=statureFactor(),r=x=>Math.round(x*10)/10,parts=abdominalV45.fitBounds(),names=new Map(AnatomyOrgansV70.names),extra={falciform:'Серповидная связка печени','round-ligament':'Круглая связка печени',gallbladder:'Жёлчный пузырь','cystic-duct-stump':'Культя пузырного протока'},rows=parts.map(p=>({id:p.id,name:names.get(p.id)||extra[p.id]||p.id,system:p.system,sizeMm:p.hi.map((x,k)=>r((x-p.lo[k])*f)),volumeMl:Number.isFinite(p.geometry.volume)?r(p.geometry.volume*f**3/1000):null,triangles:p.geometry.tri.length/3}));const audit=options.bones===false?null:AnatomyBoneAuditV141.run(parts,bones,mp46Cache.fullPose(),indices,{maxWork:3000000});return {heightCm:Number(height.value),referenceStatureMm,scale:f,structures:rows.length,rows,boneAudit:audit,scope:'Thoracic, abdominal and digestive meshes; current pose, all parts regardless of visibility; bounding boxes and mesh volume, not clinical measurements'};};
const fitButton=document.getElementById('organFitV143'),fitStatus=document.getElementById('organFitV143Status');
let fitOpen=false;
function refreshOrganFit(checkBones=false){if(!fitOpen||!fitStatus)return;try{const report=window.anatomyOrganFitV143({bones:checkBones});const a=report.boneAudit;fitStatus.textContent=report.heightCm+' см · '+report.structures+' моделей · ширина × глубина × высота (мм)'+(a?'\nКости: '+a.checked+' пар проверено, '+a.contacts.length+' контактов, '+a.unresolvedPairs.length+' не разрешено':'\nРазмеры обновлены; для проверки контактов нажмите кнопку ещё раз')+'\n'+report.rows.map(q=>q.name+': '+q.sizeMm.join(' × ')).join('\n');}catch(e){fitStatus.textContent='Ошибка измерения: '+e.message;}}
window.anatomyRefreshOrganFit=()=>refreshOrganFit(false);if(fitButton)fitButton.onclick=()=>{fitOpen=true;refreshOrganFit(true);};
}}catch(e){const status=document.getElementById('abdominalV45Status');if(status){status.hidden=false;status.textContent='V45: '+e.message;}console.warn('Abdominal layer:',e);}
const organButton=document.getElementById('organLayer'),nerveButton=document.getElementById('nerveLayer');let showOrgans=false,showAirway=false,showNerves=false;const airwayButton=document.getElementById('airwayOrganToggle');function setAirwayVisible(v){showAirway=!!v;airwayButton?.setAttribute('aria-pressed',String(showAirway));render();}if(airwayButton)airwayButton.onclick=()=>{setAirwayVisible(!showAirway);syncOrganMaster();render();};const organSelections=new Set(),nerveSelections=new Set();const organGroupControls=['abdominalV45Toggle','thoracicV60Toggle','digestiveV70Toggle'].map(id=>document.getElementById(id)),mp20OtherTissueButtons=['vascularLayer','lymphLayer'].map(id=>document.getElementById(id));function organVisibility(){return [showOrgans,showAirway,...(abdominalV45?organGroupControls.map(b=>b?.getAttribute('aria-pressed')==='true'):[])];}function syncOrganMaster(){const states=organVisibility(),state=states.every(Boolean)?'true':states.some(Boolean)?'mixed':'false';organButton.setAttribute('aria-pressed',state);document.getElementById('organMenuToggle')?.setAttribute('aria-pressed',state);}organButton.onclick=()=>{const next=!organVisibility().every(Boolean);if(next&&organSelections.size)setStructureSelection('organ',[],false);showOrgans=next;setAirwayVisible(next);softTissue.setVisible(next);abdominalV45?.setVisible?.(next);abdominalV45?.setThoraxVisible?.(next);abdominalV45?.setDigestiveVisible?.(next);syncOrganMaster();render();};if(typeof MutationObserver==='function'){const observer=new MutationObserver(syncOrganMaster);for(const b of organGroupControls)if(b)observer.observe(b,{attributes:true,attributeFilter:['aria-pressed']});}const organMenuToggle=document.getElementById('organMenuToggle');if(organMenuToggle)organMenuToggle.onclick=()=>organButton.click();syncOrganMaster();nerveButton.onclick=()=>{showNerves=!showNerves;nerveButton.setAttribute('aria-pressed',String(showNerves));softTissue.setNervesVisible(showNerves);abdominalV45?.setNervousVisible?.(showNerves);};window.anatomyOrgans=()=>softTissue.diagnostics();const gazeUI=Object.fromEntries(['gazeYaw','gazePitch','gazeYawValue','gazePitchValue','gazeReset','gazeLids','gazeClosure','gazeClosureValue','gazeBlink'].map(id=>[id,document.getElementById(id)]));
function syncGazeUI(){const g=softTissue.getGaze(),l=softTissue.getLids();if(!gazeUI.gazeYaw)return;gazeUI.gazeYaw.value=Math.round(g.yaw);gazeUI.gazePitch.value=Math.round(g.pitch);gazeUI.gazeYawValue.textContent=Math.round(g.yaw)+'°';gazeUI.gazePitchValue.textContent=Math.round(g.pitch)+'°';gazeUI.gazeLids.checked=l.visible;gazeUI.gazeClosure.value=Math.round(l.closure*100);gazeUI.gazeClosure.disabled=!l.visible;gazeUI.gazeClosureValue.textContent=Math.round(l.closure*100)+'%';}
window.anatomyEyeGaze=(yaw=0,pitch=0)=>{const ok=softTissue.setGaze(yaw,pitch);syncGazeUI();return ok;};
let blinkFrame=0,blinkStart=null;function stopBlink(){if(blinkFrame)cancelAnimationFrame(blinkFrame);blinkFrame=0;blinkStart=null;}
function blinkTick(t){blinkFrame=0;if(blinkStart===null)blinkStart=t;const elapsed=t-blinkStart;softTissue.setLids(true,AnatomySoftTissue.blinkEnvelope(elapsed));syncGazeUI();if(elapsed<300)blinkFrame=requestAnimationFrame(blinkTick);else blinkStart=null;}
function startBlink(){stopBlink();softTissue.setLids(true,0);blinkFrame=requestAnimationFrame(blinkTick);syncGazeUI();}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&blinkFrame){stopBlink();softTissue.setLids(softTissue.getLids().visible,0);syncGazeUI();}});
if(gazeUI.gazeYaw){if(gazeUI.gazeBlink)gazeUI.gazeBlink.onclick=startBlink;const move=()=>window.anatomyEyeGaze(Number(gazeUI.gazeYaw.value),Number(gazeUI.gazePitch.value));gazeUI.gazeYaw.addEventListener('input',move);gazeUI.gazePitch.addEventListener('input',move);gazeUI.gazeReset.onclick=()=>window.anatomyEyeGaze(0,0);const lids=()=>{stopBlink();softTissue.setLids(gazeUI.gazeLids.checked,Number(gazeUI.gazeClosure.value)/100);syncGazeUI();};gazeUI.gazeLids.onchange=lids;gazeUI.gazeClosure.oninput=lids;syncGazeUI();}window.anatomyC19=()=>({airway:airway.diagnostics(),additionalLaryngealCartilages:softTissue.diagnostics().larynx});
let showCartilage=false,cartilageDirty=true,cartilageCount=0,articularCount=0,articularError='',articularLoading=null,articularTime=0,cartilageFilter='all',articularFilterDirty=true;const cartilageSelections=new Set();const cartilageHas=k=>!cartilageSelections.size||cartilageSelections.has(k);const cartilageArticular=()=>!cartilageSelections.size||[...cartilageSelections].some(k=>!['airway','auricular','nasal','costal','disc','meniscus','labrum'].includes(k));
const cartilageBuffer=gl.createBuffer(),articularBuffer=gl.createBuffer(),cartilageToggle=document.getElementById('cartilageLayer');
let discDirty=true,discCount=0,discError='',discLoading=null;
const discs=[],discBuffer=gl.createBuffer(),discFrames=new Map();
for(const id of [24,8,11,14,17,19,5,7,10,13,16,18,20,21,22,1,2,3,4,6,9,12,15,195])discFrames.set(id,new Map([[0,0,0],[1,0,0],[0,1,0],[0,0,1]].map(p=>[p.join(','),anchor(id,p)])));
function loadDiscs(){if(discs.length||discLoading)return;discError='';discLoading=fetch('./disc-data.json').then(r=>{if(!r.ok)throw Error('Disc data '+r.status);return r.json();}).then(data=>{discs.push(...AnatomyDiscs.create(data,(id,p)=>{const a=discFrames.get(id)?.get(p.join(','));if(!a)throw Error('Disc anchor');return a;}));discDirty=true;render();}).catch(e=>{discError=String(e.message||e);console.warn(discError);}).finally(()=>discLoading=null);}
window.anatomyDiscs=()=>({meshes:discs.length,vertices:discCount,error:discError,volumes:discs.map(d=>({id:d.id,ratio:d.ratio,restVolume:d.restVolume}))});
let labrumDirty=true,labrumCount=0,labrumError='',labrumLoading=null;const labra=[],labrumBuffer=gl.createBuffer();
function loadLabra(){if(labra.length||labrumLoading)return;labrumError='';labrumLoading=fetch('./labrum-data.json').then(r=>{if(!r.ok)throw Error('Labrum data '+r.status);return r.json();}).then(d=>{labra.push(...AnatomyLabrum.create(d));labrumDirty=true;render();}).catch(e=>{labrumError=String(e.message||e);console.warn(labrumError);}).finally(()=>labrumLoading=null);}
window.anatomyLabra=()=>({meshes:labra.length,vertices:labrumCount,error:labrumError,contacts:labra.map(m=>m.status)});
let meniscusDirty=true,meniscusCount=0,meniscusError='',meniscusLoading=null;
const menisci=[],meniscusBuffer=gl.createBuffer();
function loadMenisci(){if(menisci.length||meniscusLoading)return;meniscusError='';meniscusLoading=fetch('./meniscus-data.json').then(r=>{if(!r.ok)throw Error('Meniscus data '+r.status);return r.json();}).then(data=>{menisci.push(...AnatomyMeniscus.create(data));meniscusDirty=true;render();}).catch(e=>{meniscusError=String(e.message||e);console.warn(meniscusError);}).finally(()=>meniscusLoading=null);}
window.anatomyMenisci=()=>({meshes:menisci.length,vertices:meniscusCount,error:meniscusError,contacts:menisci.map(m=>m.status)});
// Auricular v0.6: two indexed rigid meshes, cached independently by temporal-bone frame.
let earMeshes=[],earLoading=null,earError='',earRevision=0;const mp24EarStats={staticBytes:0,matrixBytes:0,drawCalls:0,culled:0};window.anatomyGpuEars=()=>({enabled:gpuEars,...mp24EarStats});
function makeEar(m){
 const n=m.v.length/3,frame=regionalFrames.get(m.bone);
 if(!frame||n!==16176||m.tri.length!==97044||!m.v.every(Number.isFinite)||!m.tri.every(i=>Number.isInteger(i)&&i>=0&&i<n))throw Error('Auricular mesh '+m.id);
 const rest=new Float32Array(m.v),tri=new Uint16Array(m.tri),norm=new Float32Array(rest.length),out=gpuEars?null:new Float32Array(n*6);
 for(let i=0;i<tri.length;i+=3){const a=tri[i]*3,b=tri[i+1]*3,c=tri[i+2]*3,ux=rest[b]-rest[a],uy=rest[b+1]-rest[a+1],uz=rest[b+2]-rest[a+2],vx=rest[c]-rest[a],vy=rest[c+1]-rest[a+1],vz=rest[c+2]-rest[a+2],x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;for(const j of [a,b,c]){norm[j]+=x;norm[j+1]+=y;norm[j+2]+=z;}}
 for(let i=0;i<norm.length;i+=3){const l=Math.hypot(norm[i],norm[i+1],norm[i+2])||1;norm[i]/=l;norm[i+1]/=l;norm[i+2]/=l;}
 return {id:m.id,bone:m.bone,frame,rest,tri,norm,out,vbo:null,ebo:null,signature:'',uploads:0};
}
const mp29EarWorkerStats={jobs:0,fallbacks:0,transferredBytes:0,error:null};
function prepareEarsWorker(){return mp55Budget.run('ear',50,prepareEarsWorkerDirect);}
function prepareEarsWorkerDirect(){return new Promise((resolve,reject)=>{let worker=null,timer=null,done=false;const finish=(error,value)=>{if(done)return;done=true;clearTimeout(timer);worker?.terminate();if(error)reject(error);else resolve(value);};try{worker=new Worker('./ear-geometry-worker.js');worker.onmessage=({data})=>{if(data?.error){finish(Error(data.error));return;}try{const meshes=data.meshes;if(!Array.isArray(meshes)||meshes.length!==2||meshes[0].bone!==188||meshes[1].bone!==94)throw Error('Worker ear inventory');const out=meshes.map(m=>{const frame=regionalFrames.get(m.bone);if(!frame||!(m.rest instanceof Float32Array)||!(m.norm instanceof Float32Array)||!(m.tri instanceof Uint16Array)||m.rest.length!==48528||m.norm.length!==48528||m.tri.length!==97044)throw Error('Worker ear shape');return {...m,frame,out:gpuEars?null:new Float32Array(16176*6),vbo:null,ebo:null,signature:'',uploads:0};});mp29EarWorkerStats.jobs++;mp29EarWorkerStats.transferredBytes+=meshes.reduce((n,m)=>n+m.rest.byteLength+m.norm.byteLength+m.tri.byteLength,0);finish(null,out);}catch(e){finish(e);}};worker.onerror=()=>finish(Error('Ear worker error'));worker.onmessageerror=()=>finish(Error('Ear worker message error'));timer=setTimeout(()=>finish(Error('Ear worker timeout')),15000);worker.postMessage('prepare');}catch(e){finish(e);}});}
async function prepareEarsLocal(){const r=await fetch('./ear-cartilage-v06.json');if(!r.ok)throw Error('Ear data '+r.status);const d=await r.json();if(d.version!=='0.6'||d.meshes.length!==2||d.meshes[0].bone!==188||d.meshes[1].bone!==94)throw Error('Auricular inventory');return d.meshes.map(makeEar);}
function loadEars(){
 if(earMeshes.length||earLoading)return;
 earError='';const enabled=typeof Worker==='function'&&new URLSearchParams(location.search).get('meshWorker')!=='0'&&c20Enabled;
 earLoading=(enabled?prepareEarsWorker().catch(e=>{mp29EarWorkerStats.error=String(e.message||e);mp29EarWorkerStats.fallbacks++;return prepareEarsLocal();}):prepareEarsLocal()).then(meshes=>{earMeshes=meshes;render();}).catch(e=>{earError=String(e.message||e);console.warn(earError);}).finally(()=>earLoading=null);
}
function drawEars(){
 if(!cartilageHas('auricular'))return;
 try{for(const m of earMeshes){
  if(!m.vbo){m.vbo=gl.createBuffer();m.ebo=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.ebo);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,m.tri,gl.STATIC_DRAW);}
  gl.bindBuffer(gl.ARRAY_BUFFER,m.vbo);
  const f=frameNow(m.frame),key=f.flat().join(',');
  if(gpuEars){if(!m.rigidReady){const local=AnatomyRenderer.rigidPackedLocal(m.rest,m.norm);m.localBounds=AnatomyRenderer.packedBounds(local);gl.bufferData(gl.ARRAY_BUFFER,local,gl.STATIC_DRAW);m.rigidReady=true;m.uploads++;mp24EarStats.staticBytes+=local.byteLength;}if(m.signature!==key){m.signature=key;earRevision++;m.cameraBounds=AnatomyRenderer.transformBounds(m.localBounds,f);}const stats=c20Stats?.dynamic?.cartilage,n=m.tri.length/3;if(stats)stats.fullTriangles+=n;if(!AnatomyRenderer.cameraVisible(gl,m.cameraBounds,n)){mp24EarStats.culled++;if(stats)stats.culledTriangles+=n;continue;}gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.ebo);bindOffset(0);gl.uniform3f(tint,.25,.68,.82);try{gl.uniform1i(rigidEnabled,1);gl.uniform1i(rigidNormalize,1);gl.uniformMatrix4fv(rigidMatrix,false,AnatomyRenderer.rigidFrameMatrix(f,rigidScratch));mp24EarStats.matrixBytes+=64;gl.drawElements(gl.TRIANGLES,m.tri.length,gl.UNSIGNED_SHORT,0);mp24EarStats.drawCalls++;if(stats){stats.submittedTriangles+=n;stats.drawCalls++;}}finally{gl.uniform1i(rigidNormalize,0);gl.uniform1i(rigidEnabled,0);}continue;}
  if(m.signature!==key){const [o,a,b,c]=f;for(let i=0,j=0;i<m.rest.length;i+=3,j+=6){const x=m.rest[i],y=m.rest[i+1],z=m.rest[i+2],nx=m.norm[i],ny=m.norm[i+1],nz=m.norm[i+2];for(let k=0;k<3;k++){m.out[j+k]=o[k]+a[k]*x+b[k]*y+c[k]*z;m.out[j+3+k]=a[k]*nx+b[k]*ny+c[k]*nz;}const l=Math.hypot(m.out[j+3],m.out[j+4],m.out[j+5])||1;for(let k=3;k<6;k++)m.out[j+k]/=l;}gl.bufferData(gl.ARRAY_BUFFER,m.out,gl.DYNAMIC_DRAW);m.signature=key;m.uploads++;earRevision++;if(typeof AnatomyRenderer.packedBounds==='function')m.cameraBounds=AnatomyRenderer.packedBounds(m.out);}
  if(typeof AnatomyRenderer.cameraVisible==='function'&&!AnatomyRenderer.cameraVisible(gl,m.cameraBounds,m.tri.length/3))continue;gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.ebo);bindOffset(0);gl.uniform3f(tint,.25,.68,.82);gl.drawElements(gl.TRIANGLES,m.tri.length,gl.UNSIGNED_SHORT,0);const stats=c20Stats?.dynamic?.cartilage;if(stats){stats.fullTriangles+=m.tri.length/3;stats.submittedTriangles+=m.tri.length/3;stats.drawCalls++;}
 }}finally{gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bindBuffer(gl.ARRAY_BUFFER,buf);bindOffset(0);}
}
window.anatomyEarCartilage=()=>({version:'0.6',error:earError,revision:earRevision,worker:{...mp29EarWorkerStats},meshes:earMeshes.map(m=>({id:m.id,bone:m.bone,vertices:m.rest.length/3,triangles:m.tri.length/3,uploads:m.uploads}))});
// MP67: a rigid mesh can represent a newer pose without changing its vertices.
function mp67FrameMatches(frame,rendered){
 return Array.isArray(frame)&&Array.isArray(rendered)&&frame.length===rendered.length&&frame.every((a,i)=>a.now?.length===rendered[i]?.length&&Array.from(a.now).every((v,k)=>Number.isFinite(v)&&Object.is(v,rendered[i][k])));
}
const nasalFrame=regionalFrames.get(85);let nasalMeshes=[],nasalDirty=true,nasalCount=0,nasalError='',nasalLoading=null,nasalPose=null,nasalRenderedFrame=null,nasalRevision=0,nasalPoseRevision=-1;const nasalBuffer=gl.createBuffer();
function loadNasal(){if(nasalMeshes.length||nasalLoading)return;nasalError='';nasalLoading=fetch('./nasal-data.json').then(r=>{if(!r.ok)throw Error('Nasal data '+r.status);return r.json();}).then(d=>{if(d.meshes.length!==5)throw Error('Nasal inventory');nasalMeshes=AnatomyNasal.create(d,nasalFrame);nasalDirty=true;render();}).catch(e=>{nasalError=String(e.message||e);console.warn(nasalError);}).finally(()=>nasalLoading=null);}
window.anatomyNasal=()=>({meshes:nasalMeshes.length,vertices:nasalCount,error:nasalError,pose:nasalPose,revision:nasalRevision,poseRevision:nasalPoseRevision,geometryCurrent:!nasalDirty&&nasalCount>0&&mp67FrameMatches(nasalFrame,nasalRenderedFrame),frame:nasalRenderedFrame,centers:nasalMeshes.map(s=>s.center.slice())});
const articularMeshes=[];let c16Discs=[],c16Dirty=true,c16Count=0,c16Revision=0,c16RenderedPose=null;const c16Buffer=gl.createBuffer();window.anatomyC16Discs=()=>({vertices:c16Count,revision:c16Revision,renderedPose:c16RenderedPose,meshes:c16Discs.map(s=>({id:s.mesh.id,joint:s.mesh.joint,ratio:s.ratio,residualMm:s.residualMm,complete:s.complete,center:s.center?.slice()??null}))});let pubic=null,pubicDirty=true,pubicCount=0;const pubicBuffer=gl.createBuffer();window.anatomyPubicDisc=()=>({loaded:!!pubic,vertices:pubicCount,ratio:pubic?.ratio,residualMm:pubic?.residualMm,complete:pubic?.complete,center:pubic?.center});
const articularFrames=new Map();
for(const id of [77,92,99,90,74,101,95,88,172,186,193,154,169,0,189,183,60,167,91,185,82,177,75,170,93,187])articularFrames.set(id,[[0,0,0],[1,0,0],[0,1,0],[0,0,1]].map(p=>anchor(id,p)));
for(const [id,frame] of regionalFrames)if(!articularFrames.has(id))articularFrames.set(id,frame);
 function loadArticular(){if(articularMeshes.length||articularLoading)return;articularError='';articularLoading=AnatomyRenderer.loadJsonBatch(['./articular-data.json','./articular-c12-data.json','./articular-c13-data.json','./articular-c14-data.json','./articular-c15-data.json','./pubic-disc.json','./articular-c16-data.json','./c16-joint-discs.json','./tmj-disc-elastic.json'],{limit:2}).then(([a,b,c,d,e,f,g,h,i])=>{if(a.meshes.length!==20||b.meshes.length!==28||c.meshes.length!==268||d.meshes.length!==216||e.meshes.length!==6||!f.mesh||g.meshes.length!==8||h.meshes.length!==4)throw Error('Articular inventory');const data={meshes:[...a.meshes,...b.meshes,...c.meshes,...d.meshes,...e.meshes,...g.meshes]};const built=data.meshes.map(m=>{if(!articularFrames.has(m.bone))throw Error('Articular attachment');const state=AnatomyArticular.create(m);return {state,contact:AnatomyArticularContact.create(state),status:null,world:new Float32Array(m.v.length),signature:'',dirty:true};});c16Discs=AnatomyC16Discs.create(h,i,articularFrames);c16Dirty=true;pubic=AnatomyPubicDisc.create(f.mesh,articularFrames);pubicDirty=true;articularMeshes.push(...built);articularFilterDirty=true;cartilageDirty=true;render();}).catch(e=>{articularError=String(e.message||e);console.warn(articularError);}).finally(()=>articularLoading=null);}
function refreshCartilage(){if(showCartilage){if(cartilageHas('nasal'))loadNasal();if(cartilageHas('auricular'))loadEars();if(cartilageHas('labrum'))loadLabra();if(cartilageHas('meniscus'))loadMenisci();if(cartilageHas('disc'))loadDiscs();if(cartilageArticular())loadArticular();}nasalDirty=c16Dirty=articularFilterDirty=labrumDirty=cartilageDirty=pubicDirty=true;articularTime=0;cartilageToggle.setAttribute('aria-pressed',String(showCartilage));render()}
cartilageToggle.onclick=()=>{showCartilage=!showCartilage;refreshCartilage()};
const cartilageSelect=document.getElementById('cartilageSelect');cartilageSelect.onchange=()=>setStructureSelection('cartilage',cartilageSelect.value==='all'?[]:[cartilageSelect.value]);
window.anatomyCartilage=()=>({visible:showCartilage,filter:cartilageFilter,meshes:cartilageMeshes.length+articularMeshes.length+discs.length+menisci.length+labra.length+(pubic?1:0)+c16Discs.length+nasalMeshes.length+earMeshes.length+(airway.diagnostics().layerMeshes?.cartilage.length||0)+7,airwayMeshes:(airway.diagnostics().layerMeshes?.cartilage.length||0)+7,laryngealExtraMeshes:7,earMeshes:earMeshes.length,nasalMeshes:nasalMeshes.length,labrumMeshes:labra.length,costalMeshes:cartilageMeshes.length,articularMeshes:articularMeshes.length,vertices:cartilageCount+articularCount+discCount+meniscusCount+labrumCount+pubicCount+c16Count+nasalCount+earMeshes.reduce((n,m)=>n+m.rest.length/3,0),error:articularError||nasalError||earError,contacts:articularMeshes.map(m=>({id:m.state.mesh.id,...m.status}))});
const mp24RigidRegionStats={nasalChanged:0,nasalReused:0,dentalChanged:0,dentalReused:0};const mp24RegionSnapshots=new Map();const mp24DentalFrames=Array.from(dental.groups.values(),g=>g[0].frame);function mp24RegionChanged(key,frames){const values=[];for(const frame of frames)for(const a of frame)for(const v of a.now)values.push(v);const prev=mp24RegionSnapshots.get(key),changed=!prev||prev.length!==values.length||values.some((v,i)=>!Object.is(v,prev[i]));if(changed)mp24RegionSnapshots.set(key,values);mp24RigidRegionStats[key+(changed?'Changed':'Reused')]++;return changed;}function mp24CheckRigidRegions(){if(mp24RegionChanged('nasal',[nasalFrame]))nasalDirty=true;if(mp24RegionChanged('dental',mp24DentalFrames))dentalDirty=true;}

// MP48a: exact input snapshots for deterministic local cartilage/contact solvers.
function mp48ContactDependencies(){
 const cache=new Map(),stats={};
 function signature(meshes,frameFor,fieldFor,revision,angles){
  const values=[revision,meshes.length,...angles];
  function frame(f){
   if(!Array.isArray(f)||f.length!==4)return false;
   for(const a of f){if(!a?.now||a.now.length!==3||!Array.from(a.now).every(Number.isFinite))return false;values.push(...a.now);}
   return true;
  }
  for(const m of meshes){
   values.push(m);
   for(const id of [m.bone,m.opponent??m.other]){
    if(!Number.isInteger(id)||!frame(frameFor(id)))return null;
    const field=fieldFor(id);values.push(field||null);
    if(field&&!frame(field.frame))return null;
   }
  }
  return values;
 }
 function record(key,signature){if(signature)cache.set(key,signature);else cache.delete(key);}
 function changed(key,signature){
  const previous=cache.get(key),same=!!(signature&&previous&&previous.length===signature.length&&signature.every((v,i)=>Object.is(v,previous[i])));
  const q=stats[key]||(stats[key]={reused:0,invalidated:0});q[same?'reused':'invalidated']++;return !same;
 }
 return {signature,record,changed,stats:()=>Object.fromEntries(Object.entries(stats).map(([k,v])=>[k,{...v}]))};
}

const mp48Enabled=c20Enabled&&!c20TestMode&&new URLSearchParams(location.search).get('localContacts')!=='0',mp48Contacts=mp48ContactDependencies();
function mp48Signature(key){
 const meshes=key==='c16'?c16Discs.map(s=>s.mesh):key==='pubic'?(pubic?[pubic.mesh]:[]):key==='labrum'?labra:menisci;
 const fields=new Map(shoulderFields.map(f=>[f.id,f]));
 const angles=key==='c16'?[joints[13].m[0].value]:key==='meniscus'?[joints[4].m[0].value,joints[10].m[0].value]:[];
 return mp48Contacts.signature(meshes,id=>articularFrames.get(id),id=>fields.get(id),c20FieldRevision,angles);
}
function mp48Record(key){if(mp48Enabled)mp48Contacts.record(key,mp48Signature(key));}
function mp48CheckContacts(){
 if(!mp48Enabled)return;
 if(!c16Dirty)c16Dirty=mp48Contacts.changed('c16',mp48Signature('c16'));
 if(!pubicDirty)pubicDirty=mp48Contacts.changed('pubic',mp48Signature('pubic'));
 if(!labrumDirty)labrumDirty=mp48Contacts.changed('labrum',mp48Signature('labrum'));
 if(!meniscusDirty)meniscusDirty=mp48Contacts.changed('meniscus',mp48Signature('meniscus'));
}
window.anatomyLocalContacts=()=>({enabled:mp48Enabled,...mp48Contacts.stats(),scope:'four deterministic cartilage contact layers; field residency and explicit filter invalidations retained'});
const mp24bCaches={costal:{},disc:{}};const mp44Enabled=c20Enabled&&!c20TestMode&&typeof AnatomyRenderer.packedFrameDependenciesMatch==='function'&&new URLSearchParams(location.search).get('frameDependencies')!=='0';const mp44Stats={costal:{reused:0,invalidated:0},disc:{reused:0,invalidated:0}};function mp44CheckDependencies(){if(!cartilageDirty){const same=AnatomyRenderer.packedFrameDependenciesMatch(cartilageMeshes,mp24bCaches.costal);cartilageDirty=!same;mp44Stats.costal[same?'reused':'invalidated']++;}if(!discDirty){const same=AnatomyRenderer.packedFrameDependenciesMatch(discs,mp24bCaches.disc);discDirty=!same;mp44Stats.disc[same?'reused':'invalidated']++;}}window.anatomyFrameDependencies=()=>({enabled:mp44Enabled,costal:{...mp44Stats.costal},disc:{...mp44Stats.disc},scope:'exact two-frame elastic cartilage dependencies; contact systems unchanged'});const mp24bStats={costal:{updated:0,reused:0,skippedUploads:0},disc:{updated:0,reused:0,skippedUploads:0}};
function mp24bPack(meshes,cache,build,stats){const reset=!cache.meshes||cache.meshes.length!==meshes.length||meshes.some((m,i)=>m!==cache.meshes[i]||m.tri.length*6!==cache.lengths[i]);if(reset){cache.meshes=meshes.slice();cache.lengths=meshes.map(m=>m.tri.length*6);cache.data=new Float32Array(cache.lengths.reduce((a,b)=>a+b,0));cache.keys=new Array(meshes.length);}const ranges=[];let offset=0;for(let i=0;i<meshes.length;i++){const m=meshes[i],length=cache.lengths[i],key=m.frames.flatMap(frame=>frame.flatMap(a=>a.now));const prior=cache.keys[i];if(!prior||prior.length!==key.length||key.some((v,j)=>!Object.is(v,prior[j]))){const data=build([m]);if(data.length!==length)throw Error('MP24b packed mesh size mismatch');cache.data.set(data,offset);cache.keys[i]=key;if(length)ranges.push({start:offset,end:offset+length});stats.updated++;}else stats.reused++;offset+=length;}if(!reset&&!ranges.length)stats.skippedUploads++;return {data:cache.data,ranges:reset?null:ranges,changed:reset||ranges.length>0};}
// MP50c: one in-flight disc job, latest exact pose wins, no stale GPU upload.
function mp50DiscJobs({factory,notify,schedule,cancel,timeout=5000,acquire=()=>()=>{}}){
 let worker=null,active=null,ready=null,serial=0,disabled=false,registered=null;
 const stats={submitted:0,completed:0,accepted:0,discarded:0,failures:0,transferredBytes:0};
 const keys=meshes=>meshes.map(m=>m.frames.flatMap(frame=>frame.flatMap(a=>a.now)));
 const equal=(a,b)=>a.length===b.length&&a.every((q,i)=>q.length===b[i].length&&q.every((x,j)=>Object.is(x,b[i][j])));
 const sameModels=(a,b)=>!!a&&a.length===b.length&&a.every((m,i)=>m===b[i]);
 function fail(){disabled=true;stats.failures++;if(active){cancel(active.timer);active.release();}active=null;ready=null;if(worker){worker.terminate();worker=null;}notify();}
 function request(meshes){
  if(disabled||active||!meshes.length)return;
  const release=acquire();if(!release)return;
  try{
   if(!worker){worker=factory();const instance=worker;worker.onerror=worker.onmessageerror=()=>{if(worker===instance)fail();};worker.onmessage=({data:m})=>{
    if(worker!==instance||!active||m.id!==active.id)return;
    const job=active;cancel(job.timer);active=null;job.release();
    if(m.error||!Array.isArray(m.results)||m.results.length!==job.meshes.length||m.results.some((q,i)=>!(q.data instanceof Float32Array)||q.data.length!==job.meshes[i].tri.length*6||!(q.pos instanceof Float32Array)||q.pos.length!==job.meshes[i].pos.length||!Number.isFinite(q.ratio)||!Number.isFinite(q.restVolume))){fail();return;}
    stats.completed++;stats.transferredBytes+=m.results.reduce((n,q)=>n+q.data.byteLength+q.pos.byteLength,0);ready={...job,results:m.results};notify();
   };}
   const id=++serial,meshList=meshes.slice(),snapshot=keys(meshes),models=sameModels(registered,meshes)?undefined:meshes.map(m=>({v:m.v,tri:m.tri}));
   active={id,meshes:meshList,keys:snapshot,release,timer:schedule(()=>{if(active?.id===id)fail();},timeout)};
   worker.postMessage({kind:'solve',id,keys:snapshot,models});registered=meshList;stats.submitted++;
  }catch{release();fail();}
 }
 function take(meshes){
  if(!ready)return null;const q=ready;ready=null;
  if(!sameModels(q.meshes,meshes)||!equal(q.keys,keys(meshes))){stats.discarded++;return null;}
  stats.accepted++;return q;
 }
 function discard(){if(ready){ready=null;stats.discarded++;}}
 return {request,take,discard,disabled:()=>disabled,stats:()=>({...stats,disabled,active:!!active,ready:!!ready})};
}

const mp50DiscEnabled=mp44Enabled&&typeof Worker==='function'&&rigidParams.get('discWorker')==='1';
const mp50Disc=mp50DiscJobs({factory:()=>new Worker('./disc-physics-worker.js'),notify:render,schedule:setTimeout,cancel:clearTimeout,acquire:()=>mp55Budget.tryAcquire('disc')});
window.anatomyDiscWorker=()=>({enabled:mp50DiscEnabled,...mp50Disc.stats(),syncFallbacks:mp50DiscSyncFallbacks,policy:'exact pose only; synchronous during interaction or after a bounded wait'});
let mp50DiscWait=0,mp50DiscWake=null,mp50DiscSyncFallbacks=0;
function mp50DrawDiscs(){
 if(!mp50DiscEnabled||mp50Disc.disabled())return false;
 if(!discDirty){mp50DiscWait=0;return true;}
 const q=mp50Disc.take(discs);
 if(!q){const now=performance.now();if(cameraFrame||poseLoop||ikDrag||ikTarget||growthDrag||pointers.size||discCount>0||(mp50DiscWait&&now-mp50DiscWait>=100)){mp50DiscWait=0;mp50DiscSyncFallbacks++;return false;}if(!mp50DiscWait)mp50DiscWait=now||.001;mp50Disc.request(discs);if(mp50DiscWake===null)mp50DiscWake=setTimeout(()=>{mp50DiscWake=null;if(showCartilage&&discDirty)render();},110);return true;}
 mp50DiscWait=0;
 const lengths=discs.map(m=>m.tri.length*6),data=new Float32Array(lengths.reduce((n,k)=>n+k,0));let offset=0;
 for(let i=0;i<discs.length;i++){const m=discs[i],r=q.results[i];data.set(r.data,offset);offset+=r.data.length;m.pos.set(r.pos);m.ratio=r.ratio;m.restVolume=r.restVolume;}
 mp24bCaches.disc={meshes:discs.slice(),lengths,data,keys:q.keys};c20Upload(discBuffer,data);discCount=data.length/6;discDirty=false;mp24bStats.disc.updated+=discs.length;return true;
}
function mp24bUpload(buffer,meshes,kind,build){const q=mp24bPack(meshes,mp24bCaches[kind],build,mp24bStats[kind]);if(q.changed)c20Upload(buffer,q.data,q.ranges);return q.data.length/6;}
function frameNow(f){return [f[0].now,...f.slice(1).map(a=>a.now.map((v,k)=>v-f[0].now[k]))];}
let articularPacked=null,articularPackedFilter=null,c20ArticularPose=-1,c20ArticularFields=-1,c20ArticularActive=true,c20ArticularIdleHits=0;
// MP87.4: opt-in local cartilage transport, using the existing bone rigid shader.
// Contact deformation and SDF residuals remain on CPU, at the same cadence.
let mp874Requested=rigidParams.get('articularGpu')==='1',mp874Local=false,mp874Groups=[];
const mp874Available=!!(gpuBones&&rigidMatrix!==null&&rigidNormalize!==null&&!c20TestMode),mp874Stats={frames:0,drawCalls:0,matrixBytes:0,uploads:0,uploadBytes:0,packed:0,reused:0,fallbacks:0};
window.anatomyArticularGpu=()=>({requested:mp874Requested,available:mp874Available,active:mp874Local,groups:mp874Groups.length,vertices:articularCount,...mp874Stats});
function mp874Upload(data,ranges){
 const result=AnatomyRenderer.uploadPacked(gl,data,c20BufferLengths.get(articularBuffer),ranges);
 c20BufferLengths.set(articularBuffer,data.length);c20DynamicClusters.delete(articularBuffer);
 c20Transfer.bytes+=result.bytes;c20Transfer.calls+=result.calls;c20Transfer.savedBytes+=data.byteLength-result.bytes;
 if(result.full)c20Transfer.fullUploads++;else if(result.calls)c20Transfer.partialUploads++;
 mp874Stats.uploads+=result.calls;mp874Stats.uploadBytes+=result.bytes;
}
function mp874Draw(){
 const stats=c20Stats?.dynamic?.cartilage;
 try{gl.uniform1i(rigidEnabled,1);gl.uniform1i(rigidNormalize,1);
  for(const g of mp874Groups){const f=frameNow(articularFrames.get(g.bone));gl.uniformMatrix4fv(rigidMatrix,false,AnatomyRenderer.rigidFrameMatrix(f,rigidScratch));gl.drawArrays(gl.TRIANGLES,g.first,g.count);mp874Stats.drawCalls++;mp874Stats.matrixBytes+=64;if(stats){stats.fullTriangles+=g.count/3;stats.submittedTriangles+=g.count/3;stats.drawCalls++;}}
  mp874Stats.frames++;
 }finally{gl.uniform1i(rigidNormalize,0);gl.uniform1i(rigidEnabled,0);}
}
if(rigidParams.get('articularGpuAudit')==='1'){
 window.anatomyArticularGpuMode=value=>{mp874Requested=!!value;articularFilterDirty=true;render();};
 // Compare the same live deformed shell in both representations. Positions
 // include Float32 matrix/vertex rounding; normals include original world
 // Float32 rounding. This is a CPU numerical audit, not GPU readback.
 window.anatomyArticularGpuAudit=()=>{
  let vertices=0,triangles=0,maxPositionMm=0,maxNormalDelta=0,maxLightDelta=0,invalid=0;
  const light=[-.3,.5,-1],ln=Math.hypot(...light);
  for(const entry of articularMeshes.filter(e=>cartilageHas(e.state.mesh.joint))){
   const {state:s}=entry,p=s.pos,t=s.mesh.tri,f=frameNow(articularFrames.get(s.mesh.bone)),local=AnatomyArticular.localPacked(s,{}).data,M=AnatomyRenderer.rigidFrameMatrix(f);
   if(!AnatomyArticular.rigidFrame(f)){invalid++;continue;}
   const world=new Float32Array(p.length);for(let i=0;i<p.length;i+=3)for(let k=0;k<3;k++)world[i+k]=f[0][k]+f[1][k]*p[i]+f[2][k]*p[i+1]+f[3][k]*p[i+2];
   const F=Math.fround,mul=(x,y,z,k,w)=>F(F(F(F(M[k]*x)+F(M[k+4]*y))+F(M[k+8]*z))+F(M[k+12]*w));
   for(let i=0;i<t.length;i+=3){
    const a=t[i]*3,b=t[i+1]*3,c=t[i+2]*3,ux=world[b]-world[a],uy=world[b+1]-world[a+1],uz=world[b+2]-world[a+2],vx=world[c]-world[a],vy=world[c+1]-world[a+1],vz=world[c+2]-world[a+2],nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,L=Math.hypot(nx,ny,nz)||1,o=i*6;
    const N=[0,1,2].map(k=>mul(local[o+3],local[o+4],local[o+5],k,0)),NL=Math.hypot(...N)||1,R=[nx/L,ny/L,nz/L];
    for(let k=0;k<3;k++)N[k]/=NL;
    maxNormalDelta=Math.max(maxNormalDelta,Math.hypot(...N.map((v,k)=>v-R[k])));
    maxLightDelta=Math.max(maxLightDelta,.45*Math.abs(Math.abs(N.reduce((s,v,k)=>s+v*light[k],0)/ln)-Math.abs(R.reduce((s,v,k)=>s+v*light[k],0)/ln)));
    for(let j=0;j<3;j++){const v=t[i+j]*3,u=(i+j)*6;maxPositionMm=Math.max(maxPositionMm,Math.hypot(...[0,1,2].map(k=>mul(local[u],local[u+1],local[u+2],k,1)-world[v+k])));vertices++;}
    triangles++;
   }
  }
  return {vertices,triangles,maxPositionMm,maxNormalDelta,maxLightDelta,invalid};
 };
}
function articularVertices(){const profile=window.anatomyC20Profile===true?{start:performance.now(),updated:0,reused:0,contactMs:0,packingMs:0,combineMs:0}:null;const now=performance.now(),dt=articularTime?Math.min(.1,(now-articularTime)/1000):.016;articularTime=now;
 // Settled contacts are independent of camera and resolution. A pose, SDF residency or filter change always invalidates this fast path.
 if(c20Enabled&&!profile&&!articularFilterDirty&&!c20ArticularActive&&articularPacked&&articularPackedFilter===cartilageFilter&&c20ArticularPose===c20PoseRevision&&c20ArticularFields===c20FieldRevision){c20ArticularIdleHits++;return {data:null,active:false};}
 prepareSdfContact();const fields=new Map(shoulderFields.map(f=>[f.id,f])),frames=new Map([...articularFrames].map(([id,f])=>[id,frameNow(f)]));
 const signatures=new Map([...frames].map(([id,f])=>[id,f.flat().join(',')+':'+fields.has(id)]));
 const toWorld=(id,p)=>{const f=frames.get(id);return f[0].map((x,k)=>x+f[1][k]*p[0]+f[2][k]*p[1]+f[3][k]*p[2]);};
 const scalarContact=rigidParams.get('cartilageContactScalar')!=='0';
 const toWorldInto=scalarContact?(id,x,y,z,out)=>{const f=frames.get(id);for(let k=0;k<3;k++)out[k]=f[0][k]+f[1][k]*x+f[2][k]*y+f[3][k]*z;}:undefined;
 const sample=(id,p)=>{const f=fields.get(id);if(!f)return null;const x=p[0],y=p[1],z=p[2];if(!sdfContainsWorld(f,x,y,z))return 100;const o=f.contactOrigin,u=f.contactAxes,rx=x-o[0],ry=y-o[1],rz=z-o[2],a=u[0],b=u[1],c=u[2];return sdfSample(f,((0+a[0]*rx)+a[1]*ry)+a[2]*rz,((0+b[0]*rx)+b[1]*ry)+b[2]*rz,((0+c[0]*rx)+c[1]*ry)+c[2]*rz);};
 if(profile)profile.setupMs=performance.now()-profile.start;const finish=()=>{if(profile){profile.totalMs=performance.now()-profile.start;const samples=window.anatomyC20Samples||(window.anatomyC20Samples=[]);samples.push(profile);if(samples.length>200)samples.shift();}};
 let visible=articularMeshes.filter(e=>cartilageHas(e.state.mesh.joint));
 const useLocal=mp874Requested&&mp874Available&&visible.every(e=>AnatomyArticular.rigidFrame(frames.get(e.state.mesh.bone)));
 if(mp874Requested&&!useLocal)mp874Stats.fallbacks++;
 if(useLocal!==mp874Local){mp874Local=useLocal;articularFilterDirty=true;for(const entry of articularMeshes)entry.dirty=true;c20DynamicClusters.delete(articularBuffer);}
 if(useLocal)visible.sort((a,b)=>a.state.mesh.bone-b.state.mesh.bone);
 const layoutDirty=articularFilterDirty,updated=new Set();let active=false,changed=layoutDirty;articularFilterDirty=false;
 for(const entry of visible){const m=entry.state.mesh;const signature=[m.bone,...m.opponents].map(id=>signatures.get(id)??('undefined:'+fields.has(id))).join('|')+':sdf:'+c20FieldRevision;if(entry.signature===signature&&!entry.state.active&&!entry.dirty&&entry.packed){if(profile)profile.reused++;continue;}const contactStart=profile?performance.now():0,previousHits=entry.contact.loadHits;entry.signature=signature;entry.dirty=false;entry.status=AnatomyArticularContact.update(entry.contact,{toWorld,toWorldInto,sample,dt,loadKey:c20Enabled?signature:undefined});if(profile){profile.updated++;profile.loadCacheHits=(profile.loadCacheHits||0)+entry.contact.loadHits-previousHits;profile.contactMs+=performance.now()-contactStart;}const packStart=profile?performance.now():0;active||=entry.state.active;
  if(useLocal){const cache=entry.mp874Cache||(entry.mp874Cache={}),q=AnatomyArticular.localPacked(entry.state,cache),different=entry.packed!==q.data;entry.packed=q.data;if(q.changed||different){changed=true;updated.add(entry);mp874Stats.packed++;}else mp874Stats.reused++;if(profile)profile.packingMs+=performance.now()-packStart;continue;}
  changed=true;updated.add(entry);const p=entry.state.pos,f=frames.get(m.bone),w=entry.world;
  for(let i=0;i<p.length;i+=3)for(let k=0;k<3;k++)w[i+k]=f[0][k]+f[1][k]*p[i]+f[2][k]*p[i+1]+f[3][k]*p[i+2];
  const t=m.tri,out=entry.packed&&entry.packed!==entry.mp874Cache?.data?entry.packed:(entry.packed=new Float32Array(t.length*6));let o=0;
  for(let i=0;i<t.length;i+=3){const a=t[i]*3,b=t[i+1]*3,c=t[i+2]*3,ux=w[b]-w[a],uy=w[b+1]-w[a+1],uz=w[b+2]-w[a+2],vx=w[c]-w[a],vy=w[c+1]-w[a+1],vz=w[c+2]-w[a+2],nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,l=Math.hypot(nx,ny,nz)||1;
   const snx=nx/l,sny=ny/l,snz=nz/l;for(let j=0;j<3;j++){const v=t[i+j]*3;out[o++]=w[v];out[o++]=w[v+1];out[o++]=w[v+2];out[o++]=snx;out[o++]=sny;out[o++]=snz;}
  }
  if(profile)profile.packingMs+=performance.now()-packStart;
 }
 c20ArticularPose=c20PoseRevision;c20ArticularFields=c20FieldRevision;c20ArticularActive=active;
 if(!changed){finish();return {data:null,active};}const combineStart=profile?performance.now():0;
 const count=visible.reduce((n,e)=>n+e.packed.length,0);
 const rebuild=layoutDirty||!articularPacked||articularPacked.length!==count||articularPackedFilter!==cartilageFilter;
 if(rebuild){articularPacked=new Float32Array(count);articularPackedFilter=cartilageFilter;if(useLocal){mp874Groups=[];let first=0;for(const entry of visible){const bone=entry.state.mesh.bone,n=entry.packed.length/6,last=mp874Groups[mp874Groups.length-1];if(last&&last.bone===bone)last.count+=n;else mp874Groups.push({bone,first,count:n});first+=n;}}else mp874Groups=[];}
 const ranges=[];let o=0;for(const e of visible){const end=o+e.packed.length;if(rebuild||updated.has(e)){articularPacked.set(e.packed,o);if(end>o)ranges.push({start:o,end});}o=end;}
 if(profile)profile.combineMs=performance.now()-combineStart;finish();return {data:articularPacked,active,ranges:rebuild?null:ranges};}
function drawCartilage(){let stamp=mp28Work.start();drawEars();mp28Work.finish('cartilage:ears',stamp);stamp=mp28Work.start();if(nasalMeshes.length&&(cartilageHas('nasal'))){gl.bindBuffer(gl.ARRAY_BUFFER,nasalBuffer);if(nasalDirty||!mp67FrameMatches(nasalFrame,nasalRenderedFrame)){const data=AnatomyNasal.vertices(nasalMeshes);c20Upload(nasalBuffer,data);nasalCount=data.length/6;nasalDirty=false;nasalRenderedFrame=nasalFrame.map(a=>a.now.slice());nasalRevision++;nasalPoseRevision=-1;}if(nasalPoseRevision!==c20PoseRevision&&mp67FrameMatches(nasalFrame,nasalRenderedFrame)){nasalPose=joints.map(j=>j.m.map(m=>m.value));nasalPoseRevision=c20PoseRevision;}bindOffset(0);gl.uniform3f(tint,.25,.68,.82);c20DrawDynamic(nasalBuffer,nasalCount,'cartilage');}mp28Work.finish('cartilage:nasal',stamp);stamp=mp28Work.start();if(cartilageHas('costal')){gl.bindBuffer(gl.ARRAY_BUFFER,cartilageBuffer);if(cartilageDirty){cartilageCount=c20Enabled?mp24bUpload(cartilageBuffer,cartilageMeshes,'costal',m=>AnatomyCartilage.vertices(m)):(()=>{const data=AnatomyCartilage.vertices(cartilageMeshes);c20Upload(cartilageBuffer,data);return data.length/6;})();cartilageDirty=false;}bindOffset(0);gl.uniform3f(tint,.25,.68,.82);c20DrawDynamic(cartilageBuffer,cartilageCount,'cartilage');}mp28Work.finish('cartilage:costal',stamp);stamp=mp28Work.start();
 if(articularMeshes.length&&cartilageArticular()){const {data,active,ranges}=articularVertices();gl.bindBuffer(gl.ARRAY_BUFFER,articularBuffer);if(data){if(mp874Local)mp874Upload(data,ranges);else c20Upload(articularBuffer,data,ranges);articularCount=data.length/6;}bindOffset(0);gl.uniform3f(tint,.25,.68,.82);if(mp874Local)mp874Draw();else c20DrawDynamic(articularBuffer,articularCount,'cartilage');if(active)render();}mp28Work.finish('cartilage:articular',stamp);stamp=mp28Work.start();
 if(c16Discs.length&&(cartilageHas('temporomandibular')||cartilageHas('sternoclavicular'))){gl.bindBuffer(gl.ARRAY_BUFFER,c16Buffer);if(c16Dirty){prepareSdfContact();const fields=new Map(shoulderFields.map(f=>[f.id,f]));const sample=(id,p)=>{const f=fields.get(id);if(!f)return null;if(!sdfContainsWorld(f,...p))return 100;const q=p.map((x,k)=>x-f.contactOrigin[k]);return sdfSample(f,...f.contactAxes.map(a=>a.reduce((v,x,k)=>v+x*q[k],0)));};const parts=c16Discs.filter(s=>cartilageHas(s.mesh.joint)).map(s=>AnatomyC16Discs.vertices(s,joints[13].m[0].value,sample)),data=new Float32Array(parts.reduce((n,a)=>n+a.length,0));let offset=0;for(const a of parts){data.set(a,offset);offset+=a.length;}c20Upload(c16Buffer,data);c16Count=data.length/6;c16Dirty=false;mp48Record('c16');c16Revision++;c16RenderedPose=joints.map(j=>j.m.map(m=>m.value));}bindOffset(0);gl.uniform3f(tint,.25,.68,.82);c20DrawDynamic(c16Buffer,c16Count,'cartilage');}mp28Work.finish('cartilage:jointDiscs',stamp);stamp=mp28Work.start();
 if(pubic&&(cartilageHas('pubic-symphysis'))){gl.bindBuffer(gl.ARRAY_BUFFER,pubicBuffer);if(pubicDirty){prepareSdfContact();const fields=new Map(shoulderFields.filter(f=>f.id===0||f.id===101).map(f=>[f.id,f]));const v=AnatomyPubicDisc.vertices(pubic,(id,p)=>{const f=fields.get(id);if(!f)return null;if(!sdfContainsWorld(f,...p))return 100;const q=p.map((x,k)=>x-f.contactOrigin[k]);return sdfSample(f,...f.contactAxes.map(a=>a.reduce((v,x,k)=>v+x*q[k],0)));});c20Upload(pubicBuffer,v);pubicCount=v.length/6;pubicDirty=false;mp48Record('pubic');}bindOffset(0);gl.uniform3f(tint,.25,.68,.82);c20DrawDynamic(pubicBuffer,pubicCount,'cartilage');}mp28Work.finish('cartilage:pubic',stamp);stamp=mp28Work.start();
 if(discs.length&&(cartilageHas('disc'))){gl.bindBuffer(gl.ARRAY_BUFFER,discBuffer);if(discDirty&&!mp50DrawDiscs()){discCount=c20Enabled?mp24bUpload(discBuffer,discs,'disc',m=>AnatomyDiscs.vertices(m)):(()=>{const data=AnatomyDiscs.vertices(discs);c20Upload(discBuffer,data);return data.length/6;})();discDirty=false;}bindOffset(0);gl.uniform3f(tint,.25,.68,.82);if(!discDirty)c20DrawDynamic(discBuffer,discCount,'cartilage');}mp28Work.finish('cartilage:spinalDiscs',stamp);stamp=mp28Work.start();
 if(labra.length&&(cartilageHas('labrum'))){gl.bindBuffer(gl.ARRAY_BUFFER,labrumBuffer);if(labrumDirty){prepareSdfContact();const fields=new Map(shoulderFields.map(f=>[f.id,f]));const data=AnatomyLabrum.vertices(labra,{frame:id=>frameNow(articularFrames.get(id)),field:id=>fields.get(id),push:sdfPush,sample:(f,p)=>{if(!sdfContainsWorld(f,...p))return 100;const q=p.map((x,k)=>x-f.contactOrigin[k]);return sdfSample(f,...f.contactAxes.map(a=>a.reduce((v,x,k)=>v+x*q[k],0)));}});c20Upload(labrumBuffer,data);labrumCount=data.length/6;labrumDirty=false;mp48Record('labrum');}bindOffset(0);gl.uniform3f(tint,.25,.68,.82);c20DrawDynamic(labrumBuffer,labrumCount,'cartilage');}mp28Work.finish('cartilage:labrum',stamp);stamp=mp28Work.start();
 if(menisci.length&&(cartilageHas('meniscus'))){gl.bindBuffer(gl.ARRAY_BUFFER,meniscusBuffer);if(meniscusDirty){prepareSdfContact();const fields=new Map(shoulderFields.map(f=>[f.id,f]));const data=AnatomyMeniscus.vertices(menisci,{frame:id=>frameNow(articularFrames.get(id)),field:id=>fields.get(id),push:sdfPush,sample:(f,p)=>{if(!sdfContainsWorld(f,...p))return 100;const q=p.map((x,k)=>x-f.contactOrigin[k]);return sdfSample(f,...f.contactAxes.map(a=>a.reduce((v,x,k)=>v+x*q[k],0)));},flexion:id=>joints[id===95?4:10].m[0].value});c20Upload(meniscusBuffer,data);meniscusCount=data.length/6;meniscusDirty=false;mp48Record('meniscus');}bindOffset(0);gl.uniform3f(tint,.25,.68,.82);c20DrawDynamic(meniscusBuffer,meniscusCount,'cartilage');}mp28Work.finish('cartilage:meniscus',stamp);
 gl.bindBuffer(gl.ARRAY_BUFFER,buf);bindOffset(0);}
function layerUI(){document.getElementById('layer').setAttribute('aria-pressed',String(showMuscles));document.getElementById('skeletal').setAttribute('aria-pressed',String(showSkeleton));render();}
document.getElementById('layer').onclick=()=>{showMuscles=!showMuscles;if(showMuscles)musclePreview?.loadDefault();layerUI()};document.getElementById('skeletal').onclick=()=>{showSkeleton=!showSkeleton;layerUI()};

js.onchange=()=>syncJoint();motion.onchange=()=>syncJoint(false);let bendFrame=0,bendTarget=null,bendPointer=null;
function cancelBend(){if(bendFrame)cancelAnimationFrame(bendFrame);bendFrame=0;bendTarget=null;bendPointer=null;}
function bendStep(){bendFrame=0;if(!bendTarget)return;const {m,value}=bendTarget;bendTarget=null;if(m!==joints[+js.value].m[+motion.value])return;const old=m.value;const target=Math.max(m.lo,Math.min(m.hi,value));m.value=target;if(window.anatomyHybrid&&Math.abs(target-old)>.25){try{m.value=window.anatomyHybrid.step(old,target,m.lo,m.hi,+js.value,+motion.value,window.anatomyDeltoidLoads());if(Math.abs(target-m.value)>.25){bendTarget={m,value:target};bendFrame=requestAnimationFrame(bendStep);}else m.value=target;}catch(e){console.error(e);m.value=target;}}if(old===m.value)return;if(pelvis.m.includes(m))constrainPelvisRotation(m,old);syncJoint(false);applyPose();if(footLocks.some(f=>f.m.includes(m)))captureFeet();}
function targetBend(v){const m=joints[+js.value].m[+motion.value];bendTarget={m,value:v};if(!bendFrame)bendFrame=requestAnimationFrame(bendStep);}
function pointerBend(e){const r=bend.getBoundingClientRect(),f=Math.max(0,Math.min(1,(e.clientX-r.left-8.5)/Math.max(1,r.width-17))),m=joints[+js.value].m[+motion.value];targetBend(m.lo+f*(m.hi-m.lo));}
bend.oninput=()=>targetBend(Number(bend.value)||0);
bend.addEventListener('pointerdown',e=>{if(e.button!==0)return;e.preventDefault();cancelBend();bendPointer=e.pointerId;bend.setPointerCapture(e.pointerId);pointerBend(e)});
bend.addEventListener('pointermove',e=>{if(e.pointerId===bendPointer)pointerBend(e)});
bend.addEventListener('pointerup',e=>{if(e.pointerId===bendPointer){pointerBend(e);bendPointer=null;}});
for(const type of ['pointercancel','lostpointercapture'])bend.addEventListener(type,()=>{bendPointer=null});
for(const el of [js,motion,document.getElementById('resetView'),c])el.addEventListener(el===c?'pointerdown':el===js||el===motion?'change':'click',cancelBend,true);
function resetTPose(){resetLigamentTemporal();cancelIKDrag();pelvisShift=[0,0,0];swallowLift=0;swallowPhaseValue=null;syncSwallowUI();joints.forEach(j=>j.m.forEach(m=>m.value=0));for(const k of [0,6])joints[k].m[1].value=77;syncJoint();applyPose();captureFeet()}let savedPose=null;function savePose(){savedPose=joints.map(j=>j.m.map(m=>m.value))}function restorePose(){if(!savedPose)return;joints.forEach((j,i)=>{for(const k of i===0||i===6?[1,0,2]:j.m.map((_,k)=>k))j.m[k].value=savedPose[i][k];});syncJoint();applyPose()}
const allBoneIds=bones.map((_,i)=>i);const ikHandles=[];const footLocks=[];
// The old 6% setting controls opacity. Apply the requested 10:6 ratio to the visual radii.
const ikRingScale=10/6,ikTouchHalfSize=22,ikDistalRadius=22,ikDistalTouchHalfSize=30,ikDistalSpacing=50;
function addIK(id,p,m,twist=null,r=22,point=false){ikHandles.push({a:anchor(id,p),bone:id,m,twist,r:point?6:r*ikRingScale,point});}
for(const k of [0,3,6,9]){const j=joints[k+2],arm=k%6===0,id=j.ids.find(i=>/third metacarpal|second metatarsal/i.test(bones[i][0]))??j.ids[0];addIK(id,j.p,[...joints[k].m,joints[k+1].m[0]],arm?joints[k+1].m[1]:joints[k].m[2]);if(!arm)footLocks.push({h:ikHandles[ikHandles.length-1],m:[...joints[k].m,joints[k+1].m[0]],target:null});addIK(joints[k].ids[0],joints[k+1].p,joints[k].m.slice(0,2),null,22,true);}
addIK(45,center(45),joints[12].m.slice(0,2),joints[12].m[2],25);
addIK(199,center(199),pelvis.m.slice(0,2),pelvis.m[2],25);
addIK(18,center(18),[...thorax.m.slice(0,2),...joints[14].m.slice(0,2)],thorax.m[2],25);
let ikDrag=null,ikQueued=false,ikTarget=null;
let mp87Enabled=rigidParams.get('ikNoop')==='1';const mp87Stats={eligible:0,skippedCommits:0,changedCommits:0};window.anatomyIKNoop=()=>({enabled:mp87Enabled,...mp87Stats});
const mp81UnifiedIK=mp12Enabled&&rigidParams.get('unifiedIKFrame')!=='0',mp81IKFrames={requests:0,coalesced:0,flushes:0};
window.anatomyIKFrameQueue=()=>({...mp81IKFrames,unified:mp81UnifiedIK,pending:ikQueued&&!!ikTarget});
const pelvisHandle=ikHandles[9];
// Anterior midline vertex of the rest mandible (FJ3289), at the mental protuberance.
const jawHandle={a:anchor(102,[-.2,-172.3,1428.5]),r:6};
// Distal rings use existing local joint modes and digit chains, never proximal IK.
for(const k of [0,3,6,9]){
  const side=k<6?'left':'right',hand=k%6===0,j=joints[k+2];
  const digits=(hand?fingerGroups:toeGroups).filter(g=>g.side===side&&g.met>=0&&g.ids.length>0);
  const mid=digits.find(g=>g.met===j.ids.find(i=>new RegExp(hand?'third metacarpal':'second metatarsal','i').test(bones[i][0])))??digits[hand?2:1];if(!mid||digits.length!==5)continue;
  const tip=center(mid.ids[0]),base=center(mid.met),p=base.map((v,i)=>(v+tip[i])/2);
  ikHandles.push({a:anchor(mid.met,p),bone:mid.met,r:ikDistalRadius,twist:j.m[0],digits,hand,distal:true,side});
}
// MP86: shoulder points at the anatomical glenohumeral pivots. A pivot
// cannot be translated by rotating its own humerus, so drag existing bounded angles.
for(const k of [0,6]){
  const j=joints[k],side=k===0?'left':'right';
  ikHandles.push({a:anchor(j.ids[0],j.p),bone:j.ids[0],m:j.m.slice(0,2),r:6,point:true,shoulder:k,side});
}
ikHandles.push(jawHandle);
window.anatomyDistalIK=()=>ikHandles.map(h=>({kind:h===jawHandle?'jaw':h.shoulder!==undefined?'shoulder':h.point?'point':h.distal?(h.hand?'hand':'foot'):'ring',side:h.side??null,position:h.a.now.slice(),radius:h.r,touchHalfSize:h.distal?ikDistalTouchHalfSize:ikTouchHalfSize,rotation:h.twist?.value??null,curl:h.distal?h.digits.map(g=>g.m.value):null,fist:h.hand?h.digits[0].fist.value:null}));
function captureFeet(){for(const f of footLocks)f.target=f.h.a.now.slice();}
function mp78FootProbeScope(locks,boneCount){
 const byBone=new Array(boneCount),groups=[];let count=0;
 for(const f of locks){const id=f.h.bone;if(!Number.isInteger(id)||id<0||id>=boneCount)return null;let group=byBone[id];if(!group){group=[];byBone[id]=group;groups.push(group);}if(!group.includes(f.h.a)){group.push(f.h.a);count++;}}
 return {byBone,groups,count};
}
const mp78PelvisProbeScope=mp78FootProbeScope(footLocks,bones.length);
// Exact sparse probes for all IK handles; preserve full pose commits.
let mp79ScopedIK=rigidParams.get('ikAnchorScope')!=='0',mp79FastFeet=rigidParams.get('pelvisFastProbes')!=='0';
const mp79HandleScopes=new WeakMap(),mp79Stats={solves:0,probes:0,fastFootProbes:0,stagnantIterations:0,zeroDeltaProbes:0,skippedCommits:0};
function mp79ScopeFor(h){if(!mp79HandleScopes.has(h))mp79HandleScopes.set(h,mp78FootProbeScope([{h}],bones.length));return mp79HandleScopes.get(h);}
// All non-leg commands must be disjoint from the actual foot bones. If topology changes, fall back to the full scoped evaluator.
const mp79FootFastEligible=!!mp78PelvisProbeScope&&footLocks.every(f=>{
 const id=f.h.bone;
 const unrelated=[...upper,...lumbar,...thoracic,...thoraxUpper,...skull,...cervical,47,92,186,60,167,99,193,...m37Plan.parts.map(p=>p.id),m37Plan.sternum,...fingerGroups.flatMap(g=>[g.met,...g.ids]),...toeGroups.flatMap(g=>g.ids),...joints.slice(0,3).concat(joints.slice(6,9),joints.slice(12,14)).flatMap(j=>[...j.ids,...j.m.flatMap(m=>m.ids||[])])];
 return !unrelated.includes(id)&&ribLevel(id)<0;
});
window.anatomyIKPerformance=()=>({enabled:mp79ScopedIK,fastFeet:mp79FastFeet&&mp79FootFastEligible,...mp79Stats,scopeAnchors:ikHandles.map(h=>h===jawHandle?1:h===pelvisHandle?mp78PelvisProbeScope?.count:mp79ScopeFor(h)?.count),pose:window.anatomyPoseWork()});
function lockFeet(){const previous=ikProbe,previousScope=mp78FootScope;ikProbe=true;mp78FootScope=mp78FootScopeEnabled?mp78PelvisProbeScope:null;mp78PelvisStats.solves++;const before=mp22PoseStats.probes;try{for(const f of footLocks){if(!f.target)continue;for(let n=0;n<10;n++){applyPose();const p=f.h.a.now.slice(),e=sub(f.target,p);if(Math.hypot(...e)<1)break;const J=f.m.map(m=>{const old=m.value;m.value=Math.min(m.hi,old+1);if(m.value===old)m.value=Math.max(m.lo,old-1);const d=m.value-old;if(!d&&mp79FastFeet&&mp78FootScopeEnabled){mp79Stats.zeroDeltaProbes++;return [0,0,0];}applyPose();const q=f.h.a.now.slice();m.value=old;return d?sub(q,p).map(v=>v/d):[0,0,0]});const A=ikSolve3(J,e),previousAngles=f.m.map(m=>m.value);f.m.forEach((m,i)=>{const d=J[i].reduce((v,x,k)=>v+x*A[k][3],0);m.value=Math.max(m.lo,Math.min(m.hi,m.value+Math.max(-10,Math.min(10,d))));});if(mp79FastFeet&&mp78FootScopeEnabled&&f.m.every((m,i)=>Object.is(m.value,previousAngles[i]))){mp79Stats.stagnantIterations++;break;}}}applyPose();}finally{mp78PelvisStats.probes+=mp22PoseStats.probes-before;mp78FootScope=previousScope;ikProbe=previous;}}
window.anatomyPelvisIK=()=>({enabled:mp78FootScopeEnabled,scopeAnchors:mp78PelvisProbeScope?.count??0,totalAnchors:anchors.reduce((n,g)=>n+g.length,0),...mp78PelvisStats,shift:pelvisShift.slice(),feet:footLocks.map(f=>({position:f.h.a.now.slice(),target:f.target?.slice()??null,errorMm:f.target?Math.hypot(...sub(f.target,f.h.a.now)):null}))});
// Opt-in browser A/B audit on the actual skeletal model, never enabled by default.
if(rigidParams.get('pelvisProbeAudit')==='1')window.anatomyPelvisProbeAudit=()=>{
 const enabled=mp78FootScopeEnabled,shift=pelvisShift.slice(),angles=footLocks.map(f=>f.m.map(m=>m.value)),rotation=pelvis.m[2].value;
 const restore=()=>{pelvisShift=shift.slice();pelvis.m[2].value=rotation;footLocks.forEach((f,i)=>f.m.forEach((m,j)=>m.value=angles[i][j]));applyPose();};
 const snapshot=()=>({shift:pelvisShift.slice(),angles:footLocks.map(f=>f.m.map(m=>m.value)),rotation:pelvis.m[2].value,feet:footLocks.map(f=>f.h.a.now.slice())});
 const results=[];
 try{for(const trial of [{x:0,y:8},{x:7,y:5},{x:-9,y:12},{rotation:8}]){
  const pair=[];for(const scoped of [false,true]){restore();mp78FootScopeEnabled=scoped;const before={...mp78PelvisStats},start=performance.now();
   if(trial.rotation){const m=pelvis.m[2],old=m.value;m.value=old+trial.rotation;constrainPelvisRotation(m,old);}else{const p=projectIK(pelvisHandle.a.now);movePelvis({h:pelvisHandle,x:p[0]+trial.x,y:p[1]+trial.y});}
   applyPose();pair.push({state:snapshot(),probes:mp78PelvisStats.probes-before.probes,scopedProbes:mp78PelvisStats.scopedProbes-before.scopedProbes,resetAnchors:mp78PelvisStats.resetAnchors-before.resetAnchors,transformedAnchors:mp78PelvisStats.transformedAnchors-before.transformedAnchors,elapsedMs:performance.now()-start});
  }results.push({trial,reference:pair[0],scoped:pair[1]});
 }return results;}finally{mp78FootScopeEnabled=enabled;restore();}
};
// A/B audit each non-pelvis IK handle with exact accepted angles and all registered handle positions.
if(rigidParams.get('pelvisProbeAudit')==='1')window.anatomyAllIKProbeAudit=()=>{
 const enabled=mp79ScopedIK,angles=joints.map(j=>j.m.map(m=>m.value)),targets=footLocks.map(f=>f.target?.slice()??null),results=[];
 const restore=()=>{joints.forEach((j,i)=>{for(const k of i===0||i===6?[1,0,2]:j.m.map((_,k)=>k))j.m[k].value=angles[i][k];});footLocks.forEach((f,i)=>f.target=targets[i]?.slice()??null);applyPose();};
 const state=()=>({angles:joints.map(j=>j.m.map(m=>m.value)),handles:ikHandles.map(h=>h.a.now.slice()),feet:footLocks.map(f=>f.target?.slice()??null)});
 try{for(const [index,h] of ikHandles.entries()){if(h===pelvisHandle||h===jawHandle||h.distal||h.shoulder!==undefined)continue;for(const [dx,dy] of [[7,5],[-11,13]]){const pair=[];for(const scoped of [false,true]){restore();mp79ScopedIK=scoped;const p=projectIK(h.a.now),before=mp22PoseStats.probes,started=performance.now();solveIK({h,x:p[0]+dx,y:p[1]+dy});pair.push({state:state(),probes:mp22PoseStats.probes-before,elapsedMs:performance.now()-started});}results.push({index,dx,dy,reference:pair[0],scoped:pair[1]});}}return results;}finally{mp79ScopedIK=enabled;restore();}
};
// MP87: audit actual engine poses, including every registered anchor and foot target.
if(rigidParams.get('pelvisProbeAudit')==='1')window.anatomyIKNoopAudit=()=>{
 const enabled=mp87Enabled,angles=joints.map(j=>j.m.map(m=>m.value)),targets=footLocks.map(f=>f.target?.slice()??null),results=[];
 const restore=()=>{joints.forEach((j,i)=>{for(const k of i===0||i===6?[1,0,2]:j.m.map((_,k)=>k))j.m[k].value=angles[i][k];});footLocks.forEach((f,i)=>f.target=targets[i]?.slice()??null);applyPose();};
 const state=()=>JSON.stringify({angles:joints.map(j=>j.m.map(m=>m.value)),anchors:anchors.map(g=>g.map(a=>a.now.slice())),feet:footLocks.map(f=>f.target?.slice()??null)});
 try{for(const index of [0,1,2,10])for(const [dx,dy] of [[0,0],[.5,.5],[7,5],[-11,13]]){
   const h=ikHandles[index],pair=[];for(const enabled of (results.length%2?[true,false]:[false,true])){restore();mp87Enabled=enabled;const p=projectIK(h.a.now),commits=mp22PoseStats.commits,probes=mp22PoseStats.probes,skips=mp87Stats.skippedCommits,start=performance.now();solveIK({h,x:p[0]+dx,y:p[1]+dy,mp87Clean:true});const elapsedMs=performance.now()-start;pair[Number(enabled)]={elapsedMs,state:state(),commits:mp22PoseStats.commits-commits,probes:mp22PoseStats.probes-probes,skipped:mp87Stats.skippedCommits-skips};}
   const [reference,optimized]=pair,equal=reference.state===optimized.state;delete reference.state;delete optimized.state;results.push({index,dx,dy,equal,reference,optimized});
 }return results;}finally{mp87Enabled=enabled;restore();}
};
// MP87.2 continuous actual-model A/B, plus stale input/probe and dirty queue fallbacks.
if(rigidParams.get('pelvisProbeAudit')==='1')window.anatomyIKInitialProjectionAudit=()=>{
 const enabled=mp872Enabled,noop=mp87Enabled,angles=joints.map(j=>j.m.map(m=>m.value)),feet=footLocks.map(f=>f.target?.slice()??null),results=[];
 const restore=()=>{joints.forEach((j,i)=>{for(const k of i===0||i===6?[1,0,2]:j.m.map((_,k)=>k))j.m[k].value=angles[i][k];});footLocks.forEach((f,i)=>f.target=feet[i]?.slice()??null);applyPose();};
 const state=()=>JSON.stringify({angles:joints.map(j=>j.m.map(m=>m.value)),anchors:anchors.map(g=>g.map(a=>a.now.slice())),feet:footLocks.map(f=>f.target?.slice()??null)});
 try{mp87Enabled=false;for(const index of [0,1,2,10]){
   const h=ikHandles[index],pair=[];
   for(const fast of (index%2?[true,false]:[false,true])){
    restore();mp872Enabled=fast;const base=projectIK(h.a.now),steps=[];
    for(const [dx,dy] of [[7,5],[14,10],[21,15],[28,20],[-11,13],[-22,26],[0,0],[7,5]]){
     const probes=mp22PoseStats.probes,commits=mp22PoseStats.commits,reuses=mp872Stats.initialReuses,start=performance.now();
     solveIK({h,x:base[0]+dx,y:base[1]+dy,mp87Clean:true});
     const elapsedMs=performance.now()-start;
     steps.push({state:state(),elapsedMs,probes:mp22PoseStats.probes-probes,commits:mp22PoseStats.commits-commits,reuses:mp872Stats.initialReuses-reuses});
    }pair[Number(fast)]=steps;
   }
   for(let i=0;i<8;i++){const reference=pair[0][i],optimized=pair[1][i],equal=reference.state===optimized.state;delete reference.state;delete optimized.state;results.push({kind:'continuous',index,step:i,equal,reference,optimized});}
 }
 for(const kind of ['dirty-input','probe-invalidated','unclean-queue']){
  const h=ikHandles[10],pair=[];
  for(const fast of [false,true]){restore();mp872Enabled=fast;const p=projectIK(h.a.now);
   if(kind==='dirty-input')thorax.m[0].value=thorax.m[0].value===thorax.m[0].hi?thorax.m[0].value-1:thorax.m[0].value+1;
   if(kind==='probe-invalidated'){const old=ikProbe,scope=mp78FootScope;try{ikProbe=true;mp78FootScope=mp79ScopeFor(h);applyPose();}finally{ikProbe=old;mp78FootScope=scope;}}
   const probes=mp22PoseStats.probes,commits=mp22PoseStats.commits,reuses=mp872Stats.initialReuses,start=performance.now();
   solveIK({h,x:p[0]+7,y:p[1]+5,mp87Clean:kind!=='unclean-queue'});
   const elapsedMs=performance.now()-start;
   pair.push({state:state(),elapsedMs,probes:mp22PoseStats.probes-probes,commits:mp22PoseStats.commits-commits,reuses:mp872Stats.initialReuses-reuses});
  }const [reference,optimized]=pair,equal=reference.state===optimized.state;delete reference.state;delete optimized.state;results.push({kind,equal,reference,optimized});
 }return results;}finally{mp872Enabled=enabled;mp87Enabled=noop;restore();}
};
function constrainPelvisRotation(m,old){const requested=m.value,angles=footLocks.map(f=>f.m.map(a=>a.value));for(let trial=0;trial<5;trial++){m.value=old+(requested-old)*2**(-trial);footLocks.forEach((f,i)=>f.m.forEach((a,j)=>a.value=angles[i][j]));lockFeet();if(footLocks.every(f=>!f.target||Math.hypot(...sub(f.target,f.h.a.now))<5))return;}m.value=old;footLocks.forEach((f,i)=>f.m.forEach((a,j)=>a.value=angles[i][j]));}
function movePelvis(t){const view=ikView(),p=projectIK(t.h.a.now,view),base=t.h.a.now.slice(),cols=[0,1,2].map(i=>{const q=base.slice();q[i]+=1;const v=projectIK(q,view);return [v[0]-p[0],v[1]-p[1]]});const ex=t.x-p[0],ey=t.y-p[1],den=cols.reduce((v,c)=>v+c[0]*c[0],0)||1;const old=pelvisShift.slice(),angles=footLocks.map(f=>f.m.map(m=>m.value));for(let trial=0;trial<5;trial++){const gain=2**(-trial);pelvisShift=old.map((v,i)=>v+gain*Math.max(-80,Math.min(80,(cols[i][0]*ex+cols[i][1]*ey)/den)));footLocks.forEach((f,i)=>f.m.forEach((m,j)=>m.value=angles[i][j]));lockFeet();if(footLocks.every(f=>!f.target||Math.hypot(...sub(f.target,f.h.a.now))<5))return;}pelvisShift=old;footLocks.forEach((f,i)=>f.m.forEach((m,j)=>m.value=angles[i][j]));}

// Read layout and trigonometry once per synchronous IK operation.
function ikView(){const w=c.clientWidth,h=c.clientHeight,f=statureFactor(),s=fitViewScale(w,h,f);return {w,h,s,f,ca:Math.cos(a),sa:Math.sin(a),cp:Math.cos(pitch),sp:Math.sin(pitch),cr:Math.cos(roll),sr:Math.sin(roll),mag,panX,panY};}
function projectIK(p,v=ikView()){const {w,h,s,f,ca,sa,cp,sp,cr,sr,mag,panX,panY}=v;const x=p[0]*ca+(p[1]+100)*sa,z=-p[0]*sa+(p[1]+100)*ca,y=(p[2]-782.895)*cp-z*sp;const qx=x*cr-y*sr,qy=x*sr+y*cr;return [w/2+qx*f*s*mag+panX,h/2-(-.88+(qy+853.375)*f*2*s/h)*mag*h/2+panY]}
function ikControlLayout(view){
  const entries=ikHandles.map(h=>({h,anchor:projectIK(h.a.now,view)}));
  const placed=entries.filter(q=>!q.h.distal&&q.h.shoulder===undefined).map(q=>q.anchor);
  const rect=c.getBoundingClientRect();
  // Reserve the larger halo, touch margin and twist marker within the viewport.
  const margin=ikDistalTouchHalfSize+2;
  const bounds=[Math.max(margin,margin-rect.left),Math.max(margin,margin-rect.top),Math.min(view.w-margin,document.documentElement.clientWidth-rect.left-margin),Math.min(view.h-margin,document.documentElement.clientHeight-rect.top-margin)];
  const clamp=(v,lo,hi)=>hi<lo?(hi+lo)/2:Math.max(lo,Math.min(hi,v));
  const inside=(x,y)=>[clamp(x,bounds[0],bounds[2]),clamp(y,bounds[1],bounds[3])];
  // Verify actual DOM hit targets, not merely projected canvas coordinates.
  const accessible=p=>document.elementFromPoint(rect.left+p[0],rect.top+p[1])===c;
  // Lay out legacy controls first so shoulder points cannot displace their hit targets.
  for(const q of entries)q.xy=q.anchor;
  for(const q of [...entries.filter(q=>q.h.distal),...entries.filter(q=>q.h.shoulder!==undefined)]){
    const [x,y]=q.anchor;
    if(x<-15||x>view.w+15||y<-15||y>view.h+15)continue;
    const score=p=>Math.min(...placed.map(a=>Math.hypot(p[0]-a[0],p[1]-a[1])));
    let best=inside(x,y),bestScore=accessible(best)?score(best):-Infinity;
    // Prefer the true projected anchor; otherwise search the nearest free position.
    if(bestScore<ikDistalSpacing){
      const offset=q.h.side==='left'?0:Math.PI;
      search:for(const r of [12,24,36,48,60,72,96]){
        for(let i=0;i<16;i++){
          const theta=offset+(i%2===0?i/2:-(i+1)/2)*Math.PI/8;
          const p=inside(x+r*Math.cos(theta),y+r*Math.sin(theta));
          const v=score(p);
          if(v<=bestScore||!accessible(p))continue;
          best=p;bestScore=v;
          if(v>=ikDistalSpacing)break search;
        }
      }
    }
    q.xy=best;placed.push(best);
  }
  return entries;
}
// MP86: feedback repaints only the 2D overlay, never the costly WebGL scene.
let mp86Feedback=null,mp86FadeFrame=0;
function mp86FeedbackMode(d){return d.h.distal?(d.distalGesture==='rotate'||(!d.distalGesture&&d.twist)?'rotate':'move'):d.twist?'rotate':'move';}
function mp86PaintFeedback(){if(!zoomMode||document.hidden||mp70Blocked())return;const d=Math.min(devicePixelRatio||1,2);ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,c.clientWidth,c.clientHeight);drawIK();}
function mp86SetFeedback(d){if(mp86FadeFrame)cancelAnimationFrame(mp86FadeFrame);mp86FadeFrame=0;mp86Feedback={h:d.h,mode:mp86FeedbackMode(d),until:0};mp86PaintFeedback();}
function mp86ReleaseFeedback(fade){
 if(mp86FadeFrame)cancelAnimationFrame(mp86FadeFrame);mp86FadeFrame=0;
 if(!fade||!mp86Feedback||!zoomMode||document.hidden){mp86Feedback=null;mp86PaintFeedback();return;}
 mp86Feedback.until=performance.now()+120;
 const tick=()=>{mp86FadeFrame=0;if(!mp86Feedback)return;if(!zoomMode||document.hidden||performance.now()>=mp86Feedback.until){mp86Feedback=null;mp86PaintFeedback();return;}mp86PaintFeedback();mp86FadeFrame=requestAnimationFrame(tick);};
 mp86FadeFrame=requestAnimationFrame(tick);
}
window.anatomyIKFeedback=()=>({active:!!ikDrag,mode:mp86Feedback?.mode??null,handle:mp86Feedback?ikHandles.indexOf(mp86Feedback.h):null,shoulder:mp86Feedback?.h.shoulder??null});
window.anatomyShoulderIK=()=>ikHandles.filter(h=>h.shoulder!==undefined).map(h=>({side:h.side,joint:h.shoulder,angles:h.m.map(m=>m.value),position:h.a.now.slice(),radius:h.r}));
document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelIKDrag();mp86ReleaseFeedback(false);}});
function drawIK(){
  const view=ikView(),detailColor=`rgba(105,217,239,${Math.min(1,ringOpacity/60)})`;
  for(const {h,xy:[x,y],anchor:[ax,ay]} of ikControlLayout(view)){
    if((h.distal||h.shoulder!==undefined)&&Math.hypot(x-ax,y-ay)>2){
      ctx.beginPath();ctx.moveTo(ax,ay);ctx.lineTo(x,y);ctx.lineWidth=1;ctx.strokeStyle=detailColor;ctx.stroke();
    }
    const feedback=mp86Feedback?.h===h?mp86Feedback:null;
    const alpha=feedback?(feedback.until?Math.max(0,Math.min(1,(feedback.until-performance.now())/120)):1):0;
    const rgb=feedback?.mode==='rotate'?'255,211,56':'75,190,255';
    const activeDetail=alpha>0?`rgba(${rgb},${Math.min(1,ringOpacity/60)+(1-Math.min(1,ringOpacity/60))*alpha})`:detailColor;
    ctx.beginPath();
    ctx.arc(x,y,h.r,0,Math.PI*2);
    if(h===jawHandle||h.point){
      ctx.fillStyle=activeDetail;
      ctx.fill();
      continue;
    }
    ctx.lineWidth=7;
    ctx.strokeStyle=alpha>0?`rgba(${rgb},${Math.max(ringOpacity/100,.42*alpha)})`:`rgba(75,190,255,${ringOpacity/100})`;
    ctx.stroke();
    ctx.lineWidth=1;
    ctx.strokeStyle=activeDetail;
    ctx.stroke();
    if(h.twist){ctx.beginPath();ctx.arc(x,y,h.r+5,-1.1,-.3);ctx.stroke();}
    ctx.beginPath();ctx.moveTo(x-3,y);ctx.lineTo(x+3,y);ctx.moveTo(x,y-3);ctx.lineTo(x,y+3);ctx.stroke();
  }
}
function startIK(e){
  const rect=c.getBoundingClientRect(),x=e.clientX-rect.left,y=e.clientY-rect.top,view=ikView();
  let best=null,dist=Infinity,score=Infinity,bestXY=null;
  for(const {h,xy:[cx,cy]} of ikControlLayout(view)){
    const dx=x-cx,dy=y-cy,d=Math.hypot(dx,dy);
    const touchHalfSize=h.distal?ikDistalTouchHalfSize:ikTouchHalfSize;
    const inTouchSquare=e.pointerType==='touch'&&Math.max(Math.abs(dx),Math.abs(dy))<=touchHalfSize;
    if(d<=h.r+9||inTouchSquare){
      // A visible distal rim is selectable even inside the large wrist/ankle touch disk.
      // Preserve priority for exact centers, including hinge points and chin.
      const candidate=d<=7?d-100:h.shoulder!==undefined?d+100:h.distal&&Math.abs(d-h.r)<=8?Math.abs(d-h.r)-20:d;
      if(candidate<score){best=h;dist=d;score=candidate;bestXY=[cx,cy];}
    }
  }
  if(!best)return false;
  stopPoseLoop(true);
  stopCamera();
  const [cx,cy]=bestXY;
  ikDrag={
    id:e.pointerId,type:e.pointerType,h:best,x:e.clientX,y:e.clientY,
    dx:cx-x,dy:cy-y,twist:!!best.twist&&dist>=best.r-7,cx,cy,angle:Math.atan2(y-cy,x-cx)
  };
  if(best.distal){
    ikDrag.distalGesture=dist<best.r*.55?'curl':null;
    ikDrag.startRadius=dist;ikDrag.startAngle=ikDrag.angle;ikDrag.angleValid=dist>=best.r*.4;
    ikDrag.startY=e.clientY;
    ikDrag.startCurl=best.hand?Math.max(best.digits[0].fist.value,...best.digits.map(g=>g.m.value))/90:best.digits.reduce((sum,g)=>sum+g.m.value,0)/(45*best.digits.length);
  }
  if(best===jawHandle){
    // Give the full opening range at least 44 CSS px of vertical travel at fit zoom.
    ikDrag.degreesPerPixel=(jawOpening.hi-jawOpening.lo)/Math.max(2*ikTouchHalfSize,44*view.f*view.s*view.mag);
  }
  if(best.shoulder!==undefined){
    ikDrag.startX=e.clientX;ikDrag.startY=e.clientY;ikDrag.startShoulder=best.m.map(m=>m.value);
    const other=ikHandles.find(h=>h.shoulder!==undefined&&h!==best),otherX=other?projectIK(other.a.now,view)[0]:cx;
    ikDrag.shoulderSide=Math.sign(cx-otherX)||(best.side==='left'?1:-1);
  }
  c.setPointerCapture(e.pointerId);
  mp86SetFeedback(ikDrag);
  return true;
}
function queueIK(e){
  const d=ikDrag,deltaY=e.clientY-d.y;
  if(e.clientX===d.x&&!deltaY)return;
  d.x=e.clientX;d.y=e.clientY;
  if(d.h.shoulder!==undefined){
    const [flex,abduction]=d.h.m;
    abduction.value=d.startShoulder[1]-(d.y-d.startY)*.8;
    flex.value=d.startShoulder[0]+(d.x-d.startX)*d.shoulderSide*.8;
    syncJoint(false);schedulePose(false);return;
  }
  if(d.h.distal){
    const rect=c.getBoundingClientRect(),x=d.x-rect.left-d.cx,y=d.y-rect.top-d.cy;
    const radius=Math.hypot(x,y),angle=Math.atan2(y,x);
    const da=Math.atan2(Math.sin(angle-d.startAngle),Math.cos(angle-d.startAngle));
    const dr=radius-d.startRadius;
    const radial=x*Math.cos(d.startAngle)+y*Math.sin(d.startAngle)-d.startRadius;
    if(!d.distalGesture){
      const arc=Math.abs(da)*Math.max(d.startRadius,8);
      if(Math.max(arc,Math.abs(dr))<3)return;
      d.distalGesture=radial<0&&radius<d.startRadius*.55?'radial':arc>Math.abs(dr)?'rotate':'radial';
      mp86SetFeedback(d);
    }
    if(d.distalGesture==='rotate'){
      // atan2 is unstable around the center; reacquire angle without a discontinuity.
      if(radius<d.h.r*.4){d.angleValid=false;return;}
      if(!d.angleValid){d.angle=angle;d.angleValid=true;return;}
      const delta=Math.atan2(Math.sin(angle-d.angle),Math.cos(angle-d.angle));
      d.angle=angle;d.h.twist.value+=delta*180/Math.PI;
    }else{
      const radialGesture=d.distalGesture==='radial';
      // Full flexion is reachable from the rim to the center; beyond the center
      // the signed radial coordinate keeps the direction continuous.
      const amount=radialGesture?-radial/Math.max(8,d.startRadius):(d.y-d.startY)/44;
      const curl=Math.max(d.h.hand?0:-30/45,Math.min(1,d.startCurl+amount));
      for(const g of d.h.digits)g.m.value=curl*(d.h.hand?90:45);
      if(d.h.hand){
        d.h.digits[0].fist.value=curl*90;
        for(const g of d.h.digits)if(g.opp)g.opp.value=curl*g.opp.hi*.65;
      }
    }
    syncJoint(false);schedulePose(false);return;
  }
  if(d.h===jawHandle){
    if(!deltaY)return;
    const angle=(ikTarget?.h===jawHandle?ikTarget.angle:jawOpening.value)+deltaY*d.degreesPerPixel;
    ikTarget={h:d.h,angle:boundedAngle(angle,jawOpening.lo,jawOpening.hi)};
  }else{
    const rect=c.getBoundingClientRect(),x=d.x-rect.left,y=d.y-rect.top;
    if(d.twist){
      const angle=Math.atan2(y-d.cy,x-d.cx),delta=Math.atan2(Math.sin(angle-d.angle),Math.cos(angle-d.angle));
      d.angle=angle;
      const m=d.h.twist;
      if(d.h===pelvisHandle){
        const desired=ikTarget?.h===pelvisHandle&&Number.isFinite(ikTarget.twistAngle)?ikTarget.twistAngle:m.value;
        ikTarget={h:d.h,twistAngle:Math.max(m.lo,Math.min(m.hi,desired+delta*180/Math.PI))};
      }else{
        m.value=Math.max(m.lo,Math.min(m.hi,m.value+delta*180/Math.PI));
        syncJoint(false);schedulePose(footLocks.some(f=>f.h===d.h));return;
      }
    }else ikTarget={h:d.h,x:x+d.dx,y:y+d.dy};
  }
  mp81IKFrames.requests++;
  if(ikQueued){mp81IKFrames.coalesced++;return;}
  ikQueued=true;
  if(mp81UnifiedIK)render();
  else requestAnimationFrame(mp81FlushIK);
}
function mp81FlushIK(){
  ikQueued=false;
  const target=ikTarget;
  ikTarget=null;
  if(!target||!zoomMode)return false;
  const previous=mp43Flushing;
  if(mp81UnifiedIK)mp43Flushing=true;
  try{solveIK({...target,mp87Clean:mp81UnifiedIK&&!mp26cTwistPending&&!mp43Queued&&!m37Frame&&m37Target===m37Phase&&!poseLoop});mp81IKFrames.flushes++;return true;}
  finally{mp43Flushing=previous;}
}
function solveIK(t){const stamp=mp28Work.start(),benchmark=mp58Frame.recording()?performance.now():null,previousScope=mp78FootScope,before=mp22PoseStats.probes;try{
 if(t.h===jawHandle){if(jawOpening.value!==t.angle){jawOpening.value=t.angle;syncJoint(false);applyPose();}return;}
 if(t.h===pelvisHandle&&Number.isFinite(t.twistAngle)){
  const m=pelvis.m[2],old=m.value,angles=footLocks.map(f=>f.m.map(a=>a.value)),positions=footLocks.map(f=>f.h.a.now.slice());
  m.value=t.twistAngle;
  if(Object.is(m.value,old))return;
  constrainPelvisRotation(m,old);
  if(mp78FootScopeEnabled&&Object.is(m.value,old)&&footLocks.every((f,i)=>f.m.every((a,j)=>Object.is(a.value,angles[i][j])))){footLocks.forEach((f,i)=>positions[i].forEach((v,j)=>f.h.a.now[j]=v));mp79Stats.skippedCommits++;return;}
  syncJoint(false);applyPose();return;
 }
 if(t.h===pelvisHandle&&mp79FastFeet&&mp78FootScopeEnabled){
  const shift=pelvisShift.slice(),angles=footLocks.map(f=>f.m.map(m=>m.value)),positions=footLocks.map(f=>f.h.a.now.slice());
  movePelvis(t);
  if(pelvisShift.every((v,i)=>Object.is(v,shift[i]))&&footLocks.every((f,i)=>f.m.every((m,j)=>Object.is(m.value,angles[i][j])))){footLocks.forEach((f,i)=>positions[i].forEach((v,j)=>f.h.a.now[j]=v));mp79Stats.skippedCommits++;return;}
  syncJoint(false);applyPose();return;
 }
 if(t.h!==pelvisHandle&&mp79ScopedIK){mp78FootScope=mp79ScopeFor(t.h);mp79Stats.solves++;}
 // Pass browser-only policy explicitly; the pure IK solver remains independently testable.
 const scope=mp78FootScope,clean=t.mp87Clean&&!ikProbe&&scope?.count===1&&scope.groups.length===1&&scope.groups[0].length===1&&scope.groups[0][0]===t.h.a;
 const fresh=mp872Enabled&&clean&&mp872Fresh();
 if(mp872Enabled&&!fresh)mp872Stats.fallbacks++;
 // A stale pose must receive a full commit even if the trial angles are unchanged.
 const mp87Context=mp87Enabled&&clean&&(!mp872Enabled||fresh)?mp87Stats:null;
 return mp28SolveIK(t,mp87Context,fresh?mp872Stats:null);
 }finally{if(t.h!==pelvisHandle&&t.h!==jawHandle&&mp79ScopedIK)mp79Stats.probes+=mp22PoseStats.probes-before;mp78FootScope=previousScope;mp28Work.finish('ikSolve',stamp);if(benchmark!==null)mp58Frame.work('ikSolve',performance.now()-benchmark);}}// MP77: accepted trial projection is exact for the next iteration's initial pose.
// Do not carry projections across calls, changed targets, or rejected trials.
function mp77IkPlan(ms,shoulders){
 const groups=shoulders.filter(g=>g.some(m=>ms.includes(m))),trialModes=[...new Set([...groups.flat(),...ms])],order=[];
 for(const g of groups)for(const k of [1,0,2])order.push(trialModes.indexOf(g[k]));
 for(let i=0;i<trialModes.length;i++)if(!order.includes(i))order.push(i);
 const probes=ms.map(m=>{const group=groups.find(g=>g.includes(m));return {m,group:group||[m],order:group?[1,0,2]:[0]};});
 return {trialModes,order,probes,indices:trialModes.map(m=>ms.indexOf(m))};
}
function mp77ProjectionReuse(){
 let projection=null;
 return {base(compute){const reused=projection!==null;const value=reused?projection:compute();projection=null;return {value,reused};},accept(value){projection=value;},clear(){projection=null;}};
}

const mp77Plans=new WeakMap(),mp77Reuse=rigidParams.get('ikProjectionReuse')!=='0',mp77Stats={planHits:0,planBuilds:0,baseProbesSaved:0};window.anatomyIkReuse=()=>({enabled:mp77Reuse,...mp77Stats});
// MP76: accept only finite, improving IK steps; restore coupled coordinates before every trial.
function mp76TryStep(modes,restoreOrder,deltas,errorBefore,evaluate,maxTrials=3){
 const before=modes.map(m=>m.value);
 const restore=()=>{for(const i of restoreOrder)modes[i].value=before[i];};
 if(!Number.isFinite(errorBefore)||errorBefore<=0||deltas.length!==modes.length||!deltas.every(Number.isFinite))return {accepted:false,trials:0,error:errorBefore};
 let accepted=false,trials=0,error=errorBefore;
 try{
  for(let trial=0;trial<maxTrials;trial++){
   restore();const gain=2**(-trial);
   for(const i of restoreOrder)modes[i].value=before[i]+gain*deltas[i];
   if(modes.every((m,i)=>Object.is(m.value,before[i])))continue;
   trials++;const next=evaluate();
   if(Number.isFinite(next)&&next+1e-6<errorBefore){accepted=true;error=next;break;}
  }
  return {accepted,trials,error};
 }finally{if(!accepted)restore();}
}

const mp76IkStats={accepted:0,rejected:0,trials:0};window.anatomyIkStepStats=()=>({...mp76IkStats});
// MP75: reversible finite-difference probes of coupled joint coordinates.
function mp75Probe(m,group,restoreOrder,evaluate){
 const before=group.map(q=>q.value),index=group.indexOf(m);if(index<0)throw Error('Missing probe mode');
 const old=before[index],step=old+1<=m.hi?1:-1;
 try{
  m.value=old+step;const delta=m.value-old;
  if(!delta)return null;
  return {delta,value:evaluate()};
 }finally{for(const i of restoreOrder)group[i].value=before[i];}
}
function mp75ModeAudit(joints){
 const snapshot=joints.map(j=>j.m.map(m=>m.value)),issues=[];let modes=0,checks=0;
 const order=j=>j===0||j===6?[1,0,2]:joints[j].m.map((_,i)=>i);
 const restore=()=>joints.forEach((j,i)=>{for(const k of order(i))j.m[k].value=snapshot[i][k];});
 const check=(ok,j,m,test)=>{checks++;if(!ok)issues.push({joint:j,mode:m,test});};
 try{
  for(let j=0;j<joints.length;j++)for(let k=0;k<joints[j].m.length;k++){
   restore();const m=joints[j].m[k];modes++;
   check(Number.isFinite(m.lo)&&Number.isFinite(m.hi)&&m.lo<=m.hi,j,k,'finite bounds');
   check(Array.isArray(m.axis)&&m.axis.length===3&&m.axis.every(Number.isFinite)&&Math.abs(Math.hypot(...m.axis)-1)<1e-6,j,k,'unit axis');
   const lo=m.lo,hi=m.hi;
   m.value=lo-1000;check(m.value===lo,j,k,'lower clamp');
   m.value=hi+1000;check(m.value===hi,j,k,'upper clamp');
   m.value=NaN;check(Number.isFinite(m.value)&&m.value>=m.lo&&m.value<=m.hi,j,k,'nonfinite input');
  }
  for(const j of [0,6]){
   const [f,a]=joints[j].m;
   a.value=0;f.value=f.hi;
   for(const angle of [0,45,90,135,180]){a.value=angle;check(a.value===angle&&f.value<=f.hi,j,1,'coupled limit');}
   a.value=89.5;f.value=f.hi;const before=[f.value,a.value];
   mp75Probe(a,[f,a],[1,0],()=>[f.value,a.value]);
   check(f.value===before[0]&&a.value===before[1],j,1,'coupled probe restoration');
  }
 }finally{restore();}
 check(joints.every((j,i)=>j.m.every((m,k)=>Object.is(m.value,snapshot[i][k]))),-1,-1,'complete snapshot restored');
 return {joints:joints.length,modes,checks,issues,scope:'Configured scalar constraints and reversible probes only; not anatomical range or collision validation.'};
}

function mp28SolveIK(t){const mp87Run=arguments[1]??null,mp872Run=arguments[2]??null;if(t.h===pelvisHandle){movePelvis(t);syncJoint(false);applyPose();return;}const ms=t.h.m,view=ikView();let plan=mp77Reuse?mp77Plans.get(t.h):null;if(plan&&plan.ms.length===ms.length&&plan.ms.every((m,i)=>m===ms[i]))mp77Stats.planHits++;else{plan={...mp77IkPlan(ms,[joints[0].m,joints[6].m]),ms:ms.slice()};mp77Stats.planBuilds++;if(mp77Reuse)mp77Plans.set(t.h,plan);}const {trialModes,order,probes,indices}=plan,reuse=mp77ProjectionReuse(),previousProbe=ikProbe;const mp87Eligible=!!mp87Run&&!previousProbe;const mp87Before=mp87Eligible?trialModes.map(m=>m.value):null,mp87Anchor=mp87Eligible?t.h.a.now.slice():null;let mp87Finished=false;if(mp87Eligible)mp87Run.eligible++;ikProbe=true;try{for(let n=0;n<4;n++){const base=n===0&&mp872Run?(mp872Run.initialReuses++,{value:projectIK(t.h.a.now,view),reused:false}):reuse.base(()=>{applyPose();return projectIK(t.h.a.now,view);});if(base.reused)mp77Stats.baseProbesSaved++;const p=base.value,ex=t.x-p[0],ey=t.y-p[1];if(Math.hypot(ex,ey)<1.5)break;const J=probes.map(({m,group,order})=>{const probe=mp75Probe(m,group,order,()=>{applyPose();return projectIK(t.h.a.now,view);});return probe?[(probe.value[0]-p[0])/probe.delta,(probe.value[1]-p[1])/probe.delta]:[0,0];});const [u,v]=ikSolve2(J,ex,ey),deltas=indices.map(i=>i<0?0:Math.max(-12,Math.min(12,J[i][0]*u+J[i][1]*v)));let acceptedProjection=null;const q=mp76TryStep(trialModes,order,deltas,Math.hypot(ex,ey),()=>{applyPose();acceptedProjection=projectIK(t.h.a.now,view);return Math.hypot(t.x-acceptedProjection[0],t.y-acceptedProjection[1]);});mp76IkStats.trials+=q.trials;if(q.accepted){mp76IkStats.accepted++;if(mp77Reuse)reuse.accept(acceptedProjection);}else{mp76IkStats.rejected++;break;}}mp87Finished=true;}finally{ikProbe=previousProbe;const skip=mp87Eligible&&mp87Finished&&trialModes.every((m,i)=>Object.is(m.value,mp87Before[i]));if(skip){mp87Anchor.forEach((v,i)=>t.h.a.now[i]=v);mp87Run.skippedCommits++;}else{if(mp87Eligible)mp87Run.changedCommits++;syncJoint(false);applyPose();}for(const f of footLocks)if(f.h===t.h||f.m.some(m=>ms.includes(m)))f.target=f.h.a.now.slice();}}
;(()=>{
const sub=(a,b)=>a.map((x,i)=>x-b[i]),add=(a,b)=>a.map((x,i)=>x+b[i]),mul=(a,k)=>a.map(x=>x*k),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],norm=a=>Math.hypot(...a),z=[0,0,0];
function rot(v,p,a,t){const d=sub(v,p),c=Math.cos(t),s=Math.sin(t),dot=d.reduce((r,x,i)=>r+x*a[i],0);return add(p,add(add(mul(d,c),mul(cross(a,d),s)),mul(a,dot*(1-c))));}
function boneSdfLoad(field, points, pivot, axis, omega, thickness=1.5){
 let torque=0, contacts=0, maxDepth=0; const area=4e-6;
 for(const p of points){const d=sdfSample(field,...p); if(d>=thickness)continue;
 const g=p.map((_,i)=>{const a=p.slice(),b=p.slice();a[i]+=.5;b[i]-=.5;return sdfSample(field,...a)-sdfSample(field,...b)}), l=Math.hypot(...g);if(l<1e-6)continue;
 const n=g.map(x=>x/l),r=p.map((x,i)=>(x-pivot[i])*.001),v=cross(axis,r).map(x=>x*omega),vn=v.reduce((a,x,i)=>a+x*n[i],0),depth=Math.min(3,thickness-d)*.001;
 const f=Math.max(0,area*(5e5*depth/(thickness*.001)-1e4*vn));const moment=cross(r,n.map(x=>x*f));torque+=moment.reduce((a,x,i)=>a+x*axis[i],0);contacts++;maxDepth=Math.max(maxDepth,depth);}
 return {torque,contacts,maxDepth};}
function loads(k,a,activation,w=0,diagnostic=false){const side=k===0?1:-1,p=mul(joints[k].p,.001),q=mul(joints[k+1].p,.001),cp=[side*.013,-.139,1.320],ac=[side*.139,-.065,1.332],axis=[0,-side,0],tilt=Math.atan2(Math.abs(q[0]-p[0]),p[2]-q[2]);const t=a*(1-tilt/Math.PI),share=Math.max(0,t-20*Math.PI/180)*.30,e=share*.35,sc=share-e;const scap=v=>rot(rot(v,ac,axis,sc),cp,axis,e),hum=v=>scap(rot(v,p,axis,t-share)),P=hum(p);const muscles=[-.025,0,.025].map(y=>({a:scap(add(p,[-side*.035,y,.045])),b:hum(add(p,[side*.012,y*.3,-.12])),profile:{opt:Math.hypot(.047,y*.7,.165)*.88/Math.cos(.1),slack:Math.hypot(.047,y*.7,.165)*.12,maxForce:100,stiffness:y===0?900:625,pennation:.1},activation}));const bands=[{a:scap(add(p,[-side*.025,0,.015])),b:hum(add(p,[side*.015,0,-.015])),va:z,vb:z,p:{slack:.045,k:1000,toe:.005,damping:2}}];const contactA=scap(add(p,[-side*.001,0,0])),contactB=hum(add(p,[side*.0005,0,0]));const field=shoulderFields.find(f=>f.id===(k===0?92:186)),moving=shoulderFields.find(f=>f.id===(k===0?77:172)),pivot=p.map(x=>x*1000);const samples=moving.contactSamples||(moving.contactSamples=boneSdfPoints(moving,pivot));const sdf=boneSdfLoad(field,samples.map(v=>rot(v,pivot,axis,t-share)),pivot,axis,w*(1-tilt/Math.PI)*(t>20*Math.PI/180?.7:1));const contacts=[{a:contactA,b:contactB,va:z,vb:mul(cross(axis,sub(contactB,P)),w),p:{thickness:.002,area:.0001,modulus:5e5,damping:1000}}];const r=V6.jointMuscle(P,P,bands,[],muscles);const muscleTorque=r.tb.reduce((sum,v,i)=>sum+v*axis[i],0);const torque=muscleTorque+sdf.torque;const tissue=r.parts.map((v,i)=>({fiber:v.fiber,tendon:v.tendon,force:v.force,areaRatio:v.areaRatio,radiusScale:Math.sqrt(v.areaRatio),opt:muscles[i].profile.opt,slack:muscles[i].profile.slack,path:norm(sub(muscles[i].b,muscles[i].a))}));return diagnostic?{torque,muscleTorque,sdf,tissue,gap:norm(sub(contactB,contactA))}:torque;}
function step(k,s,activation,dt){const torque=loads(k,s.a,activation,s.w);let w=Math.max(-2.4,Math.min(2.4,s.w+dt*(torque-2*s.w)/.12)),a=s.a+dt*w;if(a<0||a>Math.PI){a=Math.max(0,Math.min(Math.PI,a));w=0;}return {a,w};}

const button=document.getElementById('v6move'), status=document.getElementById('v6moveStatus');
const mp38Stats={jobs:0,fallbacks:0,discarded:0,errors:0};let mp38Job=0;
window.anatomyShoulderWorker=()=>({...mp38Stats});
function localShoulder(k,old,activation){let state={a:Math.max(0,Math.min(Math.PI,old*Math.PI/180)),w:0};for(let i=0;i<100;i++)state=step(k,state,activation,.001);return state;}
function workerShoulder(k,angle,activation,id,current){return mp55Budget.run('shoulder',100,()=>workerShoulderDirect(k,angle,activation,id),current);}
function workerShoulderDirect(k,angle,activation,id){return new Promise((resolve,reject)=>{let worker=null,timer=null,done=false;const finish=(error,state)=>{if(done)return;done=true;clearTimeout(timer);worker?.terminate();if(error)reject(error);else resolve(state);};try{const fields=[k===0?92:186,k===0?77:172].map(id=>{const f=shoulderFields.find(f=>f.id===id);if(!f)throw Error('Missing shoulder SDF');return {id:f.id,o:f.o.slice(),n:f.n.slice(),step:f.step,quant:f.quant,d:f.d.slice(),contactSamples:f.contactSamples};});const job={k,activation,angle,p:joints[k].p.slice(),q:joints[k+1].p.slice(),field:fields[0],moving:fields[1]};worker=new Worker('./shoulder-physics-worker.js');worker.onmessage=({data})=>{if(data.id!==id)return;if(data.error||!Number.isFinite(data.state?.a)||!Number.isFinite(data.state?.w)){finish(Error(data.error||'Invalid worker result'));return;}finish(null,data.state);};worker.onerror=()=>finish(Error('Shoulder worker error'));worker.onmessageerror=()=>finish(Error('Shoulder worker message error'));timer=setTimeout(()=>finish(Error('Shoulder worker timeout')),15000);worker.postMessage({id,job},fields.map(f=>f.d.buffer));}catch(e){finish(e);}});}
if(button)button.addEventListener('click',async()=>{if(button.disabled)return;const id=++mp38Job;button.disabled=true;try{const k=+document.getElementById('v6side').value,m=joints[k].m[1],activation=+document.getElementById('v6a').value/100,old=m.value,revision=c20PoseRevision,fieldRevision=c20FieldRevision;const current=()=>id===mp38Job&&revision===c20PoseRevision&&fieldRevision===c20FieldRevision&&Object.is(m.value,old)&&+document.getElementById('v6side').value===k&&+document.getElementById('v6a').value/100===activation;let state;status.textContent='Расчёт…';if(typeof Worker==='function'&&c20Enabled&&new URLSearchParams(location.search).get('shoulderWorker')!=='0'){try{state=await workerShoulder(k,old,activation,id,current);mp38Stats.jobs++;}catch(e){mp38Stats.errors++;if(!current()){mp38Stats.discarded++;status.textContent='Поза или данные изменились';return;}mp38Stats.fallbacks++;state=localShoulder(k,old,activation);}}else state=localShoulder(k,old,activation);if(!current()){mp38Stats.discarded++;status.textContent='Поза или данные изменились';return;}if(!Number.isFinite(state.a))throw Error('Некорректный расчёт');m.value=Math.max(m.lo,Math.min(m.hi,state.a*180/Math.PI));v6Activation.set(k,activation);try{syncJoint(false);applyPose();}finally{v6Activation.delete(k);}status.textContent=old.toFixed(1)+'° → '+m.value.toFixed(1)+'°';}catch(e){status.textContent=e.message;}finally{button.disabled=false;}});
})();

window.anatomyDeltoidLoads=()=>{const out={};for(const m of anatomyMeshes){const id=m.name.match(/FJ(1468|1467|1513)/)?.[1];if(!id||!Number.isFinite(m.physics?.tension))continue;const j=m.name.includes("M.obj")?6:0,k=["1468","1467","1513"].indexOf(id);out[`${j}:${k}`]=Math.max(0,Math.min(30,m.physics.tension*20));}return out;};window.anatomyJointValue=(j,a)=>joints[j].m[a].value;window.anatomyJointSpec=()=>joints.map(j=>({name:j.name,p:j.p||null,m:j.m.map(m=>({axis:m.axis,lo:m.lo,hi:m.hi,value:m.value}))}));window.anatomyJointLimitAudit=()=>mp75ModeAudit(joints);
// Original periodic diagnostic poses. Values are slider coordinates, not clinical motion data.
const posePresets={
 neutral:{label:'Стойка',ms:4000,keys:[{}, {'0:1':22,'6:1':22,'1:0':12,'7:0':12}]},
 tpose:{label:'Т-поза · плечи',ms:5000,keys:[{'0:1':77,'6:1':77},{'0:1':15,'6:1':15},{'0:1':150,'6:1':150}]},
 overhead:{label:'Руки вверх · лопатки',ms:6000,keys:[{'0:1':180,'6:1':180},{'0:1':15,'6:1':15}]},
 elbow:{label:'Сгибание локтей',ms:3600,keys:[{'0:0':20,'6:0':20,'1:0':115,'7:0':115},{'0:0':20,'6:0':20,'1:0':10,'7:0':10}]},
 forearm:{label:'Вращение предплечий',ms:4000,keys:[{'0:0':15,'6:0':15,'1:0':90,'7:0':90,'1:1':60,'7:1':60},{'0:0':15,'6:0':15,'1:0':90,'7:0':90,'1:1':-60,'7:1':-60}]},
 squat:{label:'Приседание · колени',ms:5600,ground:true,keys:[{'0:0':65,'6:0':65,'3:0':65,'9:0':65,'4:0':95,'10:0':95,'5:0':-30,'11:0':-30,'14:0':12,[joints.indexOf(thorax)+':0']:8},{'0:0':15,'6:0':15,'3:0':0,'9:0':0,'4:0':0,'10:0':0}]},
 spine:{label:'Поворот корпуса',ms:5200,keys:[{'0:1':40,'6:1':40,'14:2':8,[joints.indexOf(thorax)+':2']:22,'12:2':12},{'0:1':40,'6:1':40,'14:2':-8,[joints.indexOf(thorax)+':2']:-22,'12:2':-12}]},
 neck:{label:'Движение шеи',ms:6000,keys:[{'12:2':45},{'12:0':25},{'12:2':-45},{'12:0':-22}]}
};
const poseSelect=document.getElementById('poseSelect'),posePlay=document.getElementById('posePlay'),poseStatus=document.getElementById('poseStatus');
let poseLoop=false,poseFrame=0,posePhase=0,poseLast=0,poseDraw=0,poseGround=null;
function poseSample(p,phase){const n=p.keys.length,u=((phase%1+1)%1)*n,i=Math.floor(u)%n,t=u-Math.floor(u),k=.5-.5*Math.cos(Math.PI*t),a=p.keys[i],b=p.keys[(i+1)%n],values={};for(const id of new Set([...Object.keys(a),...Object.keys(b)]))values[id]=(a[id]||0)*(1-k)+(b[id]||0)*k;return values;}
function applyDiagnosticPose(p,phase){const values=poseSample(p,phase);cancelIKDrag();pelvisShift=[0,0,0];for(let j=0;j<joints.length;j++){const order=j===0||j===6?[1,0,2]:joints[j].m.map((_,i)=>i);for(const i of order){const m=joints[j].m[i],v=values[j+':'+i]||0;if(Math.abs(m.value-v)>1e-6)m.value=v;}}if(p.ground&&poseGround&&footLocks.length){const previous=ikProbe;ikProbe=true;try{applyPose();for(let i=0;i<3;i++)pelvisShift[i]=footLocks.reduce((sum,f,k)=>sum+poseGround[k][i]-f.h.a.now[i],0)/footLocks.length;}finally{ikProbe=previous;}}syncJoint(false);applyPose();}
function poseUI(){posePlay.disabled=!posePresets[poseSelect.value];posePlay.setAttribute('aria-pressed',String(poseLoop));posePlay.setAttribute('aria-label',poseLoop?'Пауза циклического движения':'Запустить циклическое движение');poseStatus.value=poseLoop?'Цикл · повторяется':(posePresets[poseSelect.value]?'Поза · нажмите ▶ для движения':'');}
function stopPoseLoop(clear=false){if(poseFrame)cancelAnimationFrame(poseFrame);poseFrame=0;const was=poseLoop;poseLoop=false;poseLast=0;poseDraw=0;if(was)captureFeet();if(clear){poseSelect.value='';posePhase=0;}poseUI();}
function poseTick(now){poseFrame=0;if(!poseLoop)return;const p=posePresets[poseSelect.value];if(!p){stopPoseLoop();return;}if(document.hidden){poseLast=0;poseDraw=0;return;}if(poseLast)posePhase=(posePhase+Math.min(100,Math.max(0,now-poseLast))/p.ms)%1;poseLast=now;if(!poseDraw||now-poseDraw>=1000/24){poseDraw=now;applyDiagnosticPose(p,posePhase);}if(poseLoop)poseFrame=requestAnimationFrame(poseTick);}
poseSelect.onchange=()=>{stopPoseLoop();cancelBend();posePhase=0;const p=posePresets[poseSelect.value];if(p){applyDiagnosticPose(p,0);captureFeet();}poseUI();};
posePlay.onclick=()=>{if(poseLoop){stopPoseLoop();return;}if(!posePresets[poseSelect.value])return;cancelBend();cancelIKDrag();poseLoop=true;poseLast=0;poseDraw=0;poseUI();poseFrame=requestAnimationFrame(poseTick);};
document.addEventListener('visibilitychange',()=>{if(document.hidden){if(poseFrame)cancelAnimationFrame(poseFrame);poseFrame=0;poseLast=0;poseDraw=0;}else if(poseLoop&&!poseFrame)poseFrame=requestAnimationFrame(poseTick);});
document.getElementById('resetView').addEventListener('click',()=>stopPoseLoop(true),true);
bend.addEventListener('pointerdown',()=>stopPoseLoop(true),true);
bend.addEventListener('input',()=>stopPoseLoop(true),true);
document.getElementById('v6move')?.addEventListener('click',()=>stopPoseLoop(true),true);
window.anatomyPosePlayback=()=>({selected:poseSelect.value,playing:poseLoop,phase:posePhase});
window.anatomyUpdateBusy=()=>poseLoop||mp26cTwistPending||!!bendFrame||!!bendTarget||!!ikDrag||!!ikTarget||!!cameraFrame||pointers.size>0||!!growthDrag;
poseUI();

const structureSelections={bone:selectedBones,muscle:muscleSelections,cartilage:cartilageSelections,ligament:ligamentSelections,organ:organSelections,nerve:nerveSelections,vascular:new Set(),lymph:new Set()};
const structureInputs={};
function selectionKey(set){return set.size?[...set].sort().join('|'):'all';}
function updateStructureUI(){let total=0;for(const [kind,set] of Object.entries(structureSelections)){total+=set.size;const count=document.getElementById('filterCount-'+kind);if(count)count.value=set.size?String(set.size):'';for(const input of structureInputs[kind]||[])input.checked=set.has(kind==='bone'?Number(input.value):input.value);}document.getElementById('filterCount').value=total+' выбрано';document.getElementById('filterReset').disabled=total===0;}
function setStructureSelection(kind,values,activate=true){const set=structureSelections[kind];if(!set)return;set.clear();for(const id of values)set.add(kind==='bone'?Number(id):String(id));if(kind==='bone'){selected=selectedBones.values().next().value??-1;sel.value=String(selected);if(activate&&set.size){showSkeleton=true;layerUI();}info();requestSelectedSdf();}else if(kind==='muscle'){muscleFilter=selectionKey(set);muscleSelect.value=set.size===1?[...set][0]:'all';muscleDirty=true;if(activate){showMuscles=true;if(set.has('preview:chest')||!set.size)musclePreview?.loadDefault();}layerUI();}else if(kind==='cartilage'){cartilageFilter=selectionKey(set);cartilageSelect.value=set.size===1?[...set][0]:'all';if(activate)showCartilage=true;refreshCartilage();}else if(kind==='ligament'){jointDirty=true;if(activate)showJoints=true;jointToggle.setAttribute('aria-pressed',String(showJoints));}else if(kind==='organ'){if(activate||set.size){showOrgans=!set.size||set.has('left')||set.has('right');setAirwayVisible(!set.size||set.has('airway'));}softTissue.setSelection(kind,set);softTissue.setVisible(showOrgans);abdominalV45?.setSelection?.(set,activate);syncOrganMaster();}else if(kind==='nerve'){if(activate)showNerves=true;nerveButton.setAttribute('aria-pressed',String(showNerves));softTissue.setSelection(kind,set);softTissue.setNervesVisible(showNerves);abdominalV45?.setNervousSelection?.(set);abdominalV45?.setNervousVisible?.(showNerves);}else if(kind==='vascular'){abdominalV45?.setVascularSelection?.(set,activate);}else if(kind==='lymph'){abdominalV45?.setLymphSelection?.(set,activate);}updateStructureUI();render();}
function buildStructureList(kind,items){const list=document.getElementById('filterList-'+kind),inputs=[];const frag=document.createDocumentFragment();for(const [id,title] of items){const label=document.createElement('label'),input=document.createElement('input');input.type='checkbox';input.value=String(id);input.addEventListener('change',()=>{const set=new Set(structureSelections[kind]);const v=kind==='bone'?Number(input.value):input.value;if(input.checked)set.add(v);else set.delete(v);setStructureSelection(kind,set);});label.append(input,document.createTextNode(title));frag.append(label);inputs.push(input);}list.replaceChildren(frag);structureInputs[kind]=inputs;}
const sideName=s=>s==='left'?'Левая':'Правая',bandNames={SGHL:'Верхняя суставно-плечевая',MGHL:'Средняя суставно-плечевая','IGHL anterior':'Нижняя суставно-плечевая, передняя часть','IGHL posterior':'Нижняя суставно-плечевая, задняя часть',CHL:'Клювовидно-плечевая'};
buildStructureList('bone',bones.map((b,i)=>[i,b[0]]).sort((a,b)=>a[1].localeCompare(b[1])));
const baseMuscleItems=[['preview:chest','Грудная клетка · M43'],['deltoid','Дельтовидные'],['biceps','Двуглавые мышцы плеча'],['triceps','Трёхглавые мышцы плеча'],['jaw:masseter','Жевательные · черновик'],['jaw:temporalis','Височные · черновик'],['jaw:medial-pterygoid','Медиальные крыловидные · черновик'],['jaw:lateral-pterygoid','Латеральные крыловидные · черновик'],['face:cheek','Мимические · щёки'],['face:mouth','Круговая мышца рта'],['face:eyes','Круговые мышцы глаз']];
const jawMuscles=typeof AnatomyJawMuscles!=='undefined'?AnatomyJawMuscles.create({gl,anchor,headBone:46,jawBone:102,bindOffset,tint,baseBuffer:buf,baseIndex:ib,revision:()=>c20PoseRevision,fieldRevision:()=>c20FieldRevision,contactFields:()=>{prepareSdfContact();const ids=new Set([...regionIds.cranial,...regionIds.mandible]);return shoulderFields.filter(f=>ids.has(f.id)&&f.contactOrigin&&f.contactAxes&&f.worldBounds);}}):null;window.anatomyJawMuscles=()=>jawMuscles?.stats();
const faceMuscles=typeof AnatomyFaceMuscles!=='undefined'?AnatomyFaceMuscles.create({gl,anchor,bindOffset,tint,baseBuffer:buf,baseIndex:ib,revision:()=>c20PoseRevision,lidState:()=>softTissue.getLids(),eyeCenter:AnatomySoftTissue.eyeCenter,render,fieldRevision:()=>c20FieldRevision,contactFields:()=>{prepareSdfContact();const ids=new Set([...regionIds.cranial,...regionIds.mandible]);return shoulderFields.filter(f=>ids.has(f.id)&&f.contactOrigin&&f.contactAxes&&f.worldBounds);}}):null;window.anatomyFaceMuscles=()=>faceMuscles?.stats();window.anatomyFaceSkinAudit=()=>faceMuscles?.auditSkin();
const faceUI=Object.fromEntries(['faceSmile','faceSmileValue','facePucker','facePuckerValue','faceSkin','faceReset','faceAudit','faceAuditStatus'].map(id=>[id,document.getElementById(id)]));
function syncFaceUI(){const state=faceMuscles?.stats();if(!state)return;for(const [id,key] of [['faceSmile','smile'],['facePucker','pucker']]){const value=Math.round(state[key]*100);if(faceUI[id])faceUI[id].value=value;if(faceUI[id+'Value'])faceUI[id+'Value'].textContent=value+'%';}if(faceUI.faceSkin)faceUI.faceSkin.checked=state.skin.visible;}
function activateFace(){const chosen=new Set(muscleSelections);if(chosen.size){chosen.add('face:cheek');chosen.add('face:mouth');}if(!faceMuscles.isSkinVisible()&&(!showMuscles||chosen.size!==muscleSelections.size))setStructureSelection('muscle',chosen,true);else render();}
function setFaceSmile(value){if(!faceMuscles?.setSmile(value))return false;syncFaceUI();activateFace();return true;}
function setFacePucker(value){if(!faceMuscles?.setPucker(value))return false;syncFaceUI();activateFace();return true;}
window.anatomyFaceSmile=(value=0)=>setFaceSmile(value);window.anatomyFacePucker=(value=0)=>setFacePucker(value);window.anatomyFaceSkin=(visible=true)=>{if(!faceMuscles)return false;faceMuscles.setSkin(visible);syncFaceUI();return true;};
if(faceUI.faceSmile)faceUI.faceSmile.oninput=()=>setFaceSmile(Number(faceUI.faceSmile.value)/100);
if(faceUI.facePucker)faceUI.facePucker.oninput=()=>setFacePucker(Number(faceUI.facePucker.value)/100);
if(faceUI.faceSkin)faceUI.faceSkin.onchange=()=>window.anatomyFaceSkin(faceUI.faceSkin.checked);
if(faceUI.faceReset)faceUI.faceReset.onclick=()=>{faceMuscles?.setSmile(0);faceMuscles?.setPucker(0);syncFaceUI();render();};
if(faceUI.faceAudit)faceUI.faceAudit.onclick=()=>{const out=faceUI.faceAuditStatus;if(!out)return;if(!faceMuscles?.isSkinVisible()){out.textContent='Сначала включите кожу лица.';return;}const audit=faceMuscles.auditSkin(),contact=faceMuscles.stats().skin.contact;if(!audit){out.textContent='Сетка ещё не рассчитана.';return;}out.textContent='Поперечные пересечения: '+audit.pairs+' · '+(contact?.fields?'SDF: '+contact.after+' вершин внутри (поля: '+contact.fields+')':'SDF: поля пока не загружены')+'. Смежные и копланарные пересечения не проверяются.';};
// M39: opt-in real HD muscle layer in the existing skeletal canvas; no production overwrite.
const m39Atlas=(function integratedM39(cfg){
 const {ids,expected,groups,allowed,shifts,relaxIds,corrections}=cfg, permit=new Set(allowed), relaxSet=new Set(relaxIds), region=new Map();
 for(const [members,R,scale] of groups)for(const j of members)region.set(j,{R,scale});
 const SHA="11303157ba7bae54a865c58966e7e0a45b0dc07dccb7ca323a1b2f4a5748068b",URL="https://huggingface.co/datasets/myohub/myosuite-assets/resolve/main/muscles/fullbody_atlas.glb";
 let active=false,loading=false,meshes=[],last=-1,frames=new Map(),stats={phase:"not-loaded",accepted:0,hidden:0,rejected:[],mode:"M39.2 experimental upper-limb registration",candidateLimit:76,sourceSha:SHA};
 const centerOf=id=>bones[id][2].map((x,k)=>(x+bones[id][3][k])*.5);
 const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
 function parse(bytes){
  const dv=new DataView(bytes);if(dv.getUint32(0,true)!==0x46546c67||dv.getUint32(4,true)!==2||dv.getUint32(8,true)!==bytes.byteLength)throw Error("Invalid GLB");
  const jl=dv.getUint32(12,true),bp=20+jl;if(dv.getUint32(16,true)!==0x4e4f534a||dv.getUint32(bp+4,true)!==0x004e4942||bp+8+dv.getUint32(bp,true)!==bytes.byteLength)throw Error("Invalid GLB chunks");
  const d=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,jl)));
  if(d.meshes.length!==416||d.skins.length!==1||d.skins[0].joints.length!==86)throw Error("Unexpected source atlas");
  function accessor(id,type,component){const a=d.accessors[id],v=d.bufferViews[a.bufferView],n={SCALAR:1,VEC3:3,VEC4:4,MAT4:16}[type],width={5121:1,5123:2,5126:4}[component];if(a.type!==type||a.componentType!==component||a.sparse||a.normalized||v.buffer!==0||v.byteStride&&v.byteStride!==n*width)throw Error("Unsupported GLB accessor "+id);const off=bp+8+(v.byteOffset||0)+(a.byteOffset||0);if(off+a.count*n*width>bytes.byteLength||off%width)throw Error("Invalid accessor bounds");const C={5121:Uint8Array,5123:Uint16Array,5126:Float32Array}[component];return new C(bytes,off,a.count*n);}
  const ibm=accessor(d.skins[0].inverseBindMatrices,"MAT4",5126),source=[];
  for(let i=0;i<86;i++){const o=i*16;for(let k=0;k<12;k++)if(Math.abs(ibm[o+k]-(k===0||k===5||k===10?1:0))>1e-5)throw Error("Unexpected bind orientation");source.push([-ibm[o+12]*1000,ibm[o+14]*1000,-ibm[o+13]*1000]);}
  const out=[],rejected=[];
  for(const m of d.meshes){const name=m.name,id=name.match(/\[(FJ\d+M?)\]/)?.[1];if(!permit.has(id))continue;
   const prim=m.primitives[0],P=accessor(prim.attributes.POSITION,"VEC3",5126),J=accessor(prim.attributes.JOINTS_0,"VEC4",5121),W=accessor(prim.attributes.WEIGHTS_0,"VEC4",5126),I=accessor(prim.indices,"SCALAR",5123),n=P.length/3,base=new Float32Array(n*3),Q=new Float32Array(n*12),refs=new Uint8Array(J.length);
   if(J.length!==n*4||W.length!==J.length||I.length%3)throw Error("Inconsistent source mesh");
   let valid=true;for(let v=0;v<n;v++){const a=[P[v*3]*1000,-P[v*3+2]*1000,P[v*3+1]*1000];let total=0;for(let k=0;k<4;k++){const o=v*4+k,j=J[o],w=W[o];if(!Number.isFinite(w)||w<0){valid=false;break;}if(!w)continue;const b=ids[j],r=region.get(j);if(b==null||!r||bones[b]?.[0]!==expected[j]){valid=false;break;}const c=centerOf(b),s=source[j],q=[a[0]-s[0],a[1]-s[1],a[2]-s[2]];refs[o]=b;total+=w;for(let h=0;h<3;h++){const x=c[h]+(shifts[j]?.[h]||0)+r.scale*dot(r.R[h],q);Q[o*3+h]=x;base[v*3+h]+=w*x;}}if(Math.abs(total-1)>.0001)valid=false;if(!valid)break;}
   if(!valid){rejected.push({id,reason:"unmapped weight"});continue;}
   const edgeSet=new Set(),edges=[],lengths=[],sourceEdges=[];
   for(let i=0;i<I.length;i+=3)for(let k=0;k<3;k++){
     const a=I[i+k],b=I[i+(k+1)%3];if(a>=n||b>=n)throw Error("Invalid source triangle");
     const key=Math.min(a,b)*n+Math.max(a,b);if(edgeSet.has(key))continue;edgeSet.add(key);
     const x=a*3,y=b*3,L=1000*Math.hypot(P[x]-P[y],P[x+1]-P[y+1],P[x+2]-P[y+2]);
     if(L>.5)sourceEdges.push([Math.min(a,b),Math.max(a,b),L]);
   }
   sourceEdges.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
   const original=base.slice();let correctionMm=0;
   if(relaxSet.has(id)){
     const encoded=corrections[id];
     if(encoded){const raw=Uint8Array.from(atob(encoded),x=>x.charCodeAt(0)),dv=new DataView(raw.buffer);if(raw.length%8)throw Error("M39 correction length");
       for(let p=0;p<raw.length;p+=8){const v=dv.getUint16(p,true);if(v>=n)throw Error("M39 correction vertex");for(let k=0;k<3;k++)base[v*3+k]+=dv.getInt16(p+2+k*2,true)*.005;}
     }else{
       for(let pass=0;pass<24;pass++)for(const [a,b,L] of sourceEdges){const x=a*3,y=b*3,dx=base[y]-base[x],dy=base[y+1]-base[x+1],dz=base[y+2]-base[x+2],len=Math.hypot(dx,dy,dz),target=Math.max(.26*L,Math.min(2.75*L,len));if(len<1e-8||Math.abs(len-target)<1e-8)continue;const t=(len-target)/len*.5;const dd=[dx*t,dy*t,dz*t];for(let k=0;k<3;k++){base[x+k]+=dd[k];base[y+k]-=dd[k];}}
     }
     let flips=0,degenerate=0;
     const normal=(v,a,b,c)=>{a*=3;b*=3;c*=3;const x=v[b]-v[a],y=v[b+1]-v[a+1],z=v[b+2]-v[a+2],X=v[c]-v[a],Y=v[c+1]-v[a+1],Z=v[c+2]-v[a+2];return [y*Z-z*Y,z*X-x*Z,x*Y-y*X];};
     for(let i=0;i<I.length;i+=3){const A=normal(original,I[i],I[i+1],I[i+2]),B=normal(base,I[i],I[i+1],I[i+2]);if(dot(A,B)<-1e-9)flips++;if(Math.hypot(...A)>1e-6&&Math.hypot(...B)<1e-8)degenerate++;}
     for(let v=0;v<n;v++){const off=v*3,delta=[base[off]-original[off],base[off+1]-original[off+1],base[off+2]-original[off+2]];correctionMm=Math.max(correctionMm,Math.hypot(...delta));for(let k=0;k<4;k++){const slot=v*4+k;if(W[slot]>0)for(let h=0;h<3;h++)Q[slot*3+h]+=delta[h];}}
     if(flips||degenerate||!Number.isFinite(correctionMm)||correctionMm>5){rejected.push({id,reason:"local correction guard",flips,degenerate,correctionMm});continue;}
   }
   const ratios=[];
   for(const [a,b,L] of sourceEdges){const x=a*3,y=b*3,R=Math.hypot(base[x]-base[y],base[x+1]-base[y+1],base[x+2]-base[y+2]);ratios.push(R/L);edges.push(a,b);lengths.push(R);}
   ratios.sort((a,b)=>a-b);const q=p=>ratios[Math.floor((ratios.length-1)*p)];if(!ratios.length||q(.05)<.65||q(.95)>1.5||ratios[0]<.2||ratios.at(-1)>3){rejected.push({id,reason:"rest registration edge guard",p05:q(.05),p95:q(.95),min:ratios[0],max:ratios.at(-1),correctionMm});continue;}
   out.push({id,name,n,Q,refs,W,I:new Uint16Array(I),base,edges:Uint16Array.from(edges),lengths:Float32Array.from(lengths),data:new Float32Array(n*6),visible:true,correctionMm});
  }
  if(out.length===0)throw Error("No mesh passed target registration");
  return {out,rejected};
 }
 async function install(bytes){
  if(!globalThis.crypto?.subtle)throw Error("Secure context required for source validation");
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),x=>x.toString(16).padStart(2,"0")).join("");if(hash!==SHA)throw Error("GLB checksum mismatch; use the original HD atlas");
  for(let j=0;j<ids.length;j++)if(ids[j]!=null&&bones[ids[j]]?.[0]!==expected[j])throw Error("Target bone catalog changed: "+expected[j]);
  const {out,rejected}=parse(bytes);
  for(const m of out){m.vb=gl.createBuffer();m.ib=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,m.I,gl.STATIC_DRAW);for(let o=0;o<m.W.length;o++)if(m.W[o]>0&&!frames.has(m.refs[o]))frames.set(m.refs[o],[[0,0,0],[1,0,0],[0,1,0],[0,0,1]].map(p=>anchor(m.refs[o],p)));}
  for(const m of meshes){gl.deleteBuffer(m.vb);gl.deleteBuffer(m.ib);}
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);meshes=out;last=-1;stats={...stats,phase:"registered-candidates",accepted:out.length,rejected,vertices:out.reduce((s,m)=>s+m.n,0),hidden:0,maxCorrectionMm:Math.max(...out.map(m=>m.correctionMm)),registeredIds:out.map(m=>m.id)};active=true;showMuscles=true;applyPose();layerUI();updateLabel();
 }
 function update(){
  if(last===c20PoseRevision)return;
  const mat=new Map();for(const [id,f] of frames){const o=f[0].now;mat.set(id,[o,...f.slice(1).map(a=>a.now.map((x,k)=>x-o[k]))]);}
  let hidden=0;
  for(const m of meshes){const D=m.data;D.fill(0);for(let v=0;v<m.n;v++)for(let k=0;k<4;k++){const i=v*4+k,w=m.W[i];if(!w)continue;const M=mat.get(m.refs[i]),q=i*3;for(let a=0;a<3;a++)D[v*6+a]+=w*(M[0][a]+M[1][a]*m.Q[q]+M[2][a]*m.Q[q+1]+M[3][a]*m.Q[q+2]);}
   m.visible=true;for(let j=0;j<m.lengths.length;j++){const a=m.edges[j*2]*6,b=m.edges[j*2+1]*6,L=m.lengths[j];if(L<.2)continue;const r=Math.hypot(D[a]-D[b],D[a+1]-D[b+1],D[a+2]-D[b+2])/L;if(!Number.isFinite(r)||r<.2||r>3){m.visible=false;break;}}
   if(!m.visible){hidden++;continue;}
   for(let i=0;i<m.I.length;i+=3){const a=m.I[i]*6,b=m.I[i+1]*6,c=m.I[i+2]*6,x=D[b]-D[a],y=D[b+1]-D[a+1],z=D[b+2]-D[a+2],X=D[c]-D[a],Y=D[c+1]-D[a+1],Z=D[c+2]-D[a+2],N=[y*Z-z*Y,z*X-x*Z,x*Y-y*X];for(const q of [a,b,c])for(let k=0;k<3;k++)D[q+3+k]+=N[k];}
   for(let i=0;i<D.length;i+=6){const n=Math.hypot(D[i+3],D[i+4],D[i+5])||1;for(let k=3;k<6;k++)D[i+k]/=n;}
   gl.bindBuffer(gl.ARRAY_BUFFER,m.vb);gl.bufferData(gl.ARRAY_BUFFER,D,gl.DYNAMIC_DRAW);if(typeof AnatomyRenderer.packedBounds==='function')m.cameraBounds=AnatomyRenderer.packedBounds(D);
  }
  stats.hidden=hidden;last=c20PoseRevision;updateLabel();
 }
 function draw(){
  update();
  const t=gl.getAttribLocation(p,"tendonMask"),f=gl.getAttribLocation(p,"fibreCoord");if(t>=0){gl.disableVertexAttribArray(t);gl.vertexAttrib1f(t,0);}if(f>=0){gl.disableVertexAttribArray(f);gl.vertexAttrib3f(f,0,0,0);}gl.uniform1f(u("fibreStrength"),0);
  gl.uniform3f(tint,.66,.30,.24);
  try{for(const m of meshes){if(!m.visible||(typeof AnatomyRenderer.cameraVisible==='function'&&!AnatomyRenderer.cameraVisible(gl,m.cameraBounds,m.I.length/3)))continue;gl.bindBuffer(gl.ARRAY_BUFFER,m.vb);bindOffset(0);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.ib);gl.drawElements(gl.TRIANGLES,m.I.length,gl.UNSIGNED_SHORT,0);}}
  finally{gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);bindOffset(0);}
 }
 const original=document.getElementById("musclePreviewFile"),panel=original?.parentElement,button=document.createElement("button"),local=document.createElement("button"),input=document.createElement("input"),message=document.createElement("small");
 button.type=local.type="button";button.textContent="M39 · HD на нашем скелете (проверка)";local.textContent="Импорт оригинала GLB";input.type="file";input.accept=".glb,model/gltf-binary";input.hidden=true;message.style.cssText="display:block;white-space:normal;line-height:1.35";message.textContent="M39.2 · до 76 кандидатов мышц рук, проверка формы в текущей сборке. Старый режим сохранён. MyoSuite / BodyParts3D, CC BY 4.0.";
 panel?.append(button,local,input,message);
 function updateLabel(){button.textContent=active?"M39 · вернуться к прежним мышцам":"M39 · HD на нашем скелете (проверка)";if(meshes.length)message.textContent="M39: "+stats.accepted+" сеток; исключены в текущей позе: "+stats.hidden+". Старый слой выключен только в режиме проверки. Не окончательная анатомическая модель.";}
 async function load(get){if(loading)return;loading=true;button.disabled=local.disabled=true;message.textContent="M39: загрузка и проверка оригинала…";try{await install(await get());}catch(e){message.textContent="M39 не включён: "+e.message;console.error(e);}finally{loading=false;button.disabled=local.disabled=false;}}
 button.onclick=()=>{if(meshes.length){active=!active;showMuscles=true;last=-1;updateLabel();layerUI();return;}load(async()=>{const r=await fetch(URL,{credentials:"omit"});if(!r.ok)throw Error("HTTP "+r.status);return r.arrayBuffer();});};
 local.onclick=()=>input.click();input.onchange=()=>{const file=input.files?.[0];if(file){load(()=>file.arrayBuffer());input.value="";}};
 window.anatomyM39Registration=()=>({...stats,active,sourceMappings:ids.map((targetId,sourceId)=>({sourceId,targetId,targetName:expected[sourceId]}))});
 return {isActive:()=>active,draw};
})({"ids":[40,29,32,33,30,39,42,43,61,63,65,67,69,155,157,159,161,163,108,111,103,109,115,118,104,116,125,128,129,126,134,137,138,135,null,null,166,72,60,167,74,169,null,null,76,171,null,null,77,172,4,6,9,12,15,82,177,88,183,null,89,184,90,154,195,91,185,92,186,93,187,34,44,139,130,95,189,null,96,190,97,191,98,192,99,193],"expected":["Distal phalanx of right little finger","Distal phalanx of left index finger","Distal phalanx of left middle finger","Distal phalanx of left ring finger","Distal phalanx of left little finger","Distal phalanx of right index finger","Distal phalanx of right middle finger","Distal phalanx of right ring finger","Left first metacarpal bone","Left second metacarpal bone","Left third metacarpal bone","Left fourth metacarpal bone","Left fifth metacarpal bone","Right first metacarpal bone","Right second metacarpal bone","Right third metacarpal bone","Right fourth metacarpal bone","Right fifth metacarpal bone","Middle phalanx of left index finger","Middle phalanx of left middle finger","Middle phalanx of left ring finger","Middle phalanx of left little finger","Middle phalanx of right index finger","Middle phalanx of right middle finger","Middle phalanx of right ring finger","Middle phalanx of right little finger","Proximal phalanx of left index finger","Proximal phalanx of left middle finger","Proximal phalanx of left ring finger","Proximal phalanx of left little finger","Proximal phalanx of right index finger","Proximal phalanx of right middle finger","Proximal phalanx of right ring finger","Proximal phalanx of right little finger",null,null,"Right capitate","Left capitate","Left clavicle","Right clavicle","Left femur","Right femur",null,null,"Left hamate","Right hamate",null,null,"Left humerus","Right humerus","First lumbar vertebra","Second lumbar vertebra","Third lumbar vertebra","Fourth lumbar vertebra","Fifth lumbar vertebra","Left lunate","Right lunate","Left patella","Right patella",null,"Left pisiform","Right pisiform","Left radius","Right radius","Sacrum","Left scaphoid","Right scaphoid","Left scapula","Right scapula","Left talus","Right talus","Distal phalanx of left thumb","Distal phalanx of right thumb","Proximal phalanx of right thumb","Proximal phalanx of left thumb","Left tibia","Right tibia",null,"Left trapezium","Right trapezium","Left trapezoid","Right trapezoid","Left triquetral","Right triquetral","Left ulna","Right ulna"],"groups":[[[38,48,67],[[0.85840724,-0.445912454,-0.253572659],[0.502461203,0.830449433,0.24059609],[0.103294477,-0.333939849,0.936917514]],0.953152651298515],[[39,49,68],[[0.861670516,0.442970971,0.247589663],[-0.497323829,0.8341854,0.238335327],[-0.100960051,-0.328498763,0.939092983]],0.9496896319246025],[[62,84],[[0.952448134,-0.298287915,-0.06218417],[0.30251795,0.950107501,0.076017284],[0.03640661,-0.091214348,0.995165565]],0.9283936270461236],[[63,85],[[0.947586402,0.313758174,0.060297753],[-0.317824108,0.944980681,0.077455459],[-0.032677928,-0.092559819,0.995170756]],0.928913634834784],[[1,2,3,4,8,9,10,11,12,18,19,20,21,26,27,28,29,37,44,55,60,65,71,74,78,80,82],[[0.076218552,-0.992239086,-0.098246265],[0.909144238,0.028695862,0.415491639],[-0.409447783,-0.120988197,0.904275605]],1.0260335754658048],[[0,5,6,7,13,14,15,16,17,22,23,24,25,30,31,32,33,36,45,56,61,66,72,73,79,81,83],[[0.071084001,0.992279235,0.101631616],[-0.910921704,0.023064509,0.41193407],[0.40640954,-0.121860367,0.905528209]],1.0280952178969966]],"allowed":["FJ1466M","FJ1466","FJ1467M","FJ1467","FJ1470M","FJ1470","FJ1474M","FJ1483M","FJ1488M","FJ1490M","FJ1517M","FJ1492M","FJ1494M","FJ1495M","FJ1499M","FJ1469M","FJ1498M","FJ1500M","FJ1501M","FJ1504M","FJ1506M","FJ1507M","FJ1508M","FJ1479","FJ1480","FJ1481M","FJ1481","FJ1482M","FJ1482","FJ1483","FJ1486","FJ1487","FJ1488","FJ1490","FJ1517","FJ1492","FJ1494","FJ1495","FJ1499","FJ1469","FJ1498","FJ1500","FJ1501","FJ1504","FJ1506","FJ1507","FJ1508","FJ1509M","FJ1509","FJ1510M","FJ1510","FJ1511M","FJ1511","FJ1512M","FJ1512","FJ1513M","FJ1513","FJ1514M","FJ1514","FJ1515M","FJ1515","FJ1518M","FJ1518","FJ1474","FJ1485M","FJ1487M","FJ1493M","FJ1496M","FJ1502M","FJ1478M","FJ1478","FJ1484","FJ1485","FJ1493","FJ1496","FJ1502"],"shifts":{"0":[-4,-0.57689,-2.85161],"1":[-2.28265,4,-4],"2":[0.3277,4,-4],"3":[-0.15099,4,-4],"4":[4,-0.59705,-2.55892],"5":[2.47529,4,-4],"6":[-0.1932,4,-4],"7":[0.27528,4,-4],"8":[-2.28275,-2.04969,-0.92825],"9":[-0.38988,-0.16518,4],"10":[0.36583,0.024,0.69237],"11":[-0.54541,-0.37164,-4],"12":[1.60135,-1.56821,-1.16866],"13":[2.78206,-1.80297,-1.03884],"14":[0.90009,-0.66671,4],"15":[0.08117,-0.37073,0.77021],"16":[0.86646,-0.40161,-4],"17":[-1.25567,-1.73465,-1.1078],"18":[-3.3656,0.10917,-0.94771],"19":[-0.25006,4,-2.61016],"20":[-1.00668,4,-3.27906],"21":[4,-4,-1.72857],"22":[3.61201,-0.15606,-0.86278],"23":[0.50742,4,-2.59326],"24":[1.26465,4,-3.47666],"25":[-4,-4,-1.97168],"26":[-2.28732,-2.3195,4],"27":[-0.39451,0.166,0.72709],"28":[0.76894,-2.25989,-1.65363],"29":[4,-4,0.25476],"30":[2.65891,-3.57198,4],"31":[0.78586,-0.09829,0.81945],"32":[-0.39007,-2.21128,-0.78325],"33":[-3.88005,-4,0.08307],"36":[0.17064,3.78304,-1.86814],"37":[0.16649,3.69647,-1.78583],"38":[4,0.3286,-4],"39":[-4,0.44976,-4],"44":[-0.85848,3.95605,-2.33388],"45":[1.11901,3.91759,-2.28355],"48":[-4,4,-4],"49":[4,4,-4],"55":[4,4,1.00749],"56":[-4,4,1.0726],"60":[4,4,-4],"61":[-4,4,-4],"62":[2.26985,-4,-4],"63":[-0.72046,-4,-4],"65":[1.44437,4,-1.46328],"66":[-0.93249,4,-1.48741],"67":[-4,4,4],"68":[4,4,4],"71":[1.5042,-4,4],"72":[-1.40949,-4,4],"73":[1.82751,-4,3.37386],"74":[-1.56987,-4,3.66017],"78":[-1.97764,1.7059,-4],"79":[2.52052,2.01444,-4],"80":[-1.77502,2.94825,-0.68596],"81":[2.13058,2.91217,-0.63497],"82":[0,0,0],"83":[0,0,0],"84":[1.19895,-4,4],"85":[-0.09352,-4,4]},"relaxIds":["FJ1474","FJ1485M","FJ1487M","FJ1493M","FJ1496M","FJ1502M","FJ1478M","FJ1478","FJ1484","FJ1485","FJ1493","FJ1496","FJ1502"],"corrections":{"FJ1493M":"IAD///3//f8iAP///f/9/yMA/v/9//v/VwAAAP////9YAP7//f/7/1kAAQD///3/WwD6//P/8P9cAAEA///9/10A8v/4/+z/XgD///3//f9zAAAA/////3YAGAATAFQAdwAYABMAVAB4APL/+P/s/3kAIwAoAC8AegAeABwAbAB7ACMAKAAvAHwABQALAAMAlwD6//P/8P+YAAQAIABKAJkAAQADAAEAmgABAAIAAQCbAAUACwADAJwAAAABAAEArgAEACAASgCvAAQAIABKALAA+v/z//D/sQD7//X//P+yACAADgAPALMADwD//+//tAABAAMAAQC2AAEAAgABALcAIAAOAA8AuAAJAPD/6/+5AAMABgAEALsAAQADAAEAvAAAAAEAAAC9APL/+P/s/8EA8P/r//r/wgADAAcAAwDGAAEAAwABAMsAAQABAAAAzAACAAUAAQDTAAAAAQAAAOEAAQABAAAA5QAAAAIAAQA=","FJ1493":"HwABAP7//v8hAAEA/v/+/yIAAQD+//3/VAAAAP////9VAAEA/v/9/1YAAAD///7/WAAEAPj/9P9ZAAAA///+/1oAAQD+//7/WwAMAP3/8v9xAAAA/////3UA7v8GADIAdgDu/wYAMgB3AAwA/f/y/3gA6f8cACMAeQDs/wwAPgB6AOn/HAAjAHsA/P8HAAMAlgAEAPj/9P+XAPz/DQArAJgA//8BAAEAmQD//wEAAACaAPz/BwADAK0A/P8NACsArgAEAPj/9P+vAPz/DQArALAA///7//3/sQDn/wYACgCyAPn//P/4/7MA//8BAAEAtQD//wEAAAC2AOf/BgAKALcA/P8NACsAuAD5//r/9/+5AP//AwACALsAAAACAAEAvAAAAAEAAAC9AAwA/f/y/8EABgD2//7/wgD+/wQAAgDGAAAAAgABAMwA//8BAAAAzQD//wMAAQDaAP//AQAAAN4AAAABAAAA4gAAAAEAAACmAf//AQAAAA=="}});
let musclePreview=null;buildStructureList('muscle',baseMuscleItems);if(typeof AnatomyMusclePreview!=='undefined'){musclePreview=AnatomyMusclePreview.create({gl,bones,anchor,boneVertices:rest,respirationCommands:phase=>m37Commands(m37Plan,phase),headBoneId:46,swallowState:currentSwallowState,breathingEnabled:false,getBreath:()=>0,requestBreath:()=>false,gazeState:()=>softTissue.getGaze(),lidState:()=>softTissue.getLids(),eyeCenter:AnatomySoftTissue.eyeCenter,rotateGaze:AnatomySoftTissue.rotateGaze,bindOffset,tint,baseBuffer:buf,baseIndex:ib,render,applyPose,tendonLoc:gl.getAttribLocation(p,'tendonMask'),fibreLoc:gl.getAttribLocation(p,'fibreCoord'),fibreStrength:u('fibreStrength'),fibreVisibility:()=>{const v=c20FrameView;return v?Math.max(0,Math.min(1,(Math.abs(v.f*v.s*v.mag)*5-1.6)/2.4)):0;},shoulderPose:()=>Object.fromEntries([[0,'left'],[6,'right']].map(([k,side])=>[side,{flex:shoulderMotionAngle(k,0)*180/Math.PI,abd:shoulderMotionAngle(k,1)*180/Math.PI,rot:joints[k].m[2].value}])),revision:()=>c20PoseRevision,fieldRevision:()=>c20FieldRevision,contactFields:()=>{prepareSdfContact();return shoulderFields;},onReady(){buildStructureList('muscle',[...baseMuscleItems,...Object.entries(AnatomyMusclePreview.labels).filter(([k])=>k!=='chest').map(([k,v])=>['preview:'+k,v+' · черновик'])]);updateStructureUI();showMuscles=true;layerUI();}});window.anatomyMusclePreview=()=>musclePreview.stats();window.anatomyM40Audit=()=>musclePreview.auditM40();window.anatomyMuscleSyncBreath=()=>false;}
const swallowControl=document.getElementById('swallowLift'),swallowValue=document.getElementById('swallowLiftValue'),phaseControl=document.getElementById('swallowPhase'),phaseValue=document.getElementById('swallowPhaseValue');
function syncSwallowUI(){const c=document.getElementById('swallowLift'),o=document.getElementById('swallowLiftValue'),p=document.getElementById('swallowPhase'),v=document.getElementById('swallowPhaseValue');if(c)c.value=Math.round(swallowLift*100);if(o)o.textContent=Math.round(swallowLift*100)+'%';if(p)p.value=Math.round((swallowPhaseValue??0)*100);if(v)v.textContent=swallowPhaseValue===null?'ручной режим':Math.round(swallowPhaseValue*100)+'%';}
window.anatomySwallowLift=(value=0)=>{if(!Number.isFinite(value))return false;const v=Math.max(0,Math.min(1,value)),changed=v!==swallowLift||swallowPhaseValue!==null;swallowPhaseValue=null;swallowLift=v;if(changed)applyPose();syncSwallowUI();return true;};
window.anatomySwallowPhase=(value=0)=>{if(!Number.isFinite(value))return false;const v=Math.max(0,Math.min(1,value)),changed=v!==swallowPhaseValue;swallowPhaseValue=v;swallowLift=currentSwallowState().lift;if(changed)applyPose();syncSwallowUI();return true;};
window.anatomySwallowState=()=>({lift:swallowLift,phase:swallowPhaseValue,shiftMm:swallowShift(swallowLift),larynx:currentSwallowState(),method:'M28 illustrative normalized phase control; no bolus transport or airway seal'});
if(swallowControl){swallowControl.oninput=()=>{if(swallowValue)swallowValue.textContent=swallowControl.value+'%';};swallowControl.onchange=()=>window.anatomySwallowLift(Number(swallowControl.value)/100);}
if(phaseControl){phaseControl.oninput=()=>{if(phaseValue)phaseValue.textContent=phaseControl.value+'%';};phaseControl.onchange=()=>window.anatomySwallowPhase(Number(phaseControl.value)/100);}
const swallowReset=document.getElementById('swallowReset');if(swallowReset)swallowReset.onclick=()=>window.anatomySwallowLift(0);syncSwallowUI();
buildStructureList('cartilage',Array.from(cartilageSelect.options).filter(o=>o.value!=='all').map(o=>[o.value,o.textContent]));
buildStructureList('ligament',[['airway','Связки гортани и трахеи'],...ligamentGroups.flatMap(([key,title,g])=>[...g.bands,...(g.rings||[])].map(b=>[ligamentKey(key,b),title+' · '+(b.side==='left'?'Левая сторона':b.side==='right'?'Правая сторона':b.side==='midline'?'Средняя линия':'Позвоночник')+' · '+b.name+' ['+b.id+']'])),...v6Bands.map(b=>['shoulder:'+b.k+':'+b.name,(b.k===0?'Левая':'Правая')+' · '+bandNames[b.name]])]);
buildStructureList('organ',[['airway','Трахея и бронхи · мягкая стенка'],['left','Левое глазное яблоко'],['right','Правое глазное яблоко'],...(typeof AnatomyOrgansV70!=='undefined'?AnatomyOrgansV70.names:typeof AnatomyThoracicV60!=='undefined'?AnatomyThoracicV60.names:typeof AnatomyAbdominalV50!=='undefined'?AnatomyAbdominalV50.names:[])]);
buildStructureList('nerve',[['left','Левый зрительный нерв'],['right','Правый зрительный нерв'],...(typeof AnatomyNervousV100!=='undefined'?[...AnatomyNervousV100.brainNames,...AnatomyNervousV100.layout(bones,center,lumbar,thoracic,joints).edges.map(p=>[p.id,p.name])]:[])]);
buildStructureList('vascular',typeof AnatomyVascularV90!=='undefined'?AnatomyVascularV90.layout(bones,center,lumbar,thoracic,joints).edges.map(p=>[p.id,p.name]):typeof AnatomyVascularV80!=='undefined'?AnatomyVascularV80.layout(bones,center,lumbar,thoracic).edges.map(p=>[p.id,p.name]):[]);
{const l=typeof AnatomyLymphaticV110!=='undefined'?AnatomyLymphaticV110.layout(bones,center,lumbar,thoracic,joints):null;buildStructureList('lymph',l?[...Object.entries(l.nodes).filter(([id,n])=>n.r>0).map(([id,n])=>[id,n.name]),...l.edges.map(p=>[p.id,p.name])]:[]);}
document.getElementById('filterReset').onclick=()=>{for(const kind of Object.keys(structureSelections))setStructureSelection(kind,[],false);};
window.anatomyStructureSelection=()=>Object.fromEntries(Object.entries(structureSelections).map(([k,v])=>[k,[...v]]));
updateStructureUI();
try{if(globalThis.AnatomySkeletonCompareV18)comparison=AnatomySkeletonCompareV18.create({gl,original:p,rest,pose,bones,pointAt:(id,offset)=>mp46Cache.pointAt(id,offset),referenceIndices:indices,stage:c.closest('.stage'),restore:()=>{gl.useProgram(p);gl.bindBuffer(gl.ARRAY_BUFFER,buf);bindOffset(0);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib)},render,fingerprint:()=>AnatomyRenderer.lodFingerprint(raw,ix)});}catch(error){console.warn('Skeleton 18 comparison unavailable',error);}

// MP58a: opt-in manual benchmark UI, no forced rendering or background tracking.
function mp58BenchmarkUI(){
 if(rigidParams.get('benchmark')!=='1')return;
 const root=document.createElement('div');root.style.cssText='position:fixed;z-index:2147483640;top:calc(env(safe-area-inset-top,0px) + 52px);left:50%;transform:translateX(-50%);max-width:90vw;display:flex;flex-direction:column;align-items:center;gap:6px;color:white;font:13px system-ui;';
 const button=document.createElement('button');button.textContent='Тест FPS / кадра · старт';button.style.cssText='background:#282828;color:#ffbd53;border:1px solid #ffbd53;border-radius:12px;padding:9px 14px;touch-action:manipulation;';
 const panel=document.createElement('div');panel.hidden=true;panel.style.cssText='background:#252525;border:1px solid #888;border-radius:12px;padding:10px;width:min(78vw,420px);';
 const summary=document.createElement('div');summary.style.cssText='white-space:pre-wrap;font-size:12px;margin-bottom:8px;';const report=document.createElement('textarea');report.readOnly=true;report.style.cssText='box-sizing:border-box;width:100%;height:160px;background:#151515;color:white;font:11px monospace;';
 const copy=document.createElement('button');copy.textContent='Копировать JSON';copy.onclick=async()=>{try{await navigator.clipboard.writeText(report.value);copy.textContent='Скопировано';}catch{report.focus();report.select();copy.textContent='Выделено — скопируйте';}};
 const close=document.createElement('button');close.textContent='Закрыть';close.onclick=()=>{panel.hidden=true;};panel.append(summary,report,copy,close);root.append(button,panel);document.body.append(root);
 button.onclick=()=>{if(!mp58Frame.recording()){panel.hidden=true;window.anatomyBenchmarkStart();button.textContent='Стоп · двигайте модель';}else{const data=window.anatomyBenchmarkStop();report.value=JSON.stringify(data,null,2);summary.textContent=data?.groups?.map(g=>g.scene+'\nКадры: '+g.frames+' · CPU p95: '+(g.cpuMs?.p95.toFixed(1)||'—')+' мс · FPS при движении: '+(g.interactiveRenderedFps?.toFixed(1)||'—')).join('\n\n')||'Нет кадров';panel.hidden=false;copy.textContent='Копировать JSON';button.textContent='Тест FPS / кадра · старт';}};
}

mp58BenchmarkUI();resetTPose();savePose();poseGround=footLocks.map(f=>f.h.a.now.slice());window.addEventListener('resize',render);window.visualViewport?.addEventListener('resize',render);if(typeof ResizeObserver==='function'){const observer=new ResizeObserver(()=>render());observer.observe(c);}info();draw(true);softTissue.setVisible(showOrgans);if(!mp50Streaming)setTimeout(preloadSdf,0);else mp50SdfQueue.observe()}try{main()}catch(e){document.getElementById('info').textContent='Ошибка рендера: '+e.message};
