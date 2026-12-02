// Organs Lite V45: original procedural abdominal mesh layer; experimental registration.
const AnatomyAbdominalV45=(function buildAbdominal(){
 const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),unit=a=>{const d=Math.hypot(...a)||1;return a.map(x=>x/d)};
 function shape(kind,side=1){const N=kind==='adrenal'?64:32,M=kind==='adrenal'?48:24,vertices=[],tri=[];const dims=kind==='kidney'?[27,19,53]:kind==='adrenal'?[17,10,15]:[88,48,57];
 function point(t,p){const s=Math.sin(t),x=s*Math.cos(p),y=s*Math.sin(p),z=Math.cos(t);if(kind==='kidney'){const medial=Math.max(0,-side*x),notch=14*Math.pow(medial,3)*Math.exp(-((z/.37)**2+(y/.63)**2));return [dims[0]*x+side*notch+side*z*5,dims[1]*y+3*z,dims[2]*z];}
 if(kind==='adrenal'){
 // V150: original gross morphology, asymmetric pyramidal / crescentic glands.
 // V153: smooth shallow inferior impressions and gland-specific ridge, no added external assets.
 const inferior=Math.max(0,-z),medial=Math.max(0,-side*x);
 const indent=.075*inferior*medial*s*s;
 if(side<0){const taper=.78-.18*z+.06*Math.cos(3*p)*s*s;return [dims[0]*x*taper*(1-indent)+side*3*z,dims[1]*y*(.83-.13*z)*(1-.055*s*s*Math.exp(-((x/.35)**2))),dims[2]*z+1.1*inferior*medial*s*s];}
 const crescent=4.5*(1-z*z),taper=.76+.12*z;
 return [dims[0]*x*taper*(1-indent)+side*(3*z+crescent),dims[1]*y*(.76+.12*z)*(1-.06*s*s*Math.exp(-((x/.45)**2))),dims[2]*z+1.0*inferior*medial*s*s];
 }const taper=1-.30*Math.max(0,-z);return [dims[0]*x*taper,dims[1]*y*(.95+.10*x),dims[2]*z+9*x];}
 vertices.push(point(0,0));for(let j=1;j<M;j++)for(let i=0;i<N;i++)vertices.push(point(Math.PI*j/M,2*Math.PI*i/N));vertices.push(point(Math.PI,0));for(let i=0;i<N;i++){const k=(i+1)%N;tri.push(0,1+i,1+k);for(let j=0;j<M-2;j++){const a=1+j*N+i,b=1+j*N+k,c=a+N,d=b+N;tri.push(a,c,b,b,c,d);}tri.push(vertices.length-1,1+(M-2)*N+k,1+(M-2)*N+i);}
 let vol=0;const normals=vertices.map(()=>[0,0,0]);for(let i=0;i<tri.length;i+=3){const [a,b,c]=tri.slice(i,i+3),n=cross(sub(vertices[b],vertices[a]),sub(vertices[c],vertices[a]));vol+=dot(vertices[a],cross(vertices[b],vertices[c]))/6;for(const k of [a,b,c])normals[k]=add(normals[k],n);}if(vol<0){for(let i=0;i<tri.length;i+=3)[tri[i+1],tri[i+2]]=[tri[i+2],tri[i+1]];for(let i=0;i<normals.length;i++)normals[i]=normals[i].map(x=>-x);}
 return {vertices,normals:normals.map(unit),tri:new Uint16Array(tri),volume:Math.abs(vol)};}
 function layout(bones,center,lumbar,thoracic){const L=lumbar[0],T=thoracic[thoracic.length-1],lc=center(L),tc=center(T);const width=bones[L][3][0]-bones[L][2][0],dx=Math.max(65,width/2+32),front=bones[L][2][1];const k=(side)=>[lc[0]+side*dx,front+4,lc[2]+(side<0?-13:3)];return [
 {id:'right-kidney',kind:'kidney',side:-1,bone:L,origin:k(-1),color:[.69,.25,.24]},
 {id:'left-kidney',kind:'kidney',side:1,bone:L,origin:k(1),color:[.69,.25,.24]},
 ...[-1,1].map(side=>({id:(side<0?'right':'left')+'-adrenal',kind:'adrenal',side,bone:L,origin:add(k(side),[-side*7,-2,61]),color:[.83,.66,.28]})),
 {id:'liver',kind:'liver',side:-1,bone:T,origin:[lc[0]-48,front-65,tc[2]+28],color:[.48,.23,.17]}];}
 function create({gl,bones,center,lumbar,thoracic,anchor,bindOffset,restore,tint,render,button,status}){let visible=false,uploads=0,drawCalls=0,error='';const parts=layout(bones,center,lumbar,thoracic).map(p=>{const m=shape(p.kind,p.side),frame=[p.origin,...[0,1,2].map(k=>p.origin.map((x,i)=>x+(i===k?1:0)))].map(q=>anchor(p.bone,q));return {...p,...m,frame,key:null,vbo:null,ebo:null,world:new Float32Array(m.vertices.length*6)};});function sync(){button?.setAttribute('aria-pressed',String(visible));if(status){status.hidden=!error;status.textContent=error?'V45: '+error:'';}}
 function setVisible(v){visible=!!v;error='';sync();render();}if(button)button.onclick=()=>setVisible(!visible);sync();
 function draw(){drawCalls=0;if(!visible)return;try{for(const m of parts){const f=m.frame.map(a=>a.now),key=f.flat().join(','),o=f[0],axes=f.slice(1).map(a=>sub(a,o));if(!m.vbo){m.vbo=gl.createBuffer();m.ebo=gl.createBuffer();if(!m.vbo||!m.ebo)throw Error('WebGL buffers');gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.ebo);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,m.tri,gl.STATIC_DRAW);}
 gl.bindBuffer(gl.ARRAY_BUFFER,m.vbo);if(key!==m.key){for(let i=0;i<m.vertices.length;i++){const p=m.vertices[i],n=m.normals[i];for(let k=0;k<3;k++){m.world[i*6+k]=o[k]+p[0]*axes[0][k]+p[1]*axes[1][k]+p[2]*axes[2][k];m.world[i*6+3+k]=n[0]*axes[0][k]+n[1]*axes[1][k]+n[2]*axes[2][k];}}gl.bufferData(gl.ARRAY_BUFFER,m.world,gl.DYNAMIC_DRAW);m.key=key;uploads++;}
 bindOffset(0);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.ebo);gl.uniform3fv(tint,m.color);gl.drawElements(gl.TRIANGLES,m.tri.length,gl.UNSIGNED_SHORT,0);drawCalls++;}}catch(e){error=String(e.message||e);visible=false;sync();}finally{restore();}}
 function diagnostics(){return {visible,uploads,drawCalls,error,parts:parts.map(p=>({id:p.id,bone:p.bone,origin:p.origin,posed:p.frame[0].now.slice(),triangles:p.tri.length/3,volume:p.volume})),registration:'procedural landmark-relative draft; rigid bone frames; no tissue collision validation'};}
 return {draw,setVisible,diagnostics};}
 return {shape,layout,create};
})();
if(typeof module!=='undefined')module.exports=AnatomyAbdominalV45;
