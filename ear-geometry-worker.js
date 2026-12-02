// MP29: independent ear mesh validation and area-weighted normals, no GL access.
function prepareEarGeometry(m){
 const n=m.v.length/3;
 if(n!==16176||m.tri.length!==97044||!m.v.every(Number.isFinite)||!m.tri.every(i=>Number.isInteger(i)&&i>=0&&i<n))throw Error('Auricular mesh '+m.id);
 const rest=new Float32Array(m.v),tri=new Uint16Array(m.tri),norm=new Float32Array(rest.length);
 for(let i=0;i<tri.length;i+=3){const a=tri[i]*3,b=tri[i+1]*3,c=tri[i+2]*3,ux=rest[b]-rest[a],uy=rest[b+1]-rest[a+1],uz=rest[b+2]-rest[a+2],vx=rest[c]-rest[a],vy=rest[c+1]-rest[a+1],vz=rest[c+2]-rest[a+2],x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;for(const j of [a,b,c]){norm[j]+=x;norm[j+1]+=y;norm[j+2]+=z;}}
 for(let i=0;i<norm.length;i+=3){const l=Math.hypot(norm[i],norm[i+1],norm[i+2])||1;norm[i]/=l;norm[i+1]/=l;norm[i+2]/=l;}
 return {id:m.id,bone:m.bone,rest,tri,norm};
}
async function prepareEarAsset(fetcher=fetch){const r=await fetcher('./ear-cartilage-v06.json');if(!r.ok)throw Error('Ear data '+r.status);const d=await r.json();if(d.version!=='0.6'||d.meshes.length!==2||d.meshes[0].bone!==188||d.meshes[1].bone!==94)throw Error('Auricular inventory');return d.meshes.map(prepareEarGeometry);}
if(typeof self!=='undefined'&&typeof self.postMessage==='function')self.onmessage=async({data})=>{if(data!=='prepare')return;try{const meshes=await prepareEarAsset();self.postMessage({meshes},meshes.flatMap(m=>[m.rest.buffer,m.tri.buffer,m.norm.buffer]));}catch(e){self.postMessage({error:String(e.message||e)});}};
