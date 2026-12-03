// Organs Lite V80: original procedural major-vessel network, separate visibility and shared route anchors.
const AnatomyVascularV80=(function vascularV80(base,thor,digest){
 const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,k)=>a.map(x=>x*k);
 function layout(bones,center,lumbar,thoracic){const L=thor.layout(bones,center,lumbar,thoracic),ab=base.layout(bones,center,lumbar,thoracic),nodes={},edges=[],T=thoracic.at(-1),U=thoracic[2],D=thoracic[9],S=195;
 const node=(id,bone,p,breath=0)=>{nodes[id]={bone,p,breath};return id;}, at=(id,bone,dx,dy,dz=0)=>node(id,bone,add(center(bone),[dx,dy,dz])), h=(id,offset)=>node(id,D,add(L.heart,offset),2), org=(id,part,offset,breath=0)=>{const a=ab.find(p=>p.id===part);return node(id,a.bone,add(a.origin,offset),breath);};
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
 org(k+'-renal-a',k+'-kidney',[-side*16,3,1]);org(k+'-renal-v',k+'-kidney',[-side*16,-4,-1]);at(k+'-renal-a-mid',lumbar[1],side*34,-25,15);edge(k+'-renal-artery',ru+' почечная артерия','artery',['aorta-renal',k+'-renal-a-mid',k+'-renal-a'],3.5,3);
 edge(k+'-renal-vein',ru+' почечная вена','vein',[k+'-renal-v','ivc-renal'],4,5);
 at(k+'-iliac-a',S,side*52,-42,-12);at(k+'-iliac-v',S,side*47,-49,-12);edge(k+'-iliac-artery',ru+' общая подвздошная артерия','artery',['aorta-bifurcation',k+'-iliac-a'],5.5,4.5);edge(k+'-iliac-vein',ru+' общая подвздошная вена','vein',[k+'-iliac-v','ivc-bifurcation'],6,7);
 }
 at('celiac-fork',lumbar[0],14,-65,18);edge('celiac-trunk','Чревный ствол','artery',['aorta-celiac','celiac-fork'],4,3.5);org('hepatic-end','liver',[22,18,-12],8);org('splenic-end','spleen',[-14,5,0],8);org('gastric-end','stomach',[0,0,45],8);
 edge('common-hepatic-artery','Общая печёночная артерия','artery',['celiac-fork','hepatic-end'],3,2.5);
 edge('splenic-artery','Селезёночная артерия','artery',['celiac-fork','splenic-end'],3,2.5);
 edge('left-gastric-artery','Левая желудочная артерия','artery',['celiac-fork','gastric-end'],2,1.8);
 at('sma-end',lumbar[2],8,-81,-4);at('ima-end',lumbar[3],9,-61,2);edge('superior-mesenteric-artery','Верхняя брыжеечная артерия','artery',['aorta-renal','sma-end'],4,2.5);edge('inferior-mesenteric-artery','Нижняя брыжеечная артерия','artery',['aorta-bifurcation','ima-end'],2.5,2);
 org('hepatic-vein-start','liver',[0,25,32],8);edge('hepatic-vein','Печёночная вена (условный ствол)','vein',['hepatic-vein-start','ivc-hiatus'],6,7);
 return {nodes,edges};}
 const colors={artery:[.84,.20,.17],vein:[.20,.40,.77],'pulmonary-artery':[.28,.43,.75],'pulmonary-vein':[.82,.25,.23]};
 function radius(e,t,pulse){if(routeCore)return routeCore.vascularRadius(e,t,pulse);const r=e.r0+(e.r1-e.r0)*t;return r*(1+(e.type==='artery'||e.type==='pulmonary-artery'?.035*pulse*Math.sin(Math.PI*t)**2:0));}
 const routeCore=typeof AnatomyRouteCore!=='undefined'?AnatomyRouteCore:typeof module!=='undefined'?require('./anatomy-route-core.js'):null;
 function create(opts){const {gl,bones,center,lumbar,thoracic,anchor,bindOffset,restore,tint,render}=opts,inner=digest.create(opts),net=layout(bones,center,lumbar,thoracic),nodes=Object.fromEntries(Object.entries(net.nodes).map(([id,n])=>[id,{...n,a:anchor(n.bone,n.p),z:n.breath?[anchor(n.bone,[0,0,0]),anchor(n.bone,[0,0,1])]:null}])),parts=net.edges.map(e=>({...e,vbo:null,ebo:null,key:null}));const routeCache=routeCore?.create();let visible=false,selection=new Set(),uploads=0,drawCalls=0,error='';
 const dom=typeof document==='undefined'?null:document,button=opts.vascularButton||dom?.getElementById('vascularLayer'),status=opts.vascularStatus||dom?.getElementById('vascularV80Status');
 function sync(){button?.setAttribute('aria-pressed',String(visible));if(status){status.hidden=!error;status.textContent=error?'V80: '+error:'';}}
 function setVascularVisible(v){visible=!!v;error='';sync();render();}if(button){button.disabled=false;button.onclick=()=>setVascularVisible(!visible);}sync();
 function setVascularSelection(ids,activate=false){selection=new Set(ids);if(activate&&selection.size)setVascularVisible(true);else render();}
 function draw(){inner.draw();drawCalls=0;if(!visible)return;try{const d=inner.diagnostics(),breath=d.thorax.breath,pulse=d.thorax.pulse,posed=Object.fromEntries(Object.entries(nodes).map(([id,n])=>[id,n.z?add(n.a.now,mul(sub(n.z[1].now,n.z[0].now),-n.breath*breath)):n.a.now.slice()]));for(const p of parts){if(selection.size&&!selection.has(p.id))continue;const points=p.route.map(id=>posed[id]),arterial=p.type==='artery'||p.type==='pulmonary-artery',phase=arterial?pulse:0;if(routeCache){routeCache.update(p,points,phase,()=>digest.tube(points,t=>radius(p,t,phase),p.segments,12),p.route.map(id=>net.nodes[id].p));}else{const key=points.flat().join(',')+'|'+phase;if(key!==p.key){p.geometry=digest.tube(points,t=>radius(p,t,phase),p.segments,12);p.key=key;p.dirty=true;}}const m=p.geometry;if(typeof AnatomyRenderer!=='undefined'&&typeof AnatomyRenderer.geometryVisible==='function'&&!AnatomyRenderer.geometryVisible(gl,m))continue;if(!p.vbo){p.vbo=gl.createBuffer();p.ebo=gl.createBuffer();if(!p.vbo||!p.ebo)throw Error('WebGL buffers');gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,p.ebo);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,m.tri,gl.STATIC_DRAW);}gl.bindBuffer(gl.ARRAY_BUFFER,p.vbo);if(p.dirty){if(typeof AnatomyRenderer!=='undefined'&&typeof AnatomyRenderer.uploadOrganPacked==='function')AnatomyRenderer.uploadOrganPacked(gl,m);else{const out=routeCache?routeCache.pack(m):new Float32Array(m.vertices.length*6);if(!routeCache)for(let i=0;i<m.vertices.length;i++){out.set(m.vertices[i],i*6);out.set(m.normals[i],i*6+3);}gl.bufferData(gl.ARRAY_BUFFER,out,gl.DYNAMIC_DRAW);}p.dirty=false;uploads++;}bindOffset(0);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,p.ebo);gl.uniform3fv(tint,colors[p.type]);gl.drawElements(gl.TRIANGLES,m.tri.length,gl.UNSIGNED_SHORT,0);drawCalls++;}}catch(e){error=String(e.message||e);visible=false;sync();}finally{restore();}}
 function diagnostics(){return {...inner.diagnostics(),vascular:{visible,uploads,drawCalls,error,routeCache:routeCache?.stats(),parts:parts.map(p=>({id:p.id,type:p.type,routeLength:routeCache?.route(p),route:p.route,triangles:p.geometry?.tri.length/3||0,endpoints:p.geometry?[p.geometry.centers[0],p.geometry.centers.at(-1)]:null})),registration:'procedural closed exterior tubes; approximate landmarks and shared centerline nodes, not fused lumens or hemodynamics'}};}
 return {...inner,draw,setVascularVisible,setVascularSelection,diagnostics};}
 return {names:digest.names,layout,radius,create};
})(typeof AnatomyAbdominalV50!=='undefined'?AnatomyAbdominalV50:require('./abdominal-v50.js'),typeof AnatomyThoracicV70!=='undefined'?AnatomyThoracicV70:require('./thoracic-v70.js'),typeof AnatomyOrgansV70!=='undefined'?AnatomyOrgansV70:require('./digestive-v70.js'));
if(typeof module!=='undefined')module.exports=AnatomyVascularV80;
