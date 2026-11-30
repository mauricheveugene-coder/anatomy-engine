const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {raw,ix,bones}=vm.runInNewContext(fs.readFileSync('skeleton-data.js','utf8')+'\n;({raw,ix,bones})',{atob:s=>Buffer.from(s,'base64').toString('binary')});
const p=Buffer.from(raw,'base64'),ind=Buffer.from(ix,'base64');
const points=b=>Array.from(new Set(Array.from({length:b[5]},(_,i)=>b[6]+ind.readUInt16LE((b[4]+i)*2)))).map(i=>[0,1,2].map(k=>p.readInt16LE((i*3+k)*2)/10));
const bounds=v=>[0,1,2].map(k=>v.reduce(([a,b],x)=>[Math.min(a,x[k]),Math.max(b,x[k])],[Infinity,-Infinity]));
const refs=bones.map((b,id)=>({id,name:b[0],b})).filter(x=>/\brib\b|sternum|manubrium|xiphoid/i.test(x.name)).map(x=>({id:x.id,name:x.name,points:points(x.b)}));
assert(refs.length>=14);
const gap=(a,b)=>{let best=Infinity;for(const x of a)for(const y of b){const d=(x[0]-y[0])**2+(x[1]-y[1])**2+(x[2]-y[2])**2;if(d<best)best=d;}return Math.sqrt(best)};
const report=JSON.parse(fs.readFileSync('cartilage-source/manifest.json','utf8')).map(m=>{
 const v=fs.readFileSync('cartilage-source/'+m.id+'.obj','utf8').split(/\r?\n/).filter(l=>/^v\s/.test(l)).map(l=>l.trim().split(/\s+/).slice(1,4).map(Number));assert(v.length>0);
 const nearest=refs.map(b=>({id:b.id,name:b.name,vertexGapMm:gap(v,b.points)})).sort((a,b)=>a.vertexGapMm-b.vertexGapMm).slice(0,4);
 return {id:m.id,side:m.side,rib:m.rib,bounds:bounds(v),nearest};
});
fs.writeFileSync('cartilage-registration-report.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));
