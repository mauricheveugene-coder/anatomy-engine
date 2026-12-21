// Organs Lite V100: original procedural nervous system layer.
const AnatomyNervousV100=(function nervousV100(base,digest,vascular){
 const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,k)=>a.map(x=>x*k),mix=(a,b,t)=>add(a,mul(sub(b,a),t)),clamp=(x,l,h)=>Math.max(l,Math.min(h,x));
 const brainNames=[['brain-right','Правое полушарие'],['brain-left','Левое полушарие'],['cerebellum','Мозжечок'],['brainstem','Ствол головного мозга']];
 function layout(bones,center,lumbar,thoracic,joints){
  const cervical=[23,24,8,11,14,17,19],skull=46,sacrum=195,S=center(sacrum),nodes={},edges=[];
  const point=(id,bone,p)=>{if(nodes[id]||!bones[bone]||!p.every(Number.isFinite))throw Error('Nerve anchor '+id);nodes[id]={bone,p};return id;};
  const at=(id,bone,offset)=>point(id,bone,add(center(bone),offset));
  const edge=(id,name,route,r0,r1=r0,kind='nerve')=>{if(edges.some(x=>x.id===id)||route.some(x=>!nodes[x]))throw Error('Nerve route '+id);edges.push({id,name,route,r0,r1,kind,segments:Math.max(20,route.length*8)});};
  const canal=id=>{const c=center(id),b=bones[id];return add(c,[0,clamp((b[3][1]-b[2][1])*.23,5,16),0]);};
  const stem=[-.66,-64.23,1494.35];
  point('medulla',skull,stem);const cordIDs=[...cervical,...thoracic,lumbar[0],lumbar[1]];
  cordIDs.forEach((id,j)=>point('cord-'+j,id,canal(id)));
  edge('spinal-cord','Спинной мозг',['medulla',...cordIDs.map((_,j)=>'cord-'+j)],5,1.3,'cord');
  const rootLevels=[...Array.from({length:8},(_,j)=>({name:'C'+(j+1),bone:cervical[Math.min(j,6)],index:Math.min(j,6)})),...thoracic.map((bone,j)=>({name:'T'+(j+1),bone,index:7+j})),...lumbar.map((bone,j)=>({name:'L'+(j+1),bone,index:Math.min(20,19+j)})),...Array.from({length:5},(_,j)=>({name:'S'+(j+1),bone:sacrum,index:20,sac:j})),{name:'Co1',bone:sacrum,index:20,sac:5}];
  for(const side of [-1,1]){
   const k=side<0?'right':'left',m=side<0?'Правый':'Левый',f=side<0?'Правая':'Левая',j=side<0?6:0;
   const H=side<0?172:77,R=side<0?154:90,U=side<0?193:99,F=side<0?169:74,T=side<0?189:95,Fi=side<0?170:75,hand=joints[j+2].ids[0],foot=joints[j+5].ids[0],clavicle=side<0?167:60;
   const [shoulder,elbow,wrist,hip,knee,ankle]=joints.slice(j,j+6).map(x=>x.p);
   const n=(id,bone,p)=>point(k+'-'+id,bone,p),a=(id,bone,d)=>at(k+'-'+id,bone,d),e=(id,name,route,r0,r1,kind)=>edge(k+'-'+id,name,route.map(x=>x.startsWith('@')?x.slice(1):k+'-'+x),r0,r1,kind);
   const limb=(id,bone,p,q,t,off)=>n(id,bone,add(mix(p,q,t),off));
   for(const r of rootLevels){
    const c=canal(r.bone),isSac=r.sac!==undefined,z=isSac?S[2]+35-r.sac*14:c[2]-(r.name==='C8'?9:0),p=[c[0]+side*(isSac?18:22),c[1]+1,z];
    n('root-'+r.name,r.bone,p);
    const start='cord-'+r.index,route=['@'+start];
    if(r.index===20&&r.name!=='L2'){const low=canal(r.bone);n('cauda-'+r.name,r.bone,[low[0]+side*3,low[1],z+6]);route.push('cauda-'+r.name);}
    route.push('root-'+r.name);
    e('spinal-'+r.name,m+' спинномозговой нерв '+r.name,route,r.name.startsWith('L')?1.15:.8,.8,'root');
   }
   a('brachial-upper',clavicle,[-side*23,8,11]);a('brachial-lower',clavicle,[-side*17,6,0]);
   for(const level of ['C5','C6','C7','C8','T1'])e('brachial-'+level,m+' корешок плечевого сплетения '+level,['root-'+level,level==='C5'||level==='C6'?'brachial-upper':'brachial-lower'],1.2,1.2,'plexus');
   n('axillary-plexus',H,add(shoulder,[-side*19,3,-23]));
   e('brachial-upper-trunk',m+' верхний пучок плечевого сплетения (условный)',['brachial-upper','axillary-plexus'],2,2,'plexus');
   e('brachial-lower-trunk',m+' нижний пучок плечевого сплетения (условный)',['brachial-lower','axillary-plexus'],2,2,'plexus');
   const arm=[['median','срединный',[0,-12,0],[-side*5,-9,0],2.1],['ulnar','локтевой',[-side*11,12,0],[-side*10,-6,0],1.8],['radial','лучевой',[side*12,6,0],[side*13,1,0],2]];
   for(const [id,title,eo,wo,r] of arm){
    const bone=id==='ulnar'?U:R;
    limb(id+'-arm',H,shoulder,elbow,.55,id==='radial'?[side*9,13,0]:[-side*13,-10,0]);limb(id+'-elbow-upper',H,shoulder,elbow,.96,eo);limb(id+'-elbow-lower',bone,elbow,wrist,.05,eo);limb(id+'-forearm',bone,elbow,wrist,.55,wo);limb(id+'-wrist',bone,elbow,wrist,.96,wo);n(id+'-hand',hand,add(wrist,add(wo,[0,0,-22])));
    e(id+'-nerve',m+' '+title+' нерв',['axillary-plexus',id+'-arm',id+'-elbow-upper',id+'-elbow-lower',id+'-forearm',id+'-wrist',id+'-hand'],r,1);
   }
   limb('musculocutaneous-end',H,shoulder,elbow,.72,[-side*10,-18,0]);e('musculocutaneous',m+' мышечно-кожный нерв',['axillary-plexus','musculocutaneous-end'],1.7,1);
   n('axillary-nerve-end',H,add(shoulder,[side*18,16,-32]));e('axillary-nerve',m+' подмышечный нерв',['axillary-plexus','axillary-nerve-end'],1.8,1.2);
   a('lumbar-plexus',lumbar[2],[side*27,-10,-8]);a('sacral-plexus',sacrum,[side*27,-13,15]);
   for(const level of ['L1','L2','L3','L4'])e('lumbar-plexus-'+level,m+' корешок поясничного сплетения '+level,['root-'+level,'lumbar-plexus'],1.4,1.4,'plexus');
   for(const level of ['L4','L5','S1','S2','S3','S4'])e('sacral-plexus-'+level,m+' корешок крестцового сплетения '+level,['root-'+level,'sacral-plexus'],1.5,1.5,'plexus');
   limb('femoral-entry',F,hip,knee,.08,[-side*13,-20,0]);limb('femoral-end',F,hip,knee,.60,[-side*12,-23,0]);e('femoral-nerve',m+' бедренный нерв',['lumbar-plexus','femoral-entry','femoral-end'],3,2);
   limb('obturator-end',F,hip,knee,.30,[-side*24,1,0]);e('obturator-nerve',m+' запирательный нерв',['lumbar-plexus','obturator-end'],1.6,1);
   limb('sciatic-entry',F,hip,knee,.07,[0,25,0]);limb('sciatic-mid',F,hip,knee,.48,[0,29,0]);limb('sciatic-knee',F,hip,knee,.93,[0,20,0]);
   e('sciatic-nerve',m+' седалищный нерв',['sacral-plexus','sciatic-entry','sciatic-mid','sciatic-knee'],4.5,3.8);
   limb('tibial-knee',T,knee,ankle,.07,[0,20,0]);limb('tibial-mid',T,knee,ankle,.55,[-side*5,18,0]);limb('tibial-ankle',T,knee,ankle,.96,[-side*10,8,0]);n('plantar-end',foot,add(ankle,[-side*9,-22,-22]));
   e('tibial-nerve',m+' большеберцовый нерв',['sciatic-knee','tibial-knee','tibial-mid','tibial-ankle','plantar-end'],2.8,1.5);
   limb('fibular-knee',Fi,knee,ankle,.07,[side*16,6,0]);limb('fibular-fork',Fi,knee,ankle,.22,[side*15,-2,0]);limb('deep-fibular-end',T,knee,ankle,.94,[0,-17,0]);limb('superficial-fibular-end',Fi,knee,ankle,.92,[side*13,-8,0]);
   e('common-fibular',m+' общий малоберцовый нерв',['sciatic-knee','fibular-knee','fibular-fork'],2.5,2);
   e('deep-fibular',m+' глубокий малоберцовый нерв',['fibular-fork','deep-fibular-end'],1.4,1);
   e('superficial-fibular',m+' поверхностный малоберцовый нерв',['fibular-fork','superficial-fibular-end'],1.4,1);
   const vagusStart=add(stem,[side*11,-2,9]);n('vagus-start',skull,vagusStart);a('vagus-neck',cervical[3],[side*25,-20,0]);a('vagus-chest',thoracic[3],[side*21,-25,0]);a('vagus-end',thoracic.at(-1),[side*12,-40,15]);e('vagus',m+' блуждающий нерв',['vagus-start','vagus-neck','vagus-chest','vagus-end'],1.5,1);
   a('phrenic-neck',cervical[3],[side*26,-15,-5]);a('phrenic-chest',thoracic[4],[side*40,-44,0]);a('phrenic-end',thoracic.at(-1),[side*42,-45,35]);e('phrenic',m+' диафрагмальный нерв',['phrenic-neck','phrenic-chest','phrenic-end'],1.2,.9);
  }
  // Conservative fallback coordinates in the same intracranial space.
  const brain={center:[-.66,-78,1574],rx:59,ry:68,rz:38,stem};
  // V140: tested interior control point shifts, shared endpoints unchanged.
 const corrections={"left-sciatic-mid":[-4,0,0],"right-median-forearm":[0,8,0],"left-median-forearm":[0,8,0]};for(const [id,d] of Object.entries(corrections)){const q=nodes[id];q.p=add(q.p,d);}
 return {nodes,edges,brain,skull};
 }
 function brainMesh(id,B){const N=40,M=28,v=[],f=[];const side=id==='brain-left'?1:-1;function p(t,a){const z=Math.cos(t),s=Math.sin(t),x=s*Math.cos(a),y=s*Math.sin(a);
  if(id==='brainstem')return [-.66+8*x,-75-12*z+7*y,1518+32*z];
  if(id==='cerebellum'){const w=1+.035*Math.cos(t*28)*s;return [-.66+38*x*w,-43+21*y*w,1512+14*z];}
  const fold=1+.035*Math.sin(a*15+4*t)*Math.sin(t*13)*s+.018*Math.cos(a*23-5*t)*s;
  return add(B.center,[side*(B.rx*.53+B.rx*.49*x*fold),B.ry*y*fold,B.rz*z*fold]);}
  v.push(p(0,0));for(let j=1;j<M;j++)for(let i=0;i<N;i++)v.push(p(Math.PI*j/M,Math.PI*2*i/N));v.push(p(Math.PI,0));for(let i=0;i<N;i++){const k=(i+1)%N;f.push(0,1+i,1+k);for(let j=0;j<M-2;j++){const a=1+j*N+i,b=1+j*N+k,c=a+N,d=b+N;f.push(a,c,b,b,c,d);}f.push(v.length-1,1+(M-2)*N+k,1+(M-2)*N+i);}return base.mesh(v,f);}
 function radius(p,t){if(p.kind==='cord')return (5+.9*Math.exp(-Math.pow((t-.18)/.12,2))+.7*Math.exp(-Math.pow((t-.8)/.1,2)))*(1-.77*Math.pow(t,12));return p.r0+(p.r1-p.r0)*t;}
 function create(opts){const {gl,bones,center,lumbar,thoracic,joints,anchor,bindOffset,restore,tint,render}=opts,inner=vascular.create(opts),net=layout(bones,center,lumbar,thoracic,joints),nodes=Object.fromEntries(Object.entries(net.nodes).map(([id,n])=>[id,anchor(n.bone,n.p)])),frame=[[0,0,0],[1,0,0],[0,1,0],[0,0,1]].map(p=>anchor(net.skull,p));
  const parts=[...brainNames.map(([id,name])=>({id,name,kind:'brain',rest:brainMesh(id,net.brain)})),...net.edges].map(p=>({...p,key:null,vbo:null,ebo:null}));let visible=false,selection=new Set(),uploads=0,drawCalls=0,error='';
  const hd=typeof AnatomyNervesV167!=='undefined'?AnatomyNervesV167?.create(opts,net.edges,inner.vesselBend):null;
 const brain=typeof AnatomyBrainV168!=='undefined'?AnatomyBrainV168?.create(opts,parts.slice(0,brainNames.length),inner.vesselBend):null;
 const needsBrain=()=>visible&&(!selection.size||brainNames.some(([id])=>selection.has(id)));
 const needsNerves=()=>visible&&(!selection.size||net.edges.some(e=>selection.has(e.id)));
 const status=opts.nerveStatus||(typeof document!=='undefined'?document.getElementById('nervousV100Status'):null);
  function sync(){if(status){status.hidden=!error;status.textContent=error?'V100: '+error:'';}}
  const mp26Residency=typeof AnatomyRenderer!=='undefined'&&typeof AnatomyRenderer.organLayerResidency==='function'&&(typeof location==='undefined'||new URLSearchParams(location.search).get('memoryTrim')!=='0')?AnatomyRenderer.organLayerResidency(gl,parts,()=>visible):null;
 function setNervousVisible(v){visible=!!v;error='';hd?.show(needsNerves());brain?.show(needsBrain());sync();mp26Residency?.observe();render();}
  function setNervousSelection(ids){selection=new Set(ids);hd?.show(needsNerves());brain?.show(needsBrain());render();}
  function draw(){inner.draw();drawCalls=0;mp26Residency?.observe();if(!visible)return;const stamp=opts.layerProfiler?.start();try{
  const hdCalls=hd?.ready()?hd.draw(selection,false):null;
  const brainCalls=brain?.ready()?brain.draw(selection,false):null;
  if(brainCalls!=null)drawCalls+=brainCalls;
  const detailed=hdCalls!=null||hd?.loading();
  const fitted=brainCalls!=null||brain?.loading();
  if(hdCalls!=null)drawCalls+=hdCalls;
  for(const p of parts){
   if(p.kind==='brain'?fitted:detailed)continue;
   if(selection.size&&!selection.has(p.id))continue;const isBrain=p.kind==='brain',points=isBrain?frame.map(a=>a.now):p.route.map(id=>nodes[id].now),key=points.flat().join(',');if(!isBrain&&typeof AnatomyRenderer!=='undefined'&&typeof AnatomyRenderer.deferTube==='function'&&AnatomyRenderer.deferTube(gl,p,key,points,t=>radius(p,t),p.segments,(p.kind==='cord'?12:8),digest.tubeBounds,()=>digest.tube(points,t=>radius(p,t),p.segments,(p.kind==='cord'?12:8))))continue;p.deferredGeometry=null;if(key!==p.key){if(isBrain){const o=points[0],axes=points.slice(1).map(a=>sub(a,o));p.geometry=base.mesh(p.rest.vertices.map(q=>add(o,axes.reduce((s,a,k)=>add(s,mul(a,q[k])),[0,0,0]))),p.rest.tri);}else p.geometry=digest.tube(points,t=>radius(p,t),p.segments,p.kind==='cord'?12:8);p.key=key;p.dirty=true;}
   const m=p.geometry;if(typeof AnatomyRenderer!=='undefined'&&typeof AnatomyRenderer.geometryVisible==='function'&&!AnatomyRenderer.geometryVisible(gl,m))continue;if(!p.vbo){p.dirty=true;p.vbo=gl.createBuffer();p.ebo=gl.createBuffer();if(!p.vbo||!p.ebo)throw Error('WebGL buffers');gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,p.ebo);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,m.tri,gl.STATIC_DRAW);}gl.bindBuffer(gl.ARRAY_BUFFER,p.vbo);if(p.dirty){if(typeof AnatomyRenderer!=='undefined'&&typeof AnatomyRenderer.uploadOrganPacked==='function')AnatomyRenderer.uploadOrganPacked(gl,m);else{const out=new Float32Array(m.vertices.length*6);for(let i=0;i<m.vertices.length;i++){out.set(m.vertices[i],i*6);out.set(m.normals[i],i*6+3);}gl.bufferData(gl.ARRAY_BUFFER,out,gl.DYNAMIC_DRAW);}p.dirty=false;uploads++;}bindOffset(0);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,p.ebo);gl.uniform3fv(tint,isBrain?[.74,.61,.52]:p.kind==='cord'?[.93,.78,.42]:[.93,.76,.29]);if(typeof AnatomyRenderer!=='undefined'&&typeof AnatomyRenderer.drawGeometryRanges==='function')drawCalls+=AnatomyRenderer.drawGeometryRanges(gl,m);else{gl.drawElements(gl.TRIANGLES,m.tri.length,gl.UNSIGNED_SHORT,0);drawCalls++;}}}catch(e){error=String(e.message||e);visible=false;sync();}finally{try{restore();}finally{opts.layerProfiler?.finish('layer:nervous',stamp);}}}
  function diagnostics(){
   const v167=hd?.stats(),v168=brain?.stats();
   return {...inner.diagnostics(),nervous:{visible,uploads:uploads+(v167?.uploads||0)+(v168?.uploads||0),drawCalls,error,v167,v168,
    memory:mp26Residency?.stats()||null,parts:parts.map((p,i)=>{
     const cerebral=p.kind==='brain',detailed=cerebral?v168?.loaded:v167?.loaded;
     return {id:p.id,kind:p.kind||'nerve',deferred:!detailed&&!!p.deferredGeometry,
      triangles:detailed?(cerebral?brain.triangles(i):hd.triangles(i-brainNames.length)):p.geometry?.tri.length/3||0,
      endpoints:!detailed&&p.geometry?.centers?[p.geometry.centers[0],p.geometry.centers.at(-1)]:null};
    }),registration:(v168?.loaded?'V168 cranial fit':'cranial fallback or hidden')+
     (v167?.loaded?', V167 nerves':'')+'. Terminal branches schematic. No conduction simulation.'}};
  }
  function auditBounds(){
   const prior=inner.auditBounds?.()||[];
   if(!visible||typeof anatomyAuditBoundsV110!=='function')return prior;
   const cranial=brain?.ready()?brain.audit(selection,false):parts.slice(0,brainNames.length);
   const nerves=hd?.ready()?hd.audit(selection,false):parts.slice(brainNames.length);
   for(const p of nerves)if(!selection.size||selection.has(p.id))p.deferredGeometry?.();
   return prior.concat(anatomyAuditBoundsV110(cranial.concat(nerves),true,selection,'nervous'));
  }
 return {...inner,draw,setNervousVisible,setNervousSelection,diagnostics,auditBounds};}
 return {names:vascular.names,brainNames,layout,brainMesh,radius,create};
})(typeof AnatomyAbdominalV50!=='undefined'?AnatomyAbdominalV50:require('./abdominal-v50.js'),typeof AnatomyOrgansV70!=='undefined'?AnatomyOrgansV70:require('./digestive-v70.js'),typeof AnatomyVascularV90!=='undefined'?AnatomyVascularV90:require('./vascular-v90.js'));
if(typeof module!=='undefined')module.exports=AnatomyNervousV100;
