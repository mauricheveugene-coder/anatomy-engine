const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const S=require('../costal-c18-sdf-audit.js'),E=require('../costal-c18-chain.js'),V=require('../costal-c18-elastic.js'),fix=require('../costal-c18-clearance-trial.js'),d=require('../costal-c18-lower-refined.json');
const f={o:[0,0,0],n:[2,2,2],step:1,quant:1,d:Int16Array.from([0,1,2,3,4,5,6,7])};
assert.equal(S.sample(f,[.5,.5,.5]),3.5);assert.equal(S.sample(f,[1,1,1]),7);assert.equal(S.sample(f,[1,0,0]),4);assert.equal(S.sample(f,[0,0,1]),1);assert.equal(S.sample(f,[-.1,0,0]),null);
for(const a of [-10,0,10])for(const id of [48,57,142,198]){const p=[45,-150,1100],q=S.poseTransform(a,id,S.poseTransform(a,id,p),true);assert(Math.hypot(...q.map((v,k)=>v-p[k]))<1e-9);}
const source=vm.runInNewContext(fs.readFileSync('cartilage-data.js','utf8')+'\n;cartilageData');
const nodes=E.create(d.meshes,source),manifest=require('../sdf-regions/manifest.json'),fields=[];
for(const region of ['ribsLeft','ribsRight','sternum','thoracic']){const spec=manifest.regions[region],rows=JSON.parse(fs.readFileSync('sdf-regions/'+spec.file));assert.deepEqual(rows.map(r=>r[0]),spec.ids);for(const row of rows)fields.push(S.decodeField(row,manifest));}
const records=[];
for(const angle of [-10,-7.5,-5,0,5,7.5,10])for(const correct of [false,true]){const rows=S.audit(E,V,fix,nodes,fields,angle,correct);assert.equal(rows.length,10*fields.length);const summary={angle,correct,covered:rows.reduce((s,r)=>s+r.covered,0),unknown:rows.reduce((s,r)=>s+r.unknown,0),ownDeep:rows.filter(r=>r.ownAttachment).reduce((s,r)=>s+r.belowMinusHalfMm,0),otherDeep:rows.filter(r=>!r.ownAttachment).reduce((s,r)=>s+r.belowMinusHalfMm,0),worstOtherMm:Math.min(...rows.filter(r=>!r.ownAttachment&&r.minMm!==null).map(r=>r.minMm))};assert(summary.covered>0);records.push({summary,rows});console.log(JSON.stringify(summary));}
fs.mkdirSync('costal-sdf-report',{recursive:true});fs.writeFileSync('costal-sdf-report/audit.json',JSON.stringify({scope:'sampled vertex SDF, synthetic rigid transforms; no continuous collision guarantee; own attachment not classified as safe',records},null,2));
