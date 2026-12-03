// Offline, production-mesh fit gate, neutral skeleton, sampled respiratory travel.
const fs=require('node:fs'),assert=require('node:assert/strict');
const load=(file,name,params=[],args=[])=>new Function(...params,fs.readFileSync(require.resolve('../'+file),'utf8')+'\nreturn '+name)(...args);
const {bones,raw,ix}=load('skeleton-data.js','{bones,raw,ix}');
const A=require('../abdominal-v50.js'),T=load('thoracic-v70.js','AnatomyThoracicV70',['AnatomyAbdominalV50'],[A]),S=require('../surface-audit-v120.js'),B=load('bone-audit-v141.js','AnatomyBoneAuditV141',['AnatomySurfaceAuditV120'],[S]);
const packed=new Int16Array(Uint8Array.from(Buffer.from(raw,'base64')).buffer),indices=new Uint16Array(Uint8Array.from(Buffer.from(ix,'base64')).buffer),pose=new Float32Array(packed.length*2);
for(let i=0;i<packed.length/3;i++)for(let d=0;d<3;d++)pose[i*6+d]=packed[i*3+d]/10;
const center=id=>bones[id][2].map((x,i)=>(x+bones[id][3][i])/2),lumbar=[4,6,9,12,15],thoracic=[5,7,10,13,16,18,20,21,22,1,2,3],layout=A.layout(bones,center,lumbar,thoracic),l=layout.find(p=>p.id==='liver'),L=T.layout(bones,center,lumbar,thoracic);
assert.equal(bones[l.bone][0],'Twelfth thoracic vertebra');
const part=(id,system,g)=>({id,system,geometry:g,...S.bounds(g.vertices)});
const translated=(g,o,b,travel)=>({...g,vertices:g.vertices.map(v=>v.map((x,d)=>x+o[d]-(d===2?travel*b:0)))});
const rows=[];
for(const breath of [0,.5,1]){
 const hepatic=A.hepaticPreview(false,true).map(p=>part(p.id,'hepatic',translated(p.mesh,l.origin,breath,T.abdominalTravel(l.bone,lumbar,thoracic))));
 const bone=B.run(hepatic,bones,pose,indices,{maxWork:3000000});
 assert.equal(bone.structures,5);assert(bone.bones>=200);assert(bone.checked>0);assert.deepEqual(bone.contacts,[]);assert.deepEqual(bone.unresolvedPairs,[]);
 const soft=[...hepatic,part('diaphragm','thorax',T.geometry('diaphragm',L,breath)),part('heart','thorax',T.geometry('heart',L,breath))];
 for(const q of layout.filter(p=>['right-kidney','right-adrenal','stomach'].includes(p.id)))soft.push(part(q.id,'abdominal',translated(A.solid(q.kind,q.side),q.origin,breath,T.abdominalTravel(q.bone,lumbar,thoracic))));
 const sr=S.audit(soft,{maxWork:2000000});const hepaticPairs=sr.results.filter(x=>x.a.startsWith('hepatic/')||x.b.startsWith('hepatic/'));
 assert(hepaticPairs.length>0);assert(!hepaticPairs.some(x=>x.status==='unresolved'));assert(!hepaticPairs.some(x=>[x.a,x.b].includes('thorax/heart')&&x.status==='surface-contact'));
 rows.push({breath,bones:bone.bones,checked:bone.checked,boneContacts:bone.contacts,unresolvedBonePairs:bone.unresolvedPairs,hepaticPairs});
}
console.log('LIVER_V164_FIT '+JSON.stringify({origin:l.origin,rows,limitations:'Neutral skeletal source geometry; no dynamic spine IK, no containment or continuous collision detection; soft pair contact is not penetration depth; no position change.'}));
