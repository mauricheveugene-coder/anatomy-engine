// Organs Lite V70: original procedural digestive routes and coordinated endpoints.
const AnatomyOrgansV70=(function digestiveV70(base,thorax){
 const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,k)=>a.map(x=>x*k),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>mul(a,1/(Math.hypot(...a)||1)),mix=(a,b,t)=>add(mul(a,1-t),mul(b,t)),clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
 const digestiveNames=[['esophagus','Пищевод'],['duodenum','Двенадцатиперстная кишка'],['small-intestine','Тонкая кишка'],['colon','Толстая кишка'],['rectum','Прямая кишка']],names=[...thorax.names,...digestiveNames];
 function curve(points,t){const n=points.length-1,u=Math.min(n-1e-10,Math.max(0,t*n)),i=Math.floor(u),s=u-i,a=points[Math.max(0,i-1)],b=points[i],c=points[i+1],d=points[Math.min(n,i+2)];if(t===0)return points[0].slice();if(t===1)return points[n].slice();return b.map((x,k)=>.5*(2*x+(-a[k]+c[k])*s+(2*a[k]-5*x+4*c[k]-d[k])*s*s+(-a[k]+3*x-3*c[k]+d[k])*s*s*s));}
 // V157: distribute bowel rings by physical centreline distance, not control-point index.
 function sampleRoute(points,segments){
  const n=Math.max(segments*4,(points.length-1)*12),ts=[0],dist=[0];let prev=curve(points,0),length=0;
  for(let i=1;i<=n;i++){const t=i/n,q=curve(points,t);length+=Math.hypot(...sub(q,prev));ts.push(t);dist.push(length);prev=q;}
  if(length<1e-8)throw Error('Degenerate digestive route');
  let j=1;return Array.from({length:segments+1},(_,i)=>{if(i===0)return {t:0,s:0,p:points[0].slice()};if(i===segments)return {t:1,s:1,p:points.at(-1).slice()};const d=length*i/segments;while(j<n&&dist[j]<d)j++;const t=ts[j-1]+(ts[j]-ts[j-1])*(d-dist[j-1])/Math.max(1e-12,dist[j]-dist[j-1]);return {t,s:i/segments,p:curve(points,t)};});
 }
 function tube(points,radius,segments=80,sides=16,surface=null,even=false){const samples=even?sampleRoute(points,segments):Array.from({length:segments+1},(_,i)=>({t:i/segments,s:i/segments,p:curve(points,i/segments)})),centers=samples.map(q=>q.p),v=[],f=[];let prev=null;for(let i=0;i<=segments;i++){const tangent=unit(sub(centers[Math.min(segments,i+1)],centers[Math.max(0,i-1)]));let u=prev?sub(prev,mul(tangent,dot(prev,tangent))):cross(tangent,Math.abs(tangent[0])<.9?[1,0,0]:[0,1,0]);if(Math.hypot(...u)<1e-8)u=cross(tangent,Math.abs(tangent[0])<.9?[1,0,0]:[0,1,0]);u=unit(u);prev=u;const w=unit(cross(tangent,u)),r=radius(samples[i].t);for(let j=0;j<sides;j++){const a=j*Math.PI*2/sides,rr=surface?surface(samples[i].s,a,r,samples[i].t):r;v.push(add(centers[i],add(mul(u,rr*Math.cos(a)),mul(w,rr*Math.sin(a)))));}}
 for(let i=0;i<segments;i++)for(let j=0;j<sides;j++){const a=i*sides+j,b=i*sides+(j+1)%sides,c=a+sides,d=b+sides;f.push(a,b,c,b,d,c);}for(const i of [0,segments]){const k=v.length;v.push(centers[i]);for(let j=0;j<sides;j++){const a=i*sides+j,b=i*sides+(j+1)%sides;f.push(...(i===0?[k,b,a]:[k,a,b]));}}return {...base.mesh(v,f),centers};}
 // V157: three external longitudinal taeniae and sacculations between them.
 // Gross anatomy: NCBI NBK470577, NBK537245; original procedural approximation.
 // No mucosa, lumen, villi, internal wall or new assets.
 const smooth01=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
 function bowelSurface(id,s,a,r,t=s){
  const fade=smooth01(s/.045)*smooth01((1-s)/.14);
  if(id==='colon'){
   const band=Math.exp(-((Math.sin(1.5*a)/.26)**2));
   const phase=2*Math.PI*24*s+.42*Math.sin(2*Math.PI*5*s)+.18*Math.sin(2*Math.PI*9*s);
   const haustrum=.5+.5*Math.cos(phase);
   const relief=(-.065+.155*haustrum)*(1-band)-.035*band;
   return r*(1+fade*relief);
  }
  if(id==='small-intestine')return r*(1-fade*(.015*(1+Math.cos(2*a+.5*Math.sin(10*s)))+.007*(1+Math.sin(18*Math.PI*s))));
  return r;
 }
 function digestiveRadius(p,t){return p.radius*(p.id==='colon'?(1-.55*smooth01((t-.82)/.18)):p.id==='esophagus'?.88+.12*Math.sin(Math.PI*t):p.id==='duodenum'?(.58+.42*smooth01(t*8))*(1-(1/6)*smooth01((t-.70)/.30)):p.id==='rectum'?(.7+.3*Math.sin(Math.PI*t))*(1-.45*Math.max(0,(t-.75)/.25)):1);}
 function digestiveGeometry(p,points){
  const detail=p.id==='colon'||p.id==='small-intestine',segments=p.id==='colon'?224:p.id==='small-intestine'?320:p.segments;
  return tube(points,t=>digestiveRadius(p,t),segments,detail?24:16,detail?(s,a,r,t)=>bowelSurface(p.id,s,a,r,t):null,detail);
 }
 function layout(bones,center,lumbar,thoracic){const ab=base.layout(bones,center,lumbar,thoracic),st=ab.find(p=>p.id==='stomach'),sp=center(lumbar[0]),sac=center(195),T=thoracic.at(-1),L=lumbar[1],P=195,upper=center(thoracic[0]),sx=sp[0],front=bones[lumbar[0]][2][1],top=sp[2]-15,low=sac[2]+30,H=Math.max(95,top-low),z=t=>low+H*t,y=front-36;
 const shift=sub(center(T),[-.6249,-62.31215,1089.71503]);
 const rectRef=[[1.49,-58.5,880.81],[-.55,-56.27,866.127],[-3.21,-51.13,851.445],[-1.77,-41.13,836.76],[.32,-41.32,822.08],[-1.58,-44.32,807.40],[-3.09,-51.31,792.715],[-1.57,-49.996,778.03],[.625,-42.77,763.35]];
 const rectPath=rectRef.map(q=>add(q,shift)),rectStart=rectPath[0];
 const hipWidth=bones.filter(b=>/hip bone/i.test(b[0])).reduce((m,b)=>Math.max(m,Math.abs(b[2][0]-sx),Math.abs(b[3][0]-sx)),0),w=clamp(hipWidth*.57,65,90);
 const cardia=add(st.origin,base.stomachAnchors?.cardia||[15,2,47]),pylorus=add(st.origin,base.stomachAnchors?.pylorus||[-25,3,-23]),duodEnd=[sx-18,y+12,z(.82)],ileum=[sx-w*.76,y-5,z(.15)];
 const points=(a,b)=>({bone:a,p:b});const stomach=p=>({...points(T,p),breath:8});
 const cervical=['Sixth cervical vertebra','Seventh cervical vertebra'].map(name=>bones.findIndex(b=>b[0].toLowerCase()===name.toLowerCase())).filter(i=>i>=0);
 const es=[...[...cervical,...thoracic.slice(0,8)].map(i=>points(i,[center(i)[0]+3,bones[i][2][1]-12,center(i)[2]])),stomach(cardia)];
 const duo=[stomach(pylorus),points(L,[sx-43,y+8,z(.92)]),points(L,[sx-47,y+12,z(.69)]),points(L,[sx-24,y+17,z(.68)]),points(L,duodEnd)];
 // V144: non-planar compact route; preserve original duodenal and ileocecal endpoints.
 const small=[points(L,duodEnd)];for(let j=0;j<=38;j++){const t=j/38,a=2.2+2*Math.PI*2.7*t;small.push(points(t<.55?L:P,[sx+42*Math.cos(a)*(1-.10*Math.sin(t*7)),y-6+26*Math.sin(a),z(.79-.59*t)]));}small.push(points(P,ileum));
 const colon=[points(P,ileum),points(P,[sx-w*.95,y+10,z(.19)]),points(L,[sx-w,y+9,z(.65)]),points(L,[sx-w*.93,y+4,z(.91)]),points(L,[sx-18,y-12,z(.96)]),points(L,[sx+w*.90,y+3,z(.90)]),points(L,[sx+w,y+12,z(.60)]),points(P,[sx+w*.90,y+14,z(.16)]),points(P,[sx+w*.55,y+25,z(.06)]),points(P,[sx+20,y+48,Math.max(rectStart[2]+12,z(.03))]),points(P,rectStart)];
 const rect=rectPath.map(p=>points(P,p));
 return [{id:'esophagus',route:es,radius:8,segments:96,color:[.72,.47,.40]},{id:'duodenum',route:duo,radius:12,segments:48,color:[.79,.52,.39]},{id:'small-intestine',route:small,radius:10,segments:240,color:[.77,.49,.39]},{id:'colon',route:colon,radius:17,segments:112,color:[.63,.43,.33]},{id:'rectum',route:rect,radius:12,segments:64,color:[.63,.43,.33]}];}
 function create(opts){const {gl,bones,center,lumbar,thoracic,anchor,bindOffset,restore,tint,render}=opts,inner=thorax.create(opts),parts=layout(bones,center,lumbar,thoracic).map(p=>({...p,anchors:p.route.map(q=>anchor(q.bone,q.p)),vbo:null,ebo:null,key:null})),zFrame=[anchor(thoracic.at(-1),[0,0,0]),anchor(thoracic.at(-1),[0,0,1])];let visible=false,selection=new Set(),uploads=0,drawCalls=0,error='',atlasBowel=false;const atlas=typeof AnatomyBowelAtlasV145!=='undefined'?AnatomyBowelAtlasV145:null,atlasFrame=[[0,0,0],[1,0,0],[0,1,0],[0,0,1]].map(p=>anchor(lumbar[1],p)),atlasShift=sub(center(thoracic.at(-1)),[-.6249,-62.31215,1089.71503]);
 const dom=typeof document==='undefined'?null:document,button=opts.digestiveButton||dom?.getElementById('digestiveV70Toggle'),status=opts.digestiveStatus||dom?.getElementById('digestiveV70Status');
 function sync(){button?.setAttribute('aria-pressed',String(visible));if(status){status.hidden=!error;status.textContent=error?'V70: '+error:'';}}
 function setDigestiveVisible(v){visible=!!v;error='';sync();render();}if(button)button.onclick=()=>setDigestiveVisible(!visible);const atlasButton=opts.atlasButton||dom?.getElementById('atlasBowelV145');function setAtlasBowel(v){const next=!!v&&!!atlas;if(next!==atlasBowel){atlasBowel=next;const p=parts.find(p=>p.id==='small-intestine');if(p.vbo)gl.deleteBuffer(p.vbo);if(p.ebo)gl.deleteBuffer(p.ebo);p.vbo=p.ebo=null;p.key=null;p.geometry=null;}if(atlasButton){atlasButton.disabled=!atlas;atlasButton.setAttribute('aria-pressed',String(atlasBowel));}if(atlasBowel)setDigestiveVisible(true);else render();return atlasBowel;}if(atlasButton){atlasButton.disabled=!atlas;atlasButton.onclick=()=>setAtlasBowel(!atlasBowel);}sync();
 function setSelection(ids,activate=false){selection=new Set(ids);inner.setSelection(ids,activate);if(activate&&[...selection].some(id=>digestiveNames.some(n=>n[0]===id)))setDigestiveVisible(true);else render();}
 function updatePart(p,breath,axis){if(p.id==='small-intestine'&&atlasBowel){const f=atlasFrame.map(a=>a.now),key='atlas|'+f.flat().join(',');if(key!==p.key){const o=f[0],axes=f.slice(1).map(a=>sub(a,o));p.geometry=atlas.geometry(base.mesh,atlasShift,q=>o.map((x,k)=>x+q[0]*axes[0][k]+q[1]*axes[1][k]+q[2]*axes[2][k]));p.key=key;p.dirty=true;}return;}const points=p.anchors.map((a,i)=>add(a.now,mul(axis,-(p.route[i].breath||0)*breath))),key=points.flat().join(',');if(key!==p.key){p.geometry=digestiveGeometry(p,points);p.key=key;p.dirty=true;}}
 function fitBounds(){const breath=inner.getBreath(),axis=sub(zFrame[1].now,zFrame[0].now);for(const p of parts)updatePart(p,breath,axis);return [...inner.fitBounds(),...anatomyAuditBoundsV110(parts,true,new Set(),'digestive')];}
 function draw(){inner.draw();drawCalls=0;if(!visible)return;try{const breath=inner.getBreath(),axis=sub(zFrame[1].now,zFrame[0].now);for(const p of parts){if(selection.size&&!selection.has(p.id))continue;updatePart(p,breath,axis);const m=p.geometry;if(!p.vbo){p.vbo=gl.createBuffer();p.ebo=gl.createBuffer();if(!p.vbo||!p.ebo)throw Error('WebGL buffers');gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,p.ebo);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,m.tri,gl.STATIC_DRAW);}gl.bindBuffer(gl.ARRAY_BUFFER,p.vbo);if(p.dirty){const size=m.vertices.length*6;const out=p.packed?.length===size?p.packed:(p.packed=new Float32Array(size));for(let i=0;i<m.vertices.length;i++){out.set(m.vertices[i],i*6);out.set(m.normals[i],i*6+3);}gl.bufferData(gl.ARRAY_BUFFER,out,gl.DYNAMIC_DRAW);p.dirty=false;uploads++;}bindOffset(0);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,p.ebo);gl.uniform3fv(tint,p.color);if(typeof AnatomyRenderer!=='undefined'&&typeof AnatomyRenderer.drawOrganSurface==='function')AnatomyRenderer.drawOrganSurface(gl,p.id,()=>gl.drawElements(gl.TRIANGLES,m.tri.length,gl.UNSIGNED_SHORT,0));else gl.drawElements(gl.TRIANGLES,m.tri.length,gl.UNSIGNED_SHORT,0);drawCalls++;}}catch(e){error=String(e.message||e);visible=false;sync();}finally{restore();}}
 function diagnostics(){return {...inner.diagnostics(),digestive:{visible,uploads,drawCalls,error,parts:parts.map(p=>({id:p.id,triangles:p.geometry?.tri.length/3||0,endpoints:p.geometry?.centers?[p.geometry.centers[0],p.geometry.centers.at(-1)]:null})),atlasBowel,registration:atlasBowel?'V145 exact BodyParts3D jejunum/ileum study; neutral T12 translation, rigid lumbar frame; colon/duodenum contacts unresolved':'V157 external longitudinal bands and inter-band haustra, arc-length bowel rings, tapered duodenojejunal transition; no lumen, physical peristalsis or validated packing'}};}
 function auditBounds(){return [...(inner.auditBounds?.()||[]),...(typeof anatomyAuditBoundsV110==='function'?anatomyAuditBoundsV110(parts,visible,selection,'digestive'):[])];}
 return {...inner,draw,setSelection,setDigestiveVisible,setAtlasBowel,diagnostics,auditBounds,fitBounds};}
 return {names,digestiveNames,layout,tube,sampleRoute,digestiveRadius,digestiveGeometry,create};
})(typeof AnatomyAbdominalV50!=='undefined'?AnatomyAbdominalV50:require('./abdominal-v50.js'),typeof AnatomyThoracicV70!=='undefined'?AnatomyThoracicV70:require('./thoracic-v70.js'));
if(typeof module!=='undefined')module.exports=AnatomyOrgansV70;
