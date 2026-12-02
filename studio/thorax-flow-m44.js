// M44: local, reversible thorax fitting pass in Anatomy Studio.
// Uses the same 37 repository SDFs as M43; no network upload of user geometry.
const AnatomyThoraxFlow=(()=>{
 const keys=['thoracic','ribsLeft','ribsRight','sternum'];
 async function loadFields(progress=()=>{}){
  const loader=AnatomySdfRegions.create({maxBytes:24*1024*1024,fetcher:path=>fetch('../'+path.replace(/^\.\//,''))});
  const manifest=await loader.manifest(),expected=keys.flatMap(k=>manifest.regions[k].ids);
  if(expected.length!==37||new Set(expected).size!==37)throw Error('Неверный список SDF грудной клетки');
  for(let i=0;i<keys.length;i++){progress(i,keys.length);await loader.load(keys[i]);}
  const fields=loader.fields();if(fields.length!==37||expected.some(id=>!fields.some(f=>f.id===id)))throw Error('Неполное покрытие SDF');
  progress(keys.length,keys.length);return fields;
 }
 function metric(v,fields){
  let count=0,sum=0,max=0;
  for(let i=0;i<v.length;i+=3){let d=0;for(const f of fields)d=Math.max(d,-sdfSample(f,v[i],v[i+1],v[i+2]));if(d>.1){count++;sum+=d;max=Math.max(max,d);}}
  return {count,sum,max};
 }
 function fit(model,fields){
  if(fields.length!==37||new Set(fields.map(f=>f.id)).size!==37)throw Error('SDF: требуется 37 разных полей');
  const original=Float32Array.from(model.original||model.v),current=Float32Array.from(model.edited||model.v),f=Uint32Array.from(model.tri),n=current.length/3;
  if(original.length!==current.length||!original.every(Number.isFinite)||!current.every(Number.isFinite)||!Number.isInteger(n)||n<3||f.length%3||f.some(i=>i>=n))throw Error('Неверная сетка '+model.id);
  const a=AnatomyMusclePreview,mask=model.mask||[],before=metric(current,fields),edges=a.m35Edges(original,f),baseMesh={v:original,f,m35Edges:edges};
  if(model.layers?.length)return {id:model.id,accepted:false,reason:'Слои защищены',before,after:before};
  if(!before.count)return {id:model.id,accepted:false,reason:'Нет измеренных пересечений',before,after:before};
  const sourceStrain=a.m38Metrics(baseMesh,current);
  let candidate=current,quality=before,passes=0;
  for(let pass=0;pass<3;pass++){
   const mobility=Float32Array.from({length:n},(_,i)=>Math.max(0,1-(mask[i]||0)));
   const m={v:candidate,f,m35Edges:a.m35Edges(candidate,f),m38:{mobility}};
   const proposal=a.m41RestFit(m,fields,37);if(!proposal.accepted)break;
   let accepted=false;
   for(const gain of [1,.75,.5,.25,.125]){
    const p=new Float32Array(candidate.length);
    for(let i=0;i<n;i++){const j=i*3,weight=mobility[i]*gain,delta=[0,1,2].map(k=>candidate[j+k]+(proposal.vertices[j+k]-candidate[j+k])*weight-original[j+k]),len=Math.hypot(...delta),scale=len>3?3/len:1;
     for(let k=0;k<3;k++)p[j+k]=weight===0?candidate[j+k]:original[j+k]+delta[k]*scale;
    }
    const after=metric(p,fields),guard=a.m38TriangleGuard(baseMesh,original,p),strain=a.m38Metrics(baseMesh,p),local=a.m38TriangleGuard(baseMesh,candidate,p);
    if(after.sum>=quality.sum-.025||after.count>quality.count||after.max>quality.max+.025||guard.reversed||local.reversed||Math.abs(guard.areaRatio-1)>.05||strain.max>Math.max(.15,sourceStrain.max)||strain.mean>Math.max(.025,sourceStrain.mean))continue;
    candidate=p;quality=after;accepted=true;passes++;break;
   }
   if(!accepted)break;
  }
  let maxShift=0;for(let i=0;i<candidate.length;i+=3)maxShift=Math.max(maxShift,Math.hypot(candidate[i]-original[i],candidate[i+1]-original[i+1],candidate[i+2]-original[i+2]));
  return {id:model.id,accepted:passes>0,reason:passes?'Уменьшена глубина SDF':'Отклонено проверкой формы',before,after:quality,passes,maxShift,vertices:passes?Array.from(candidate):undefined};
 }
 return Object.freeze({loadFields,metric,fit});
})();