const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=(path,name)=>vm.runInNewContext(fs.readFileSync(path,'utf8')+'\n;'+name);
const data=[...read('torso-field-data.js','torsoFieldData'),...read('upper-cervical-field-data.js','upperCervicalFieldData')];
const {bones}=vm.runInNewContext(fs.readFileSync('skeleton-data.js','utf8')+'\n;({bones})',{atob:s=>Buffer.from(s,'base64').toString('binary')});
assert(data.length===51&&new Set(data.map(f=>f[0])).size===51);
const regions={cervical:[],thoracic:[],lumbar:[],ribsLeft:[],ribsRight:[],sternum:[],sacral:[]};
for(const f of data){const name=bones[f[0]][0];let key=/atlas|axis|cervical/i.test(name)?'cervical':/thoracic vertebra/i.test(name)?'thoracic':/lumbar/i.test(name)?'lumbar':/left.*rib/i.test(name)?'ribsLeft':/right.*rib/i.test(name)?'ribsRight':/sternum/i.test(name)?'sternum':/sacrum|coccyx/i.test(name)?'sacral':null;assert(key,name);assert(Buffer.from(f[3],'base64').length===f[2].reduce((a,b)=>a*b,1)*2);regions[key].push(f);}
const expected={cervical:7,thoracic:12,lumbar:5,ribsLeft:12,ribsRight:12,sternum:1,sacral:2};
fs.mkdirSync('sdf-regions',{recursive:true});const manifest={stepMm:2,quantizationMm:.125,regions:{}};
for(const [key,fields] of Object.entries(regions)){assert.equal(fields.length,expected[key]);const file=key+'.json';fs.writeFileSync('sdf-regions/'+file,JSON.stringify(fields));manifest.regions[key]={file,ids:fields.map(f=>f[0]),decodedBytes:fields.reduce((n,f)=>n+Buffer.from(f[3],'base64').length,0)};}
fs.writeFileSync('sdf-regions/manifest.json',JSON.stringify(manifest,null,2));console.log(JSON.stringify(manifest));
