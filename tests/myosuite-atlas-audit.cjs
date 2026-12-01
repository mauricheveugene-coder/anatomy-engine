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
const vm=require('node:vm');
const targetBones=vm.runInNewContext(fs.readFileSync('skeleton-data.js','utf8')+'\n;typeof bones!=="undefined"?bones.map((b,id)=>({id,name:b[0],lo:b[2],hi:b[3]})):null;',{}, {timeout:10000});
if(!Array.isArray(targetBones)||!targetBones.length)throw Error('Target skeleton bone catalog not available');
const view=new DataView(bin.buffer,bin.byteOffset,bin.byteLength);
const widths={5120:1,5121:1,5122:2,5123:2,5125:4,5126:4};
const dims={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16};
function accessor(a){
 if(!a||a.sparse||!Number.isInteger(a.count)||a.count<1)throw Error('Unsupported or invalid accessor');
 const b=doc.bufferViews?.[a.bufferView],w=widths[a.componentType],d=dims[a.type];
 if(!b||b.buffer!==0||!w||!d)throw Error('Invalid accessor buffer');
 const stride=b.byteStride??w*d,offset=(b.byteOffset??0)+(a.byteOffset??0),end=offset+(a.count-1)*stride+w*d;
 if(stride<w*d||offset<(b.byteOffset??0)||end>(b.byteOffset??0)+b.byteLength||end>bin.length)throw Error('Accessor overrun');
 function read(i,j){
   const p=offset+i*stride+j*w,t=a.componentType;
   let x=t===5120?view.getInt8(p):t===5121?view.getUint8(p):t===5122?view.getInt16(p,true):t===5123?view.getUint16(p,true):t===5125?view.getUint32(p,true):view.getFloat32(p,true);
   if(a.normalized)x=t===5121?x/255:t===5123?x/65535:t===5120?Math.max(-1,x/127):t===5122?Math.max(-1,x/32767):x;
   return x;
 }
 return read;
}
const sourceJointUse=new Map();
let vertexChecks=0,invalidWeights=0,invalidJointIndices=0,invalidPositions=0,invalidIndices=0;
for(const [i,n] of nodes.entries()){
  if(n.mesh===undefined) continue;
  const mesh=meshes[n.mesh], skin=skins[n.skin];
  if(!mesh||!skin||!skin.joints?.length){errors.push('Missing mesh/skin: '+i);continue;}
  let vertices=0,triangles=0;
  for(const p of mesh.primitives||[]){
    const pos=acc[p.attributes?.POSITION], joints=acc[p.attributes?.JOINTS_0], weights=acc[p.attributes?.WEIGHTS_0], idx=acc[p.indices];
    if(!pos||!joints||!weights||pos.count!==joints.count||pos.count!==weights.count||!pos.min?.every(Number.isFinite)||!pos.max?.every(Number.isFinite)||pos.type!=='VEC3'||joints.type!=='VEC4'||weights.type!=='VEC4') errors.push('Invalid vertex attributes: '+i);
    if((p.mode??4)!==4||((idx?.count??pos?.count??0)%3)!==0) errors.push('Invalid triangles: '+i);
    try{
      const P=accessor(pos),J=accessor(joints),W=accessor(weights),I=idx?accessor(idx):null;
      for(let v=0;v<pos.count;v++){
        vertexChecks++;
        for(let k=0;k<3;k++)if(!Number.isFinite(P(v,k)))invalidPositions++;
        let total=0;
        for(let k=0;k<4;k++){
          const joint=J(v,k),weight=W(v,k);
          if(!Number.isInteger(joint)||joint<0||joint>=skin.joints.length){invalidJointIndices++;continue;}
          if(!Number.isFinite(weight)||weight<0){invalidWeights++;continue;}
          total+=weight;if(weight>0){const id=skin.joints[joint];sourceJointUse.set(id,(sourceJointUse.get(id)||0)+1);}
        }
        if(Math.abs(total-1)>.02)invalidWeights++;
      }
      if(I)for(let k=0;k<idx.count;k++){const a=I(k,0);if(!Number.isInteger(a)||a<0||a>=pos.count)invalidIndices++;}
    }catch(e){errors.push('Binary accessor error '+i+': '+e.message);}
    vertices+=pos?.count??0;triangles+=(idx?.count??pos?.count??0)/3;
  }
  records.push({node:i,name:n.name||mesh.name||null,mesh:n.mesh,skin:n.skin,vertices,triangles,jointNames:skin.joints.map(j=>nodes[j]?.name??('node:'+j))});
}
if(records.length!==416) errors.push('Expected 416 skinned muscle nodes, found '+records.length);
if(new Set(records.map(r=>r.mesh)).size!==416) errors.push('Expected 416 distinct meshes');
if(records.some(r=>!r.name||r.vertices<3||r.triangles<1)) errors.push('Empty or unnamed muscle');
if(invalidWeights||invalidJointIndices||invalidPositions||invalidIndices)errors.push('Invalid binary geometry or skin data');
const sourceJoints=[...sourceJointUse].map(([id,influences])=>({id,name:nodes[id]?.name??null,translation:nodes[id]?.translation??null,rotation:nodes[id]?.rotation??null,matrix:nodes[id]?.matrix??null,influences}));
const report={vertexChecks,invalidWeights,invalidJointIndices,invalidPositions,invalidIndices,sourceJoints,targetBones,source:'MyoSuite fullbody_atlas_light.glb',license:'CC BY 4.0, BodyParts3D/DBCLS, adapted by MyoSuite',sha256:crypto.createHash('sha256').update(bytes).digest('hex'),bytes:bytes.length,muscles:records.length,vertices:records.reduce((n,r)=>n+r.vertices,0),triangles:records.reduce((n,r)=>n+r.triangles,0),errors,registration:'NOT VERIFIED: source rest pose and skin joints must be mapped to Anatomy Engine bone transforms; this audit does not establish anatomy or collision correctness.',records};
fs.mkdirSync('myosuite-audit',{recursive:true});fs.writeFileSync('myosuite-audit/report.json',JSON.stringify(report,null,2));
console.log(JSON.stringify({...report,records:undefined,sourceJoints:undefined,targetBones:undefined},null,2));if(errors.length) process.exitCode=1;
