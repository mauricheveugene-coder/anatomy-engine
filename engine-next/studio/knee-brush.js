// Read-only knee preview fixture, legacy endpoint scope only.
function kneeBrushModels(bones,positions,indices,ligaments,adapterFactory,revision){
 const adapter=adapterFactory(bones,positions,indices,{revision}),bands=ligaments.create(bones,positions,(id,p)=>({rest:p.slice(),now:p.slice()})),audit=adapter.kneePins(bands);
 if(!audit.ok||audit.rows.length!==16||Object.keys(audit.pinsByBone).length!==6||!audit.rows.every(r=>r.distanceMm===0))throw Error('Knee endpoint audit incomplete');
 return {adapter,audit,models:Object.entries(audit.pinsByBone).map(([id,pins])=>({bone:adapter.extract(Number(id)),pins:pins.slice()}))};
}
if(typeof module!=='undefined'&&module.exports)module.exports={kneeBrushModels};else globalThis.AnatomyKneeBrush={kneeBrushModels};
