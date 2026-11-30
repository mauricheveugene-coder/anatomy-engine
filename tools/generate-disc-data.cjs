// Experimental disc geometry derived from BodyParts3D bone meshes, CC BY 4.0.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {raw,ix,bones}=vm.runInNewContext(fs.readFileSync('skeleton-data.js','utf8')+'\n;({raw,ix,bones})',{atob:s=>Buffer.from(s,'base64').toString('binary')});
const packed=Buffer.from(raw,'base64'),index=Buffer.from(ix,'base64');
const point=i=>[0,1,2].map(k=>packed.readInt16LE((i*3+k)*2)/10);
const chain=[24,8,11,14,17,19,1,2,3,5,7,10,13,16,18,20,21,22,4,6,9,12,15,195];
const mesh=id=>{const b=bones[id],p=new Map();for(let i=b[4];i<b[4]+b[5];i++){const j=b[6]+index.readUInt16LE(i*2);if(!p.has(j))p.set(j,point(j));}return [...p.values()];};
const names=chain.map(id=>bones[id][0]);console.log(names);
const quant=(p,k,t)=>{const a=p.map(v=>v[k]).sort((a,b)=>a-b);return a[Math.floor((a.length-1)*t)];};
function body(id){const p=mesh(id),front=quant(p,1,.43),q=p.filter(v=>v[1]<=front);return {x:[quant(q,0,.03),quant(q,0,.97)],y:[quant(q,1,.03),quant(q,1,.97)],z:[quant(q,2,.03),quant(q,2,.97)]};}
const out=[],issues=[];
for(let i=0;i<chain.length-1;i++){const upper=chain[i],lower=chain[i+1],a=body(upper),b=body(lower);
const x0=Math.max(a.x[0],b.x[0]),x1=Math.min(a.x[1],b.x[1]),y0=Math.max(a.y[0],b.y[0]),y1=Math.min(a.y[1],b.y[1]),cx=(x0+x1)/2,cy=(y0+y1)/2,rx=(x1-x0)*.44,ry=(y1-y0)*.44;
const zUpper=a.z[0],zLower=b.z[1],gap=zUpper-zLower;
console.log(JSON.stringify({name:names[i]+'/'+names[i+1],upper,lower,gap,rx,ry,cx,cy}));
if(!(rx>2&&ry>2&&gap>0&&gap<30)){issues.push({upper,lower,gap,rx,ry});continue;}
const vertices=[],tri=[],N=40;
for(let layer=0;layer<=4;layer++){const w=layer/4,z=zLower+w*gap,r=.94+.06*Math.sin(Math.PI*w);for(let j=0;j<N;j++){const t=2*Math.PI*j/N;vertices.push(cx+rx*r*Math.cos(t),cy+ry*r*Math.sin(t),z,w);}}
for(let l=0;l<4;l++)for(let j=0;j<N;j++){const a=l*N+j,b=l*N+(j+1)%N,c=b+N,d=a+N;tri.push(a,b,c,a,c,d);}
const bottom=vertices.length/4;vertices.push(cx,cy,zLower,0);const top=vertices.length/4;vertices.push(cx,cy,zUpper,1);for(let j=0;j<N;j++){tri.push(bottom,(j+1)%N,j,top,4*N+j,4*N+(j+1)%N);}
assert(vertices.every(Number.isFinite));const edges=new Map();for(let i=0;i<tri.length;i+=3)for(let k=0;k<3;k++){const a=tri[i+k],b=tri[i+(k+1)%3],key=Math.min(a,b)+':'+Math.max(a,b),e=edges.get(key)||[0,0];e[0]++;e[1]+=a<b?1:-1;edges.set(key,e);}assert([...edges.values()].every(([n,w])=>n===2&&w===0));
out.push({id:names[i]+'/'+names[i+1],bone:lower,sternum:upper,v:vertices,tri,gap});}
fs.mkdirSync('disc-output',{recursive:true});fs.writeFileSync('disc-output/disc-data.json',JSON.stringify({method:'experimental vertebral body overlap and endplate percentile estimate, not segmented cartilage',units:'mm',meshes:out,issues}));fs.writeFileSync('disc-output/ATTRIBUTION.txt','BodyParts3D, © The Database Center for Life Science, CC BY 4.0 https://creativecommons.org/licenses/by/4.0/; derived experimental intervertebral disc estimates.\n');assert.equal(out.length,23,JSON.stringify(issues));
