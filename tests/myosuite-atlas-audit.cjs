// Audit source asset before any replacement of the production muscle layer.
const fs = require('node:fs');
const crypto = require('node:crypto');
const path = process.argv[2];
if (!path) throw Error('Usage: node tests/myosuite-atlas-audit.cjs file.glb');
const bytes = fs.readFileSync(path);
if (bytes.length < 20 || bytes.toString('ascii', 0, 4) !== 'glTF' || bytes.readUInt32LE(4) !== 2 || bytes.readUInt32LE(8) !== bytes.length) throw Error('Invalid GLB header');
let doc, bin;
for(let off=12; off<bytes.length;){
  if(off+8>bytes.length) throw Error('Truncated chunk header');
  const len=bytes.readUInt32LE(off),type=bytes.readUInt32LE(off+4);
  if(off+8+len>bytes.length) throw Error('Truncated chunk');
  const data=bytes.subarray(off+8,off+8+len);
  if(type===0x4e4f534a) doc=JSON.parse(data.toString('utf8'));
  if(type===0x004e4942) bin=data;
  off+=8+len;
}
if(!doc||!bin) throw Error('Missing GLB chunks');
const nodes=doc.nodes||[], meshes=doc.meshes||[], skins=doc.skins||[], acc=doc.accessors||[];
const errors=[], records=[];
for(const [i,n] of nodes.entries()){
  if(n.mesh===undefined) continue;
  const mesh=meshes[n.mesh], skin=skins[n.skin];
  if(!mesh||!skin||!skin.joints?.length){errors.push('Missing mesh/skin: '+i);continue;}
  let vertices=0,triangles=0;
  for(const p of mesh.primitives||[]){
    const pos=acc[p.attributes?.POSITION], joints=acc[p.attributes?.JOINTS_0], weights=acc[p.attributes?.WEIGHTS_0], idx=acc[p.indices];
    if(!pos||!joints||!weights||pos.count!==joints.count||pos.count!==weights.count||!pos.min?.every(Number.isFinite)||!pos.max?.every(Number.isFinite)||pos.type!=='VEC3'||joints.type!=='VEC4'||weights.type!=='VEC4') errors.push('Invalid vertex attributes: '+i);
    if((p.mode??4)!==4||((idx?.count??pos?.count??0)%3)!==0) errors.push('Invalid triangles: '+i);
    vertices+=pos?.count??0;triangles+=(idx?.count??pos?.count??0)/3;
  }
  records.push({node:i,name:n.name||mesh.name||null,mesh:n.mesh,skin:n.skin,vertices,triangles,jointNames:skin.joints.map(j=>nodes[j]?.name??('node:'+j))});
}
if(records.length!==416) errors.push('Expected 416 skinned muscle nodes, found '+records.length);
if(new Set(records.map(r=>r.mesh)).size!==416) errors.push('Expected 416 distinct meshes');
if(records.some(r=>!r.name||r.vertices<3||r.triangles<1)) errors.push('Empty or unnamed muscle');
const report={source:'MyoSuite fullbody_atlas_light.glb',license:'CC BY 4.0, BodyParts3D/DBCLS, adapted by MyoSuite',sha256:crypto.createHash('sha256').update(bytes).digest('hex'),bytes:bytes.length,muscles:records.length,vertices:records.reduce((n,r)=>n+r.vertices,0),triangles:records.reduce((n,r)=>n+r.triangles,0),errors,registration:'NOT VERIFIED: source rest pose and skin joints must be mapped to Anatomy Engine bone transforms; this audit does not establish anatomy or collision correctness.',records};
fs.mkdirSync('myosuite-audit',{recursive:true});fs.writeFileSync('myosuite-audit/report.json',JSON.stringify(report,null,2));
console.log(JSON.stringify({...report,records:undefined},null,2));if(errors.length) process.exitCode=1;
