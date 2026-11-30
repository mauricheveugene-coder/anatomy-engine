const fs=require('node:fs'),assert=require('node:assert/strict');
const {meshes}=JSON.parse(fs.readFileSync('nasal-source/audit.json','utf8'));assert.deepEqual(meshes.map(m=>m.id).sort(),['FJ2554','FJ2555','FJ2556','FJ2557','FJ2558']);
const out=[];
for(const m of meshes){assert(m.registered&&m.nonManifoldEdges===0);const map=new Map(),v=[],remap=[];
for(let i=0;i<m.v.length;i+=3){const p=m.v.slice(i,i+3),key=p.map(x=>Math.round(x*10000)).join(',');if(!map.has(key)){map.set(key,v.length/3);v.push(...p);}remap.push(map.get(key));}
const tri=[];for(let i=0;i<m.tri.length;i+=3){const q=m.tri.slice(i,i+3).map(j=>remap[j]);if(new Set(q).size===3)tri.push(...q);}
const edges=new Map();for(let i=0;i<tri.length;i+=3)for(let k=0;k<3;k++){const a=tri[i+k],b=tri[i+(k+1)%3],key=Math.min(a,b)+':'+Math.max(a,b);edges.set(key,(edges.get(key)||0)+1);}
const topology={openEdges:[...edges.values()].filter(n=>n===1).length,nonManifoldEdges:[...edges.values()].filter(n=>n>2).length};
assert.equal(topology.nonManifoldEdges,0,m.id);console.log('C17_TOPOLOGY '+JSON.stringify({id:m.id,originalVertices:m.v.length/3,vertices:v.length/3,originalOpenEdges:m.openEdges,...topology}));
out.push({id:m.id,names:m.names,v,tri,topology,sourceContacts:m.contacts});
}
fs.writeFileSync('nasal-data.json',JSON.stringify({units:'mm',source:'BodyParts3D CC BY 4.0',method:'weld coincident OBJ vertices; source surface geometry, not a closed-volume simulation',meshes:out}));fs.writeFileSync('ATTRIBUTION-C17.txt',fs.readFileSync('nasal-source/ATTRIBUTION.txt','utf8')+'Modified: indexed surface conversion, coincident vertex welding, skull-frame rendering. No claim of watertight volume or elastic nasal mechanics.\n');
