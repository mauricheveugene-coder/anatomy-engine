// Read-only knee preview fixture, legacy endpoint scope only.
// Conservative preview-only protection: all incident faces of audited endpoint vertices.
// This is a geometric neighborhood, not an anatomically validated insertion footprint.
function kneeProtectionRegion(bone,pins,{maxFaces=4096}={}){
 if(!bone?.revision||!Array.isArray(bone.vertices)||!Array.isArray(bone.tri)||!bone.tri.length||bone.tri.length%3||!Array.isArray(pins)||!pins.length||!Number.isSafeInteger(maxFaces)||maxFaces<1||maxFaces>4096)throw Error('Invalid protection input');
 const n=bone.vertices.length,seed=new Set(pins),region=new Set(seed),faces=[],covered=new Set();
 if(!pins.every(i=>Number.isSafeInteger(i)&&i>=0&&i<n))throw Error('Invalid endpoint index');
 for(let k=0;k<bone.tri.length;k+=3){
  const ids=bone.tri.slice(k,k+3);if(new Set(ids).size!==3||!ids.every(i=>Number.isSafeInteger(i)&&i>=0&&i<n))throw Error('Invalid face');
  if(!ids.some(i=>seed.has(i)))continue;
  if(faces.length>=maxFaces)throw Error('Protection face budget exceeded');
  faces.push(k/3);for(const i of ids){region.add(i);if(seed.has(i))covered.add(i);}
 }
 if(covered.size!==seed.size)throw Error('Endpoint has no incident face');
 return {sourceRevision:bone.revision,scope:'endpoint-one-ring-preview-only',anatomicallyValidated:false,faces,pins:[...region].sort((a,b)=>a-b),endpointPins:[...seed].sort((a,b)=>a-b)};
}
function kneeBrushModels(bones,positions,indices,ligaments,adapterFactory,revision){
 const adapter=adapterFactory(bones,positions,indices,{revision}),bands=ligaments.create(bones,positions,(id,p)=>({rest:p.slice(),now:p.slice()})),audit=adapter.kneePins(bands);
 if(!audit.ok||audit.rows.length!==16||Object.keys(audit.pinsByBone).length!==6||!audit.rows.every(r=>r.distanceMm===0))throw Error('Knee endpoint audit incomplete');
 return {adapter,audit,models:Object.entries(audit.pinsByBone).map(([id,pins])=>(()=>{const bone=adapter.extract(Number(id)),region=kneeProtectionRegion(bone,pins);return {bone,pins:region.pins,endpointPins:pins.slice(),region};})())};
}
if(typeof module!=='undefined'&&module.exports)module.exports={kneeBrushModels,kneeProtectionRegion};else globalThis.AnatomyKneeBrush={kneeBrushModels,kneeProtectionRegion};
