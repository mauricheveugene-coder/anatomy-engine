const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const A=require('../ligament-engine.js'),S=require('../ligament-study-v1.js'),Audit=require('../ligament-scale-audit.js');
const s=fs.readFileSync(path.join(__dirname,'../skeleton-data.js'),'utf8'),{bones,raw}=vm.runInNewContext(s+'\n;({bones,raw})');
const bytes=Buffer.from(raw,'base64'),v=new Float32Array(bytes.length);for(let i=0;i<bytes.length/6;i++)for(let k=0;k<3;k++)v[i*6+k]=bytes.readInt16LE(i*6+k*2)/10;
const anchor=(id,p)=>({rest:p.slice(),now:p.slice()});
const footIds=[[25,26,27,28,31,62,64,66,68,70,71,73,79,81,84,93,105,106,107,110,119,123,124,127,140,141],[35,36,37,38,41,112,113,114,117,120,122,131,132,133,136,156,158,160,162,164,165,168,174,176,179,187]];
const handIds=[[29,30,32,33,34,61,63,65,67,69,72,76,82,89,91,96,97,98,103,108,109,111,125,126,128,129,130],[39,40,42,43,44,104,115,116,118,134,135,137,138,139,155,157,159,161,163,166,171,177,184,185,190,191,192]];
const fg=[];for(const side of ['left','right'])for(const [i,digit] of ['thumb','index','middle','ring','little'].entries()){
 const ids=['Proximal','Middle','Distal'].map(part=>bones.findIndex(b=>b[0]===part+' phalanx of '+side+' '+digit+(digit==='thumb'?'':' finger'))).filter(i=>i>=0);
 const met=bones.findIndex(b=>b[0]===(side==='left'?'Left':'Right')+' '+['first','second','third','fourth','fifth'][i]+' metacarpal bone');fg.push({side,ids,met});
}

const spinalChain=[24,8,11,14,17,19,5,7,10,13,16,18,20,21,22,1,2,3,4,6,9,12,15,195];
const cd=vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../cartilage-data.js'),'utf8')+'\n;cartilageData');
const groups=[['knee','Колено',{bands:A.create(bones,v,anchor),errors:[]}],['elbow','Локоть',A.createElbows(bones,v,anchor)],['jaw','Челюсть',A.createJaw(bones,v,anchor,require('../jaw-kinematics.js').data.centers)],['hip','Тазобедренный сустав',A.createHips(bones,v,anchor,[[87.8,-78.9,811.2],[-87.4,-79,811.4]])],['ankle','Голеностоп',A.createAnkles(bones,v,anchor,footIds)],['hand','Кисть',A.createHands(bones,v,anchor,handIds,fg)],['shoulder-girdle','Плечевой пояс',A.createShoulders(bones,v,anchor)],['spine','Позвоночник',A.createSpine(bones,v,anchor,spinalChain)],['axial','Таз и шея',A.createAxialEnds(bones,v,anchor)],['thorax','Грудная клетка',A.createThorax(bones,v,anchor,[5,7,10,13,16,18,20,21,22,1,2,3],cd)]];
const report=Audit.inspect({bones,vertices:v,groups,ligaments:A,study:S,heightCm:175});assert.equal(report.boneCount,206);assert.equal(report.models,483);assert(report.regions.every(r=>!r.registrationErrors.length));
fs.mkdirSync('ligament-scale-report',{recursive:true});fs.writeFileSync('ligament-scale-report/report.json',JSON.stringify(report,null,2));
console.log('SKELETON_MEASUREMENTS '+JSON.stringify({bones:report.boneCount,scale:report.referenceScaleMm,selectedHeightCm:report.selectedHeightCm,factor:report.scaleFactor,bounds:report.skeletonBoundsMm,scaledHeightMm:report.scaledSkeletonHeightMm,majorBones:report.boneBounds.filter(b=>/femur|tibia|humerus|radius|ulna|occipital bone/i.test(b.name)).map(b=>({name:b.name,extent:b.extent}))}));
console.log('LIGAMENT_REGIONS '+JSON.stringify(report.regions));
console.log('LIGAMENT_FLAGS '+JSON.stringify(report.rows.reduce((a,r)=>{for(const f of r.flags)a[f]=(a[f]||0)+1;return a;},{})));
console.log('LIGAMENT_ASYMMETRY '+JSON.stringify(report.bilateralDifferenceOver25Percent));
console.log('LIGAMENT_RENDER_FLAGS '+JSON.stringify(report.rows.filter(r=>r.flags.includes('render-topology-review')).map(r=>({region:r.region,id:r.id,side:r.side,topology:r.topology}))));