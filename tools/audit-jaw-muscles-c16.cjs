// Candidate attachment audit only: no muscle mesh or force claims.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {raw,bones}=vm.runInNewContext(fs.readFileSync('skeleton-data.js','utf8')+'\n;({raw,bones})',{atob:s=>Buffer.from(s,'base64').toString('binary')});
const buf=Buffer.from(raw,'base64');
const points=id=>{const start=bones[id][6],end=id+1<bones.length?bones[id+1][6]:buf.length/6;return Array.from({length:end-start},(_,i)=>[0,1,2].map(k=>buf.readInt16LE(((start+i)*3+k)*2)/10));};
const find=rx=>bones.map((b,id)=>({id,name:b[0]})).filter(x=>rx.test(x.name));
const skull=find(/zygomatic|temporal bone|parietal|sphenoid|frontal bone|maxilla|hyoid|mandible/i);
console.log('C16_MUSCLE_BONES '+JSON.stringify(skull.map(b=>({...b,bounds:bones[b.id].slice(2,4)}))));
assert(skull.some(b=>b.id===102));
const anatomy=[
 {role:'masseter',origin:'zygomatic arch',insertion:'lateral mandibular angle and ramus',function:'elevation and stabilization'},
 {role:'temporalis',origin:'temporal fossa',insertion:'coronoid process and anterior ramus',function:'elevation and retraction'},
 {role:'medial-pterygoid',origin:'medial aspect of lateral pterygoid plate and maxillary tuberosity',insertion:'medial mandibular angle',function:'elevation and protrusion'},
 {role:'lateral-pterygoid-inferior',origin:'lateral pterygoid plate',insertion:'pterygoid fovea of condylar neck',function:'protrusion and assisted opening'},
 {role:'lateral-pterygoid-superior',origin:'infratemporal surface of sphenoid',insertion:'condylar neck and joint disc/capsule',function:'disc stabilization; closing coordination'},
 {role:'digastric-anterior',origin:'digastric fossa of mandible',insertion:'intermediate tendon near hyoid',function:'opening with hyoid stabilization'}
];
const mandible=points(102);
const output={method:'anatomical attachment inventory and actual skeletal vertex search; candidate landmarks only',reference:'https://www.ncbi.nlm.nih.gov/books/NBK541027/',skeletal:skull.map(b=>({...b,bounds:bones[b.id].slice(2,4),vertices:points(b.id).length})),muscles:anatomy,regions:[]};
for(const side of ['left','right']){
 const sign=side==='left'?1:-1,p=mandible.filter(v=>sign*v[0]>0),lo=[0,1,2].map(k=>Math.min(...p.map(v=>v[k]))),hi=[0,1,2].map(k=>Math.max(...p.map(v=>v[k]))),u=v=>v.map((x,k)=>(x-lo[k])/(hi[k]-lo[k]||1));
 const lateral=v=>sign*v[0],xmax=Math.max(...p.map(lateral));
 const groups={
  ramusAngle:p.filter(v=>{const a=u(v);return a[1]>.62&&a[2]<.42&&lateral(v)>.64*xmax;}),
  coronoidCandidate:p.filter(v=>{const a=u(v);return a[1]>.30&&a[1]<.76&&a[2]>.73&&lateral(v)>.48*xmax;}),
  condylarNeck:p.filter(v=>{const a=u(v);return a[1]>.72&&a[2]>.66&&a[2]<.94&&lateral(v)>.55*xmax;}),
  digastricCandidate:p.filter(v=>{const a=u(v);return a[1]<.3&&a[2]<.35&&lateral(v)<.35*xmax;})
 };
 for(const [role,pts] of Object.entries(groups)){assert(pts.length>0,side+' '+role);output.regions.push({side,role,count:pts.length,bounds:[0,1,2].map(k=>[Math.min(...pts.map(v=>v[k])),Math.max(...pts.map(v=>v[k]))]),candidateCenter:[0,1,2].map(k=>pts.reduce((s,p)=>s+p[k],0)/pts.length)});}
}
console.log('C16_MUSCLE_CANDIDATES '+JSON.stringify(output.regions));
fs.writeFileSync('jaw-muscle-attachment-audit.json',JSON.stringify(output,null,2));
