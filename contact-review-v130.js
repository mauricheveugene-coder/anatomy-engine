// V130 contact classification and bounded containment sampling.
const AnatomyContactReviewV130=(function createContactReviewV130(audit){
 const key=(a,b)=>[a,b].sort().join('|');
 const known=new Map([
 [key('abdominal/liver','thorax/diaphragm'),'Прилегание печени к диафрагме'],
 [key('digestive/esophagus','thorax/diaphragm'),'Пищеводное отверстие диафрагмы'],
 [key('abdominal/stomach','digestive/esophagus'),'Пищеводно-желудочное соединение'],
 [key('abdominal/stomach','digestive/duodenum'),'Выход желудка'],
 [key('abdominal/bladder','abdominal/right-ureter'),'Устье мочеточника'],
 [key('abdominal/bladder','abdominal/left-ureter'),'Устье мочеточника'],
 [key('lymph/thoracic-duct','vascular/left-brachiocephalic-vein'),'Левый венозный угол'],
 [key('lymph/right-lymphatic-duct','vascular/right-brachiocephalic-vein'),'Правый венозный угол']
 ]);
 const dot=(a,b)=>a.reduce((s,x,k)=>s+x*b[k],0),sub=(a,b)=>a.map((x,k)=>x-b[k]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 function winding(p,g){let sum=0;for(let i=0;i<g.tri.length;i+=3){const [a,b,c]=[0,1,2].map(k=>sub(g.vertices[g.tri[i+k]],p)),[la,lb,lc]=[a,b,c].map(x=>Math.hypot(...x));if(Math.min(la,lb,lc)<1e-8)return null;sum+=2*Math.atan2(dot(a,cross(b,c)),la*lb*lc+dot(a,b)*lc+dot(b,c)*la+dot(c,a)*lb);}const w=Math.abs(sum)/(4*Math.PI);return w>.99&&w<1.01?'inside':w<.01?'outside':null;}
 function review(input,options={}){const r=audit.audit(input,options),map=new Map(input.map(x=>[x.system+'/'+x.id,x])),q=new Map(r.quality.map(x=>[x.id,x])),limit=Math.max(0,Math.min(500,Math.floor(options.maxContainment??80)));let sampled=0;const good=x=>x&&!['invalid','nonfinite','degenerate','duplicates','boundary','nonmanifold','winding'].some(k=>x[k]);const contains=(a,b)=>a.lo.every((x,k)=>x<=b.lo[k]+1e-7&&a.hi[k]>=b.hi[k]-1e-7);
 const counts={expectedInterface:0,needsReview:0,insideSample:0,containmentUnresolved:0,noSurfaceContact:0,unresolved:r.counts.unresolved};const results=r.results.map(p=>{if(p.status==='surface-contact'){const hint=known.get(key(p.a,p.b));counts[hint?'expectedInterface':'needsReview']++;return {...p,review:hint?'expected-interface-review':'unclassified-contact',hint:hint||null};}if(p.status!=='no-surface-contact')return p;const a=map.get(p.a),b=map.get(p.b);if(contains(a,b)||contains(b,a)){if(sampled>=limit||!good(q.get(p.a))||!good(q.get(p.b))){counts.containmentUnresolved++;return {...p,review:'containment-unresolved'};}sampled++;const aa=contains(a,b)?winding(b.geometry.vertices[0],a.geometry):'outside',bb=contains(b,a)?winding(a.geometry.vertices[0],b.geometry):'outside';if(aa==='inside'||bb==='inside'){counts.insideSample++;return {...p,review:'inside-sample',inside:aa==='inside'?p.b:p.a};}if(aa===null||bb===null){counts.containmentUnresolved++;return {...p,review:'containment-unresolved'};}}counts.noSurfaceContact++;return {...p,review:'no-surface-contact'};});return {...r,reviewCounts:counts,containmentSamples:sampled,results,method:'V120 surface audit + named interface hints and limited single-vertex winding samples; hints are not exemptions; containment samples do not certify entire disconnected meshes'};}
 return {review,winding};
})(AnatomySurfaceAuditV120);
