'use strict';
const fs=require('node:fs');
function assess(report) {
 const expected=['neutral','abduction90','abduction180','flexion90','combined90-56'], modes=['legacy','c21-preview','c21-flex'], kinds=['bone','cartilage','cartilageRendered'];
 const issues=[], rows=[];
 const finite=(v)=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
 const valid=(r)=>r&&['sampled','inGrid','unknown','contradictory','penetrating','maxMm','loss'].every(k=>finite(r[k]))&&r.sampled>0&&r.inGrid+r.unknown<=r.sampled&&r.contradictory+r.penetrating<=r.inGrid;
 const index={};
 for(const m of modes){const a=report?.results?.[m];if(!Array.isArray(a)||a.length!==expected.length){issues.push('missing or incomplete '+m);continue;}index[m]=new Map(a.map(r=>[r.label,r]));}
 for(const pose of expected){
  const legacy=index.legacy?.get(pose), base=index['c21-preview']?.get(pose), cand=index['c21-flex']?.get(pose);
  if(!legacy||!base||!cand){issues.push('missing pose '+pose);continue;}
  if(cand.renderedComplete!==true||base.renderedComplete!==true)issues.push(pose+': deformed shells not settled');
  for(const kind of kinds){
   const l=legacy[kind],a=base[kind],b=cand[kind];if(![l,a,b].every(valid)){issues.push(pose+': invalid '+kind+' metrics');continue;}
   const depthDelta=b.maxMm-a.maxMm,lossDelta=b.loss-a.loss,unknownDelta=b.unknown-a.unknown,contradictoryDelta=b.contradictory-a.contradictory;
   const regressed=depthDelta>1e-5||lossDelta>1e-4||unknownDelta>0||contradictoryDelta>0;
   const clear=b.unknown===0&&b.contradictory===0&&b.penetrating===0;
   rows.push({pose,kind,legacyMaxMm:l.maxMm,baselineMaxMm:a.maxMm,candidateMaxMm:b.maxMm,depthDelta,lossDelta,unknownDelta,contradictoryDelta,unknown:b.unknown,contradictory:b.contradictory,penetrating:b.penetrating,regressed,clear});
  }
 }
 const noRegression=issues.length===0&&rows.length===15&&rows.every(r=>!r.regressed);
 const flexImproved=rows.some(r=>r.pose==='flexion90'&&r.kind==='bone'&&r.depthDelta< -1e-5&&r.lossDelta< -1e-4);
 const measuredClear=issues.length===0&&rows.length===15&&rows.filter(r=>r.kind!=='cartilage').every(r=>r.clear);
 return {browser:report?.name??null,issues,rows,noRegression,flexImproved,measuredClear,candidateEligible:noRegression&&flexImproved,releaseEligible:noRegression&&flexImproved&&measuredClear,scope:'discrete samples only; no continuous collision or device certification'};
}
function selftest(){
 const a={sampled:100,inGrid:100,unknown:0,contradictory:0,penetrating:0,maxMm:0,loss:0};
 const make=()=>({name:'fixture',results:Object.fromEntries(['legacy','c21-preview','c21-flex'].map(m=>[m,['neutral','abduction90','abduction180','flexion90','combined90-56'].map(label=>({label,renderedComplete:true,bone:{...a},cartilage:{...a},cartilageRendered:{...a}}))]))});
 let x=make();Object.assign(x.results['c21-preview'][3].bone,{maxMm:2,loss:4,penetrating:1});if(!assess(x).releaseEligible)throw Error('clean improvement rejected');
 x.results['c21-flex'][3].bone.unknown=1;x.results['c21-flex'][3].bone.inGrid=99;if(assess(x).candidateEligible||assess(x).releaseEligible)throw Error('missing coverage accepted');
 x=make();x.results['c21-flex'][0].renderedComplete=false;if(assess(x).releaseEligible)throw Error('unsettled data accepted');
 x=make();x.results['c21-flex'].pop();if(assess(x).releaseEligible)throw Error('missing pose accepted');
 x=make();x.results['c21-flex'][0].bone.maxMm=1;if(assess(x).noRegression)throw Error('regression accepted');
 return '5 synthetic checks passed';
}
if(require.main===module){if(process.argv.includes('--selftest'))console.log(selftest());else{const files=process.argv.slice(2);if(!files.length)throw Error('Supply Chromium and WebKit aggregate report JSON files');const results=files.map(f=>assess(JSON.parse(fs.readFileSync(f,'utf8'))));const both=['chromium','webkit'].every(n=>results.some(r=>r.browser===n));const output={results,bothBrowsers:both,candidateEligible:both&&results.every(r=>r.candidateEligible),releaseEligible:both&&results.every(r=>r.releaseEligible)};console.log(JSON.stringify(output,null,2));if(!output.releaseEligible)process.exitCode=2;}}
module.exports={assess,selftest};
