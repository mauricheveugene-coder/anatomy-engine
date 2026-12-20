// V161: static registered thorax in the app. V70 remains the synchronous fallback
// and keeps the opt-in illustrative cycles for standalone callers.
const AnatomyThoracicV70=(function thoracicV60(base){
 const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,k)=>a.map(x=>x*k),mix=(a,b,t)=>add(mul(a,1-t),mul(b,t)),clamp=(v,l,h)=>Math.max(l,Math.min(h,v)),smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
 const thoraxNames=[['right-lung','Правое лёгкое'],['left-lung','Левое лёгкое'],['heart','Сердце'],['diaphragm','Диафрагма']],names=[...base.names,...thoraxNames];
 function layout(bones,center,lumbar,thoracic){
 const upper=center(thoracic[0]),lower=center(thoracic.at(-1)),ribs=bones.filter(b=>/\brib\b/i.test(b[0])&&b[2]?.every(Number.isFinite)&&b[3]?.every(Number.isFinite)),sternum=bones.find(b=>/^sternum$/i.test(b[0])),sx=(upper[0]+lower[0])/2,spineY=(upper[1]+lower[1])/2;
 const xHalf=clamp(ribs.length?Math.max(...ribs.flatMap(b=>[Math.abs(b[2][0]-sx),Math.abs(b[3][0]-sx)]))*.92:132,100,170),front=sternum?sternum[3][1]:spineY-125,depth=clamp(spineY-front,90,170),cy=spineY-depth*.53;
 const liver=base.layout(bones,center,lumbar,thoracic).find(p=>p.id==='liver'),liverTop=liver.origin[2]+Math.max(...base.solid('liver').vertices.map(p=>p[2])),apex=upper[2]+18,edge=clamp(lower[2]+21,apex-280,apex-145),dome=clamp(liverTop-edge+4,30,75),baseZ=edge+dome*.64,lungWidth=(xHalf-18)/2,lungOffset=xHalf-lungWidth-4;
 return {sx,cy,depth,xHalf,apex,edge,dome,baseZ,lungWidth,lungOffset,cageShift:sub(lower,[-.67,-61.97,1075.775]),upperBone:thoracic[2],lowerBone:thoracic[9],abdominalBone:thoracic.at(-1),pancreasBone:lumbar[1],heart:[sx+24,cy-depth*.36,baseZ+(apex-baseZ)*.30+6]};}
 function sphere(N,M,p){const v=[p(0,0)],f=[];for(let j=1;j<M;j++)for(let i=0;i<N;i++)v.push(p(Math.PI*j/M,Math.PI*2*i/N));v.push(p(Math.PI,0));for(let i=0;i<N;i++){const k=(i+1)%N;f.push(0,1+i,1+k);for(let j=0;j<M-2;j++){const a=1+j*N+i,b=1+j*N+k,c=a+N,d=b+N;f.push(a,c,b,b,c,d);}f.push(v.length-1,1+(M-2)*N+k,1+(M-2)*N+i);}return base.mesh(v,f);}
 // Lungs V3. Native skeleton coordinates, mm. +Y posterior. Closed pleural
 // surfaces with a continuous mediastinal wall and concave diaphragmatic cap.
 function lung(side,L,b=0){
  const left=side>0,shift=L.cageShift||[0,0,0],N=60,M=84;
  // z, lateral limit, ventral reach, posterior reach, medial lip, base tilt
  const rows=[
   [1361,28,102,-102,28,0],[1359,35,110,-95,21,0],
   [1354,39,115,-90,17,0],[1345,42,119,-80,13,0],
   [1328,50,123,-61,10,0],[1305,72,132,-48,8,0],
   [1278,93,154,-37,6,0],[1250,104,168,-29,5,0],
   [1220,112,178,-26,6,.03],[1195,118,183,-26,8,.27],
   [1174,119,182,-28,12,.64],[1157,118,179,-32,18,.91],
   [1149,116,176,-37,23,1]];
  function curve(q,t,loop=false){
   const j=Math.floor(t),u=t-j,n=q.length,get=k=>q[loop?(k+n)%n:clamp(k,0,n-1)];
   const a=get(j-1),d=get(j+2),c=get(j+1);
   return get(j).map((v,i)=>v+.5*u*(c[i]-a[i]+u*(2*a[i]-5*v+4*c[i]-d[i]+u*(3*(v-c[i])+d[i]-a[i]))));
  }
  const rings=[];
  for(let i=0;i<=M;i++){
   const h=i*14/M,[z,w,F,B,m,tilt]=curve(rows,Math.min(12,h)),cap=Math.max(0,(h-12)/2);
   const A=smooth((1361-z)/65),g=(x,s)=>Math.exp(-((x/s)**2));
   const notch=left?46*g(z-1208,38)+9*smooth((1250-z)/90):0;
   const lip=m+notch+(left?0:16*g(z-1210,40)),mid=m+A*((left?37:19)*g(z-1205,51)+11*g(z-1260,24));
   const x0=28+A*35,y0=-92-A*2,dy=B+F;
   const pts=[[lip,-F+dy*.04],[lip+(w-lip)*.24,-F],[w-(w-lip)*.24,-F+.13*dy],[w,-F+.46*dy],[w-.09*(w-m),-F+.79*dy],[m+.55*(w-m),B],[m+.29*(w-m),B-.14*dy],[mid+.14*(w-m),B-.32*dy],[mid,B-.57*dy],[lip+(mid-lip)*.31,B-.83*dy]];
   const ring=[];
   for(let j=0;j<N;j++){
    const u=j*10/N,[x,y]=curve(pts,u,true);
    const rear=(y+F)/(dy||1),outer=(x-m)/(w-m||1);
    const base=tilt*((left?-10:0)-37*rear-14*outer+17*(1-rear));
    const zz=z+base,oblique=zz-(1150+145*rear+9*Math.sin(3.14*rear));
    const minor=zz-(1234-15*rear-6*outer);
    const seam=(3.7*g(oblique,4.7)+.8*g(oblique,9))*smooth(u/1.4)*smooth((8.5-u)/1.9)
      +(left?0:3.7*g(minor,4.3)*smooth((oblique+3)/10)*smooth((5-u)/1.5)*smooth(u/.75));
    const r=(1-cap*cap)*(1+.01*b-seam/65);
    const X=x0+(x-x0)*r-11*g(z-1323,13)*g(y+114,17)*smooth((x-20)/19),Y=y0+(y-y0)*r+6*g(z-1307,16)*g(x-16,23)+(left?14*g(z-1200,63)*g(x-95,34)*g(y+160,36):0);
    // Preserve the apices. Follow the same two domes as the diaphragm.
    const bottom=zz+cap*cap*(1185-(left?10:0)-zz)-6*Math.sin(Math.PI*cap);
    const floor=thoracicFloor(side*X,Y);
    const lift=10*Math.log1p(Math.exp((floor+3-bottom)/10));
    const Z=bottom+lift-4*b*i/M;
    ring.push([side*X+shift[0],Y+shift[1],Z+shift[2]]);
   }
   rings.push(ring);
  }
  return sphere(N,M,(t,a)=>rings[Math.round(t*M/Math.PI)][Math.round(a*N/(2*Math.PI))%N]);
 }
 function heart(L,b){return sphere(48,32,(t,a)=>{
 const z=Math.cos(t),s=Math.sin(t),x=Math.cos(a),y=Math.sin(a);
 const ventricular=1-smooth((z+.08)/.65),baseBlend=smooth((z-.35)/.42);
 const taper=1-.19*ventricular*smooth((-z-.15)/.7);
 const groove=Math.exp(-((Math.atan2(Math.sin(a+1.23),Math.cos(a+1.23))/.17)**2))*ventricular*smooth((z+1)/.32);
 const asym=1-.09*ventricular*Math.max(0,-x);
 // Shallow atrioventricular and posterior interventricular surface sulci.
 const av=Math.exp(-(((z-.39-.055*Math.cos(a))/.105)**2));
 const posterior=Math.exp(-((Math.atan2(Math.sin(a-1.10),Math.cos(a-1.10))/.21)**2))*ventricular*smooth((z+1)/.4);
 const atrial=baseBlend*s*s*(.5+.5*Math.cos(2*a+.4));
 const rx=53*s*(.72+.27*z)*taper*asym*(1-.055*groove-.065*av-.032*posterior-.045*atrial);
 const ry=34*s*(1-.15*ventricular)*taper*(1-.075*groove-.07*av-.045*posterior-.04*atrial);
 return [L.heart[0]+rx*x-29*z,L.heart[1]+ry*y+15*z+1.8*ventricular*(1-baseBlend)*s,L.heart[2]+48*z-2*b];
 });}
 // Preserve the superior attachment region; smoothly increase shortening toward the apex.
 function cardiacDeform(q,L,b,pulse){
 const z0=L.heart[2]-2*b,z=clamp((q[2]-z0)/48,-1,1);
 const w=1-smooth((z-.12)/.65),k=clamp(pulse,0,1)*w;
 const cx=L.heart[0]-29*z,cy=L.heart[1]+15*z;
 return [cx+(q[0]-cx)*(1-.065*k),cy+(q[1]-cy)*(1-.055*k),q[2]+(z0+48-q[2])*.045*k];
 }
 function thoracicFloor(x,y){
  // Height in the native cage, +Y posterior. Right dome over the liver.
  // Smooth the central tendon beneath the inferior surface of the heart.
  const dx=(Math.hypot(x,31)-Math.hypot(57,31))/72,dy=(y+126)/90;
  const dome=1-.74*dx*dx-.85*dy*dy;
  return 1100+(87-10*Math.tanh(x/23))*dome-12*smooth((y+85)/45);
 }
 function diaphragm(L,b){const N=64,M=20,v=[],f=[],rx=L.xHalf*.92,K=1+M*N,shift=L.cageShift||[0,0,0];
 function p(r,a,side){
  const x=rx*r*Math.cos(a),y=-112+(Math.sin(a)>0?65-44*Math.exp(-((x/43)**2)):72)*r*Math.sin(a);
  return [x+shift[0],y+shift[1],thoracicFloor(x,y)+shift[2]-8*b*(1-r*r)+side*1.6];
 }
 for(const side of [1,-1]){v.push(p(0,0,side));for(let j=1;j<=M;j++)for(let i=0;i<N;i++)v.push(p(j/M,2*Math.PI*i/N,side));}
 for(let i=0;i<N;i++){const k=(i+1)%N;for(const layer of [0,1]){const off=layer*K,tri=(a,b,c)=>{if(layer===0)f.push(a,b,c);else f.push(a,c,b);};tri(off,off+1+i,off+1+k);for(let j=0;j<M-1;j++){const a=off+1+j*N+i,b=off+1+j*N+k,c=a+N,d=b+N;tri(a,c,b);tri(b,c,d);}}
 const a=1+(M-1)*N+i,b=1+(M-1)*N+k,c=a+K,d=b+K;f.push(a,c,b,b,c,d);}return base.mesh(v,f);}
 function geometry(id,L,b){return id==='right-lung'?lung(-1,L,b):id==='left-lung'?lung(1,L,b):id==='heart'?heart(L,b):diaphragm(L,b);}
 function frame(anchor,id){return [[0,0,0],[1,0,0],[0,1,0],[0,0,1]].map(p=>anchor(id,p));}
 function map(f,p){const o=f[0].now,a=f.slice(1).map(x=>sub(x.now,o));return add(o,a.reduce((s,q,i)=>add(s,mul(q,p[i])),[0,0,0]));}
 // V149 illustrative respiratory travel in reference mm; no clinical amplitude calibration.
 function abdominalTravel(id,lumbar,thoracic){return id===thoracic.at(-1)?8:id===lumbar[0]?6:id===lumbar[1]?3:id===lumbar[2]?1.5:0;}
 function respiratoryAnchor(anchor,id,p,lumbar,thoracic,getBreath,frames){const a=anchor(id,p),amount=abdominalTravel(id,lumbar,thoracic);if(!amount)return a;let f=frames.get(id);if(!f){f=[anchor(id,[0,0,0]),anchor(id,[0,0,1])];frames.set(id,f);}return {rest:a.rest,get now(){return add(a.now,mul(sub(f[1].now,f[0].now),-amount*getBreath()));}};}
 function create(opts){const {viscera:hd,gl,bones,center,lumbar,thoracic,anchor,bindOffset,restore,tint,render}=opts,L=layout(bones,center,lumbar,thoracic),upper=frame(anchor,L.upperBone),lower=frame(anchor,L.lowerBone);
 let pulse=0,heartRunning=false,heartId=0,heartStart=null,lastHeartTick=-Infinity;let breath=0,visible=false,selection=new Set(),uploads=0,updates=0,drawCalls=0,key='',error='',running=false,animationId=0,start=null;
 const colors={'right-lung':[.68,.37,.38],'left-lung':[.68,.37,.38],heart:[.72,.23,.21],diaphragm:[.60,.31,.29]},parts=thoraxNames.map(([id])=>({id,vbo:null,ebo:null,dirty:true,geometry:null,restVolume:geometry(id,L,0).volume,
  get registered(){return id==='diaphragm'?hd?.ready():detail?.ready();}
 }));
 const detail=opts.breathingEnabled===false&&typeof AnatomyThoraxV161!=='undefined'
  ?AnatomyThoraxV161.create({...opts,render:()=>{sync();render();}},L):null;
 const selected=id=>!selection.size||selection.has(id);
 function detailedHeartVisible(){return !!(visible&&selected('heart')&&detail?.ready());}
 function disposeFallback(){
  for(const p of parts){
   if(!p.registered)continue;
   if(p.vbo)gl.deleteBuffer(p.vbo);
   if(p.ebo)gl.deleteBuffer(p.ebo);
   p.vbo=p.ebo=p.geometry=p.localMesh=p.packed=p.key=null;
  }
 }
 const mp40Residency=typeof AnatomyRenderer!=='undefined'&&typeof AnatomyRenderer.organLayerResidency==='function'&&(typeof location==='undefined'||new URLSearchParams(location.search).get('memoryTrim')!=='0')?AnatomyRenderer.organLayerResidency(gl,parts,()=>visible):null;
 const respiratoryFrames=new Map();const abdominal=base.create({...opts,anchor:(id,p)=>respiratoryAnchor(anchor,id,p,lumbar,thoracic,()=>breath,respiratoryFrames)});
 const dom=typeof document==='undefined'?null:document,button=opts.thoraxButton||dom?.getElementById('thoracicV60Toggle'),slider=opts.breathSlider||dom?.getElementById('thoracicV60Breath'),output=opts.breathOutput||dom?.getElementById('thoracicV60Value'),play=opts.breathPlay||dom?.getElementById('thoracicV60Play'),status=opts.thoraxStatus||dom?.getElementById('thoracicV60Status');
 function sync(){button?.setAttribute('aria-pressed',String(visible));if(slider)slider.value=String(Math.round(breath*100));if(output)output.textContent=Math.round(breath*100)+'%';if(play){play.textContent=running?'■ Остановить дыхание':'▶ Дыхание';play.setAttribute('aria-pressed',String(running));}if(status){
  const failed=visible&&detail?.diagnostics().error;
  const failedHD=visible&&hd?.diagnostics().error;
  status.hidden=!error&&!failed&&!failedHD;
  status.textContent=error?'Органы: '+error:failedHD?'Не удалось загрузить диафрагму V163. Показана прежняя форма.':failed?'Не удалось загрузить сердце и лёгкие. Показана прежняя форма. Выключите и включите органы для повтора.':'';
 }}
 hd?.onChange(sync);
 function setBreath(b){if(opts.breathingEnabled===false||!Number.isFinite(b))return false;const next=Math.round(clamp(b,0,1)*50)/50;if(next!==breath){breath=next;sync();opts.onBreath?.(breath);render();}return true;}
 function stop(){running=false;if(animationId&&typeof cancelAnimationFrame==='function')cancelAnimationFrame(animationId);animationId=0;start=null;sync();}
 function tick(t){if(!running)return;if(start===null)start=t;setBreath((1-Math.cos(2*Math.PI*(t-start)/5000))/2);animationId=requestAnimationFrame(tick);}
 const heartPlay=opts.heartPlay||dom?.getElementById('cardiacV70Play'),heartOutput=opts.heartOutput||dom?.getElementById('cardiacV70Value');
 function cardiacUI(){if(heartPlay){heartPlay.textContent=heartRunning?'■ Остановить сердце':'▶ Сердечный цикл';heartPlay.setAttribute('aria-pressed',String(heartRunning));}if(heartOutput)heartOutput.textContent=Math.round(pulse*100)+'%';}
 function setPulse(v){if(detail||!Number.isFinite(v))return false;const next=Math.round(clamp(v,0,1)*50)/50;if(next!==pulse){pulse=next;cardiacUI();render();}return true;}
 function stopHeart(){heartRunning=false;if(heartId&&typeof cancelAnimationFrame==='function')cancelAnimationFrame(heartId);heartId=0;heartStart=null;lastHeartTick=-Infinity;cardiacUI();}
 function beat(t){if(!heartRunning)return;if(heartStart===null)heartStart=t;if(t-lastHeartTick>=45){lastHeartTick=t;const u=((t-heartStart)%833.333)/833.333;setPulse(u<.32?Math.sin(Math.PI*u/.32)**2:0);}heartId=requestAnimationFrame(beat);}
 if(heartPlay&&detail)heartPlay.hidden=true;
 if(heartPlay&&!detail)heartPlay.onclick=()=>{if(heartRunning)stopHeart();else if(typeof requestAnimationFrame==='function'){setThoraxVisible(true);heartRunning=true;heartStart=null;cardiacUI();heartId=requestAnimationFrame(beat);}};cardiacUI();
 function setThoraxVisible(v){visible=!!v;mp40Residency?.observe();error='';detail?.show(visible,selection);hd?.show('thorax',visible,selection);if(!visible){stop();stopHeart();}sync();render();}
 if(button)button.onclick=()=>setThoraxVisible(!visible);if(slider)slider.oninput=()=>{stop();setBreath(+slider.value/100);};if(play&&opts.breathingEnabled!==false)play.onclick=()=>{if(running)stop();else if(typeof requestAnimationFrame==='function'){setThoraxVisible(true);running=true;start=null;sync();animationId=requestAnimationFrame(tick);}};sync();
 function setSelection(ids,activate=false){selection=new Set(ids);abdominal.setSelection(ids,activate);if(activate&&[...selection].some(id=>thoraxNames.some(n=>n[0]===id)))setThoraxVisible(true);else{detail?.show(visible,selection);hd?.show('thorax',visible,selection);sync();render();}}
 function update(only=null){const next=[breath,...upper.flatMap(a=>a.now),...lower.flatMap(a=>a.now)].join(',');let changed=false;for(const p of parts){if(p.registered||(only?.size&&!only.has(p.id)))continue;const localKey=next+(p.id==='heart'?'|'+pulse:'');if(localKey===p.key)continue;p.key=localKey;changed=true;if(p.localBreath!==breath||!p.localMesh){p.localMesh=geometry(p.id,L,breath);p.localBreath=breath;}const m=p.localMesh;let local=m.vertices;if(p.id==='heart'){local=local.map(q=>cardiacDeform(q,L,breath,pulse));}const world=local.map(q=>{const w=p.id==='diaphragm'?1:smooth((L.apex-q[2])/Math.max(1,L.apex-L.edge));return mix(map(upper,q),map(lower,q),w);});p.geometry=base.mesh(world,m.tri);p.localVolume=p.id==='heart'&&pulse!==0?base.mesh(local,m.tri).volume:m.volume;p.dirty=true;}if(changed)updates++;key=next;}
 function draw(){abdominal.draw();drawCalls=0;mp40Residency?.observe();if(!visible)return;const stamp=opts.layerProfiler?.start();try{
  if(detail?.ready()||hd?.ready())disposeFallback();
  update(selection);
  for(const p of parts){if(p.registered||!selected(p.id))continue;const m=p.geometry;if(typeof AnatomyRenderer!=='undefined'&&typeof AnatomyRenderer.geometryVisible==='function'&&!AnatomyRenderer.geometryVisible(gl,m))continue;if(!p.vbo){p.vbo=gl.createBuffer();p.ebo=gl.createBuffer();if(!p.vbo||!p.ebo)throw Error('WebGL buffers');gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,p.ebo);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,m.tri,gl.STATIC_DRAW);}gl.bindBuffer(gl.ARRAY_BUFFER,p.vbo);if(p.dirty){if(typeof AnatomyRenderer!=='undefined'&&typeof AnatomyRenderer.uploadOrganPacked==='function')AnatomyRenderer.uploadOrganPacked(gl,m);else{const size=m.vertices.length*6;const out=p.packed?.length===size?p.packed:(p.packed=new Float32Array(size));for(let i=0;i<m.vertices.length;i++){out.set(m.vertices[i],i*6);out.set(m.normals[i],i*6+3);}gl.bufferData(gl.ARRAY_BUFFER,out,gl.DYNAMIC_DRAW);}p.dirty=false;uploads++;}bindOffset(0);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,p.ebo);gl.uniform3fv(tint,colors[p.id]);const drawPart=()=>{if(typeof AnatomyRenderer!=='undefined'&&typeof AnatomyRenderer.drawGeometryRanges==='function')drawCalls+=AnatomyRenderer.drawGeometryRanges(gl,m);else{gl.drawElements(gl.TRIANGLES,m.tri.length,gl.UNSIGNED_SHORT,0);drawCalls++;}};if(typeof AnatomyRenderer!=='undefined'&&typeof AnatomyRenderer.drawOrganSurface==='function')AnatomyRenderer.drawOrganSurface(gl,p.id,drawPart);else drawPart();}
  if(hd?.ready())drawCalls+=hd.draw('thorax',selection);
  if(detail?.ready()&&detail.diagnostics().active)drawCalls+=detail.draw(selection);
 }catch(e){detail?.release();error=String(e.message||e);visible=false;key='';for(const p of parts)p.key=null;stop();stopHeart();sync();}finally{try{restore();}finally{opts.layerProfiler?.finish('layer:thorax',stamp);}}}
 function detailStats(p){
  if(p.id==='diaphragm'&&hd?.ready())return hd.info(p.id);
  const mesh=detail?.parts().find(q=>q.id===p.id);
  if(mesh)return {id:p.id,triangles:mesh.tri.length/3,volume:mesh.volume,restVolume:mesh.volume,posedVolume:opts.bend?undefined:mesh.volume};
  return {id:p.id,triangles:p.geometry?.tri.length/3||0,volume:p.localVolume,restVolume:p.restVolume,posedVolume:p.geometry?.volume};
 }
 function diagnostics(){if(visible)update();return {...abdominal.diagnostics(),thorax:{memory:mp40Residency?.stats()||null,visible,breath,running,pulse,heartRunning,uploads,updates,drawCalls,error,layout:L,parts:parts.map(detailStats),v161:detail?.diagnostics(),registration:detail?.ready()&&opts.bend?'V165 shared spinal bend, V161 surfaces':detail?.ready()?'V161: five lobes and external static heart in T4 frame; overlapping component volumes, no dynamic contact or clinical validation':'V160 fallback: V3 pleural envelopes and procedural heart'}};}
 function auditParts(ids){
  const body=detail?.ready()?detail.audit(ids):parts.filter(p=>p.id!=='diaphragm');
  return body.concat(hd?.ready()?hd.audit('thorax',ids):parts.find(p=>p.id==='diaphragm'));
 }
 function auditBounds(){if(visible)update(selection);return [...(abdominal.auditBounds?.()||[]),...(typeof anatomyAuditBoundsV110==='function'?anatomyAuditBoundsV110(visible?auditParts(selection):[],visible,selection,'thorax'):[])];}
 function fitBounds(){update();return [...abdominal.fitBounds(),...anatomyAuditBoundsV110(auditParts(new Set()),true,new Set(),'thorax')];}
 return {draw,auditBounds,fitBounds,detailedHeartVisible,heartPose:()=>detail?.pose(),heartPoint:opts.bend?.point,setVisible:abdominal.setVisible,setThoraxVisible,setBreath,setPulse,setSelection,diagnostics,stop,stopHeart,getBreath:()=>breath,getPulse:()=>pulse};}
 return {names,thoraxNames,layout,geometry,cardiacDeform,abdominalTravel,respiratoryAnchor,create};
})(typeof AnatomyAbdominalV50!=='undefined'?AnatomyAbdominalV50:typeof require==='function'?require('./abdominal-v50.js'):null);
if(typeof module!=='undefined')module.exports=AnatomyThoracicV70;
