const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {raw,ix,bones}=vm.runInNewContext(fs.readFileSync('skeleton-data.js','utf8')+'\n;({raw,ix,bones})',{atob:s=>Buffer.from(s,'base64').toString('binary')});
const p=Buffer.from(raw,'base64'),ind=Buffer.from(ix,'base64');
const points=id=>{const b=bones[id];return Array.from(new Set(Array.from({length:b[5]},(_,i)=>b[6]+ind.readUInt16LE((b[4]+i)*2)))).map(i=>[0,1,2].map(k=>p.readInt16LE((i*3+k)*2)/10));};
const dist=(v,ps)=>Math.sqrt(ps.reduce((best,q)=>Math.min(best,(v[0]-q[0])**2+(v[1]-q[1])**2+(v[2]-q[2])**2),Infinity));
const sternum=points(198),out=[];
for(const m of JSON.parse(fs.readFileSync('cartilage-source/manifest.json','utf8'))){
 const bone=(m.side==='left'?50:144)+m.rib,ps=points(bone),v=[],tri=[];
 assert(bones[bone][0].toLowerCase().startsWith(m.side+' '));
 for(const line of fs.readFileSync('cartilage-source/'+m.id+'.obj','utf8').split(/\r?\n/)){
  const a=line.trim().split(/\s+/);
  if(a[0]==='v')v.push(a.slice(1,4).map(Number));
  if(a[0]==='f'){const ids=a.slice(1).map(x=>{const i=Number(x.split('/')[0]);return i>0?i-1:v.length+i;});for(let i=1;i<ids.length-1;i++)tri.push(ids[0],ids[i],ids[i+1]);}
 }
 assert(v.length>3&&tri.length>3&&tri.every(i=>i>=0&&i<v.length));
 const packed=v.flatMap(q=>{const a=dist(q,ps),b=dist(q,sternum),w=a/Math.max(a+b,1e-8);return [...q.map(x=>Math.round(x*100)/100),Math.round(w*w*(3-2*w)*1000)/1000];});
 out.push({id:m.id,bone,sternum:198,v:packed,tri});
}
assert(out.length===14);
fs.writeFileSync('cartilage-data.js','// BodyParts3D, © The Database Center for Life Science, CC BY 4.0; mesh triangulation, rounding and attachment weights added.\nconst cartilageData='+JSON.stringify(out)+';\n');
