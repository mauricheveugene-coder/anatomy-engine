// Export native engine bone surfaces for registration without changing runtime data.
const fs=require('node:fs'),vm=require('node:vm');
const {raw,ix,bones}=vm.runInNewContext(fs.readFileSync('skeleton-data.js','utf8')+'\n;({raw,ix,bones})',{atob:s=>Buffer.from(s,'base64').toString('binary')});
const v=Buffer.from(raw,'base64'),idx=Buffer.from(ix,'base64');
const out={};
for(const id of [195,199]){const b=bones[id],end=bones[id+1][6],vertices=[],faces=[];for(let i=b[6];i<end;i++)vertices.push([0,1,2].map(k=>v.readInt16LE(i*6+k*2)/10));for(let i=b[4];i<b[4]+b[5];i+=3)faces.push([0,1,2].map(k=>idx.readUInt16LE((i+k)*2)));out[id]={vertices,faces,bounds:b.slice(2,4)};}
fs.writeFileSync('b2-candidates/native-bones.json',JSON.stringify(out));
console.log(JSON.stringify(Object.fromEntries(Object.entries(out).map(([id,b])=>[id,{vertices:b.vertices.length,faces:b.faces.length,bounds:b.bounds}]))));
