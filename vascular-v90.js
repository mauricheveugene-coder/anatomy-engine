// Organs Lite V90: central and peripheral vascular network with skeletal joint bridges.
const AnatomyVascularV90=(function vascularV80(base,thor,digest){
 const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,k)=>a.map(x=>x*k);
 function extendNetwork(net,bones,center,lumbar,thoracic,joints){
 const {nodes,edges}=net,add=(a,b)=>a.map((x,i)=>x+b[i]),mix=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
 const point=(id,bone,p)=>{if(nodes[id])throw Error('Duplicate node '+id);if(!bones[bone]||!p.every(Number.isFinite))throw Error('Invalid anchor '+id);nodes[id]={bone,p,breath:0};return id;};
 const at=(id,bone,offset)=>point(id,bone,add(center(bone),offset));
 const edge=(id,name,type,route,r0,r1=r0)=>{if(edges.some(x=>x.id===id)||route.some(x=>!nodes[x]))throw Error('Invalid edge '+id);edges.push({id,name,type,route,r0,r1,segments:Math.max(20,route.length*10),peripheral:true});};
 const neck=[19,17,14,11,8,24,23],C4=14,skull=46;
 at('basilar-union',skull,[0,12,-33]);at('basilar-end',skull,[0,0,-12]);edge('basilar-artery','Базилярная артерия','artery',['basilar-union','basilar-end'],2,1.8);
 for(const side of [-1,1]){
 const k=side<0?'right':'left',f=side<0?'Правая':'Левая',m=side<0?'Правый':'Левый',j=side<0?6:0;
 const H=side<0?172:77,R=side<0?154:90,U=side<0?193:99,F=side<0?169:74,T=side<0?189:95,Fi=side<0?170:75,hand=joints[j+2].ids[0],foot=joints[j+5].ids[0],clavicle=side<0?167:60;
 const [shoulder,elbow,wrist,hip,knee,ankle]=joints.slice(j,j+6).map(x=>x.p);
 const n=(id,bone,p)=>point(k+'-'+id,bone,p),a=(id,bone,d)=>at(k+'-'+id,bone,d),e=(id,name,type,route,r0,r1)=>edge(k+'-'+id,name,type,route.map(x=>x.startsWith('@')?x.slice(1):k+'-'+x),r0,r1);
 const limb=(id,bone,p,q,t,off)=>n(id,bone,add(mix(p,q,t),off));
 // Extend the existing thoracic carotid endpoint to the carotid bifurcation.
 a('carotid-bifurcation',C4,[side*21,-27,0]);a('internal-carotid-end',skull,[side*22,-7,-37]);a('external-carotid-end',skull,[side*41,-36,-29]);a('facial-end',skull,[side*42,-72,-14]);a('superficial-temporal-end',skull,[side*60,-17,26]);
 e('common-carotid-cervical',f+' общая сонная артерия · шея','artery',['carotid','carotid-bifurcation'],3.8,3.8);
 e('internal-carotid',f+' внутренняя сонная артерия','artery',['carotid-bifurcation','internal-carotid-end'],3.1,2.7);
 e('external-carotid',f+' наружная сонная артерия','artery',['carotid-bifurcation','external-carotid-end'],2.8,2.3);
 e('facial-artery',f+' лицевая артерия','artery',['external-carotid-end','facial-end'],1.6,1.2);
 e('superficial-temporal',f+' поверхностная височная артерия','artery',['external-carotid-end','superficial-temporal-end'],1.4,1);
 const vertebral=neck.map((id,i)=>a('vertebral-'+i,id,[side*16,-1,0]));
 edge(k+'-vertebral-artery',f+' позвоночная артерия','artery',[k+'-subclavian',...vertebral,'basilar-union'],2,1.6);
 a('jugular-upper',skull,[side*27,1,-35]);a('jugular-middle',C4,[side*31,-21,0]);a('venous-angle',clavicle,[-side*18,7,0]);a('brachiocephalic-vein-node',thoracic[0],[side*28,-46,16]);
 e('internal-jugular',f+' внутренняя яремная вена','vein',['jugular-upper','jugular-middle','venous-angle'],5,5.5);
 e('brachiocephalic-vein',f+' плечеголовная вена','vein',['venous-angle','brachiocephalic-vein-node','@svc-top'],6,7);
 // Arm bridge anchors around shoulder, elbow and wrist.
 const axOff=[-side*15,-14,0],elOff=[-side*8,-12,0],wrOff=[0,-8,0];
 n('axillary-entry',clavicle,add(shoulder,[-side*23,-12,3]));limb('axillary-exit',H,shoulder,elbow,.10,axOff);limb('brachial-mid',H,shoulder,elbow,.50,[-side*19,-12,0]);limb('elbow-proximal',H,shoulder,elbow,.95,elOff);limb('brachial-fork',R,elbow,wrist,.06,elOff);
 e('axillary-artery',f+' подмышечная артерия','artery',['subclavian','axillary-entry','axillary-exit'],4,3.5);
 e('brachial-artery',f+' плечевая артерия','artery',['axillary-exit','brachial-mid','elbow-proximal','brachial-fork'],3.5,2.8);
 limb('radial-mid',R,elbow,wrist,.5,[side*10,-12,0]);limb('radial-wrist',R,elbow,wrist,.96,[side*9,-9,0]);limb('ulnar-mid',U,elbow,wrist,.5,[-side*10,-13,0]);limb('ulnar-wrist',U,elbow,wrist,.96,[-side*9,-9,0]);n('radial-palm',hand,add(wrist,[side*10,-9,-18]));n('ulnar-palm',hand,add(wrist,[-side*10,-9,-18]));
 e('radial-artery',f+' лучевая артерия','artery',['brachial-fork','radial-mid','radial-wrist','radial-palm'],2,1.5);
 e('ulnar-artery',f+' локтевая артерия','artery',['brachial-fork','ulnar-mid','ulnar-wrist','ulnar-palm'],2,1.5);
 e('palmar-arch',m+' ладонный артериальный свод (условный)','artery',['radial-palm','ulnar-palm'],1.4,1.4);
 // Deep venous return, represented by one trunk per named region.
 n('hand-vein',hand,add(wrist,[0,-17,-20]));limb('forearm-vein-wrist',R,elbow,wrist,.95,[0,-17,0]);limb('forearm-vein-mid',R,elbow,wrist,.45,[-side*5,-17,0]);limb('forearm-vein-elbow',R,elbow,wrist,.06,[-side*5,-20,0]);limb('brachial-vein-elbow',H,shoulder,elbow,.95,[-side*12,-20,0]);limb('brachial-vein-mid',H,shoulder,elbow,.5,[-side*23,-18,0]);limb('axillary-vein-end',H,shoulder,elbow,.10,[-side*20,-21,0]);n('subclavian-vein-node',clavicle,add(shoulder,[-side*26,-20,3]));
 e('forearm-deep-vein',f+' глубокая вена предплечья (условный ствол)','vein',['hand-vein','forearm-vein-wrist','forearm-vein-mid','forearm-vein-elbow'],2,2.5);
 e('brachial-vein',f+' плечевая вена (условный ствол)','vein',['forearm-vein-elbow','brachial-vein-elbow','brachial-vein-mid','axillary-vein-end'],3,4);
 e('axillary-vein',f+' подмышечная вена','vein',['axillary-vein-end','subclavian-vein-node'],4,5);
 e('subclavian-vein',f+' подключичная вена','vein',['subclavian-vein-node','venous-angle'],5,6);
 // Leg: hip, knee and ankle transition points from the same joint pivots.
 n('external-iliac-end',195,add(hip,[-side*15,-25,12]));limb('femoral-entry',F,hip,knee,.07,[-side*17,-23,0]);limb('femoral-mid',F,hip,knee,.47,[-side*20,-20,0]);limb('popliteal-entry',F,hip,knee,.94,[0,14,0]);limb('popliteal-fork',T,knee,ankle,.08,[0,15,0]);
 e('external-iliac-artery',f+' наружная подвздошная артерия','artery',['iliac-a','external-iliac-end'],4.5,4.2);
 e('femoral-artery',f+' бедренная артерия','artery',['external-iliac-end','femoral-entry','femoral-mid','popliteal-entry'],4.2,3.6);
 e('popliteal-artery',f+' подколенная артерия','artery',['popliteal-entry','popliteal-fork'],3.6,3);
 limb('anterior-tibial-mid',T,knee,ankle,.45,[0,-16,0]);limb('anterior-tibial-end',T,knee,ankle,.95,[0,-12,0]);n('dorsalis-pedis-end',foot,add(ankle,[0,-36,-12]));limb('posterior-tibial-mid',T,knee,ankle,.47,[-side*7,13,0]);limb('posterior-tibial-end',T,knee,ankle,.96,[-side*10,8,0]);n('plantar-end',foot,add(ankle,[-side*8,-25,-22]));limb('fibular-end',Fi,knee,ankle,.80,[side*12,8,0]);
 e('anterior-tibial-artery',f+' передняя большеберцовая артерия','artery',['popliteal-fork','anterior-tibial-mid','anterior-tibial-end'],2.3,1.8);
 e('dorsalis-pedis',f+' тыльная артерия стопы','artery',['anterior-tibial-end','dorsalis-pedis-end'],1.8,1.4);
 e('posterior-tibial-artery',f+' задняя большеберцовая артерия','artery',['popliteal-fork','posterior-tibial-mid','posterior-tibial-end'],2.4,1.9);
 e('plantar-artery',f+' подошвенная артерия (условный ствол)','artery',['posterior-tibial-end','plantar-end'],1.9,1.4);
 e('fibular-artery',f+' малоберцовая артерия','artery',['posterior-tibial-mid','fibular-end'],1.8,1.3);
 n('foot-vein',foot,add(ankle,[0,-27,-20]));limb('tibial-vein-ankle',T,knee,ankle,.95,[-side*13,14,0]);limb('tibial-vein-mid',T,knee,ankle,.5,[-side*10,19,0]);limb('popliteal-vein-entry',T,knee,ankle,.08,[5,22,0]);limb('popliteal-vein-exit',F,hip,knee,.94,[5,21,0]);limb('femoral-vein-mid',F,hip,knee,.47,[-side*27,-20,0]);limb('femoral-vein-exit',F,hip,knee,.07,[-side*25,-26,0]);n('external-iliac-vein-node',195,add(hip,[-side*24,-29,12]));
 e('tibial-deep-vein',f+' глубокая вена голени (условный ствол)','vein',['foot-vein','tibial-vein-ankle','tibial-vein-mid','popliteal-vein-entry'],2.8,3.5);
 e('popliteal-vein',f+' подколенная вена','vein',['popliteal-vein-entry','popliteal-vein-exit'],3.5,4.5);
 e('femoral-vein',f+' бедренная вена','vein',['popliteal-vein-exit','femoral-vein-mid','femoral-vein-exit','external-iliac-vein-node'],4.5,5.5);
 e('external-iliac-vein',f+' наружная подвздошная вена','vein',['external-iliac-vein-node','iliac-v'],5.5,6);
 }
 return net;
}
 function layout(bones,center,lumbar,thoracic,joints=[{"name":"Левый плечевой","p":[158,-76,1312],"ids":[77,90,99,29,30,32,33,34,61,63,65,67,69,72,76,82,89,91,96,97,98,103,108,109,111,125,126,128,129,130],"lo":-30,"hi":150,"d":-1},{"name":"Левый локтевой","p":[222,-77,1040],"ids":[90,99,29,30,32,33,34,61,63,65,67,69,72,76,82,89,91,96,97,98,103,108,109,111,125,126,128,129,130],"lo":0,"hi":140,"d":-1},{"name":"Левый лучезапястный","p":[250,-106,810],"ids":[29,30,32,33,34,61,63,65,67,69,72,76,82,89,91,96,97,98,103,108,109,111,125,126,128,129,130],"lo":-50,"hi":60,"d":-1},{"name":"Левый тазобедренный","p":[87.8,-78.9,811.2],"ids":[74,95,75,88,25,26,27,28,31,62,64,66,68,70,71,73,79,81,84,93,105,106,107,110,119,123,124,127,140,141],"lo":-20,"hi":110,"d":-1},{"name":"Левый коленный","p":[82,-82,373],"ids":[95,75,88,25,26,27,28,31,62,64,66,68,70,71,73,79,81,84,93,105,106,107,110,119,123,124,127,140,141],"lo":0,"hi":125,"d":1},{"name":"Левый голеностопный","p":[70,-79,-3],"ids":[25,26,27,28,31,62,64,66,68,70,71,73,79,81,84,93,105,106,107,110,119,123,124,127,140,141],"lo":-35,"hi":20,"d":-1},{"name":"Правый плечевой","p":[-158,-76,1312],"ids":[172,154,193,39,40,42,43,44,104,115,116,118,134,135,137,138,139,155,157,159,161,163,166,171,177,184,185,190,191,192],"lo":-30,"hi":150,"d":-1},{"name":"Правый локтевой","p":[-222,-77,1040],"ids":[154,193,39,40,42,43,44,104,115,116,118,134,135,137,138,139,155,157,159,161,163,166,171,177,184,185,190,191,192],"lo":0,"hi":140,"d":-1},{"name":"Правый лучезапястный","p":[-250,-106,810],"ids":[39,40,42,43,44,104,115,116,118,134,135,137,138,139,155,157,159,161,163,166,171,177,184,185,190,191,192],"lo":-50,"hi":60,"d":-1},{"name":"Правый тазобедренный","p":[-87.4,-79,811.4],"ids":[169,189,170,183,35,36,37,38,41,112,113,114,117,120,122,131,132,133,136,156,158,160,162,164,165,168,174,176,179,187],"lo":-20,"hi":110,"d":-1},{"name":"Правый коленный","p":[-82,-82,373],"ids":[189,170,183,35,36,37,38,41,112,113,114,117,120,122,131,132,133,136,156,158,160,162,164,165,168,174,176,179,187],"lo":0,"hi":125,"d":1},{"name":"Правый голеностопный","p":[-70,-79,-3],"ids":[35,36,37,38,41,112,113,114,117,120,122,131,132,133,136,156,158,160,162,164,165,168,174,176,179,187],"lo":-35,"hi":20,"d":-1}]){const L=thor.layout(bones,center,lumbar,thoracic),ab=base.layout(bones,center,lumbar,thoracic),nodes={},edges=[],T=thoracic.at(-1),U=thoracic[2],D=thoracic[9],S=195;
 const node=(id,bone,p,breath=0)=>{nodes[id]={bone,p,breath};return id;}, at=(id,bone,dx,dy,dz=0)=>node(id,bone,add(center(bone),[dx,dy,dz])), h=(id,offset)=>node(id,D,add(L.heart,offset),2), org=(id,part,offset,breath)=>{const a=ab.find(p=>p.id===part);return node(id,a.bone,add(a.origin,offset),breath??thor.abdominalTravel(a.bone,lumbar,thoracic));};
 const edge=(id,name,type,route,r0,r1=r0)=>edges.push({id,name,type,route,r0,r1,segments:Math.max(16,route.length*12)});
 h('aortic-root',[-8,-5,42]);at('aortic-arch-top',U,20,-40,15);at('aortic-arch-end',thoracic[4],22,-25);at('aorta-thorax',D,18,-23);at('aorta-hiatus',T,15,-26);at('aorta-celiac',lumbar[0],14,-32,18);at('aorta-renal',lumbar[1],14,-33,15);at('aorta-bifurcation',lumbar[3],12,-31,-12);
 edge('ascending-aorta','Восходящая аорта','artery',['aortic-root','aortic-arch-top'],12,11);
 edge('aortic-arch','Дуга аорты','artery',['aortic-arch-top','aortic-arch-end'],11,10);
 edge('thoracic-aorta','Грудная аорта','artery',['aortic-arch-end','aorta-thorax','aorta-hiatus'],10,9);
 edge('abdominal-aorta','Брюшная аорта','artery',['aorta-hiatus','aorta-celiac','aorta-renal','aorta-bifurcation'],9,7);
 at('brachiocephalic',thoracic[0],-12,-42,30);at('right-carotid',thoracic[0],-23,-39,65);at('right-subclavian',thoracic[0],-72,-31,22);at('left-carotid',thoracic[0],25,-40,65);at('left-subclavian',thoracic[0],72,-31,22);
 edge('brachiocephalic-trunk','Плечеголовной ствол','artery',['aortic-arch-top','brachiocephalic'],6,5);
 edge('right-common-carotid','Правая общая сонная артерия','artery',['brachiocephalic','right-carotid'],4,3.8);
 edge('right-subclavian-artery','Правая подключичная артерия','artery',['brachiocephalic','right-subclavian'],4.5,4);
 edge('left-common-carotid','Левая общая сонная артерия','artery',['aortic-arch-top','left-carotid'],4,3.8);
 edge('left-subclavian-artery','Левая подключичная артерия','artery',['aortic-arch-end','left-subclavian'],4.5,4);
 h('right-atrium-upper',[-21,-1,22]);h('right-atrium-lower',[-23,3,-8]);at('svc-top',U,-27,-46,25);at('ivc-hiatus',T,-24,-39);at('ivc-renal',lumbar[1],-22,-39,15);at('ivc-bifurcation',lumbar[3],-14,-39,-12);
 edge('superior-vena-cava','Верхняя полая вена','vein',['svc-top','right-atrium-upper'],10,11);
 edge('inferior-vena-cava','Нижняя полая вена','vein',['ivc-bifurcation','ivc-renal','ivc-hiatus','right-atrium-lower'],10,12);
 h('pulmonary-root',[-11,-22,35]);h('pulmonary-fork',[1,-19,54]);edge('pulmonary-trunk','Лёгочный ствол','pulmonary-artery',['pulmonary-root','pulmonary-fork'],11,10);
 for(const side of [-1,1]){const k=side<0?'right':'left',ru=side<0?'Правая':'Левая',gen=side<0?'Правый':'Левый',hilum=[L.sx+side*(L.lungOffset-L.lungWidth*.6),L.cy+3,L.baseZ+(L.apex-L.baseZ)*.52];
 node(k+'-pulmonary-hilum-a',D,hilum,3);edge(k+'-pulmonary-artery',ru+' лёгочная артерия','pulmonary-artery',['pulmonary-fork',k+'-pulmonary-hilum-a'],7,6);
 for(const [suffix,offset,txt] of [['upper',12,'верхняя'],['lower',-12,'нижняя']]){node(k+'-pv-'+suffix,D,add(hilum,[side*4,10,offset]),3);h(k+'-atrium-'+suffix,[12+side*9,13,22+offset*.45]);edge(k+'-pulmonary-vein-'+suffix,(side<0?'Правая':'Левая')+' '+txt+' лёгочная вена','pulmonary-vein',[k+'-pv-'+suffix,k+'-atrium-'+suffix],5,5.5);}
 org(k+'-renal-a',k+'-kidney',[-side*16,3,1]);org(k+'-renal-v',k+'-kidney',[-side*16,-4,-1]);node(k+'-renal-a-mid',lumbar[1],add(center(lumbar[1]),[side*34,-25,15]),3);edge(k+'-renal-artery',ru+' почечная артерия','artery',['aorta-renal',k+'-renal-a-mid',k+'-renal-a'],3.5,3);
 edge(k+'-renal-vein',ru+' почечная вена','vein',[k+'-renal-v','ivc-renal'],4,5);
 at(k+'-iliac-a',S,side*52,-42,-12);at(k+'-iliac-v',S,side*47,-49,-12);edge(k+'-iliac-artery',ru+' общая подвздошная артерия','artery',['aorta-bifurcation',k+'-iliac-a'],5.5,4.5);edge(k+'-iliac-vein',ru+' общая подвздошная вена','vein',[k+'-iliac-v','ivc-bifurcation'],6,7);
 }
 at('celiac-fork',lumbar[0],14,-65,18);edge('celiac-trunk','Чревный ствол','artery',['aorta-celiac','celiac-fork'],4,3.5);org('hepatic-end','liver',[22,18,-12],8);org('splenic-end','spleen',[-14,5,0],8);org('gastric-end','stomach',[0,0,45],8);
 edge('common-hepatic-artery','Общая печёночная артерия','artery',['celiac-fork','hepatic-end'],3,2.5);
 edge('splenic-artery','Селезёночная артерия','artery',['celiac-fork','splenic-end'],3,2.5);
 edge('left-gastric-artery','Левая желудочная артерия','artery',['celiac-fork','gastric-end'],2,1.8);
 at('sma-end',lumbar[2],8,-81,-4);at('ima-end',lumbar[3],9,-61,2);edge('superior-mesenteric-artery','Верхняя брыжеечная артерия','artery',['aorta-renal','sma-end'],4,2.5);edge('inferior-mesenteric-artery','Нижняя брыжеечная артерия','artery',['aorta-bifurcation','ima-end'],2.5,2);
 org('hepatic-vein-start','liver',[0,25,32],8);edge('hepatic-vein','Печёночная вена (условный ствол)','vein',['hepatic-vein-start','ivc-hiatus'],6,7);
 return extendNetwork({nodes,edges},bones,center,lumbar,thoracic,joints);}
 const colors={artery:[.84,.20,.17],vein:[.20,.40,.77],'pulmonary-artery':[.28,.43,.75],'pulmonary-vein':[.82,.25,.23]};
 function radius(e,t,pulse){const r=e.r0+(e.r1-e.r0)*t;return r*(1+(e.type==='artery'||e.type==='pulmonary-artery'?.035*pulse*Math.sin(Math.PI*t)**2:0));}
 function create(opts){const {gl,bones,center,lumbar,thoracic,anchor,bindOffset,restore,tint,render}=opts,inner=digest.create(opts),net=layout(bones,center,lumbar,thoracic,opts.joints),nodes=Object.fromEntries(Object.entries(net.nodes).map(([id,n])=>[id,{...n,a:anchor(n.bone,n.p),z:n.breath?[anchor(n.bone,[0,0,0]),anchor(n.bone,[0,0,1])]:null}])),parts=net.edges.map(e=>({...e,vbo:null,ebo:null,key:null}));let visible=false,selection=new Set(),uploads=0,drawCalls=0,error='';
 const regional=typeof AnatomyRegionalV169!=='undefined'?AnatomyRegionalV169:null;
 const hd=typeof AnatomyVesselsV166!=='undefined'?AnatomyVesselsV166.create(opts,net.edges,inner.vesselBend):null;
 const dom=typeof document==='undefined'?null:document,button=opts.vascularButton||dom?.getElementById('vascularLayer'),status=opts.vascularStatus||dom?.getElementById('vascularV80Status');
 function sync(){button?.setAttribute('aria-pressed',String(visible));if(status){status.hidden=!error;status.textContent=error?'V90: '+error:'';}}
 const mp26Residency=typeof AnatomyRenderer!=='undefined'&&typeof AnatomyRenderer.organLayerResidency==='function'&&(typeof location==='undefined'||new URLSearchParams(location.search).get('memoryTrim')!=='0')?AnatomyRenderer.organLayerResidency(gl,parts,()=>visible):null;
 // These proximal surfaces are already present on the V161 exterior. In a
 // combined view splice the remaining schematic network onto the actual caps.
 // Preserve independent isolation of any vessel selected in the vascular list.
 const proximal=new Set(['ascending-aorta','aortic-arch','superior-vena-cava','pulmonary-trunk',
  'left-pulmonary-artery','right-pulmonary-artery','left-pulmonary-vein-upper','left-pulmonary-vein-lower',
  'right-pulmonary-vein-upper','right-pulmonary-vein-lower']);
 const caps={'thoracic-aorta':[[35.0,-94.1,1272.2],0],'brachiocephalic-trunk':[[-11.8,-119.9,1322.1],0],
  'left-common-carotid':[[20.2,-107.3,1324.5],0],'left-subclavian-artery':[[39.7,-95.4,1316.9],0],
  'inferior-vena-cava':[[-24.3,-118.9,1207.7],-1]};
 function onHeart(m,[x,y,z]){
  if(inner.heartPoint)return inner.heartPoint([x,y,z]);
  return [0,1,2].map(k=>m[k]*x+m[k+4]*y+m[k+8]*z+m[k+12]);
 }
 function combined(){return !selection.size&&inner.detailedHeartVisible?.();}
 const face=hd&&regional?.face.create(opts,regional.faceItems,inner.vesselBend);
 function setVascularVisible(v){visible=!!v;error='';hd?.show(visible);face?.show(visible);sync();mp26Residency?.observe();render();}if(button){button.disabled=false;button.onclick=()=>setVascularVisible(!visible);}sync();
 function setVascularSelection(ids,activate=false){selection=new Set(ids);if(activate&&selection.size)setVascularVisible(true);else render();}
 function draw(){inner.draw();drawCalls=0;mp26Residency?.observe();if(!visible)return;const stamp=opts.layerProfiler?.start();try{
 if(hd?.loading()||face?.loading())return;
 if(face?.stats().error&&!error){error='V169 · Сосуды лица не загружены. Включена базовая модель.';sync();}
 if(hd?.ready()){
  const facial=face?.draw(selection,false);
  const calls=hd.draw(selection,!!combined(),facial!=null?regional.replaced:null);
  if(calls!==null){drawCalls=calls+(facial||0);return;}
 }
 const breath=inner.getBreath(),pulse=inner.getPulse(),posed=Object.fromEntries(Object.entries(nodes).map(([id,n])=>[id,n.z?add(n.a.now,mul(sub(n.z[1].now,n.z[0].now),-n.breath*breath)):n.a.now.slice()]));
 const matrix=combined()?inner.heartPose():null;
 if(matrix)posed['svc-top']=onHeart(matrix,[-31.8,-122.1,1296.6]);
 for(const p of parts){
  if((selection.size&&!selection.has(p.id))||(matrix&&proximal.has(p.id)))continue;
  const points=p.route.map(id=>posed[id]);
  if(matrix&&caps[p.id]){
   const [q,end]=caps[p.id];points[end<0?points.length-1:end]=onHeart(matrix,q);
  }
  const arterial=p.type==='artery'||p.type==='pulmonary-artery',phase=arterial?(p.peripheral?Math.round(pulse*5)/5:pulse):0,key=points.flat().join(',')+'|'+phase;if(typeof AnatomyRenderer!=='undefined'&&typeof AnatomyRenderer.deferTube==='function'&&AnatomyRenderer.deferTube(gl,p,key,points,t=>radius(p,t,phase),p.segments,12,digest.tubeBounds,()=>digest.tube(points,t=>radius(p,t,phase),p.segments,12)))continue;p.deferredGeometry=null;if(key!==p.key){p.geometry=digest.tube(points,t=>radius(p,t,phase),p.segments,12);p.key=key;p.dirty=true;}const m=p.geometry;if(typeof AnatomyRenderer!=='undefined'&&typeof AnatomyRenderer.geometryVisible==='function'&&!AnatomyRenderer.geometryVisible(gl,m))continue;if(!p.vbo){p.dirty=true;p.vbo=gl.createBuffer();p.ebo=gl.createBuffer();if(!p.vbo||!p.ebo)throw Error('WebGL buffers');gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,p.ebo);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,m.tri,gl.STATIC_DRAW);}gl.bindBuffer(gl.ARRAY_BUFFER,p.vbo);if(p.dirty){if(typeof AnatomyRenderer!=='undefined'&&typeof AnatomyRenderer.uploadOrganPacked==='function')AnatomyRenderer.uploadOrganPacked(gl,m);else{const out=new Float32Array(m.vertices.length*6);for(let i=0;i<m.vertices.length;i++){out.set(m.vertices[i],i*6);out.set(m.normals[i],i*6+3);}gl.bufferData(gl.ARRAY_BUFFER,out,gl.DYNAMIC_DRAW);}p.dirty=false;uploads++;}bindOffset(0);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,p.ebo);gl.uniform3fv(tint,colors[p.type]);if(typeof AnatomyRenderer!=='undefined'&&typeof AnatomyRenderer.drawGeometryRanges==='function')drawCalls+=AnatomyRenderer.drawGeometryRanges(gl,m);else{gl.drawElements(gl.TRIANGLES,m.tri.length,gl.UNSIGNED_SHORT,0);drawCalls++;}}}catch(e){error=String(e.message||e);visible=false;sync();}finally{try{restore();}finally{opts.layerProfiler?.finish('layer:vascular',stamp);}}}
 function diagnostics(){
  const v166=hd?.stats(),v169=face?.stats();
  if(v166?.loaded&&v169?.loaded){
   const keep=parts.map((p,i)=>({id:p.id,type:p.type,route:p.route,deferred:false,triangles:hd.triangles(i),endpoints:null})).filter(p=>!regional.replaced.has(p.id));
   const added=regional.faceItems.map((p,i)=>({...p,deferred:false,triangles:face.triangles(i),endpoints:null}));
   return {...inner.diagnostics(),vascular:{visible,uploads:uploads+v166.uploads+v169.uploads,drawCalls,error,v166,v169,
    memory:mp26Residency?.stats()||null,parts:keep.concat(added),registration:'V166 + V169 facial branches, skull and mandible frames'}};
  }
  if(v166?.loaded)return {...inner.diagnostics(),vascular:{visible,uploads:uploads+v166.uploads,drawCalls,error,v166,v169,
   memory:mp26Residency?.stats()||null,parts:parts.map((p,i)=>({id:p.id,type:p.type,route:p.route,deferred:false,triangles:hd.triangles(i),endpoints:null})),
   registration:'V166 exterior surfaces, shared torso bend, regional bone attachments; contacts provisional'}};
  return {...inner.diagnostics(),vascular:{visible,uploads,drawCalls,error,v166,v169,memory:mp26Residency?.stats()||null,parts:parts.map(p=>({id:p.id,type:p.type,route:p.route,deferred:!!p.deferredGeometry,triangles:p.geometry?.tri.length/3||0,endpoints:p.geometry?[p.geometry.centers[0],p.geometry.centers.at(-1)]:null})),registration:'procedural central/peripheral tubes, bone and joint bridge anchors; no verified tissue collisions, fused lumens or hemodynamics'}};}
 function auditBounds(){
 if(visible&&hd?.ready()&&typeof anatomyAuditBoundsV110==='function'){
  const active=face?.ready();
  const surfaces=hd.audit(selection,!!combined(),active?regional.replaced:null);
  if(active)surfaces.push(...face.audit(selection,false));
  return [...(inner.auditBounds?.()||[]),...anatomyAuditBoundsV110(surfaces,true,selection,'vascular')];
 }
 const shown=combined()?parts.filter(p=>!proximal.has(p.id)):parts;if(visible)for(const p of shown)if(!selection.size||selection.has(p.id))p.deferredGeometry?.();return [...(inner.auditBounds?.()||[]),...(typeof anatomyAuditBoundsV110==='function'?anatomyAuditBoundsV110(shown,visible,selection,'vascular'):[])];}
 return {...inner,draw,setVascularVisible,setVascularSelection,diagnostics,auditBounds};}
 return {names:digest.names,layout,radius,create};
})(typeof AnatomyAbdominalV50!=='undefined'?AnatomyAbdominalV50:require('./abdominal-v50.js'),typeof AnatomyThoracicV70!=='undefined'?AnatomyThoracicV70:require('./thoracic-v70.js'),typeof AnatomyOrgansV70!=='undefined'?AnatomyOrgansV70:require('./digestive-v70.js'));
if(typeof module!=='undefined')module.exports=AnatomyVascularV90;
