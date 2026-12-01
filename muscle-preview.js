// BodyParts3D CC BY 4.0; converted mesh layer, preliminary two-bone registration.
const AnatomyMusclePreview=Object.freeze((()=>{
const labels={head:'Голова и гортань',neck:'Шея',chest:'Грудная клетка и живот',back:'Спина',arms:'Руки и кисти',pelvis:'Тазовое дно',legs:'Ноги и стопы'};

// M02: allowed anatomical attachments for 18 paired muscle subdivisions.
// Rib and vertebral surfaces are represented by their bounds; attachment footprints remain approximate.
const fittedIds=new Set([1446,1447,1456,1459,1460,1464,1488,1500,1504,1506,1507,1508,1520,1521,1532,1536,1537,1554]);
function fittedWeights(id,name,v,bones){
 const fid=Number(id.match(/^FJ(\d+)/)?.[1]);if(!fittedIds.has(fid))return null;
 const left=/\bleft\b/i.test(name),right=/\bright\b/i.test(name);if(left===right)return null;
 const S=left?92:186,C=left?60:167,H=left?77:172,sign=left?1:-1;
 if(![S,C,H].every(i=>bones[i]&&/scapula|clavicle|humerus/i.test(bones[i][0])))return null;
 const rib=bones.map((b,i)=>({b,i})).filter(({b})=>/\brib\b/i.test(b[0])&&sign*(b[2][0]+b[3][0])>0).map(x=>x.i);
 const ord=['first','second','third','fourth','fifth','sixth','seventh','eighth','ninth','tenth','eleventh','twelfth'];const named=n=>bones.findIndex(b=>b[0].toLowerCase()===n);const thor=ord.map(o=>named(o+' thoracic vertebra')),cerv=[named('atlas'),named('axis'),...ord.slice(2,7).map(o=>named(o+' cervical vertebra'))],stern=named('sternum'),occ=named('occipital bone');const ribs=(lo,hi)=>rib.filter(i=>ord.slice(lo-1,hi).some(o=>bones[i][0].toLowerCase().includes(o+' rib')));
 let origins=[],ends=[];
 if([1500,1504,1506,1507,1508,1488].includes(fid)){origins=[S];ends=[H];}
 else if(fid===1447){origins=[C];ends=[H];}
 else if(fid===1446){origins=ribs(6,9);ends=[H];} else if(fid===1464){origins=[...ribs(1,6),stern];ends=[H];}
 else if(fid===1456){origins=ribs(3,5);ends=[S];} else if(fid===1459){origins=ribs(1,9);ends=[S];}
 else if(fid===1460){origins=rib.filter(i=>/first rib/i.test(bones[i][0]));ends=[C];}
 else if(fid===1520){origins=thor.slice(4,12);ends=[S];}
 else if(fid===1521){origins=[...cerv,occ];ends=[C];}
 else if(fid===1554){origins=[cerv[6],...thor.slice(0,4)];ends=[S,C];}
 else if(fid===1532){origins=cerv.slice(0,4);ends=[S];}
 else if(fid===1536){origins=thor.slice(1,5);ends=[S];}
 else if(fid===1537){origins=[cerv[cerv.length-1],thor[0]];ends=[S];}
 origins=[...new Set(origins)].filter(i=>bones[i]);ends=[...new Set(ends)].filter(i=>bones[i]);if(!origins.length||!ends.length)return null;
 const ids=[...new Set([...origins,...ends])],slots=new Uint16Array(v.length),weights=new Float32Array(v.length);
 function dist(i,p){const b=bones[i];let d=0;for(let k=0;k<3;k++){const q=Math.max(b[2][k]-p[k],0,p[k]-b[3][k]);d+=q*q+.04*(p[k]-(b[2][k]+b[3][k])*.5)**2;}return Math.sqrt(d);}
 for(let j=0;j<v.length;j+=3){const p=[v[j],v[j+1],v[j+2]],o=origins.map(i=>[i,dist(i,p)]).sort((a,b)=>a[1]-b[1]),e=ends.map(i=>[i,dist(i,p)]).sort((a,b)=>a[1]-b[1]),a=o[0],b=e[0],t=a[1]/Math.max(1,a[1]+b[1]);const u=t*t*(3-2*t),second=o[1]||a,f=second===a?0:.5*Math.exp(-(second[1]-a[1])/15);slots[j]=ids.indexOf(a[0]);slots[j+1]=ids.indexOf(second[0]);slots[j+2]=ids.indexOf(b[0]);weights[j]=(1-u)*(1-f);weights[j+1]=(1-u)*f;weights[j+2]=u;}
 return {ids,slots,weights};
}

function create({gl,bones,anchor,bindOffset,tint,baseBuffer,baseIndex,render,applyPose,onReady,revision}){
let groups=[],last=-1,loading=false,loaded=false,count=0,triangles=0,source='';
const status=document.getElementById('musclePreviewStatus'),input=document.getElementById('musclePreviewFile'),report=t=>{if(status)status.textContent=t;};
const frames=new Map();
function frame(id){if(!frames.has(id))frames.set(id,[[0,0,0],[1,0,0],[0,1,0],[0,0,1]].map(p=>anchor(id,p)));return frames.get(id);}
function nearest(p){let best=Infinity,idx=0;for(let i=0;i<bones.length;i++){const lo=bones[i][2],hi=bones[i][3];let d=0;for(let k=0;k<3;k++){const x=p[k],q=Math.max(lo[k]-x,0,x-hi[k]);d+=q*q+.012*(x-(lo[k]+hi[k])/2)**2;}if(d<best){best=d;idx=i;}}return idx;}
function parse(data){
if(data?.format!=='anatomy-muscle-preview-v1'||data.quantization!==.1||!Array.isArray(data.meshes)||data.meshes.length>600)throw Error('Неверный формат');
const seen=new Set(),out=new Map(Object.keys(labels).map(key=>[key,{key,meshes:[],nv:0,nf:0}]));
for(const row of data.meshes){if(!Array.isArray(row)||row.length!==7)throw Error('Неверная запись');const [id,name,key,vb,fb,nv,nf]=row,g=out.get(key);
if(!g||!/^FJ\d+M?$/.test(id)||seen.has(id)||typeof name!=='string'||!Number.isInteger(nv)||!Number.isInteger(nf)||nv<3||nf<1||nv>65000||nf>50000||g.nv+nv>65535||typeof vb!=='string'||typeof fb!=='string'||vb.length>nv*8+4||fb.length>nf*8+4)throw Error('Неверная геометрия '+id);
if(/^FJ(?:146[78]|151[23]|147[789]|1480)M?$/.test(id))throw Error('Дубликат '+id);seen.add(id);
const q=new Int16Array(AnatomyRenderer.decodeBase64(vb).buffer),f=new Uint16Array(AnatomyRenderer.decodeBase64(fb).buffer);if(q.length!==nv*3||f.length!==nf*3)throw Error('Размер '+id);const v=Float32Array.from(q,x=>x*.1),n=new Float32Array(v.length),lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
for(let i=0;i<v.length;i++){let k=i%3;lo[k]=Math.min(lo[k],v[i]);hi[k]=Math.max(hi[k],v[i]);}
for(let i=0;i<f.length;i+=3){const a=f[i]*3,b=f[i+1]*3,c=f[i+2]*3;if(Math.max(a,b,c)>=v.length)throw Error('Индекс '+id);const x=v[b]-v[a],y=v[b+1]-v[a+1],z=v[b+2]-v[a+2],X=v[c]-v[a],Y=v[c+1]-v[a+1],Z=v[c+2]-v[a+2],N=[y*Z-z*Y,z*X-x*Z,x*Y-y*X];for(const k of [a,b,c])for(let j=0;j<3;j++)n[k+j]+=N[j];}
for(let i=0;i<n.length;i+=3){const l=Math.hypot(n[i],n[i+1],n[i+2])||1;for(let j=0;j<3;j++)n[i+j]/=l;}
const axis=[0,1,2].sort((a,b)=>(hi[b]-lo[b])-(hi[a]-lo[a]))[0],mid=lo.map((x,k)=>(x+hi[k])*.5),p=mid.slice(),r=mid.slice(),span=Math.max(1,hi[axis]-lo[axis]);p[axis]=lo[axis]+.16*span;r[axis]=hi[axis]-.16*span;
g.meshes.push({id,v,n,f,axis,lo:lo[axis],span,b1:nearest(p),b2:nearest(r),fit:fittedWeights(id,name,v,bones),offset:g.nv});g.nv+=nv;g.nf+=nf;
}return [...out.values()].filter(g=>g.nv);}
function install(data,origin){const next=parse(data);if(!next.length)throw Error('Пустой пакет');
for(const g of next){g.vertices=new Float32Array(g.nv*6);g.indices=new Uint16Array(g.nf*3);let off=0;for(const m of g.meshes){m.A=frame(m.b1);m.B=frame(m.b2);if(m.fit)m.fit.frames=m.fit.ids.map(frame);for(let i=0;i<m.f.length;i++)g.indices[off++]=m.f[i]+m.offset;}g.vb=gl.createBuffer();g.ib=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,g.ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,g.indices,gl.STATIC_DRAW);}
for(const g of groups){gl.deleteBuffer(g.vb);gl.deleteBuffer(g.ib);}groups=next;gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,baseIndex);gl.bindBuffer(gl.ARRAY_BUFFER,baseBuffer);bindOffset(0);count=groups.reduce((a,g)=>a+g.meshes.length,0);triangles=groups.reduce((a,g)=>a+g.nf,0);loaded=true;source=origin;last=-1;applyPose();onReady();report(count+' сеток · черновая посадка');render();}
function matrix(f){const o=f[0].now;return [o,...f.slice(1).map(a=>a.now.map((x,k)=>x-o[k]))];}
function update(){const rev=revision();if(rev===last)return;last=rev;for(const g of groups){for(const m of g.meshes){const A=matrix(m.A),B=matrix(m.B),F=m.fit?.frames.map(matrix);for(let i=0;i<m.v.length;i+=3){const x=m.v[i],y=m.v[i+1],z=m.v[i+2],w=Math.max(0,Math.min(1,(m.v[i+m.axis]-m.lo)/m.span)),t=w*w*(3-2*w),j=(m.offset+i/3)*6;for(let k=0;k<3;k++){if(F){let pos=0,norm=0;for(let q=0;q<3;q++){const M=F[m.fit.slots[i+q]],w=m.fit.weights[i+q];pos+=w*(M[0][k]+x*M[1][k]+y*M[2][k]+z*M[3][k]);norm+=w*(m.n[i]*M[1][k]+m.n[i+1]*M[2][k]+m.n[i+2]*M[3][k]);}g.vertices[j+k]=pos;g.vertices[j+k+3]=norm;continue;}const a=A[0][k]+x*A[1][k]+y*A[2][k]+z*A[3][k],b=B[0][k]+x*B[1][k]+y*B[2][k]+z*B[3][k];g.vertices[j+k]=a+(b-a)*t;const u=m.n[i]*A[1][k]+m.n[i+1]*A[2][k]+m.n[i+2]*A[3][k],v=m.n[i]*B[1][k]+m.n[i+1]*B[2][k]+m.n[i+2]*B[3][k];g.vertices[j+k+3]=u+(v-u)*t;}const l=Math.hypot(g.vertices[j+3],g.vertices[j+4],g.vertices[j+5])||1;for(let k=3;k<6;k++)g.vertices[j+k]/=l;}}gl.bindBuffer(gl.ARRAY_BUFFER,g.vb);gl.bufferData(gl.ARRAY_BUFFER,g.vertices,gl.DYNAMIC_DRAW);}}
function draw(selection){if(!loaded)return;const visible=groups.filter(g=>!selection.size||selection.has('preview:'+g.key));if(!visible.length)return;try{update();gl.uniform3f(tint,.48,.30,.28);for(const g of visible){gl.bindBuffer(gl.ARRAY_BUFFER,g.vb);bindOffset(0);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,g.ib);gl.drawElements(gl.TRIANGLES,g.indices.length,gl.UNSIGNED_SHORT,0);}}finally{gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,baseIndex);gl.bindBuffer(gl.ARRAY_BUFFER,baseBuffer);bindOffset(0);}}
function db(){return new Promise((ok,no)=>{const req=indexedDB.open('anatomy-muscle-preview',1);req.onupgradeneeded=()=>req.result.createObjectStore('packs');req.onsuccess=()=>ok(req.result);req.onerror=()=>no(req.error);});}
async function cached(write){const d=await db();try{return await new Promise((ok,no)=>{const tx=d.transaction('packs',write?'readwrite':'readonly'),store=tx.objectStore('packs'),req=write?store.put(write,'v1'):store.get('v1');let value;req.onsuccess=()=>{value=req.result;};tx.oncomplete=()=>ok(value);tx.onerror=()=>no(tx.error);tx.onabort=()=>no(tx.error);});}finally{d.close();}}
async function loadDefault(){if(loaded||loading)return;loading=true;try{const local=await cached().catch(()=>null);if(local){install(local,'local');return;}const r=await fetch('./anatomy-muscles-preview.json');if(r.ok)install(await r.json(),'repository');else report('Добавьте JSON-пакет мышц');}catch(e){report('Добавьте JSON-пакет мышц');}finally{loading=false;}}
if(input)input.addEventListener('change',async()=>{const file=input.files?.[0];if(!file)return;try{if(file.size>20*1024*1024)throw Error('Пакет слишком большой');const data=JSON.parse(await file.text());install(data,'local');await cached(data).catch(()=>{report(count+' сеток · повторный импорт после перезагрузки');});}catch(e){report('Ошибка: '+e.message);}finally{input.value='';}});
return {draw,loadDefault,stats:()=>({loaded,count,triangles,source,groups:groups.map(g=>({id:g.key,count:g.meshes.length,triangles:g.nf})),fitted:groups.reduce((n,g)=>n+g.meshes.filter(m=>m.fit).length,0),registration:'M02 anatomical bone candidates; approximate weights, not final tendon attachment'})};}
return {create,labels,fittedWeights};
})());