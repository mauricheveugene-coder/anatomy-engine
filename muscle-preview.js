// BodyParts3D CC BY 4.0; converted mesh layer, preliminary two-bone registration.
const AnatomyMusclePreview=Object.freeze((()=>{
const labels={head:'Голова и гортань',neck:'Шея',chest:'Грудная клетка и живот',back:'Спина',arms:'Руки и кисти',pelvis:'Тазовое дно',legs:'Ноги и стопы'};

// M02: allowed anatomical attachments for 18 paired muscle subdivisions.
// Rib and vertebral surfaces are represented by their bounds; attachment footprints remain approximate.
const fittedIds=new Set([1446,1447,1456,1459,1460,1464,1488,1500,1504,1506,1507,1508,1520,1521,1532,1536,1537,1554]);

// M11: anatomical candidate bones for 25 paired atlas subdivisions.
// Reference: https://www.ncbi.nlm.nih.gov/books/NBK536975/
// Long finger muscles use phalanx proxies, not individual routed tendon branches.
const forearmProfiles={
1472:['H U','M5'],1473:['H','PIS'],1474:['H','R'],1475:['H U R','MID'],1484:['R U','M1'],
1485:['H','U'],1486:['H','U'],1487:['H','R'],1489:['H','M3'],1490:['H','M2'],
1491:['H','LITTLE'],1492:['H','DIG'],1493:['U','INDEX'],1494:['R','TP'],1495:['U','TD'],
1496:['H','M2 M3'],1497:['U','DIST'],1498:['R','TD'],1499:['H U R','MID'],
1502:['H','PALM'],1503:['U','R'],1505:['H U','R'],1516:['U','R'],1517:['H U','M5'],1518:['U','PIS']
};
function forearmFit(fid,name,v,bones){
 const profile=forearmProfiles[fid];if(!profile)return null;
 const side=/\bleft\b/i.test(name)?'left':/\bright\b/i.test(name)?'right':null;if(!side)return null;
 const find=n=>bones.findIndex(b=>b[0].toLowerCase()===n),one=n=>find(side+' '+n),ords=['first','second','third','fourth','fifth'],digits=['index','middle','ring','little'];
 const ph=(p,d)=>find(p+' phalanx of '+side+' '+(d==='thumb'?d:d+' finger'));
 const key={H:[one('humerus')],U:[one('ulna')],R:[one('radius')],PIS:[one('pisiform')],PALM:[one('second metacarpal bone'),one('third metacarpal bone')],TP:[ph('proximal','thumb')],TD:[ph('distal','thumb')],MID:digits.map(d=>ph('middle',d)),DIST:digits.map(d=>ph('distal',d)),DIG:digits.map(d=>ph('middle',d)),LITTLE:[ph('middle','little')],INDEX:[ph('middle','index')]};
 for(let i=0;i<5;i++)key['M'+(i+1)]=[one(ords[i]+' metacarpal bone')];
 const resolve=str=>[...new Set(str.split(' ').flatMap(k=>key[k]||[]))].filter(i=>i>=0);
 const origins=resolve(profile[0]),ends=resolve(profile[1]);if(!origins.length||!ends.length)return null;
 const ids=[...new Set([...origins,...ends])],slots=new Uint16Array(v.length),weights=new Float32Array(v.length);
 // Distance uses the actual atlas bone bounds. Same-side candidates only.
 function dist(i,p){const b=bones[i];let d=0;for(let k=0;k<3;k++){const a=b[2][k],z=b[3][k],q=Math.max(a-p[k],0,p[k]-z);d+=q*q+.04*(p[k]-(a+z)*.5)**2;}return Math.sqrt(d);}
 for(let j=0;j<v.length;j+=3){const p=[v[j],v[j+1],v[j+2]],o=origins.map(i=>[i,dist(i,p)]).sort((a,b)=>a[1]-b[1]),e=ends.map(i=>[i,dist(i,p)]).sort((a,b)=>a[1]-b[1]),a=o[0],b=e[0],t=a[1]/Math.max(1,a[1]+b[1]),u=t*t*(3-2*t),second=o[1]||a,f=second===a?0:.5*Math.exp(-(second[1]-a[1])/15);slots[j]=ids.indexOf(a[0]);slots[j+1]=ids.indexOf(second[0]);slots[j+2]=ids.indexOf(b[0]);weights[j]=(1-u)*(1-f);weights[j+1]=(1-u)*f;weights[j+2]=u;}
 return {ids,slots,weights,region:'forearm',side,origins,ends};
}


// M12: atlas lower limb subdivisions. Broad bony regions, not exact enthesis or routed tendons.
// Source: https://medicine.uams.edu/neuroscience/education/medical-school-courses/human-structure-module/anatomy-tables/muscle-tables/muscles-of-the-lower-limb/
const legProfiles={
1394:['F','C'],1395:['P','B'],1397:['F','C'],1401:['P','F'],1402:['P','F'],1403:['P','F'],1404:['P','F'],
1406:['T B','D'],1408:['B','D1'],1409:['B','M5'],1410:['B','M1 W'],1411:['B','M5'],
1414:['T','D'],1415:['B','D1'],1416:['P','F'],1417:['P','F'],1418:['P S','F T'],1419:['P','F'],1420:['P','F'],
1421:['P','T'],1422:['P','F'],1425:['P','F'],1426:['P','F'],1427:['P','F'],1428:['S','F'],
1429:['F','C'],1430:['F','T'],1431:['L','F'],1432:['P','F'],1433:['P','K'],1434:['P','T'],
1435:['P','T'],1436:['P','T'],1437:['T B','C'],1438:['P','T'],1439:['T','W M1'],
1440:['T B','N W M2 M3 M4'],1441:['F','K'],1442:['F','K'],1443:['F','K'],1444:['F','B']
};
function legFit(fid,name,v,bones){
 const profile=legProfiles[fid];if(!profile)return null;
 const side=/\bleft\b/i.test(name)?'left':/\bright\b/i.test(name)?'right':null;if(!side)return null;
 const find=n=>bones.findIndex(b=>b[0].toLowerCase()===n),one=n=>find(side+' '+n),ords=['first','second','third','fourth','fifth'];
 const key={P:[one('hip bone')],S:[find('sacrum')],L:ords.map(o=>find(o+' lumbar vertebra')),F:[one('femur')],T:[one('tibia')],B:[one('fibula')],K:[one('patella')],C:[one('calcaneus')],W:[one('medial cuneiform bone')],N:[find('navicular bone of '+side+' foot')],D1:[find('distal phalanx of '+side+' big toe')],D:['second','third','fourth','little'].map(d=>find('distal phalanx of '+side+' '+d+' toe'))};
 for(let i=0;i<5;i++)key['M'+(i+1)]=[one(ords[i]+' metatarsal bone')];
 const resolve=str=>[...new Set(str.split(' ').flatMap(k=>key[k]||[]))].filter(i=>i>=0);
 const origins=resolve(profile[0]),ends=resolve(profile[1]);if(!origins.length||!ends.length)return null;
 const ids=[...new Set([...origins,...ends])],slots=new Uint16Array(v.length),weights=new Float32Array(v.length);
 function dist(i,p){const b=bones[i];let d=0;for(let k=0;k<3;k++){const a=b[2][k],z=b[3][k],q=Math.max(a-p[k],0,p[k]-z);d+=q*q+.04*(p[k]-(a+z)*.5)**2;}return Math.sqrt(d);}
 for(let j=0;j<v.length;j+=3){const p=[v[j],v[j+1],v[j+2]],o=origins.map(i=>[i,dist(i,p)]).sort((a,b)=>a[1]-b[1]),e=ends.map(i=>[i,dist(i,p)]).sort((a,b)=>a[1]-b[1]),a=o[0],b=e[0],t=a[1]/Math.max(1e-8,a[1]+b[1]),u=t*t*(3-2*t),second=o[1]||a,f=second===a?0:.5*Math.exp(-(second[1]-a[1])/15);slots[j]=ids.indexOf(a[0]);slots[j+1]=ids.indexOf(second[0]);slots[j+2]=ids.indexOf(b[0]);weights[j]=(1-u)*(1-f);weights[j+1]=(1-u)*f;weights[j+2]=u;}
 return {ids,slots,weights,region:'leg',side,origins,ends};
}
function legContactBone(b){return /^(left|right) (hip bone|femur|tibia|fibula|patella|calcaneus)$/i.test(b?.[0]||'')||/^sacrum$/i.test(b?.[0]||'');}


// M13: intrinsic hand/foot muscle bone candidates. Tendon-origin lumbricals and
// quadratus plantae remain on the fallback until routed tendon attachments exist.
// Sources: https://www.ncbi.nlm.nih.gov/books/NBK537229/ ; https://www.ncbi.nlm.nih.gov/books/NBK539705/
const digitProfiles={
1384:['foot','M3','P3'],1386:['foot','M4','P4'],1388:['foot','M5','P5'],
1390:['foot','C','P5'],1391:['foot','M5','P5'],1393:['foot','CU LC','P1'],1396:['foot','CU LC','P1'],
1398:['foot','M2 M3 M4','P1'],1399:['foot','M5 CU','M5'],1400:['foot','C','P1'],
1407:['foot','C','P1'],1413:['foot','C','I2 I3 I4 I5'],1445:['foot','M3 M4 M5','P1'],
1466:['hand','PI','P5'],1469:['hand','TR TZ','P1'],1470:['hand','HA','P5'],
1481:['hand','M2 M3 CA','P1'],1482:['hand','HA','M5'],1483:['hand','TR SC','P1'],
1501:['hand','TR','M1'],1509:['hand','M1 M2 M3 M4 M5','P2 P3 P4'],
1511:['hand','M2 M4 M5','P2 P4 P5'],1514:['hand','TR','P1'],1515:['hand','M3','P1']
};
function digitFit(fid,name,v,bones){
 const p=digitProfiles[fid];if(!p)return null;
 const side=/\bleft\b/i.test(name)?'left':/\bright\b/i.test(name)?'right':null;if(!side)return null;
 const region=p[0],hand=region==='hand',find=n=>bones.findIndex(b=>b[0].toLowerCase()===n),one=n=>find(side+' '+n),ord=['first','second','third','fourth','fifth'],digits=hand?['thumb','index finger','middle finger','ring finger','little finger']:['big toe','second toe','third toe','fourth toe','little toe'];
 const keys={PI:[one('pisiform')],HA:[one('hamate')],TR:[one('trapezium')],TZ:[one('trapezoid')],CA:[one('capitate')],SC:[one('scaphoid')],C:[one('calcaneus')],CU:[one('cuboid bone')],LC:[one('lateral cuneiform bone')]};
 for(let k=0;k<5;k++){keys['M'+(k+1)]=[one(ord[k]+(hand?' metacarpal bone':' metatarsal bone'))];keys['P'+(k+1)]=[find('proximal phalanx of '+side+' '+digits[k])];keys['I'+(k+1)]=[find('middle phalanx of '+side+' '+digits[k])];}
 const resolve=a=>[...new Set(a.split(' ').flatMap(k=>keys[k]||[]))].filter(i=>i>=0);
 const origins=resolve(p[1]),ends=resolve(p[2]);if(!origins.length||!ends.length)return null;
 const ids=[...new Set([...origins,...ends])],slots=new Uint16Array(v.length),weights=new Float32Array(v.length);
 function dist(i,j){const b=bones[i];let d=0;for(let k=0;k<3;k++){const a=b[2][k],z=b[3][k],x=v[j+k],q=Math.max(a-x,0,x-z);d+=q*q+.04*(x-(a+z)*.5)**2;}return Math.sqrt(d);}
 for(let j=0;j<v.length;j+=3){const o=origins.map(i=>[i,dist(i,j)]).sort((a,b)=>a[1]-b[1]),e=ends.map(i=>[i,dist(i,j)]).sort((a,b)=>a[1]-b[1]),a=o[0],b=e[0],t=a[1]/Math.max(1e-8,a[1]+b[1]),u=t*t*(3-2*t),second=o[1]||a,f=second===a?0:.5*Math.exp(-(second[1]-a[1])/8);slots[j]=ids.indexOf(a[0]);slots[j+1]=ids.indexOf(second[0]);slots[j+2]=ids.indexOf(b[0]);weights[j]=(1-u)*(1-f);weights[j+1]=(1-u)*f;weights[j+2]=u;}
 return {ids,slots,weights,region,side,origins,ends};
}
function digitContactBone(b){return /^(left|right) (first|second|third|fourth|fifth) (metacarpal|metatarsal) bone$/i.test(b?.[0]||'')||/^(proximal|middle|distal) phalanx of (left|right) /i.test(b?.[0]||'')||/^(left|right) (pisiform|hamate|trapezium|trapezoid|capitate|scaphoid|lunate|triquetral|calcaneus|cuboid bone|talus|(?:medial|intermediate|lateral) cuneiform bone)$/i.test(b?.[0]||'')||/^navicular bone of (left|right) foot$/i.test(b?.[0]||'');}


// M14: explicit atlas IDs (not mirrored suffix conventions) for bony neck muscle attachments.
// References: https://www.kenhub.com/en/library/anatomy/muscles-of-the-neck-an-overview
// https://www.ncbi.nlm.nih.gov/books/NBK557555/
// Digastric duplicates and laryngeal, ocular and cutaneous muscles are deliberately deferred.
const neckProfiles={
1557:['T1 T2 T3','C5 C6'],1559:['MAND','HY'],1561:['C3 C4 C5 C6','OCC'],
1562:['MAND','HY'],1563:['C2','C1'],1564:['C1','OCC'],1565:['SC','HY'],
1566:['C1','OCC'],1567:['C2','OCC'],1568:['C1','OCC'],1569:['C1','OCC'],
1570:['C3 C4 C5 C6','R1'],1571:['C2 C3 C4 C5 C6 C7','R1'],1572:['C4 C5 C6','R2'],
1573:['ST CL','TEMP'],1574:['ST CL','HY'],1576:['TEMP','HY'],
1580:['MAND','HY'],1582:['C3 C4 C5 C6','OCC'],1583:['MAND','HY'],1584:['C2','C1'],
1585:['C1','OCC'],1586:['SC','HY'],1588:['C1','OCC'],1589:['C2','OCC'],
1590:['C1','OCC'],1591:['C1','OCC'],1592:['C3 C4 C5 C6','R1'],1593:['C2 C3 C4 C5 C6 C7','R1'],
1594:['C4 C5 C6','R2'],1595:['ST CL','TEMP'],1596:['ST CL','HY'],1598:['TEMP','HY'],
1600:['C3 C4 C5','C1'],1601:['C5 C6 C7 T1 T2 T3','C2 C3 C4']
};
function neckFit(fid,name,v,bones){
 const p=neckProfiles[fid];if(!p)return null;
 const left=/\bleft\b/i.test(name),right=/\bright\b/i.test(name);if(left===right)return null;
 const side=left?'left':'right',find=(...names)=>bones.findIndex(b=>names.includes(b[0].toLowerCase())),one=n=>find(side+' '+n),ord=['first','second','third','fourth','fifth','sixth','seventh'];
 const keys={C1:[find('atlas','first cervical vertebra')],C2:[find('axis','second cervical vertebra')],OCC:[find('occipital bone')],TEMP:[one('temporal bone')],MAND:[find('mandible')],HY:[find('hyoid bone','hyoid')],SC:[one('scapula')],CL:[one('clavicle')],ST:[find('sternum','manubrium of sternum','manubrium')],R1:[one('first rib')],R2:[one('second rib')]};
 for(let k=2;k<7;k++)keys['C'+(k+1)]=[find(ord[k]+' cervical vertebra')];for(let k=0;k<3;k++)keys['T'+(k+1)]=[find(ord[k]+' thoracic vertebra')];
 const resolve=a=>[...new Set(a.split(' ').flatMap(k=>keys[k]||[]))].filter(i=>i>=0);
 const origins=resolve(p[0]),ends=resolve(p[1]);if(!origins.length||!ends.length)return null;
 const ids=[...new Set([...origins,...ends])],slots=new Uint16Array(v.length),weights=new Float32Array(v.length);
 function dist(i,j){const b=bones[i];let d=0;for(let k=0;k<3;k++){const a=b[2][k],z=b[3][k],x=v[j+k],q=Math.max(a-x,0,x-z);d+=q*q+.04*(x-(a+z)*.5)**2;}return Math.sqrt(d);}
 for(let j=0;j<v.length;j+=3){const o=origins.map(i=>[i,dist(i,j)]).sort((a,b)=>a[1]-b[1]),e=ends.map(i=>[i,dist(i,j)]).sort((a,b)=>a[1]-b[1]),a=o[0],b=e[0],t=a[1]/Math.max(1e-8,a[1]+b[1]),u=t*t*(3-2*t),second=o[1]||a,f=second===a?0:.5*Math.exp(-(second[1]-a[1])/8);slots[j]=ids.indexOf(a[0]);slots[j+1]=ids.indexOf(second[0]);slots[j+2]=ids.indexOf(b[0]);weights[j]=(1-u)*(1-f);weights[j+1]=(1-u)*f;weights[j+2]=u;}
 return {ids,slots,weights,region:'neck',side,origins,ends};
}
function neckContactBone(b){return /^(atlas|axis|mandible|hyoid(?: bone)?|occipital bone|sternum|manubrium(?: of sternum)?|(?:first|second|third|fourth|fifth|sixth|seventh) cervical vertebra|(?:first|second|third) thoracic vertebra|(?:left|right) (?:temporal bone|clavicle|scapula|first rib|second rib))$/i.test(b?.[0]||'');}

function fittedWeights(id,name,v,bones){
 const fid=Number(id.match(/^FJ(\d+)/)?.[1]);if(neckProfiles[fid])return neckFit(fid,name,v,bones);if(digitProfiles[fid])return digitFit(fid,name,v,bones);if(legProfiles[fid])return legFit(fid,name,v,bones);if(forearmProfiles[fid])return forearmFit(fid,name,v,bones);if(!fittedIds.has(fid))return null;
 const left=/\bleft\b/i.test(name),right=/\bright\b/i.test(name);if(left===right)return null;
 const S=left?92:186,C=left?60:167,H=left?77:172,sign=left?1:-1;
 if(![S,C,H].every(i=>bones[i]&&/scapula|clavicle|humerus/i.test(bones[i][0])))return null;
 const rib=bones.map((b,i)=>({b,i})).filter(({b})=>/\brib\b/i.test(b[0])&&sign*(b[2][0]+b[3][0])>0).map(x=>x.i);
 const ord=['first','second','third','fourth','fifth','sixth','seventh','eighth','ninth','tenth','eleventh','twelfth'];const named=n=>bones.findIndex(b=>b[0].toLowerCase()===n);const thor=ord.map(o=>named(o+' thoracic vertebra')),cerv=[named('atlas'),named('axis'),...ord.slice(2,7).map(o=>named(o+' cervical vertebra'))],stern=named('sternum'),occ=named('occipital bone');const ribs=(lo,hi)=>rib.filter(i=>ord.slice(lo-1,hi).some(o=>bones[i][0].toLowerCase().includes(o+' rib')));
 let origins=[],ends=[];
 if([1500,1504,1506,1507,1508,1488].includes(fid)){origins=[S];ends=[H];}
 else if(fid===1447){origins=[C];ends=[H];}
 else if(fid===1446){origins=ribs(6,9);ends=[H];} else if(fid===1464){origins=[...ribs(1,6),stern];ends=[H];}
 else if(fid===1456){origins=ribs(3,5);ends=[S];} else if(fid===1459){origins=ribs(1,9);ends=[S];}
 else if(fid===1460){origins=rib.filter(i=>/first rib/i.test(bones[i][0]));ends=[C];}
 else if(fid===1520){origins=thor.slice(4,12);ends=[S];}
 else if(fid===1521){origins=[...cerv,occ];ends=[C];}
 else if(fid===1554){origins=[cerv[6],...thor.slice(0,4)];ends=[S,C];}
 else if(fid===1532){origins=cerv.slice(0,4);ends=[S];}
 else if(fid===1536){origins=thor.slice(1,5);ends=[S];}
 else if(fid===1537){origins=[cerv[cerv.length-1],thor[0]];ends=[S];}
 origins=[...new Set(origins)].filter(i=>bones[i]);ends=[...new Set(ends)].filter(i=>bones[i]);if(!origins.length||!ends.length)return null;
 const ids=[...new Set([...origins,...ends])],slots=new Uint16Array(v.length),weights=new Float32Array(v.length);
 function dist(i,p){const b=bones[i];let d=0;for(let k=0;k<3;k++){const q=Math.max(b[2][k]-p[k],0,p[k]-b[3][k]);d+=q*q+.04*(p[k]-(b[2][k]+b[3][k])*.5)**2;}return Math.sqrt(d);}
 for(let j=0;j<v.length;j+=3){const p=[v[j],v[j+1],v[j+2]],o=origins.map(i=>[i,dist(i,p)]).sort((a,b)=>a[1]-b[1]),e=ends.map(i=>[i,dist(i,p)]).sort((a,b)=>a[1]-b[1]),a=o[0],b=e[0],t=a[1]/Math.max(1,a[1]+b[1]);const u=t*t*(3-2*t),second=o[1]||a,f=second===a?0:.5*Math.exp(-(second[1]-a[1])/15);slots[j]=ids.indexOf(a[0]);slots[j+1]=ids.indexOf(second[0]);slots[j+2]=ids.indexOf(b[0]);weights[j]=(1-u)*(1-f);weights[j+1]=(1-u)*f;weights[j+2]=u;}
 return {ids,slots,weights};
}


// M03: bounded SDF projection against six shoulder bones. Existing attachment overlap is tolerated
// only for strongly weighted attachment vertices, with a 2 mm cap.
const shoulderBoneIds=new Set([60,77,92,167,172,186]);
const forearmBoneIds=new Set([90,99,154,193,77,172]);
function contactDistance(f,x,y,z){const o=f.contactOrigin,u=f.contactAxes,dx=x-o[0],dy=y-o[1],dz=z-o[2];return sdfSample(f,u[0][0]*dx+u[0][1]*dy+u[0][2]*dz,u[1][0]*dx+u[1][1]*dy+u[1][2]*dz,u[2][0]*dx+u[2][1]*dy+u[2][2]*dz);}
function restContact(f,x,y,z){return sdfSample(f,x,y,z);}
const mp21RestTargets=typeof AnatomyRenderer!=='undefined'&&typeof AnatomyRenderer.restContactTargetCache==='function'&&(typeof location==='undefined'||new URLSearchParams(location.search).get('restTargets')!=='0')?AnatomyRenderer.restContactTargetCache():null;
function correctContact(m,vertices,fields,stats,legBoneIds=new Set(),digitBoneIds=new Set(),neckBoneIds=new Set()){
 if(!m.fit||!fields.length)return;
 const start=m.offset*6,end=start+m.v.length*2,lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
 for(let j=start;j<end;j+=6)for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],vertices[j+k]);hi[k]=Math.max(hi[k],vertices[j+k]);}
 const near=fields.filter(f=>(m.fit.region==='neck'?neckBoneIds:m.fit.region==='hand'||m.fit.region==='foot'?digitBoneIds:m.fit.region==='leg'?legBoneIds:m.fit.region==='forearm'?forearmBoneIds:shoulderBoneIds).has(f.id)&&f.worldBounds.every(([a,b],k)=>a<=hi[k]+12&&b>=lo[k]-12));if(!near.length)return;
 stats.meshes++;let changed=false;
 function target(f,i){let weight=0;for(let q=0;q<3;q++)if(m.fit.ids[m.fit.slots[i+q]]===f.id)weight+=m.fit.weights[i+q];if(weight<.85)return .2;const d=restContact(f,m.v[i],m.v[i+1],m.v[i+2]);return Math.min(.2,Math.max(-2,d));}
 const cached=mp21RestTargets?near.map(f=>mp21RestTargets.get(m,f,()=>{const out=new Float64Array(m.v.length/3);for(let i=0;i<m.v.length;i+=3)out[i/3]=target(f,i);return out;})):null;
 const targets=new Float64Array(near.length);
 for(let i=0,j=start;j<end;i+=3,j+=6){
  const ox=vertices[j],oy=vertices[j+1],oz=vertices[j+2];let x=ox,y=oy,z=oz,before=0;for(let h=0;h<near.length;h++)targets[h]=cached?cached[h][i/3]:target(near[h],i);
  for(let pass=0;pass<4;pass++){let best=0,push=null;
   for(let h=0;h<near.length;h++){const f=near[h];if(!sdfContainsWorld(f,x,y,z))continue;const d=contactDistance(f,x,y,z),deficit=targets[h]-d;if(pass===0)before=Math.max(before,deficit);if(deficit<=.05||deficit<=best)continue;const p=sdfPush(f,x,y,z,d);if(!p||!p.every(Number.isFinite))continue;const scale=Math.min(1,deficit/Math.max(.001,Math.min(.5,(f.step||2)/4)-d));best=deficit;push=p.map(v=>v*scale);}
   if(!push)break;x+=push[0];y+=push[1];z+=push[2];const len=Math.hypot(x-ox,y-oy,z-oz);if(len>10){const q=10/len;x=ox+(x-ox)*q;y=oy+(y-oy)*q;z=oz+(z-oz)*q;break;}
  }
  let after=0;for(let h=0;h<near.length;h++){const f=near[h];if(sdfContainsWorld(f,x,y,z))after=Math.max(after,targets[h]-contactDistance(f,x,y,z));}
  // Reject a move if it worsens the largest contact error.
  if(after>before+.05){x=ox;y=oy;z=oz;after=before;}
  if(before>.05)stats.penetratingBefore++;if(after>.05)stats.penetratingAfter++;stats.maxBefore=Math.max(stats.maxBefore,before);stats.maxAfter=Math.max(stats.maxAfter,after);
  const delta=Math.hypot(x-ox,y-oy,z-oz);if(delta>1e-5){vertices[j]=x;vertices[j+1]=y;vertices[j+2]=z;stats.corrected++;stats.maxShift=Math.max(stats.maxShift,delta);changed=true;}
 }
 if(!changed)return;
 const n=m.contactNormals||(m.contactNormals=new Float32Array(m.v.length));n.fill(0);
 for(let i=0;i<m.f.length;i+=3){const a=m.f[i]*6+start,b=m.f[i+1]*6+start,c=m.f[i+2]*6+start,ux=vertices[b]-vertices[a],uy=vertices[b+1]-vertices[a+1],uz=vertices[b+2]-vertices[a+2],vx=vertices[c]-vertices[a],vy=vertices[c+1]-vertices[a+1],vz=vertices[c+2]-vertices[a+2],nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;for(let q=0;q<3;q++){const k=m.f[i+q]*3;n[k]+=nx;n[k+1]+=ny;n[k+2]+=nz;}}
 for(let i=0,j=start;j<end;i+=3,j+=6){const len=Math.hypot(n[i],n[i+1],n[i+2]);if(len>1e-8){vertices[j+3]=n[i]/len;vertices[j+4]=n[i+1]/len;vertices[j+5]=n[i+2]/len;}}
}
const newContactStats=()=>({fields:[],meshes:0,corrected:0,penetratingBefore:0,penetratingAfter:0,maxBefore:0,maxAfter:0,maxShift:0});
if(typeof window!=='undefined')window.anatomyMuscleRestTargets=()=>mp21RestTargets?.stats()||null;


// M04: robust covariance-volume proxy for open low-LOD meshes. Not a physical volume measurement.
// Radial correction is bounded, tapered towards attachment ends, and accepted only if error falls.
function shapeProxy(v,start,count,stride){
 let x=0,y=0,z=0;for(let i=0,j=start;i<count;i++,j+=stride){x+=v[j];y+=v[j+1];z+=v[j+2];}x/=count;y/=count;z/=count;
 let a=0,b=0,c=0,d=0,e=0,f=0;for(let i=0,j=start;i<count;i++,j+=stride){const X=v[j]-x,Y=v[j+1]-y,Z=v[j+2]-z;a+=X*X;b+=X*Y;c+=X*Z;d+=Y*Y;e+=Y*Z;f+=Z*Z;}
 a/=count;b/=count;c/=count;d/=count;e/=count;f/=count;const det=a*(d*f-e*e)-b*(b*f-c*e)+c*(b*e-c*d);
 return {center:[x,y,z],value:Math.sqrt(Math.max(0,det))};
}
function volumeSetup(m){
 const count=m.v.length/3,proxy=shapeProxy(m.v,0,count,3).value;
 const w=new Float32Array(count),axial=new Float32Array(count);let ends=[0,0],low=[0,0,0],high=[0,0,0];
 for(let i=0;i<count;i++){const t=Math.max(0,Math.min(1,(m.v[i*3+m.axis]-m.lo)/m.span));axial[i]=t;let pin=Math.sin(Math.PI*t)**2;
 if(m.fit){const max=Math.max(m.fit.weights[i*3],m.fit.weights[i*3+1],m.fit.weights[i*3+2]);const q=Math.max(0,Math.min(1,(max-.85)/.15));pin*=1-q*q*(3-2*q);}
 w[i]=pin;const h=t<.18?0:t>.82?1:-1;if(h>=0){ends[h]++;const p=h?high:low;for(let k=0;k<3;k++)p[k]+=m.v[i*3+k];}}
 return {proxy,w,axial,eligible:proxy>1&&ends.every(n=>n>1),backup:new Float32Array(count*3)};
}
function proxyError(r){return Number.isFinite(r)&&r>0?Math.abs(Math.log(r)):Infinity;}
function volumeCorrect(m,v,stats,motion=null,motionStats=null,pairedRadius=null,pairs=null,cuffRadius=null,cuff=null){
 const st=m.volume||(m.volume=volumeSetup(m));if(!st.eligible){stats.skipped++;return;}
 const start=m.offset*6,count=m.v.length/3,before=shapeProxy(v,start,count,6).value/st.proxy;
 if(!Number.isFinite(before)||before<=1e-6){stats.skipped++;return;}
 stats.measured++;stats.beforeSum+=Math.abs(before-1);let best=before;
 if(proxyError(before)>.015){
  const A=[0,0,0],B=[0,0,0];let na=0,nb=0;
  for(let i=0,j=start;i<count;i++,j+=6){const t=st.axial[i];if(t<.18){na++;for(let k=0;k<3;k++)A[k]+=v[j+k];}else if(t>.82){nb++;for(let k=0;k<3;k++)B[k]+=v[j+k];}for(let k=0;k<3;k++)st.backup[i*3+k]=v[j+k];}
  if(na&&nb){for(let k=0;k<3;k++){A[k]/=na;B[k]/=nb;}const D=B.map((x,k)=>x-A[k]),L=Math.hypot(...D);
   if(L>1){const U=D.map(x=>x/L),gain=Math.max(.78,Math.min(1.25,Math.pow(1/before,.5)));let bestGain=1;
    const trial=g=>{for(let i=0,j=start;i<count;i++,j+=6){const x=st.backup[i*3]-A[0],y=st.backup[i*3+1]-A[1],z=st.backup[i*3+2]-A[2],d=x*U[0]+y*U[1]+z*U[2],p=[x,y,z],scale=(g-1)*st.w[i];for(let k=0;k<3;k++)v[j+k]=st.backup[i*3+k]+scale*(p[k]-d*U[k]);}return shapeProxy(v,start,count,6).value/st.proxy;};
    const preferred=motion&&motion.mode!=='neutral'?motion.radius:1;const candidates=[gain,1+(gain-1)*.5];if(Number.isFinite(cuffRadius)&&Math.abs(cuffRadius-1)>.01)candidates.unshift(cuffRadius);if(Number.isFinite(pairedRadius)&&Math.abs(pairedRadius-1)>.01)candidates.unshift(pairedRadius);if(Math.abs(preferred-1)>.01)candidates.unshift(preferred,1+(preferred-1)*.5);for(const g of candidates){const result=trial(g);if(proxyError(result)<proxyError(best)&&Math.abs(result-1)<Math.abs(best-1)){best=result;bestGain=g;}}trial(bestGain);if(bestGain!==1){if(motionStats&&preferred!==1&&Math.abs(bestGain-preferred)<1e-8)motionStats.lengthDriven++;if(pairs&&Number.isFinite(pairedRadius)&&Math.abs(bestGain-pairedRadius)<1e-8)pairs.accepted++;if(cuff&&Number.isFinite(cuffRadius)&&Math.abs(bestGain-cuffRadius)<1e-8)cuff.accepted++;stats.adjusted++;recomputeNormals(m,v);}
   }
  }
 }
 stats.afterSum+=Math.abs(best-1);stats.maxBefore=Math.max(stats.maxBefore,Math.abs(before-1));stats.maxAfter=Math.max(stats.maxAfter,Math.abs(best-1));
}
function recomputeNormals(m,vertices){
 const start=m.offset*6,end=start+m.v.length*2,n=m.contactNormals||(m.contactNormals=new Float32Array(m.v.length));n.fill(0);
 for(let i=0;i<m.f.length;i+=3){const a=m.f[i]*6+start,b=m.f[i+1]*6+start,c=m.f[i+2]*6+start,ux=vertices[b]-vertices[a],uy=vertices[b+1]-vertices[a+1],uz=vertices[b+2]-vertices[a+2],vx=vertices[c]-vertices[a],vy=vertices[c+1]-vertices[a+1],vz=vertices[c+2]-vertices[a+2],nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;for(let q=0;q<3;q++){const k=m.f[i+q]*3;n[k]+=nx;n[k+1]+=ny;n[k+2]+=nz;}}
 for(let i=0,j=start;j<end;i+=3,j+=6){const len=Math.hypot(n[i],n[i+1],n[i+2]);if(len>1e-8){vertices[j+3]=n[i]/len;vertices[j+4]=n[i+1]/len;vertices[j+5]=n[i+2]/len;}}
}
const newVolumeStats=()=>({measured:0,skipped:0,adjusted:0,beforeSum:0,afterSum:0,finalSum:0,maxBefore:0,maxAfter:0,maxFinal:0,finalMeasured:0});
function volumeFinal(m,v,stats){if(!m.volume?.eligible)return;const ratio=shapeProxy(v,m.offset*6,m.v.length/3,6).value/m.volume.proxy;if(Number.isFinite(ratio)){const e=Math.abs(ratio-1);stats.finalSum+=e;stats.maxFinal=Math.max(stats.maxFinal,e);stats.finalMeasured++;}}


// M05: one conforming midpoint subdivision for the fitted regions only. Original coordinates stay intact.
function refineSurface(v,f,maxVertices){
 const p=Array.from(v),edges=new Map(),tri=[];
 function midpoint(a,b){const key=Math.min(a,b)*65536+Math.max(a,b);if(edges.has(key))return edges.get(key);const i=p.length/3;for(let k=0;k<3;k++)p.push((v[a*3+k]+v[b*3+k])*.5);edges.set(key,i);return i;}
 for(let i=0;i<f.length;i+=3){const a=f[i],b=f[i+1],c=f[i+2];const ab=midpoint(a,b),bc=midpoint(b,c),ca=midpoint(c,a);if(p.length/3>maxVertices||p.length/3>65535)return null;tri.push(a,ab,ca,ab,b,bc,ca,bc,c,ab,bc,ca);}
 return {v:Float32Array.from(p),f:Uint16Array.from(tri)};
}
function surfaceTopology(m){
 const n=m.v.length/3,byKey=new Map(),map=new Uint32Array(n),nodes=[];
 for(let i=0;i<n;i++){const k=i*3,key=[0,1,2].map(j=>Math.round(m.v[k+j]*10000)).join(':');let id=byKey.get(key);if(id===undefined){id=nodes.length;byKey.set(key,id);nodes.push({rep:i,adj:new Set(),pin:false,mob:1});}map[i]=id;
 const t=Math.max(0,Math.min(1,(m.v[k+m.axis]-m.lo)/m.span)),end=Math.sin(Math.PI*t)**2;
 const max=m.fit?Math.max(m.fit.weights[k],m.fit.weights[k+1],m.fit.weights[k+2]):0;
 const q=Math.max(0,Math.min(1,(max-.82)/.18));nodes[id].mob=Math.min(nodes[id].mob,end*(1-q*q*(3-2*q)));
 }
 const edges=new Map(),edge=(a,b)=>{if(a===b)return;nodes[a].adj.add(b);nodes[b].adj.add(a);const key=Math.min(a,b)*65536+Math.max(a,b);edges.set(key,(edges.get(key)||0)+1);};
 for(let i=0;i<m.f.length;i+=3){const a=map[m.f[i]],b=map[m.f[i+1]],c=map[m.f[i+2]];if(a===b||b===c||a===c)continue;edge(a,b);edge(b,c);edge(c,a);}
 for(const [k,count] of edges)if(count!==2){nodes[Math.floor(k/65536)].pin=true;nodes[k%65536].pin=true;}
 for(const node of nodes)node.adj=Uint32Array.from(node.adj);
 return {map,nodes,original:new Float32Array(nodes.length*3),current:new Float32Array(nodes.length*3),next:new Float32Array(nodes.length*3)};
}
// Bounded two-pass Taubin smoothing (lambda .30, mu -.31), pin non-manifold/open boundaries.
function smoothSurface(m,v,stats){
 if(!m.detail)return;const t=m.topology||(m.topology=surfaceTopology(m)),{nodes,map,original,current,next}=t,start=m.offset*6;
 stats.meshes++;for(let i=0;i<nodes.length;i++){const j=start+nodes[i].rep*6;for(let k=0;k<3;k++)original[i*3+k]=current[i*3+k]=v[j+k];}
 for(const gain of [.30,-.31]){for(let i=0;i<nodes.length;i++){const node=nodes[i],base=i*3,a=node.adj;if(node.pin||!a.length||node.mob<1e-5){next.set(current.subarray(base,base+3),base);continue;}
 for(let k=0;k<3;k++){let sum=0;for(const j of a)sum+=current[j*3+k]-current[base+k];next[base+k]=current[base+k]+gain*node.mob*sum/a.length;}}
 current.set(next);}
 for(let i=0;i<nodes.length;i++){const j=i*3,dx=current[j]-original[j],dy=current[j+1]-original[j+1],dz=current[j+2]-original[j+2],len=Math.hypot(dx,dy,dz),limit=Math.min(.8,m.span*.012),f=len>limit?limit/len:1;for(let k=0;k<3;k++)current[j+k]=(current[j+k]-original[j+k])*f;if(len*f>1e-5){stats.moved++;stats.maxShift=Math.max(stats.maxShift,len*f);}if(nodes[i].pin)stats.pinned++;}
 for(let i=0;i<map.length;i++){const j=start+i*6,k=map[i]*3;for(let a=0;a<3;a++)v[j+a]+=current[k+a];}
 recomputeNormals(m,v);
}
function weldNormals(m,v){const t=m.topology,n=t.nodes.length,start=m.offset*6,a=t.next;a.fill(0);for(let i=0;i<t.map.length;i++){const j=start+i*6,k=t.map[i]*3;for(let q=0;q<3;q++)a[k+q]+=v[j+q+3];}for(let i=0;i<n;i++){const k=i*3,l=Math.hypot(a[k],a[k+1],a[k+2]);if(l>1e-8)for(let q=0;q<3;q++)a[k+q]/=l;}for(let i=0;i<t.map.length;i++){const j=start+i*6,k=t.map[i]*3;if(Math.hypot(a[k],a[k+1],a[k+2])>1e-8)for(let q=0;q<3;q++)v[j+q+3]=a[k+q];}}
const newDetailStats=()=>({meshes:0,moved:0,pinned:0,maxShift:0});


// M06: rest-space coordinates advected by the existing mesh. Approximate fascicle direction, not fibre anatomy.
function fibreCoordinates(m){
 const v=m.v,n=v.length/3,out=new Float32Array(v.length),center=[0,0,0],A=[0,0,0],B=[0,0,0];let na=0,nb=0;
 for(let i=0;i<v.length;i+=3){const t=m.fit?m.fit.weights[i+2]:Math.max(0,Math.min(1,(v[i+m.axis]-m.lo)/m.span)),a=(1-t)**4,b=t**4;na+=a;nb+=b;for(let k=0;k<3;k++){center[k]+=v[i+k];A[k]+=v[i+k]*a;B[k]+=v[i+k]*b;}}
 for(let k=0;k<3;k++){center[k]/=n;A[k]/=Math.max(na,1e-8);B[k]/=Math.max(nb,1e-8);}
 let axis=B.map((x,k)=>x-A[k]),L=Math.hypot(...axis);
 if(L<Math.max(1,m.span*.2)){axis=[0,0,0];axis[m.axis]=1;L=1;for(let j=0;j<10;j++){const p=[0,0,0];for(let i=0;i<v.length;i+=3){const d=[v[i]-center[0],v[i+1]-center[1],v[i+2]-center[2]],q=d.reduce((a,x,k)=>a+x*axis[k],0);for(let k=0;k<3;k++)p[k]+=q*d[k];}const l=Math.hypot(...p);if(l<1e-8)break;axis=p.map(x=>x/l);}}
 else axis=axis.map(x=>x/L);
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],seed=Math.abs(axis[2])<.9?[0,0,1]:[0,1,0];let U=cross(axis,seed);const ul=Math.hypot(...U)||1;U=U.map(x=>x/ul);const V=cross(axis,U);
 let lo=Infinity,hi=-Infinity;for(let i=0;i<v.length;i+=3){const d=[v[i]-center[0],v[i+1]-center[1],v[i+2]-center[2]],dot=a=>a.reduce((s,x,k)=>s+x*d[k],0);out[i]=dot(U)/5;out[i+1]=dot(V)/5;out[i+2]=dot(axis);lo=Math.min(lo,out[i+2]);hi=Math.max(hi,out[i+2]);}
 for(let i=2;i<out.length;i+=3){const t=Math.max(0,Math.min(1,(out[i]-lo)/Math.max(1,hi-lo)));out[i]=out[i]+.13*Math.sin(t*6.2831853);out[i-2]+=.10*Math.sin(t*6.2831853);out[i]=Math.sin(Math.PI*t)**.65;}
 return out;
}


// M07 experimental tendon transition: narrow ends with a dominant bone weight.
// No separate anatomical tendon meshes or measured material stiffness are implied.
const smooth01=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
function tendonProfile(m){
 if(!m.fit)return null;const n=m.v.length/3,mask=new Float32Array(n),pins=new Float32Array(n),slots=new Uint16Array(n),ends=new Uint8Array(n);let count=0;
 for(let i=0;i<n;i++){const j=i*3,t=m.fit.weights[j+2],end=t<.5?0:1,dist=Math.min(t,1-t);let slot=0,max=-1;
 for(let q=0;q<3;q++){const k=m.fit.slots[j+q];let w=0;for(let b=0;b<3;b++)if(m.fit.slots[j+b]===k)w+=m.fit.weights[j+b];if(w>max){max=w;slot=k;}}
 const longitudinal=Math.max(0,Math.min(1,(m.v[j+m.axis]-m.lo)/m.span)),tip=Math.min(longitudinal,1-longitudinal);
 const fade=1-smooth01((dist-.025)/.12),confidence=smooth01((max-.72)/.25),edge=1-smooth01((tip-.12)/.28);
 mask[i]=.88*fade*confidence*edge; // avoid whitening broad multi-origin surfaces
 pins[i]=(1-smooth01((dist-.015)/.10))*smooth01((max-.84)/.15)*edge;
 if(pins[i]>.995)pins[i]=1;
 slots[i]=slot;ends[i]=end;if(mask[i]>.05)count++;
 }
 return {mask,pins,slots,ends,count};
}
function tendonAnchor(m,v,F,stats,measure=false){
 const t=m.tendon;if(!t||!F)return;const start=m.offset*6;let changed=false;
 if(!measure)stats.meshes++;
 for(let i=0;i<t.pins.length;i++){const w=t.pins[i];if(w<.001)continue;const j=i*3,k=start+i*6,M=F[t.slots[i]],x=m.v[j],y=m.v[j+1],z=m.v[j+2];
 const p=[0,1,2].map(a=>M[0][a]+x*M[1][a]+y*M[2][a]+z*M[3][a]);
 if(measure){if(w===1){const err=Math.hypot(v[k]-p[0],v[k+1]-p[1],v[k+2]-p[2]);stats.maxFinalPinError=Math.max(stats.maxFinalPinError,err);if(err>.05)stats.contactDisplacedPins++;}continue;}
 const d=Math.hypot(v[k]-p[0],v[k+1]-p[1],v[k+2]-p[2]);if(w===1){stats.hardPins++;stats.maxBeforePinError=Math.max(stats.maxBeforePinError,d);}
 for(let a=0;a<3;a++)v[k+a]+=(p[a]-v[k+a])*w;
 if(d*w>1e-5){changed=true;stats.adjusted++;}
 }
 if(changed)recomputeNormals(m,v);
}
const newTendonStats=()=>({meshes:0,hardPins:0,adjusted:0,maxBeforePinError:0,maxFinalPinError:0,contactDisplacedPins:0});


// M08: pose-driven path length measured on weighted material slices.
// This is kinematic shortening/lengthening, not neural activation or predicted muscle force.
function motionSetup(m){
 if(!m.fit)return null;const n=9,bins=Array.from({length:n},()=>({mass:0,rest:[0,0,0],parts:new Map()}));
 for(let j=0;j<m.v.length;j+=3){const t=Math.max(0,Math.min(1,m.fit.weights[j+2])),u=t*(n-1),a=Math.floor(u),b=Math.min(n-1,a+1);
 for(const [k,h] of [[a,1-(u-a)],[b,u-a]]){if(h<1e-8)continue;const bin=bins[k];bin.mass+=h;for(let q=0;q<3;q++)bin.rest[q]+=h*m.v[j+q];
 for(let q=0;q<3;q++){const w=h*m.fit.weights[j+q];if(w<1e-9)continue;const id=m.fit.slots[j+q];let p=bin.parts.get(id);if(!p){p=[0,0,0,0];bin.parts.set(id,p);}p[0]+=w;for(let k=0;k<3;k++)p[k+1]+=w*m.v[j+k];}}}
 const slices=bins.filter(b=>b.mass>1e-6).map(b=>({rest:b.rest.map(x=>x/b.mass),parts:[...b.parts].map(([slot,p])=>[slot,...p.map(x=>x/b.mass)])}));
 const length=pathLength(slices.map(s=>s.rest));if(slices.length<3||length<5||!Number.isFinite(length))return null;
 return {slices,length};
}
function pathLength(p){let l=0;for(let i=1;i<p.length;i++)l+=Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1],p[i][2]-p[i-1][2]);return l;}
function motionState(m,F){
 const st=m.motion;if(!st||!F)return null;const centers=st.slices.map(s=>{const out=[0,0,0];for(const [slot,w,x,y,z] of s.parts){const M=F[slot];for(let k=0;k<3;k++)out[k]+=w*M[0][k]+x*M[1][k]+y*M[2][k]+z*M[3][k];}return out;});
 const length=pathLength(centers),ratio=length/st.length;if(!Number.isFinite(ratio)||ratio<.05)return null;
 return {ratio,length,rest:st.length,mode:ratio<.985?'shortening':ratio>1.015?'lengthening':'neutral',radius:Math.max(.78,Math.min(1.25,1/Math.sqrt(ratio)))};
}
// MP30: exact per-muscle path state; coordination and collision remain pose-wide.
function createMotionStateCache(compute=motionState){
 const cache=new WeakMap();let hits=0,misses=0;
 function get(m,F){
  if(!m.motion||!F)return compute(m,F);
  const old=cache.get(m),length=F.length*12;let same=!!old&&old.motion===m.motion&&old.coords.length===length,valid=true,i=0;
  for(const frame of F)for(const row of frame)for(const x of row){if(!Number.isFinite(x))valid=false;if(same&&!Object.is(x,old.coords[i]))same=false;i++;}
  if(same&&valid&&i===length){hits++;return old.state;}
  misses++;const state=compute(m,F);if(valid&&i===length){const coords=new Float64Array(length);let j=0;for(const frame of F)for(const row of frame)for(const x of row)coords[j++]=x;cache.set(m,{motion:m.motion,coords,state});}else cache.delete(m);
  return state;
 }
 return {get,stats:()=>({hits,misses})};
}
const mp30MotionCache=typeof location==='undefined'||new URLSearchParams(location.search).get('localMotion')!=='0'?createMotionStateCache():null;
const newMotionStats=()=>({measured:0,shortening:0,lengthening:0,neutral:0,unavailable:0,lengthDriven:0,minRatio:1,maxRatio:1,items:[]});
function trackMotion(m,state,stats){if(!m.fit)return;if(!state){stats.unavailable++;return;}stats.measured++;stats[state.mode]++;stats.minRatio=Math.min(stats.minRatio,state.ratio);stats.maxRatio=Math.max(stats.maxRatio,state.ratio);stats.items.push({id:m.id,mode:state.mode,restMm:state.rest,lengthMm:state.length,ratio:state.ratio,radius:state.radius});}


// M09: function-specific opposing sets, verified against the package IDs.
// References: https://www.ncbi.nlm.nih.gov/books/NBK546633/
// https://www.ncbi.nlm.nih.gov/books/NBK482410/
// Length observations only: simultaneous shortening or lengthening is not forced into opposition.
const opposingGroups=[
 {id:'shoulder-rotation',a:'internal',b:'external',A:[1446,1447,1464,1504,1507],B:[1500,1508]},
 {id:'scapula-translation',a:'protraction',b:'retraction',A:[1456,1459],B:[1536,1537,1554]},
 {id:'wrist-flexion',a:'flexion',b:'extension',A:[1473,1496,1502,1518],B:[1472,1489,1490,1517]},
 {id:'forearm-rotation',a:'pronation',b:'supination',A:[1474,1503,1516],B:[1505]},
 {id:'hip-flexion',a:'flexion',b:'extension',A:[1422,1431,1433],B:[1418,1395,1435,1436]},
 {id:'knee-flexion',a:'flexion',b:'extension',A:[1395,1435,1436,1444],B:[1433,1441,1442,1443]},
 {id:'ankle-flexion',a:'dorsiflexion',b:'plantarflexion',A:[1406,1408,1411,1439],B:[1394,1397,1414,1415,1437]}
];
function coordinateOpponents(items){
 const index=new Map(items.map(item=>[item.id,item.state])),out=[],preferred=new Map();
 for(const group of opposingGroups)for(const side of ['right','left']){
  const suffix=side==='left'?'M':'',read=ids=>ids.map(id=>({id:'FJ'+id+suffix,state:index.get('FJ'+id+suffix)})).filter(x=>x.state&&Number.isFinite(x.state.ratio)&&x.state.ratio>0);
  const a=read(group.A),b=read(group.B),mean=rows=>rows.length?rows.reduce((sum,x)=>sum+Math.log(x.state.ratio),0)/rows.length:null;
  const x=mean(a),y=mean(b),dead=Math.log(1.015);let mode='unavailable',contrast=0;
  if(x!==null&&y!==null){contrast=Math.min(1,Math.abs(x-y)/.35);mode=x<-dead&&y>dead?'a-short-b-long':y<-dead&&x>dead?'b-short-a-long':Math.abs(x)<=dead&&Math.abs(y)<=dead?'neutral':'mixed';}
  const opposite=mode==='a-short-b-long'||mode==='b-short-a-long';
  if(opposite){for(const [rows,strain] of [[a,x],[b,y]])for(const item of rows){const local=Math.log(item.state.ratio);if(Math.sign(local)!==Math.sign(strain)||Math.abs(local)<=dead)continue;
   // Small group-informed radius candidate; the local shape-error acceptance remains authoritative.
   const combined=local*.8+strain*.2,rad=Math.max(.78,Math.min(1.25,Math.exp(-combined/2)));
   if((local<0&&rad>1)||(local>0&&rad<1))preferred.set(item.id,rad);
  }}
  out.push({id:group.id,side,a:group.a,b:group.b,countA:a.length,countB:b.length,ratioA:x===null?null:Math.exp(x),ratioB:y===null?null:Math.exp(y),mode,contrast});
 }
 return {groups:out,preferred};
}
const newPairStats=()=>({groups:[],eligible:0,accepted:0,opposing:0,mixed:0,neutral:0,unavailable:0});


// M10: exploratory cuff co-recruitment. Pose and path length are inputs, not measured EMG or load.
// Skeleton transforms remain prescribed by IK. No joint forces or humeral translation are applied.
const cuffRoles={1500:'infraspinatus',1504:'subscapularis',1506:'supraspinatus',1508:'teres-minor'};
function coordinateCuff(items,poseBySide){
 const index=new Map(items.map(x=>[x.id,x.state])),groups=[],preferred=new Map();
 const clamp=(x,lo=0,hi=1)=>Math.max(lo,Math.min(hi,x));
 for(const side of ['right','left']){
  const suffix=side==='left'?'M':'',pose=poseBySide?.[side]||{},valid=['flex','abd','rot'].every(k=>Number.isFinite(pose[k])),rows=Object.entries(cuffRoles).map(([id,role])=>({id:'FJ'+id+suffix,role,state:index.get('FJ'+id+suffix)}));
  const available=rows.filter(x=>x.state&&Number.isFinite(x.state.ratio)&&x.state.ratio>0);
  if(!valid||available.length!==4){groups.push({side,mode:'unavailable',available:available.length,muscles:[]});continue;}
  const elevation=clamp(Math.hypot(pose.flex/150,pose.abd/180)),rotation=clamp(Math.abs(pose.rot)/90),common=.035+.16*elevation+.08*rotation;
  const muscles=available.map(row=>{const ratio=row.state.ratio,short=clamp((1-ratio)/.25),role=row.role;
   const demand=role==='supraspinatus'?.30*elevation:.12*rotation;
   const activation=clamp(common+(1-common)*(.32*short+demand),0,.8);
   // A conservative shape candidate: common tone slightly moderates radial extremes.
   // Never invert shortening/lengthening or add bulk to an unchanged-length mesh.
   const radial=clamp(Math.exp(-.5*Math.log(ratio)*(1-.18*common)),.78,1.25);
   if(Math.abs(ratio-1)>.015)preferred.set(row.id,radial);
   return {id:row.id,role,ratio,activation,radius:radial};});
  groups.push({side,mode:'estimated',available:4,commonTone:common,muscles});
 }
 return {groups,preferred};
}
const newCuffStats=()=>({groups:[],eligible:0,accepted:0,method:'heuristic pose-driven co-recruitment; no forces or joint dynamics'});


// M15: eye muscle atlas entries, attached to exactly the same head frame as the existing eye renderer.
// Source: BodyParts3D 4.0, FJ1294–FJ1374. This is rigid cranial registration, not gaze mechanics.
// No invented jaw/face muscles; levator remains static relative to skull until eyelid controls exist.
const orbitProfiles={
 FJ1294:['left','inferior-oblique'],FJ1295:['left','inferior-rectus'],FJ1304:['left','lateral-rectus'],FJ1306:['left','levator-palpebrae'],FJ1308:['left','medial-rectus'],FJ1322:['left','superior-oblique'],FJ1323:['left','superior-rectus'],
 FJ1345:['right','inferior-oblique'],FJ1346:['right','inferior-rectus'],FJ1355:['right','lateral-rectus'],FJ1357:['right','levator-palpebrae'],FJ1359:['right','medial-rectus'],FJ1373:['right','superior-oblique'],FJ1374:['right','superior-rectus']
};
function orbitProfile(id,name,headBoneId,bones){
 const p=orbitProfiles[id];if(!p||!Number.isInteger(headBoneId)||!bones[headBoneId])return null;
 const n=name.toLowerCase(),left=n.includes('left'),right=n.includes('right');if(left===right)return null;const side=left?'left':'right';if(side!==p[0])return null;
 return {side,role:p[1],bone:headBoneId};
}
function orbitTransform(v,n,F,out,offset){
 const start=offset*6;for(let i=0,j=start;i<v.length;i+=3,j+=6){
  const x=v[i],y=v[i+1],z=v[i+2],nx=n[i],ny=n[i+1],nz=n[i+2];
  for(let k=0;k<3;k++){out[j+k]=F[0][k]+x*F[1][k]+y*F[2][k]+z*F[3][k];out[j+k+3]=nx*F[1][k]+ny*F[2][k]+nz*F[3][k];}
  const l=Math.hypot(out[j+3],out[j+4],out[j+5])||1;for(let k=3;k<6;k++)out[j+k]/=l;
 }
}


// M16: approximate insertion influence in atlas coordinates. Levator is unaffected by gaze.
// Recti use anterior globe proximity; obliques use lateral globe proximity.
function orbitInfluence(p,orbit,c){if(orbit.role==='levator-palpebrae')return 0;const r=Math.hypot(p[0]-c[0],p[1]-c[1],p[2]-c[2]),near=1-smooth01((r-13)/6);
 const region=orbit.role.includes('oblique')?smooth01(((orbit.side==='left'?1:-1)*(p[0]-c[0])+1)/9):1-smooth01((p[1]-c[1]+1)/12);
 return near*region;}
function orbitGazeTransform(m,F,out,gaze,center,rotate){
 if(!gaze.yaw&&!gaze.pitch||m.orbit.role==='levator-palpebrae'){orbitTransform(m.v,m.n,F,out,m.offset);return;}
 const start=m.offset*6;for(let i=0,j=start;i<m.v.length;i+=3,j+=6){const p=[m.v[i],m.v[i+1],m.v[i+2]],w=orbitInfluence(p,m.orbit,center),g={yaw:gaze.yaw*w,pitch:gaze.pitch*w},r=rotate(p.map((x,k)=>x-center[k]),g),n=rotate([m.n[i],m.n[i+1],m.n[i+2]],g);
 for(let k=0;k<3;k++){out[j+k]=F[0][k]+(r[0]+center[0])*F[1][k]+(r[1]+center[1])*F[2][k]+(r[2]+center[2])*F[3][k];out[j+k+3]=n[0]*F[1][k]+n[1]*F[2][k]+n[2]*F[3][k];}}
 recomputeNormals(m,out);
}


// M17: diagnostic signed radial distance to a rotated scleral ellipsoid.
// This is a conservative proxy, not an exact triangle/triangle intersection test.
function globeAudit(m,F,out,center,gaze,stats){
 const c=F[0].map((x,k)=>x+center[0]*F[1][k]+center[1]*F[2][k]+center[2]*F[3][k]),a=-gaze.yaw*Math.PI/180,b=-gaze.pitch*Math.PI/180,ca=Math.cos(a),sa=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b);
 let hits=0,depth=0;const start=m.offset*6;
 for(let j=start;j<start+m.v.length*2;j+=6){const d=[out[j]-c[0],out[j+1]-c[1],out[j+2]-c[2]],p=F.slice(1).map(ax=>ax.reduce((sum,x,k)=>sum+x*d[k],0)),y=p[1]*cb+p[2]*sb,z=-p[1]*sb+p[2]*cb,x=p[0]*ca-y*sa,Y=p[0]*sa+y*ca;
 const radial=Math.hypot(x/12.10,Y/11.65,z/11.85),error=(1-radial)*11.65;
 if(error>.5){hits++;depth=Math.max(depth,error);}}
 stats.meshes++;stats.vertices+=m.v.length/3;stats.inside+=hits;stats.maxDepth=Math.max(stats.maxDepth,depth);stats.items.push({id:m.id,inside:hits,maxDepth:depth});
}
const newGlobeStats=()=>({meshes:0,vertices:0,inside:0,maxDepth:0,items:[]});


// M18 levator proxy: anterior muscle region follows a small downward excursion;
// posterior attachment remains fixed. No orbicularis mesh exists in the source.
function levatorTransform(m,F,out,center,closure){
 orbitTransform(m.v,m.n,F,out,m.offset);if(!(closure>0))return;
 for(let i=0,j=m.offset*6;i<m.v.length;i+=3,j+=6){const x=m.v[i]-center[0],y=m.v[i+1]-center[1],z=m.v[i+2]-center[2],w=(1-smooth01((y+1)/22))*(1-smooth01((Math.abs(x)-8)/15))*smooth01((z+2)/12),d=-4*closure*w;for(let k=0;k<3;k++)out[j+k]+=F[3][k]*d;}
 recomputeNormals(m,out);
}


// M26: original atlas muscle meshes, low-detail regional kinematic registration.
// Explicit atlas IDs; FJ2742/FJ2754 have reversed side labels in source geometry.
// Both are handled without side inference. Hyoid frame is also the current
// laryngeal cartilage proxy, not a separate cricoarytenoid joint.
const throatProfiles={
2738:'genioglossus',2750:'genioglossus',2739:'hyoglossus',2751:'hyoglossus',
2740:'inferior',2752:'inferior',2742:'middle',2754:'middle',2747:'superior',2759:'superior',
2741:'palate',2753:'palate',2748:'palate',2760:'palate',2762:'uvula',
2743:'longitudinal',2755:'longitudinal',2745:'longitudinal',2757:'longitudinal',2746:'longitudinal',2758:'longitudinal',
2774:'larynx',2778:'larynx',2780:'larynx',2781:'larynx',2782:'larynx',2783:'larynx',2784:'larynx',2785:'larynx',2788:'larynx',
2791:'larynx',2796:'larynx',2798:'larynx',2799:'larynx',2800:'larynx',2801:'larynx',2802:'larynx',2803:'larynx',2806:'larynx',2809:'larynx'
};
function throatProfile(id,v,bones){
 const type=throatProfiles[Number(id.match(/^FJ(\d+)$/)?.[1])];if(!type)return null;
 if(!bones[46]||!bones[47]||!bones[102]||!/hyoid/i.test(bones[47][0])||!/mandible/i.test(bones[102][0]))return null;
 const weights=new Float32Array(v.length);
 const cl=x=>Math.max(0,Math.min(1,x)),sm=x=>{x=cl(x);return x*x*(3-2*x);};
 for(let i=0;i<v.length;i+=3){const x=v[i],y=v[i+1],z=v[i+2];let jaw=0,hy=0;
  if(type==='genioglossus'){jaw=.25+.75*sm((-y-132)/28);hy=(1-jaw)*.65;}
  else if(type==='hyoglossus'){hy=.45+.55*sm((1449-z)/22);jaw=(1-hy)*.35;}
  else if(type==='larynx'||type==='inferior'){hy=1;}
  else if(type==='middle'){hy=.25+.75*sm((1470-z)/38);}
  else if(type==='longitudinal'){hy=sm((1475-z)/65);}
  else if(type==='superior'){hy=.15*sm((1475-z)/25);}
  // Palate/uvula are head-frame only until soft-palate rig exists.
  weights[i]=1-jaw-hy;weights[i+1]=hy;weights[i+2]=jaw;
 }
 return {type,region:type==='genioglossus'||type==='hyoglossus'?'tongue':type==='larynx'?'larynx':'pharynx',ids:[46,47,102],weights};
}
// M27: coordinated atlas deformation proxy. Posterior cricoarytenoids
// follow the moving insertion, rather than being assigned adductor activation.
// Cricothyroids stay on the existing rigid frame pending their own joint.
function larynxMusclePoint(fid,p,state){
 const c=state.closure||0,e=state.epiglottis||0,x=p[0],y=p[1],z=p[2],side=fid<=2788?1:-1,sm=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
 let dx=0,dy=0,dz=0;
 if([2781,2783,2799,2801].includes(fid))return p;
 if([2774,2791].includes(fid)){const w=sm((z-1409)/23);dx=-side*.6*c*(1-w);dy=3*e*w;dz=-2*e*w;}
 else if([2780,2798,2809].includes(fid)){dx=-x*.13*c;}
 else if([2788,2806,2784,2802,2785,2803].includes(fid)){const w=sm((y+116)/19);dx=-side*Math.min(1.0,Math.abs(x)*.35)*c*w;}
 else if([2778,2796,2782,2800].includes(fid)){const w=sm((z-1394)/11);dx=-side*.65*c*w;dy=-.25*c*w;}
 return [x+dx,y+dy,z+dz];
}
// M28: smooth, bounded local displacement of the existing atlas muscle meshes.
// Fixed-end weighting is approximate; not constitutive elasticity or muscle force.
function oralMusclePoint(type,p,state){
 const [x,y,z]=p,sm=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
 const a=state.tongue||0,b=state.palate||0;let dy=0,dz=0,dx=0;
 if(type==='genioglossus'){const w=sm((y+160)/37)*sm((z-1428)/25);dy=2.2*a*w;dz=3.0*a*w;}
 else if(type==='hyoglossus'){const w=sm((z-1426)/23);dy=1.5*a*w;dz=2.2*a*w;}
 else if(type==='palate'){const w=sm((1500-z)/33)*sm((31-Math.abs(x))/25);dy=1.4*b*w;dz=4.0*b*w;}
 else if(type==='uvula'){const w=sm((1478-z)/10);dy=1.8*b*w;dz=3.6*b*w;}
 else if(['superior','middle','inferior'].includes(type)){const c=(type==='superior'?state.upper:type==='middle'?state.middle:state.lower)||0;dx=-x*.09*c;dy=-1.1*c*sm((y+128)/35);}
 else if(type==='longitudinal'){const w=sm((1495-z)/80);dz=1.8*(state.lift||0)*w;}
 return [x+dx,y+dy,z+dz];
}
function throatTransform(m,F,out,state={closure:0,epiglottis:0}){
 for(let i=0,j=m.offset*6;i<m.v.length;i+=3,j+=6){const v=m.throat.region==='larynx'?larynxMusclePoint(Number(m.id.slice(2)),[m.v[i],m.v[i+1],m.v[i+2]],state):oralMusclePoint(m.throat.type,[m.v[i],m.v[i+1],m.v[i+2]],state);for(let k=0;k<3;k++){let p=0,n=0;for(let a=0;a<3;a++){const M=F[a],w=m.throat.weights[i+a];p+=w*(M[0][k]+v[0]*M[1][k]+v[1]*M[2][k]+v[2]*M[3][k]);n+=w*(m.n[i]*M[1][k]+m.n[i+1]*M[2][k]+m.n[i+2]*M[3][k]);}out[j+k]=p;out[j+k+3]=n;}const l=Math.hypot(out[j+3],out[j+4],out[j+5])||1;for(let k=3;k<6;k++)out[j+k]/=l;}
 recomputeNormals(m,out);
}


// M29: segment-distributed atlas back muscle registration. The anatomical
// candidate sets are constrained by function, not arbitrary nearest bones.
// Grouped muscle meshes are not individually segmented fascicles.
const axialProfiles={
1522:'L S',1524:'C',1525:'T',1526:'C R1-6',1527:'P S L R7-12',1528:'R1-12 T',
1533:'C T1-5 TEMP',1534:'C T1-6',1535:'T L S P R1-12',1538:'C T1-6 OCC',
1539:'C T1-6',1540:'T C6-7',1541:'T11-12 L1-3 R9-12',1542:'C7 T1-3 R2-5',
1543:'C T1-2',1544:'T L1-2',1545:'C T1-6 OCC TEMP',1546:'C T1-6',
1547:'L',1548:'L',1549:'C',1550:'L',1551:'T',1552:'C',1553:'C'
};
function axialProfile(id,name,v,bones){
 const spec=axialProfiles[Number(id.match(/^FJ(\d+)M?$/)?.[1])];if(!spec)return null;
 const n=name.toLowerCase(),side=/\bleft\b/.test(n)?'left':/\bright\b/.test(n)?'right':v.reduce((sum,x,i)=>i%3===0?sum+x:sum,0)>=0?'left':'right';
 const ord=['first','second','third','fourth','fifth','sixth','seventh','eighth','ninth','tenth','eleventh','twelfth'];
 const lookup=n=>bones.findIndex(b=>b[0].toLowerCase()===n),ids=[];
 for(const key of spec.split(' ')){if(key==='S'||key==='P'||key==='OCC'||key==='TEMP'){const i=lookup(key==='S'?'sacrum':key==='P'?side+' hip bone':key==='OCC'?'occipital bone':side+' temporal bone');if(i>=0)ids.push(i);continue;}
  const m=key.match(/^([CTRL])(\d+)?(?:-(\d+))?$/);if(!m)continue;const kind=m[1],limit=kind==='C'?7:kind==='L'?5:12,lo=Number(m[2]||1),hi=Number(m[3]||m[2]||limit);
  for(let j=lo;j<=hi;j++){const n=kind==='C'&&j<3?(j===1?'atlas':'axis'):kind==='R'?side+' '+ord[j-1]+' rib':ord[j-1]+' '+({C:'cervical',T:'thoracic',L:'lumbar'}[kind])+' vertebra';const i=lookup(n);if(i>=0)ids.push(i);}
 }
 const unique=[...new Set(ids)];if(unique.length<2)return null;const stride=4,slots=new Uint16Array(v.length/3*stride),weights=new Float32Array(slots.length);
 for(let i=0;i<v.length;i+=3){const candidates=unique.map((id,j)=>{const b=bones[id];let d=0;for(let k=0;k<3;k++){const a=b[2][k],z=b[3][k],x=v[i+k],q=Math.max(a-x,0,x-z);d+=q*q+.06*(x-(a+z)*.5)**2;}return [j,Math.sqrt(d)];}).sort((a,b)=>a[1]-b[1]);
  const radius=Math.max(candidates[0][1]+12,(candidates[4]||candidates[candidates.length-1])[1]+.01),base=i/3*stride;let sum=0;
  for(let k=0;k<stride;k++){const p=candidates[k];if(!p)continue;slots[base+k]=p[0];const w=Math.max(0,1-p[1]/radius)**2;weights[base+k]=w;sum+=w;}
  if(sum<1e-10){weights[base]=1;sum=1;}for(let k=0;k<stride;k++)weights[base+k]/=sum;
 }
 return {ids:unique,slots,weights,stride,side,profile:spec};
}
function axialTransform(m,F,out){
 const a=m.axial;
 for(let i=0,j=m.offset*6;i<m.v.length;i+=3,j+=6){const b=i/3*a.stride;for(let k=0;k<3;k++){let p=0,n=0;for(let q=0;q<a.stride;q++){const w=a.weights[b+q];if(!w)continue;const M=F[a.slots[b+q]];p+=w*(M[0][k]+m.v[i]*M[1][k]+m.v[i+1]*M[2][k]+m.v[i+2]*M[3][k]);n+=w*(m.n[i]*M[1][k]+m.n[i+1]*M[2][k]+m.n[i+2]*M[3][k]);}out[j+k]=p;out[j+3+k]=n;}const l=Math.hypot(out[j+3],out[j+4],out[j+5])||1;for(let k=3;k<6;k++)out[j+k]/=l;}
 recomputeNormals(m,out);
}


// M30–M34: final regional atlas registration pass. These are bounded skeletal
// and soft-tissue proxies; tendon routes, respiratory rib motion and force
// are not solved. Original atlas vertices and triangles remain unchanged.
const finalProfiles=Object.freeze({
  1451:'intercostal-external',1454:'intercostal-innermost',1455:'intercostal-internal',
  1452:'oblique',1461:'transversus-thoracis',1462:'levator-brevis',1463:'levator-longus',3131:'diaphragm',
  1449:'coccygeus-duplicate',2542:'pelvic-floor',2543:'sphincter',2544:'pelvic-floor',2545:'pelvic-floor',2546:'pelvic-floor',
  2547:'pelvic-floor',2548:'sphincter',2549:'pelvic-floor',2550:'pelvic-floor',2551:'pelvic-floor',
  1555:'digastric-anterior',1556:'digastric-anterior',1560:'digastric-intermediate',1578:'digastric-posterior',1579:'digastric-posterior',
  1558:'platysma',1587:'platysma',1575:'sternothyroid',1597:'sternothyroid',1577:'thyrohyoid',1599:'thyrohyoid',
  1383:'foot-lumbrical-2',1385:'foot-lumbrical-3',1387:'foot-lumbrical-4',1389:'foot-lumbrical-5',1412:'quadratus-plantae',1510:'hand-lumbricals'
});
const finalClamp=x=>Math.max(0,Math.min(1,x));
function finalSmooth(x){x=finalClamp(x);return x*x*(3-2*x);}
function finalProfile(id,name,v,bones){
 const fid=Number(id.match(/^FJ(\d+)M?$/)?.[1]),role=finalProfiles[fid];if(!role)return null;
 let cx=0;for(let i=0;i<v.length;i+=3)cx+=v[i];
 const side=cx>=0?'left':'right',other=side==='left'?'right':'left';
 const ord=['first','second','third','fourth','fifth','sixth','seventh','eighth','ninth','tenth','eleventh','twelfth'];
 const names=bones.map(b=>b[0].toLowerCase()),find=(...n)=>names.findIndex(x=>n.includes(x)),one=n=>find(side+' '+n);
 const ribs=(s,lo,hi)=>ord.slice(lo-1,hi).map(o=>find(s+' '+o+' rib'));
 const spine=(s,lo,hi)=>ord.slice(lo-1,hi).map((o,i)=>find(o+' '+s+' vertebra',...(s==='cervical'&&lo+i<=2?[lo+i===1?'atlas':'axis']:[])));
 const stern=find('sternum'),hy=find('hyoid bone','hyoid'),jaw=find('mandible'),sac=find('sacrum'),coc=names.findIndex(x=>/^coccyx\b/.test(x)),hip=one('hip bone'),otherHip=find(other+' hip bone');
 const hand=['index finger','middle finger','ring finger','little finger'],foot=['second toe','third toe','fourth toe','little toe'];
 let ids=[],region='',mode='skeletal',fixed=false;
 if(role.startsWith('intercostal')){region='chest';ids=ribs(side,1,12);}
 else if(role==='transversus-thoracis'){region='chest';ids=[stern,...ribs(side,2,6)];}
 else if(role.startsWith('levator-')){region='chest';ids=[...spine('cervical',7,7),...spine('thoracic',1,11),...ribs(side,1,12)];}
 else if(role==='oblique'){region='chest';ids=[...ribs(side,5,12),hip,...spine('lumbar',1,5)];}
 else if(role==='diaphragm'){region='chest';ids=[stern,...ribs('left',7,12),...ribs('right',7,12),...spine('lumbar',1,3)];mode='respiratory-dome';}
 else if(role==='pelvic-floor'||role==='coccygeus-duplicate'||role==='sphincter'){
  region='pelvis';ids=role==='sphincter'?[hip,otherHip,sac,coc]:[hip,sac,coc];mode='pelvic-support';}
 else if(role.startsWith('digastric')){region='neck';ids=role==='digastric-posterior'?[one('temporal bone'),hy]:role==='digastric-intermediate'?[hy]:[jaw,hy];mode='tendon-proxy';fixed=role==='digastric-intermediate';}
 else if(role==='platysma'){region='neck';ids=[jaw,one('clavicle'),stern,...spine('cervical',4,7)];mode='cutaneous-proxy';}
 else if(role==='sternothyroid'){region='neck';ids=[stern,hy];mode='larynx-frame-proxy';}
 else if(role==='thyrohyoid'){region='neck';ids=[hy];mode='larynx-frame-proxy';fixed=true;}
 else if(role.startsWith('foot-lumbrical')){region='feet';const k=Number(role.slice(-1));ids=[one(ord[k-1]+' metatarsal bone'),find('proximal phalanx of '+side+' '+foot[k-2])];mode='tendon-origin-proxy';}
 else if(role==='quadratus-plantae'){region='feet';ids=[one('calcaneus'),...ord.slice(1).map(o=>one(o+' metatarsal bone'))];mode='tendon-insertion-proxy';}
 else if(role==='hand-lumbricals'){region='hands';ids=[...ord.slice(1).map(o=>one(o+' metacarpal bone')),...hand.map(d=>find('proximal phalanx of '+side+' '+d))];mode='tendon-origin-proxy';}
 const unique=[...new Set(ids)].filter(i=>i>=0&&bones[i]?.[2]&&bones[i]?.[3]);if(unique.length<(fixed?1:2))return null;
 const stride=4,slots=new Uint16Array(v.length/3*stride),weights=new Float32Array(slots.length);
 for(let i=0;i<v.length;i+=3){
  const candidates=unique.map((id,j)=>{const b=bones[id];let d=0;for(let k=0;k<3;k++){const a=b[2][k],z=b[3][k],x=v[i+k],q=Math.max(a-x,0,x-z);d+=q*q+.06*(x-(a+z)*.5)**2;}return [j,Math.sqrt(d)];}).sort((a,b)=>a[1]-b[1]);
  // Use only nearby eligible anatomical frames; never borrow the opposite limb.
  const radius=Math.max(candidates[0][1]+8,(candidates[Math.min(stride,candidates.length-1)])[1]+.01);
  let sum=0;const b=i/3*stride;
  for(let q=0;q<stride;q++){const p=candidates[q];if(!p)continue;slots[b+q]=p[0];const w=Math.max(0,1-p[1]/radius)**2;weights[b+q]=w;sum+=w;}
  if(sum<1e-10){weights[b]=1;sum=1;}for(let q=0;q<stride;q++)weights[b+q]/=sum;
 }
 return {role,region,mode,side,ids:unique,slots,weights,stride};
}
function respiratoryPoint(role,x,y,z,breath){
 const b=finalClamp(breath);if(!b)return [x,y,z];
 // Atlas z points cranially; y points posteriorly. Dome descends on inspiration.
 // Peripheral insertions remain substantially pinned; no chest-volume claim.
 if(role==='diaphragm'){
  const radial=Math.hypot(x/116,(y+108)/90),w=(1-finalSmooth((radial-.16)/.78))*finalSmooth((z-1010)/105);
  return [x,y,z-12*b*w];
 }
 // Other chest meshes follow their bony registration only until rib joint
 // mechanics are available. Do not invent movement at bony attachments.
 return [x,y,z];
}

// M35: preserve source data, reject confirmed duplicate overlays, constrain
// diaphragm edge strain on its own atlas mesh. This is a geometric test,
// not an enclosed-volume, force, collision or respiratory pressure solver.
function m35Edges(v,f){
 const seen=new Set(),a=[],b=[],length=[];
 for(let i=0;i<f.length;i+=3)for(let q=0;q<3;q++){
  const x=f[i+q],y=f[i+(q+1)%3],lo=Math.min(x,y),hi=Math.max(x,y),key=lo*65536+hi;
  if(seen.has(key))continue;seen.add(key);
  const A=lo*3,B=hi*3,l=Math.hypot(v[B]-v[A],v[B+1]-v[A+1],v[B+2]-v[A+2]);
  if(l<.5)continue;a.push(lo);b.push(hi);length.push(l);
 }
 return {a:Uint16Array.from(a),b:Uint16Array.from(b),length:Float32Array.from(length)};
}
function m35Diaphragm(v,edges){
 const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
 for(let i=0;i<v.length;i++) {const k=i%3;lo[k]=Math.min(lo[k],v[i]);hi[k]=Math.max(hi[k],v[i]);}
 const cx=(lo[0]+hi[0])/2,cy=(lo[1]+hi[1])/2,rx=Math.max(1,(hi[0]-lo[0])/2),ry=Math.max(1,(hi[1]-lo[1])/2),height=Math.max(1,(hi[2]-lo[2])*.5);
 const shift=new Float32Array(v.length/3);
 for(let i=0;i<v.length;i+=3){const r=Math.hypot((v[i]-cx)/rx,(v[i+1]-cy)/ry);shift[i/3]=12*(1-finalSmooth((r-.45)/.45))*finalSmooth((v[i+2]-lo[2])/height);}
 function deviation(gain){
  let max=0;for(let i=0;i<edges.a.length;i++){
   const a=edges.a[i],b=edges.b[i],A=a*3,B=b*3;
   // Check endpoint AND the minimum of the quadratic edge length on [0,1].
   const dx=v[B]-v[A],dy=v[B+1]-v[A+1],dz=v[B+2]-v[A+2],d=(shift[b]-shift[a])*gain,L=edges.length[i];
   const t=d?finalClamp(dz/d):0;
   for(const u of [1,t])max=Math.max(max,Math.abs(Math.hypot(dx,dy,dz-d*u)/L-1));
  }return max;
 }
 let gain=1;while(gain>1/128&&deviation(gain)>.15)gain*=.5;
 if(deviation(gain)>.15)gain=0;
 const maxEdgeDeviation=deviation(gain);
 for(let i=0;i<shift.length;i++)shift[i]*=gain;
 return {shift,gain,maxEdgeDeviation};
}
function m35Duplicate(a,b){
 if(!a||!b||a.length<9||b.length<9||a.length>6000||b.length>6000)return null;
 const distances=[];
 function scan(x,y){for(let i=0;i<x.length;i+=3){let best=Infinity;for(let j=0;j<y.length;j+=3){const d=(x[i]-y[j])**2+(x[i+1]-y[j+1])**2+(x[i+2]-y[j+2])**2;if(d<best)best=d;}distances.push(Math.sqrt(best));}}
 scan(a,b);scan(b,a);distances.sort((a,b)=>a-b);
 const p95=distances[Math.ceil(distances.length*.95)-1],max=distances[distances.length-1];
 return {p95,max,confirmed:p95<=3&&max<=5};
}
function m35EdgeAudit(m,out){
 const e=m.m35Edges,start=m.offset*6;let max=0,over=0,sum=0;
 for(let i=0;i<e.a.length;i++){const a=start+e.a[i]*6,b=start+e.b[i]*6,r=Math.hypot(out[b]-out[a],out[b+1]-out[a+1],out[b+2]-out[a+2])/e.length[i],d=Math.abs(r-1);if(!Number.isFinite(d))return {id:m.id,invalid:true};max=Math.max(max,d);sum+=d;if(d>.15)over++;}
 return {id:m.id,edges:e.a.length,maxDeviation:max,meanDeviation:sum/Math.max(1,e.a.length),over15:over};
}


// M38: atlas rib-muscle attachment weighting against sampled bone surfaces,
// followed by bounded edge-strain relaxation. Open meshes: no true volume claim.
function m38SurfaceCache(bones,vertices){
 const cache=new Map();
 return id=>{
  if(cache.has(id))return cache.get(id);
  const a=bones[id]?.[6]*6,b=id+1<bones.length?bones[id+1]?.[6]*6:vertices?.length;
  if(!vertices||!Number.isInteger(a)||!Number.isInteger(b)||a<0||b<=a||b>vertices.length){cache.set(id,null);return null;}
  const points=[],step=Math.max(1,Math.floor((b-a)/6/550));
  for(let i=a;i<b;i+=6*step){const x=vertices[i],y=vertices[i+1],z=vertices[i+2];if(Number.isFinite(x)&&Number.isFinite(y)&&Number.isFinite(z))points.push(x,y,z);}
  const p=Float32Array.from(points);cache.set(id,p);return p;
 };
}
function m38Attach(m,bones,surface){
 const fit=m.finalFit;if(!fit||!(/^(intercostal-|levator-)/.test(fit.role)||fit.role==='transversus-thoracis'))return null;
 const n=m.v.length/3,mobility=new Float32Array(n),distance=new Float32Array(n),candidateSlots=new Uint16Array(fit.slots),candidateWeights=new Float32Array(fit.weights);let pinned=0,sampled=0;
 const levels=['first','second','third','fourth','fifth','sixth','seventh','eighth','ninth','tenth','eleventh','twelfth'];
 const rows=fit.ids.map((id,j)=>({j,id,level:levels.findIndex(o=>bones[id][0].toLowerCase().includes(o+' rib')),p:surface(id),bone:bones[id]}));
 if(rows.some(r=>!r.p||!r.p.length))return null;
 for(let i=0;i<n;i++){
  const x=m.v[i*3],y=m.v[i*3+1],z=m.v[i*3+2],candidates=[];
  for(const r of rows){let d=Infinity;const p=r.p;for(let j=0;j<p.length;j+=3){const q=(p[j]-x)**2+(p[j+1]-y)**2+(p[j+2]-z)**2;if(q<d)d=q;}candidates.push({...r,d:Math.sqrt(d)});}
  candidates.sort((a,b)=>a.d-b.d);const first=candidates[0];
  const second=fit.role.startsWith('intercostal')?(candidates.find(r=>r!==first&&r.level>=0&&Math.abs(r.level-first.level)===1)||candidates[1]):candidates[1];
  if(!second)return null;
  const u=first.d<=2?0:finalSmooth(first.d/Math.max(1e-8,first.d+second.d)),base=i*fit.stride;
  for(let q=0;q<fit.stride;q++){candidateSlots[base+q]=first.j;candidateWeights[base+q]=0;}
  candidateWeights[base]=1-u;candidateSlots[base+1]=second.j;candidateWeights[base+1]=u;
  distance[i]=first.d;mobility[i]=finalSmooth((first.d-2)/6);if(mobility[i]===0)pinned++;sampled++;
 }
 return {mobility,distance,pinned,sampled,candidateSlots,candidateWeights,backup:new Float32Array(n*3),work:new Float32Array(n*3)};
}
function m38Metrics(m,p){
 const e=m.m35Edges;let max=0,sum=0,over=0;
 for(let i=0;i<e.a.length;i++){const a=e.a[i]*3,b=e.b[i]*3,d=Math.abs(Math.hypot(p[a]-p[b],p[a+1]-p[b+1],p[a+2]-p[b+2])/e.length[i]-1);max=Math.max(max,d);sum+=d;if(d>.15)over++;}
 return {max,mean:sum/Math.max(1,e.a.length),over};
}
function m38TriangleGuard(m,base,work){
 function normal(p,a,b,c){const x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2],u=p[c]-p[a],v=p[c+1]-p[a+1],w=p[c+2]-p[a+2];return [y*w-z*v,z*u-x*w,x*v-y*u];}
 let reversed=0,area0=0,area1=0;
 for(let j=0;j<m.f.length;j+=3){const a=m.f[j]*3,b=m.f[j+1]*3,c=m.f[j+2]*3,n=normal(base,a,b,c),q=normal(work,a,b,c),L=Math.hypot(...n),Q=Math.hypot(...q);area0+=L;area1+=Q;if(L>1e-5&&(Q<1e-5||n.reduce((sum,x,k)=>sum+x*q[k],0)<=0))reversed++;}
 return {reversed,areaRatio:area1/Math.max(1e-8,area0)};
}
function m38Relax(m,out){
 const a=m.m38,base=a.backup,p=a.work,e=m.m35Edges,start=m.offset*6;
 for(let i=0;i<base.length;i++)base[i]=out[start+Math.floor(i/3)*6+i%3];
 p.set(base);const before=m38Metrics(m,base);
 if(before.max<=.10)return {id:m.id,pinned:a.pinned,vertices:a.sampled,before,after:before,accepted:true,maxShift:0,rejectedTriangleFlips:0,areaRatio:1,skipped:true};
 for(let pass=0;pass<5;pass++){
  for(let i=0;i<e.a.length;i++){
   const ia=e.a[i],ib=e.b[i],A=ia*3,B=ib*3,wa=a.mobility[ia],wb=a.mobility[ib],den=wa+wb;if(den<=0)continue;
   const x=p[B]-p[A],y=p[B+1]-p[A+1],z=p[B+2]-p[A+2],l=Math.hypot(x,y,z);if(l<1e-8)continue;
   const target=Math.max(e.length[i]*.90,Math.min(e.length[i]*1.10,l)),d=(l-target)/l*.55;
   if(!d)continue;for(let k=0;k<3;k++){const delta=(k===0?x:k===1?y:z)*d;p[A+k]+=delta*wa/den;p[B+k]-=delta*wb/den;}
  }
  for(let i=0;i<a.mobility.length;i++){const j=i*3,dx=p[j]-base[j],dy=p[j+1]-base[j+1],dz=p[j+2]-base[j+2],l=Math.hypot(dx,dy,dz),cap=2*a.mobility[i];if(l>cap){const q=cap/l;p[j]=base[j]+dx*q;p[j+1]=base[j+1]+dy*q;p[j+2]=base[j+2]+dz*q;}}
 }
 const after=m38Metrics(m,p),guard=m38TriangleGuard(m,base,p),accepted=Number.isFinite(after.max)&&after.max<=before.max+1e-6&&after.mean<=before.mean+1e-6&&after.over<=before.over&&guard.reversed===0&&Math.abs(guard.areaRatio-1)<=.05;
 let maxShift=0;
 if(accepted){for(let i=0;i<a.mobility.length;i++){const j=i*3;maxShift=Math.max(maxShift,Math.hypot(p[j]-base[j],p[j+1]-base[j+1],p[j+2]-base[j+2]));for(let k=0;k<3;k++)out[start+i*6+k]=p[j+k];}if(maxShift>1e-5)recomputeNormals(m,out);}
 return {id:m.id,pinned:a.pinned,vertices:a.sampled,before,after:accepted?after:before,accepted,maxShift,rejectedTriangleFlips:guard.reversed,areaRatio:accepted?guard.areaRatio:1};
}


// M39 contact guard for the legacy atlas thorax meshes. It uses actual posed
// signed-distance fields when loaded; missing fields are explicitly reported.
// Preserve attachment zones and existing rest overlap; do not claim collision-free geometry.
function m39ThoraxBone(b){return /^(?:(?:left|right) .+ rib|.+ thoracic vertebra|sternum)$/i.test(b?.[0]||'');}
function m39Contact(m,out,fields,expected){
 const a=m.m38,start=m.offset*6,n=m.v.length/3,base=a.backup,work=a.work;
 for(let i=0;i<n;i++)for(let k=0;k<3;k++)base[i*3+k]=out[start+i*6+k];
 work.set(base);
 const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
 for(let i=0;i<base.length;i++){let k=i%3;lo[k]=Math.min(lo[k],base[i]);hi[k]=Math.max(hi[k],base[i]);}
 const near=fields.filter(f=>f.worldBounds.every(([l,h],k)=>l<=hi[k]+2.1&&h>=lo[k]-2.1));
 const coverage={loaded:fields.length,expected,near:near.length,complete:fields.length===expected};
 if(!near.length)return {id:m.id,...coverage,checked:0,corrected:0,before:{vertices:0,max:0,sum:0},after:{vertices:0,max:0,sum:0},accepted:false,reason:fields.length?'no-near-field':'missing-fields',maxShift:0};
 // Cache rest overlap allowance per actual field payload; keep the larger source
 // overlap as an explicit residual, not a fictional clearance success.
 const cache=m.m39Rest||(m.m39Rest=new WeakMap());
 const targets=near.map(f=>{
  const key=f.d||f;let t=cache.get(key);if(t)return t;
  t=new Float32Array(n);
  for(let i=0;i<n;i++){
   const j=i*3,r=restContact(f,m.v[j],m.v[j+1],m.v[j+2]);
   t[i]=Math.min(0,Math.max(-2,Number.isFinite(r)?r:0));
  }
  cache.set(key,t);return t;
 });
 function depth(f,x,y,z){if(!sdfContainsWorld(f,x,y,z))return 100;const d=contactDistance(f,x,y,z);return Number.isFinite(d)?d:100;}
 function measure(p){let vertices=0,max=0,sum=0,rawInside=0,rawMax=0;
  for(let i=0;i<n;i++){const j=i*3;let v=0,raw=0;for(let h=0;h<near.length;h++){const d=depth(near[h],p[j],p[j+1],p[j+2]);v=Math.max(v,targets[h][i]-d);raw=Math.max(raw,-d);}
   if(v>.1){vertices++;sum+=v;max=Math.max(max,v);}if(raw>.1){rawInside++;rawMax=Math.max(rawMax,raw);}
  }return {vertices,max,sum,rawInside,rawMax};
 }
 const before=measure(base),strain0=m38Metrics(m,base);
 if(!before.vertices)return {id:m.id,...coverage,checked:n,corrected:0,before,after:before,accepted:true,reason:'no-excess-penetration',maxShift:0,strainBefore:strain0.max,strainAfter:strain0.max};
 let pinnedResidual=0,corrected=0,maxShift=0;
 for(let i=0;i<n;i++){
  const j=i*3,ox=base[j],oy=base[j+1],oz=base[j+2],cap=1.5*a.mobility[i];
  const old=near.map((f,h)=>Math.max(0,targets[h][i]-depth(f,ox,oy,oz)));
  if(Math.max(0,...old)<=.1)continue;
  if(cap<=1e-6){pinnedResidual++;continue;}
  let x=ox,y=oy,z=oz;
  for(let pass=0;pass<3;pass++){
   let best=.1,push=null;
   for(let h=0;h<near.length;h++){const f=near[h],d=depth(f,x,y,z),error=targets[h][i]-d;if(error<=best)continue;const q=sdfPush(f,x,y,z);if(!q||!q.every(Number.isFinite))continue;
    const scale=Math.min(1,error/Math.max(.001,Math.min(.5,(f.step||2)/4)-d));best=error;push=q.map(t=>t*scale);}
   if(!push)break;x+=push[0];y+=push[1];z+=push[2];const len=Math.hypot(x-ox,y-oy,z-oz);if(len>cap){const q=cap/len;x=ox+(x-ox)*q;y=oy+(y-oy)*q;z=oz+(z-oz)*q;break;}
  }
  const next=near.map((f,h)=>Math.max(0,targets[h][i]-depth(f,x,y,z))),len=Math.hypot(x-ox,y-oy,z-oz);
  if(len<=1e-5||next.some((v,h)=>v>old[h]+.025)||next.reduce((sum,v)=>sum+v,0)>=old.reduce((sum,v)=>sum+v,0)-.025)continue;
  work.set([x,y,z],j);corrected++;maxShift=Math.max(maxShift,len);
 }
 const after=measure(work),strain=m38Metrics(m,work),guard=m38TriangleGuard(m,base,work);
 // Collision relief never overrides mesh quality: accept only measurable benefit
 // with no new >15% strained edges and at most 1 percentage point peak strain increase.
 const accepted=corrected>0&&after.sum<before.sum-.025&&after.vertices<=before.vertices&&after.max<=before.max+.025&&after.rawMax<=before.rawMax+.025&&after.rawInside<=before.rawInside&&strain.max<=strain0.max+.01&&strain.mean<=strain0.mean+.005&&strain.over<=strain0.over&&guard.reversed===0&&Math.abs(guard.areaRatio-1)<=.03;
 if(accepted){for(let i=0;i<n;i++)for(let k=0;k<3;k++)out[start+i*6+k]=work[i*3+k];recomputeNormals(m,out);}
 return {id:m.id,...coverage,checked:n,corrected:accepted?corrected:0,pinnedResidual,before,after:accepted?after:before,accepted,reason:accepted?'improved':'quality-gate',maxShift:accepted?maxShift:0,strainBefore:strain0.max,strainAfter:accepted?strain.max:strain0.max,triangleReversals:guard.reversed};
}


// M40: neutral-pose respiratory sweep against the real loaded SDF payloads.
// Audit is opt-in and uses isolated buffers. It never changes live pose,
// current selection, attachment weights, GPU buffers, or running respiration.
function m40Frame(id,q){
 const r=q.ribs.find(x=>x.id===id);
 const move=p=>{
  if(!r)return id===q.sternum?p.map((x,k)=>x+q.sternumShift[k]):p.slice();
  const v=p.map((x,k)=>x-r.pivot[k]),a=r.axis,c=Math.cos(r.t),s=Math.sin(r.t),d=v.reduce((n,x,k)=>n+x*a[k],0),cross=[a[1]*v[2]-a[2]*v[1],a[2]*v[0]-a[0]*v[2],a[0]*v[1]-a[1]*v[0]];
  return v.map((x,k)=>r.pivot[k]+x*c+cross[k]*s+a[k]*d*(1-c));
 };
 const o=move([0,0,0]);return [o,...[[1,0,0],[0,1,0],[0,0,1]].map(p=>move(p).map((x,k)=>x-o[k]))];
}
function m40Field(f,F){
 const lo=f.o,hi=lo.map((x,k)=>x+(f.step||2)*(f.n[k]-1));
 return {...f,contactOrigin:F[0],contactAxes:F.slice(1),worldBounds:[0,1,2].map(k=>{
  let a=F[0][k],b=a;for(let j=0;j<3;j++){const v=F[j+1][k]*lo[j],w=F[j+1][k]*hi[j];a+=Math.min(v,w);b+=Math.max(v,w);}return [a-.01,b+.01];
 })};
}
function m40AuditPhase(meshes,fields,expected,q){
 const frames=new Map(),frame=id=>{if(!frames.has(id))frames.set(id,m40Frame(id,q));return frames.get(id);},posedFields=fields.map(f=>m40Field(f,frame(f.id))),rows=[];
 for(const src of meshes){
  const n=src.v.length/3,m={...src,offset:0,m38:{...src.m38,backup:new Float32Array(n*3),work:new Float32Array(n*3)},m39Rest:new WeakMap()},out=new Float32Array(n*6);
  finalTransform(m,m.finalFit.ids.map(frame),out,q.phase);
  const deformation=m38Relax(m,out),contact=m39Contact(m,out,posedFields,expected);
  rows.push({id:m.id,vertices:n,triangles:m.f.length/3,deformation,contact});
 }
 return {phase:q.phase,rows,checked:rows.reduce((n,r)=>n+r.contact.checked,0),rawBefore:rows.reduce((n,r)=>n+(r.contact.before.rawInside||0),0),rawAfter:rows.reduce((n,r)=>n+(r.contact.after.rawInside||0),0),excessBefore:rows.reduce((n,r)=>n+r.contact.before.vertices,0),excessAfter:rows.reduce((n,r)=>n+r.contact.after.vertices,0),corrected:rows.reduce((n,r)=>n+r.contact.corrected,0)};
}


// M41: separate, reversible neutral-space correction of original thoracic atlas.
// Only accept improvements in raw SDF overlap with shape and attachment guards.
function m41RestFit(m,fields,expected){
 if(fields.length!==expected||!expected)return {accepted:false,reason:'incomplete-fields'};
 const n=m.v.length/3,base=m.v,work=new Float32Array(base),identity=[[0,0,0],[1,0,0],[0,1,0],[0,0,1]],lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
 for(let i=0;i<base.length;i++){const k=i%3;lo[k]=Math.min(lo[k],base[i]);hi[k]=Math.max(hi[k],base[i]);}
 const near=fields.map(f=>m40Field(f,identity)).filter(f=>f.worldBounds.every(([a,b],k)=>a<=hi[k]+4&&b>=lo[k]-4));
 const measure=p=>{let count=0,sum=0,max=0;for(let i=0;i<p.length;i+=3){let d=0;for(const f of near)d=Math.max(d,-sdfSample(f,p[i],p[i+1],p[i+2]));if(d>.1){count++;sum+=d;max=Math.max(max,d);}}return {count,sum,max};};
 const before=measure(base);if(!before.count)return {accepted:false,reason:'clear',before,after:before};
 // Deeply embedded vertices are not treated as proven anatomical attachments.
 // Preserve superficial contact and use stronger mobility only for deep overlap.
 for(let i=0;i<base.length;i+=3){
  let x=base[i],y=base[i+1],z=base[i+2],depth=0;
  for(const f of near)depth=Math.max(depth,-sdfSample(f,x,y,z));
  const cap=3*Math.max(m.m38.mobility[i/3],finalSmooth((depth-1)/3));
  if(depth<=.1||cap<=1e-6)continue;
  for(let pass=0;pass<4;pass++){
   let best=.1,push=null;
   for(const f of near){const d=-sdfSample(f,x,y,z);if(d<=best)continue;const q=sdfPush(f,x,y,z);if(q&&q.every(Number.isFinite)){best=d;push=q;}}
   if(!push)break;x+=push[0];y+=push[1];z+=push[2];const L=Math.hypot(x-base[i],y-base[i+1],z-base[i+2]);if(L>cap){const t=cap/L;x=base[i]+(x-base[i])*t;y=base[i+1]+(y-base[i+1])*t;z=base[i+2]+(z-base[i+2])*t;break;}
  }
  work.set([x,y,z],i);
 }
 // Test scaled candidates; never overwrite source vertices.
 for(const gain of [1,.75,.5,.25,.125]){
  const p=Float32Array.from(base,(x,i)=>x+(work[i]-x)*gain);
  const after=measure(p),guard=m38TriangleGuard(m,base,p),strain=m38Metrics(m,p);
  if(after.sum>=before.sum-.025||after.count>before.count||after.max>before.max+.025||guard.reversed||Math.abs(guard.areaRatio-1)>.05||strain.max>.15||strain.mean>.025)continue;
  let maxShift=0;for(let i=0;i<p.length;i+=3)maxShift=Math.max(maxShift,Math.hypot(p[i]-base[i],p[i+1]-base[i+1],p[i+2]-base[i+2]));
  return {accepted:true,reason:'improved',before,after,maxShift,gain,vertices:p,strain,areaRatio:guard.areaRatio};
 }
 return {accepted:false,reason:'quality-gate',before,after:before};
}

function finalTransform(m,F,out,breath){
 const a=m.finalFit,v=m.m43?.vertices||m.m41?.vertices||m.v;let moved=0,maxShift=0;
 for(let i=0,j=m.offset*6;i<m.v.length;i+=3,j+=6){
  const b=i/3*a.stride,x=v[i],y=v[i+1],z=v[i+2]-(m.m35Breath?.shift[i/3]||0)*finalClamp(breath);
  const shift=Math.hypot(x-m.v[i],y-m.v[i+1],z-m.v[i+2]);if(shift>1e-5){moved++;maxShift=Math.max(maxShift,shift);}
  for(let k=0;k<3;k++){let p=0,n=0;for(let q=0;q<a.stride;q++){const w=a.weights[b+q];if(!w)continue;const M=F[a.slots[b+q]];p+=w*(M[0][k]+x*M[1][k]+y*M[2][k]+z*M[3][k]);n+=w*(m.n[i]*M[1][k]+m.n[i+1]*M[2][k]+m.n[i+2]*M[3][k]);}out[j+k]=p;out[j+k+3]=n;}
  const l=Math.hypot(out[j+3],out[j+4],out[j+5])||1;for(let k=3;k<6;k++)out[j+k]/=l;
 }
 recomputeNormals(m,out);
 return {moved,maxShift,gain:m.m35Breath?.gain??0,localMaxEdgeDeviation:m.m35Breath?.maxEdgeDeviation??0};
}


// The default pack contains only the M38-M41 thoracic meshes, not unrelated
// experimental atlas structures. Keep the explicit full-pack import available.
function m41ChestPack(data){
 if(data?.format!=='anatomy-muscle-preview-v1'||data.quantization!==.1||!Array.isArray(data.meshes))throw Error('Неверный формат атласа');
 const ids=new Set([1451,1454,1455,1461,1462,1463]);
 const meshes=data.meshes.filter(r=>Array.isArray(r)&&r[2]==='chest'&&ids.has(Number(String(r[0]).match(/^FJ(\d+)M?$/)?.[1])));
 if(!meshes.length)throw Error('В пакете нет мышц грудной клетки M41');
 return {...data,meshes};
}


// M43 verified neutral-space Sculpt snapshot. Retain the original atlas for
// anatomical weighting and deformation limits; never bake an unreviewed local draft.
function m43ChestSnapshot(review){
 const expected=[1451,1454,1455,1461,1462,1463].flatMap(n=>['FJ'+n,'FJ'+n+'M']);
 if(review?.format!=='anatomy-studio-sculpt-v1'||review.units!=='mm'||review.report?.fields!==37||review.report?.accepted!==12||!Array.isArray(review.models)||review.models.length!==12)throw Error('Неверный проект M43');
 const corrections=new Map(),rows=[];
 const encode=bytes=>{const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';let out='';for(let i=0;i<bytes.length;i+=3){const a=bytes[i],b=bytes[i+1]||0,c=bytes[i+2]||0;out+=alphabet[a>>2]+alphabet[((a&3)<<4)|(b>>4)]+(i+1<bytes.length?alphabet[((b&15)<<2)|(c>>6)]:'=')+(i+2<bytes.length?alphabet[c&63]:'=');}return out;};
 for(const m of review.models){
  if(!expected.includes(m.id)||corrections.has(m.id)||m.role!=='muscle-thoracic'||m.topologyLocked!==true||!Array.isArray(m.anchor)||m.anchor.length!==3||m.anchor.some(x=>x!==0)||!m.m43?.accepted||!Array.isArray(m.original)||!Array.isArray(m.v)||!Array.isArray(m.edited)||!Array.isArray(m.tri))throw Error('Неверная деталь M43');
  const n=m.original.length/3,nt=m.tri.length/3;
  if(!Number.isInteger(n)||n<3||n>65000||!Number.isInteger(nt)||nt<1||nt>50000||m.v.length!==n*3||m.edited.length!==n*3||m.original.some((x,i)=>!Number.isFinite(x)||x!==m.v[i]||Math.abs(x*10-Math.round(x*10))>.001||Math.abs(Math.round(x*10))>32767)||m.edited.some(x=>!Number.isFinite(x))||m.tri.some(x=>!Number.isInteger(x)||x<0||x>=n))throw Error('Координаты/индексы M43 '+m.id);
  const original=Float32Array.from(m.original),vertices=Float32Array.from(m.edited),tri=Uint16Array.from(m.tri),mesh={v:original,f:tri,m35Edges:m35Edges(original,tri)};
  const strain=m38Metrics(mesh,vertices),guard=m38TriangleGuard(mesh,original,vertices);let shift=0;
  for(let i=0;i<original.length;i+=3)shift=Math.max(shift,Math.hypot(vertices[i]-original[i],vertices[i+1]-original[i+1],vertices[i+2]-original[i+2]));
  if(shift>3.001||strain.max>.15001||strain.mean>.02501||guard.reversed||Math.abs(guard.areaRatio-1)>.05001)throw Error('Защита формы M43 '+m.id);
  const q=new Int16Array(original.length);for(let i=0;i<q.length;i++)q[i]=Math.round(original[i]*10);
  rows.push([m.id,String(m.label||m.id),'chest',encode(new Uint8Array(q.buffer)),encode(new Uint8Array(tri.buffer)),n,nt]);
  corrections.set(m.id,{vertices,original,tri,shift});
 }
 return {data:{format:'anatomy-muscle-preview-v1',quantization:.1,meshes:rows},corrections};
}
function m43AttachSnapshot(groups,corrections){
 const matched=[];
 for(const g of groups)for(const m of g.meshes){
  const c=corrections.get(m.id);if(!c)continue;
  if(!m.finalFit||m.v.length!==c.original.length||m.f.length!==c.tri.length||m.v.some((v,i)=>Math.abs(v-c.original[i])>.0002)||m.f.some((v,i)=>v!==c.tri[i]))throw Error('Несовместимая сетка M43 '+m.id);
  matched.push([m,c]);
 }
 if(matched.length!==corrections.size)throw Error('Не все детали M43 привязаны');
 for(const [m,c] of matched)m.m43=c;
 return matched.length;
}

function skinMuscleSurface(m,vertices,A,B,F){for(let i=0;i<m.v.length;i+=3){const x=m.v[i],y=m.v[i+1],z=m.v[i+2],w=Math.max(0,Math.min(1,(m.v[i+m.axis]-m.lo)/m.span)),t=w*w*(3-2*w),j=(m.offset+i/3)*6;for(let k=0;k<3;k++){if(F){let pos=0,norm=0;for(let q=0;q<3;q++){const M=F[m.fit.slots[i+q]],w=m.fit.weights[i+q];pos+=w*(M[0][k]+x*M[1][k]+y*M[2][k]+z*M[3][k]);norm+=w*(m.n[i]*M[1][k]+m.n[i+1]*M[2][k]+m.n[i+2]*M[3][k]);}vertices[j+k]=pos;vertices[j+k+3]=norm;continue;}const a=A[0][k]+x*A[1][k]+y*A[2][k]+z*A[3][k],b=B[0][k]+x*B[1][k]+y*B[2][k]+z*B[3][k];vertices[j+k]=a+(b-a)*t;const u=m.n[i]*A[1][k]+m.n[i+1]*A[2][k]+m.n[i+2]*A[3][k],v=m.n[i]*B[1][k]+m.n[i+1]*B[2][k]+m.n[i+2]*B[3][k];vertices[j+k+3]=u+(v-u)*t;}const l=Math.hypot(vertices[j+3],vertices[j+4],vertices[j+5])||1;for(let k=3;k<6;k++)vertices[j+k]/=l;}}
// MP35: retain only the pre-contact skinning result. All fitted contact and volume stages still run.
function createLocalSkinCache(maxBytes=12*1024*1024){
 const entries=new Map();let bytes=0,hits=0,misses=0,evictions=0,reusedVertices=0,computedVertices=0;
 function remove(m){const q=entries.get(m);if(q){bytes-=q.bytes;entries.delete(m);}}
 function update(m,vertices,A,B,F,compute=skinMuscleSurface){
  const frames=F||[A,B],coords=frames.flat(2),n=m.v.length*2,start=m.offset*6,fit=m.fit;
  const old=entries.get(m),valid=coords.every(Number.isFinite),match=valid&&old&&old.v===m.v&&old.n===m.n&&old.fit===fit&&old.slots===fit?.slots&&old.weights===fit?.weights&&old.axis===m.axis&&old.lo===m.lo&&old.span===m.span&&old.coords.length===coords.length&&coords.every((x,i)=>Object.is(x,old.coords[i]))&&old.data.length===n;
  if(match){hits++;reusedVertices+=n/6;entries.delete(m);entries.set(m,old);vertices.set(old.data,start);return true;}
  misses++;computedVertices+=n/6;compute(m,vertices,A,B,F);remove(m);
  const size=n*4+coords.length*8;if(valid&&size<=maxBytes){while(bytes+size>maxBytes&&entries.size){remove(entries.keys().next().value);evictions++;}entries.set(m,{v:m.v,n:m.n,fit,slots:fit?.slots,weights:fit?.weights,axis:m.axis,lo:m.lo,span:m.span,coords,data:vertices.slice(start,start+n),bytes:size});bytes+=size;}
  return false;
 }
 return {update,clear(){entries.clear();bytes=0;},stats:()=>({hits,misses,reusedVertices,computedVertices,bytes,limitBytes:maxBytes,evictions,entries:entries.size})};
}

// MP39: compare final Float32 positions AND normals bitwise against the GPU mirror.
// No approximate thresholds, no reuse of unfinished physical geometry.
function createAtlasUploadCache(maxBytes=16*1024*1024){
 const mirrors=new Map();let bytes=0,fullUploads=0,partialUploads=0,uploadCalls=0,uploadedBytes=0,avoidedBytes=0,unchangedGroups=0,evictions=0;
 function remove(g){const q=mirrors.get(g);if(q){bytes-=q.bits.byteLength;mirrors.delete(g);}}
 function upload(gl,g){
  const v=g.vertices,size=v.byteLength,bits=new Uint32Array(v.buffer,v.byteOffset,v.length);if(gl.isContextLost?.()){remove(g);return;}const cached=mirrors.get(g),old=cached?.buffer===g.vb?cached.bits:null;let ranges=[],changed=0;
  if(old&&old.length===bits.length){
   // Contiguous mesh ranges; include gaps only via a conservative full upload.
   let cursor=0,valid=true;for(const m of g.meshes){const start=m.offset*6,end=start+m.v.length*2;if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start!==cursor||end<start||end>bits.length){valid=false;break;}cursor=end;let different=false;for(let i=start;i<end;i++)if(bits[i]!==old[i]){different=true;break;}if(different){changed+=end-start;const prior=ranges[ranges.length-1];if(prior&&prior.end===start)prior.end=end;else ranges.push({start,end});}}
   if(!valid||cursor!==bits.length){ranges=[];changed=bits.length;}else if(!ranges.length){unchangedGroups++;avoidedBytes+=size;mirrors.delete(g);mirrors.set(g,cached);return;}
  }
  gl.bindBuffer(gl.ARRAY_BUFFER,g.vb);
  if(!old||old.length!==bits.length||!ranges.length||ranges.length>32||changed>v.length*.6){gl.bufferData(gl.ARRAY_BUFFER,v,gl.DYNAMIC_DRAW);fullUploads++;uploadCalls++;uploadedBytes+=size;}
  else{for(const r of ranges){gl.bufferSubData(gl.ARRAY_BUFFER,r.start*4,v.subarray(r.start,r.end));uploadCalls++;}partialUploads++;uploadedBytes+=changed*4;avoidedBytes+=size-changed*4;}
  if(old&&old.length===bits.length){old.set(bits);mirrors.delete(g);mirrors.set(g,cached);}
  else{remove(g);if(size<=maxBytes){while(bytes+size>maxBytes&&mirrors.size){remove(mirrors.keys().next().value);evictions++;}mirrors.set(g,{buffer:g.vb,bits:bits.slice()});bytes+=size;}}
 }
 return {upload,clear(){mirrors.clear();bytes=0;},stats:()=>({bytes,maxBytes,fullUploads,partialUploads,uploadCalls,uploadedBytes,avoidedBytes,unchangedGroups,evictions,groups:mirrors.size})};
}

function create({gl,bones,anchor,bindOffset,tint,baseBuffer,baseIndex,render,applyPose,onReady,revision,contactFields=()=>[],fieldRevision=()=>0,fibreLoc=-1,fibreStrength=null,fibreVisibility=()=>0,tendonLoc=-1,shoulderPose=()=>({}),headBoneId=null,gazeState=()=>({yaw:0,pitch:0,revision:0}),eyeCenter=null,rotateGaze=null,lidState=()=>({visible:false,closure:0,revision:0}),swallowState=()=>({closure:0,epiglottis:0}),breathingEnabled=true,getBreath=null,requestBreath=null,boneVertices=null,respirationCommands=null}){
const mp39AtlasUpload=typeof location==='undefined'||new URLSearchParams(location.search).get('atlasPartialUpload')!=='0'?createAtlasUploadCache():null;
const mp35SkinCache=typeof location==='undefined'||new URLSearchParams(location.search).get('localSkin')!=='0'?createLocalSkinCache():null;

let groups=[],last=-1,lastField=-1,lastGaze=-1,lastLid=-1,orbitOnlyUpdates=0,contactStats=newContactStats(),volumeStats=newVolumeStats(),detailStats=newDetailStats(),tendonStats=newTendonStats(),motionStats=newMotionStats(),pairStats=newPairStats(),cuffStats=newCuffStats(),globeStats=newGlobeStats(),loading=false,loaded=false,count=0,triangles=0,source='';
const status=document.getElementById('musclePreviewStatus'),input=document.getElementById('musclePreviewFile'),report=t=>{if(status)status.textContent=t;};
// M36: use the thoracic organ phase when available; local fallback is standalone only.
const m38Surface=m38SurfaceCache(bones,boneVertices),m39Ids=new Set(bones.map((b,i)=>m39ThoraxBone(b)?i:-1).filter(i=>i>=0));let m38Quality=[],m39Quality=[],m39Loaded=0,m40Running=false,m40Last=null,m41Quality=[],m41Enabled=false;
let breath=0,lastBreath=-1,breathOnlyUpdates=0,breathUploads=0,breathVertices=0,fullUpdates=0,respirationStats={moved:0,maxShift:0},m35Quality=[],m35Suppressed=[];let finalStatus=null;
function syncBreath(value){if(!breathingEnabled||!Number.isFinite(value))return false;const b=finalClamp(value);breath=b;if(finalStatus){const percent=String(Math.round(b*100));if(finalStatus.slider.value!==percent)finalStatus.slider.value=percent;if(finalStatus.value.textContent!==percent+'%')finalStatus.value.textContent=percent+'%';}return true;}
function setBreath(value){if(!breathingEnabled||!Number.isFinite(value))return false;const b=finalClamp(value),shared=getBreath?.();if(Number.isFinite(shared)&&requestBreath){if(requestBreath(b)===false)return false;return syncBreath(getBreath());}const changed=b!==breath;syncBreath(b);if(changed)render();return true;}
if(input&&breathingEnabled){const panel=document.createElement('div');panel.style.cssText='display:grid;gap:6px;padding:8px 0;font-size:12px';panel.innerHTML='<strong>Мышцы · M38</strong><label for="muscleBreath">Диафрагма · вдох <output id="muscleBreathValue">0%</output></label><input id="muscleBreath" type="range" min="0" max="100" step="2" value="0" style="width:100%;margin:0"><button type="button" id="muscleBreathReset">Сброс дыхания</button><small>Общая фаза дыхания с органами и рёбрами; безопасная коррекция растяжения с сохранением прежних креплений.</small>';input.parentElement.append(panel);finalStatus={slider:panel.querySelector('#muscleBreath'),value:panel.querySelector('#muscleBreathValue')};finalStatus.slider.oninput=()=>setBreath(Number(finalStatus.slider.value)/100);panel.querySelector('#muscleBreathReset').onclick=()=>setBreath(0);}
window.anatomyMuscleBreath=setBreath;const initialBreath=getBreath?.();if(Number.isFinite(initialBreath))syncBreath(initialBreath);
const frames=new Map(),legBoneIds=new Set(bones.map((b,i)=>legContactBone(b)?i:-1).filter(i=>i>=0)),digitBoneIds=new Set(bones.map((b,i)=>digitContactBone(b)?i:-1).filter(i=>i>=0)),neckBoneIds=new Set(bones.map((b,i)=>neckContactBone(b)?i:-1).filter(i=>i>=0));
function frame(id){if(!frames.has(id))frames.set(id,[[0,0,0],[1,0,0],[0,1,0],[0,0,1]].map(p=>anchor(id,p)));return frames.get(id);}
function nearest(p){let best=Infinity,idx=0;for(let i=0;i<bones.length;i++){const lo=bones[i][2],hi=bones[i][3];let d=0;for(let k=0;k<3;k++){const x=p[k],q=Math.max(lo[k]-x,0,x-hi[k]);d+=q*q+.012*(x-(lo[k]+hi[k])/2)**2;}if(d<best){best=d;idx=i;}}return idx;}
function parse(data){
if(data?.format!=='anatomy-muscle-preview-v1'||data.quantization!==.1||!Array.isArray(data.meshes)||data.meshes.length>600)throw Error('Неверный формат');
const suppressed=[],canonical=data.meshes.find(r=>Array.isArray(r)&&r[0]==='FJ2542');
const seen=new Set(),out=new Map(Object.keys(labels).map(key=>[key,{key,meshes:[],nv:0,nf:0,remaining:0}]));for(const row of data.meshes){if(Array.isArray(row)&&out.has(row[2])&&Number.isInteger(row[5])&&row[5]>0)out.get(row[2]).remaining+=row[5];}
for(const row of data.meshes){if(!Array.isArray(row)||row.length!==7)throw Error('Неверная запись');const [id,name,key,vb,fb,nv,nf]=row,g=out.get(key);
if(!g||!/^FJ\d+M?$/.test(id)||seen.has(id)||typeof name!=='string'||!Number.isInteger(nv)||!Number.isInteger(nf)||nv<3||nf<1||nv>65000||nf>50000||g.nv+nv>65535||typeof vb!=='string'||typeof fb!=='string'||vb.length>nv*8+4||fb.length>nf*8+4)throw Error('Неверная геометрия '+id);
if(/^FJ(?:146[78]|151[23]|147[789]|1480)M?$/.test(id))throw Error('Дубликат '+id);seen.add(id);
g.remaining-=nv;const q=new Int16Array(AnatomyRenderer.decodeBase64(vb).buffer),f=new Uint16Array(AnatomyRenderer.decodeBase64(fb).buffer);if(q.length!==nv*3||f.length!==nf*3)throw Error('Размер '+id);let v=Float32Array.from(q,x=>x*.1),faces=f,detail=false;for(const ix of f)if(ix>=nv)throw Error('Индекс '+id);if(id==='FJ1449M'&&canonical&&typeof canonical[3]==='string'&&canonical[3].length<16004){const other=new Int16Array(AnatomyRenderer.decodeBase64(canonical[3]).buffer),match=m35Duplicate(v,Float32Array.from(other,x=>x*.1));if(match?.confirmed){suppressed.push({id,canonical:'FJ2542',...match});continue;}}if(fittedIds.has(Number(id.match(/^FJ(\d+)/)?.[1]))){const refined=refineSurface(v,f,Math.min(65000,65535-g.nv-g.remaining));if(refined){v=refined.v;faces=refined.f;detail=true;}}const n=new Float32Array(v.length),lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
for(let i=0;i<v.length;i++){let k=i%3;lo[k]=Math.min(lo[k],v[i]);hi[k]=Math.max(hi[k],v[i]);}
for(let i=0;i<faces.length;i+=3){const a=faces[i]*3,b=faces[i+1]*3,c=faces[i+2]*3;if(Math.max(a,b,c)>=v.length)throw Error('Индекс '+id);const x=v[b]-v[a],y=v[b+1]-v[a+1],z=v[b+2]-v[a+2],X=v[c]-v[a],Y=v[c+1]-v[a+1],Z=v[c+2]-v[a+2],N=[y*Z-z*Y,z*X-x*Z,x*Y-y*X];for(const k of [a,b,c])for(let j=0;j<3;j++)n[k+j]+=N[j];}
for(let i=0;i<n.length;i+=3){const l=Math.hypot(n[i],n[i+1],n[i+2])||1;for(let j=0;j<3;j++)n[i+j]/=l;}
const axis=[0,1,2].sort((a,b)=>(hi[b]-lo[b])-(hi[a]-lo[a]))[0],mid=lo.map((x,k)=>(x+hi[k])*.5),p=mid.slice(),r=mid.slice(),span=Math.max(1,hi[axis]-lo[axis]);p[axis]=lo[axis]+.16*span;r[axis]=hi[axis]-.16*span;
g.meshes.push({id,v,n,f:faces,orbit:orbitProfile(id,name,headBoneId,bones),throat:throatProfile(id,v,bones),axial:axialProfile(id,name,v,bones),finalFit:finalProfile(id,name,v,bones),axis,lo:lo[axis],span,b1:nearest(p),b2:nearest(r),fit:fittedWeights(id,name,v,bones),offset:g.nv,detail,sourceFaces:nf});g.nv+=v.length/3;g.nf+=faces.length/3;
}const result=[...out.values()].filter(g=>g.nv);result.m35Suppressed=suppressed;return result;}
function install(data,origin,corrections=null){const next=parse(data);if(!next.length)throw Error('Пустой пакет');if(corrections)m43AttachSnapshot(next,corrections);
for(const g of next){g.vertices=new Float32Array(g.nv*6);g.indices=new Uint16Array(g.nf*3);let off=0;for(const m of g.meshes){m.A=frame(m.orbit?m.orbit.bone:m.b1);m.B=m.orbit?m.A:frame(m.b2);if(m.throat)m.throat.frames=m.throat.ids.map(frame);if(m.axial)m.axial.frames=m.axial.ids.map(frame);if(m.finalFit){m.finalFit.frames=m.finalFit.ids.map(frame);m.m35Edges=m35Edges(m.v,m.f);m.m38=m38Attach(m,bones,m38Surface);if(m.finalFit.role==='diaphragm')m.m35Breath=m35Diaphragm(m.v,m.m35Edges);}if(m.fit){m.fit.frames=m.fit.ids.map(frame);m.tendon=tendonProfile(m);m.motion=motionSetup(m);}for(let i=0;i<m.f.length;i++)g.indices[off++]=m.f[i]+m.offset;}g.vb=gl.createBuffer();g.ib=gl.createBuffer();if(fibreLoc>=0){const coords=new Float32Array(g.nv*3);for(const m of g.meshes)if(m.fit||fittedIds.has(Number(m.id.match(/^FJ(\d+)/)?.[1]))){coords.set(fibreCoordinates(m),m.offset*3);m.fibre=true;}if(g.meshes.some(m=>m.fibre)){g.fibreBuffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,g.fibreBuffer);gl.bufferData(gl.ARRAY_BUFFER,coords,gl.STATIC_DRAW);}}if(tendonLoc>=0&&g.meshes.some(m=>m.tendon?.count)){const masks=new Float32Array(g.nv);for(const m of g.meshes)if(m.tendon)masks.set(m.tendon.mask,m.offset);g.tendonBuffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,g.tendonBuffer);gl.bufferData(gl.ARRAY_BUFFER,masks,gl.STATIC_DRAW);}gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,g.ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,g.indices,gl.STATIC_DRAW);}
mp39AtlasUpload?.clear();mp35SkinCache?.clear();for(const g of groups){gl.deleteBuffer(g.vb);gl.deleteBuffer(g.ib);if(g.fibreBuffer)gl.deleteBuffer(g.fibreBuffer);if(g.tendonBuffer)gl.deleteBuffer(g.tendonBuffer);}groups=next;m35Suppressed=next.m35Suppressed;m35Quality=[];m38Quality=[];m39Quality=[];m39Loaded=0;gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,baseIndex);gl.bindBuffer(gl.ARRAY_BUFFER,baseBuffer);bindOffset(0);count=groups.reduce((a,g)=>a+g.meshes.length,0);triangles=groups.reduce((a,g)=>a+g.nf,0);loaded=true;source=origin;last=-1;applyPose();onReady();report(count+' сеток · '+(origin==='chest-m43'?'Грудная клетка M43 · коррекция Sculpt':origin.startsWith('chest-')?'Грудная клетка M41 · резервная посадка':'Экспериментальный атлас')+' · скрыто дубликатов: '+m35Suppressed.length);render();}
function matrix(f){const o=f[0].now;return [o,...f.slice(1).map(a=>a.now.map((x,k)=>x-o[k]))];}
function updateOrbit(m,g,A,gaze,lid,globe){const center=eyeCenter?eyeCenter(m.orbit.side):null;if(center&&m.orbit.role==='levator-palpebrae')levatorTransform(m,A,g.vertices,center,lid.visible?lid.closure:0);else if(center&&rotateGaze)orbitGazeTransform(m,A,g.vertices,gaze,center,rotateGaze);else orbitTransform(m.v,m.n,A,g.vertices,m.offset);if(center)globeAudit(m,A,g.vertices,center,gaze,globe);}
function update(){const external=getBreath?.();if(Number.isFinite(external)&&external!==breath)syncBreath(external);
 const rev=revision(),fr=fieldRevision(),gaze=gazeState(),lid=lidState();
 if(rev===last&&fr===lastField){
  const orbitDirty=gaze.revision!==lastGaze||lid.revision!==lastLid,breathDirty=breath!==lastBreath;
  if(!orbitDirty&&!breathDirty)return;
  const globe=orbitDirty?newGlobeStats():null;
  if(breathDirty){respirationStats={moved:0,maxShift:0};breathOnlyUpdates++;}
  for(const g of groups){let bound=false,changed=false;for(const m of g.meshes){
   if(orbitDirty&&m.orbit)updateOrbit(m,g,matrix(m.A),gaze,lid,globe);
   else if(breathDirty&&m.m35Breath){
    respirationStats=finalTransform(m,m.finalFit.frames.map(matrix),g.vertices,breath);
    const audit=m35EdgeAudit(m,g.vertices),index=m35Quality.findIndex(x=>x.id===m.id);if(index>=0)m35Quality[index]=audit;else m35Quality.push(audit);
    breathUploads++;breathVertices+=m.v.length/3;
   }else continue;
   if(typeof AnatomyRenderer!=='undefined'&&typeof AnatomyRenderer.packedBounds==='function'){m.cameraBounds=AnatomyRenderer.packedBounds(g.vertices,6,m.offset,m.v.length/3);m.cameraChunks=null;}
   changed=true;if(!mp39AtlasUpload){if(!bound){gl.bindBuffer(gl.ARRAY_BUFFER,g.vb);bound=true;}const start=m.offset*6;gl.bufferSubData(gl.ARRAY_BUFFER,start*4,g.vertices.subarray(start,start+m.v.length*2));}
  }if(changed&&mp39AtlasUpload)mp39AtlasUpload.upload(gl,g);}
  if(orbitDirty){globeStats=globe;lastGaze=gaze.revision;lastLid=lid.revision;orbitOnlyUpdates++;}
  lastBreath=breath;return;
 }
 fullUpdates++;m38Quality=[];m39Quality=[];const available=contactFields(),thoraxFields=[...new Map(available.filter(f=>m39Ids.has(f.id)&&f.worldBounds&&f.contactAxes&&f.contactOrigin).map(f=>[f.id,f])).values()];m39Loaded=thoraxFields.length;m41Quality=[];if(m41Enabled&&m39Loaded===m39Ids.size){for(const g of groups)for(const m of g.meshes)if(m.m38&&!m.m43){if(!m.m41||m.m41Payload!==thoraxFields.map(f=>f.id).join(',')){m.m41=m41RestFit(m,thoraxFields,m39Ids.size);m.m41Payload=thoraxFields.map(f=>f.id).join(',');}const {vertices,...info}=m.m41;m41Quality.push({id:m.id,...info});}}else{for(const g of groups)for(const m of g.meshes)if(m.m41){delete m.m41;delete m.m41Payload;}}const fields=available.filter(f=>(shoulderBoneIds.has(f.id)||forearmBoneIds.has(f.id)||legBoneIds.has(f.id)||digitBoneIds.has(f.id)||neckBoneIds.has(f.id))&&f.worldBounds&&f.contactAxes);const stats=newContactStats(),vol=newVolumeStats(),detail=newDetailStats(),tend=newTendonStats(),motion=newMotionStats(),globe=newGlobeStats();respirationStats={moved:0,maxShift:0};m35Quality=[];stats.fields=fields.map(f=>f.id);const poses=new Map(),items=[];for(const g of groups)for(const m of g.meshes){const F=m.fit?.frames.map(matrix),state=mp30MotionCache?mp30MotionCache.get(m,F):motionState(m,F);poses.set(m,{F,state});trackMotion(m,state,motion);if(state)items.push({id:m.id,state});}const paired=coordinateOpponents(items),pairs=newPairStats();pairs.groups=paired.groups;pairs.eligible=paired.preferred.size;const coordinated=coordinateCuff(items,shoulderPose()),cuff=newCuffStats();cuff.groups=coordinated.groups;cuff.eligible=coordinated.preferred.size;for(const p of pairs.groups){if(p.mode==='a-short-b-long'||p.mode==='b-short-a-long')pairs.opposing++;else pairs[p.mode]++;}for(const g of groups){for(const m of g.meshes){const A=matrix(m.A),B=matrix(m.B),{F,state}=poses.get(m);if(m.orbit){updateOrbit(m,g,A,gaze,lid,globe);continue;}if(m.throat){throatTransform(m,m.throat.frames.map(matrix),g.vertices,swallowState());continue;}if(m.axial){axialTransform(m,m.axial.frames.map(matrix),g.vertices);continue;}if(m.finalFit){const result=finalTransform(m,m.finalFit.frames.map(matrix),g.vertices,breath);if(m.finalFit.role==='diaphragm')respirationStats=result;if(m.m38){m38Quality.push(m38Relax(m,g.vertices));m39Quality.push(m39Contact(m,g.vertices,thoraxFields,m39Ids.size));}m35Quality.push(m35EdgeAudit(m,g.vertices));continue;}if(mp35SkinCache)mp35SkinCache.update(m,g.vertices,A,B,F);else skinMuscleSurface(m,g.vertices,A,B,F);if(m.fit)smoothSurface(m,g.vertices,detail);if(m.fit)volumeCorrect(m,g.vertices,vol,state,motion,paired.preferred.get(m.id),pairs,coordinated.preferred.get(m.id),cuff);tendonAnchor(m,g.vertices,F,tend);correctContact(m,g.vertices,fields,stats,legBoneIds,digitBoneIds,neckBoneIds);tendonAnchor(m,g.vertices,F,tend,true);if(m.fit)volumeFinal(m,g.vertices,vol);if(m.detail&&m.topology)weldNormals(m,g.vertices);}if(typeof AnatomyRenderer!=='undefined'&&typeof AnatomyRenderer.packedBounds==='function')for(const m of g.meshes){m.cameraBounds=AnatomyRenderer.packedBounds(g.vertices,6,m.offset,m.v.length/3);m.cameraChunks=null;}if(mp39AtlasUpload)mp39AtlasUpload.upload(gl,g);else{gl.bindBuffer(gl.ARRAY_BUFFER,g.vb);gl.bufferData(gl.ARRAY_BUFFER,g.vertices,gl.DYNAMIC_DRAW);}}last=rev;lastField=fr;lastGaze=gaze.revision;lastLid=lid.revision;lastBreath=breath;contactStats=stats;volumeStats=vol;detailStats=detail;tendonStats=tend;motionStats=motion;pairStats=pairs;cuffStats=cuff;globeStats=globe;}

async function auditM40(onProgress=()=>{}){
 if(m40Running)throw Error('M40 уже запущен');
 if(!loaded||!respirationCommands)throw Error('Сначала загрузите экспериментальный атлас');
 const meshes=groups.flatMap(g=>g.meshes.filter(m=>m.m38));
 if(!meshes.length)throw Error('Нет зарегистрированных мышц грудной клетки');
 const fields=[...new Map(contactFields().filter(f=>m39Ids.has(f.id)&&f.d&&f.n&&f.o).map(f=>[f.id,f])).values()];
 const missing=[...m39Ids].filter(id=>!fields.some(f=>f.id===id));
 if(missing.length)throw Error('SDF не готовы: '+fields.length+'/'+m39Ids.size+'; отсутствуют '+missing.join(', '));
 m40Running=true;
 try{
  const result={method:'neutral-pose M37 motion / M38 relaxation / M39 SDF audit; vertex samples, not triangle collision or physiologic validation',source,fields:fields.length,expectedFields:m39Ids.size,meshCount:meshes.length,phases:[]};
  for(let i=0;i<=10;i++){onProgress(i,11);await new Promise(ok=>setTimeout(ok,0));const q=respirationCommands(i/10);result.phases.push(m40AuditPhase(meshes,fields,m39Ids.size,q));}
  result.checkedScenarios=result.meshCount*result.phases.length;
  result.vertexChecks=result.phases.reduce((n,p)=>n+p.checked,0);
  result.residualMax=Math.max(...result.phases.map(p=>p.excessAfter));
  result.rawResidualMax=Math.max(...result.phases.map(p=>p.rawAfter));
  result.complete=true;m40Last=result;onProgress(11,11);return result;
 }finally{m40Running=false;}
}

function m42Tint(m){const r=m.finalFit?.role||'';return r==='intercostal-external'?[.68,.30,.25]:r==='intercostal-internal'?[.60,.25,.22]:r==='intercostal-innermost'?[.55,.23,.21]:r==='transversus-thoracis'?[.66,.32,.27]:r.startsWith('levator-')?[.64,.29,.24]:[.48,.30,.28];}
function draw(selection){if(!loaded)return;const visible=groups.filter(g=>!selection.size||selection.has('preview:'+g.key));if(!visible.length)return;try{update();gl.uniform3f(tint,.48,.30,.28);for(const g of visible){gl.bindBuffer(gl.ARRAY_BUFFER,g.vb);bindOffset(0);if(fibreLoc>=0&&fibreStrength!==null){if(g.fibreBuffer){gl.bindBuffer(gl.ARRAY_BUFFER,g.fibreBuffer);gl.enableVertexAttribArray(fibreLoc);gl.vertexAttribPointer(fibreLoc,3,gl.FLOAT,false,0,0);gl.uniform1f(fibreStrength,.12*Math.max(0,Math.min(1,fibreVisibility())));}else{gl.disableVertexAttribArray(fibreLoc);gl.vertexAttrib3f(fibreLoc,0,0,0);gl.uniform1f(fibreStrength,0);}}if(tendonLoc>=0){if(g.tendonBuffer){gl.bindBuffer(gl.ARRAY_BUFFER,g.tendonBuffer);gl.enableVertexAttribArray(tendonLoc);gl.vertexAttribPointer(tendonLoc,1,gl.FLOAT,false,0,0);}else{gl.disableVertexAttribArray(tendonLoc);gl.vertexAttrib1f(tendonLoc,0);}}gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,g.ib);let first=0,count=0,start=0;const flush=()=>{if(count)gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_SHORT,start*2);count=0;};for(const m of g.meshes){const n=m.f.length,visible=typeof AnatomyRenderer==='undefined'||typeof AnatomyRenderer.cameraVisible!=='function'||AnatomyRenderer.cameraVisible(gl,m.cameraBounds,n/3);const ranges=visible?(typeof AnatomyRenderer!=='undefined'&&typeof AnatomyRenderer.cameraIndexedRanges==='function'?AnatomyRenderer.cameraIndexedRanges(gl,m.cameraBounds,first,n,()=>m.cameraChunks||(m.cameraChunks=AnatomyRenderer.indexedCameraChunks(g.vertices,g.indices,first,n))):[{first,count:n}]):[];if(g.key==='chest'){if(ranges.length){gl.uniform3f(tint,...m42Tint(m));for(const q of ranges)gl.drawElements(gl.TRIANGLES,q.count,gl.UNSIGNED_SHORT,q.first*2);}}else{for(const q of ranges){if(count&&start+count!==q.first)flush();if(!count)start=q.first;count+=q.count;}}first+=n;}flush();}}finally{if(tendonLoc>=0){gl.disableVertexAttribArray(tendonLoc);gl.vertexAttrib1f(tendonLoc,0);}if(fibreLoc>=0&&fibreStrength!==null){gl.uniform1f(fibreStrength,0);gl.disableVertexAttribArray(fibreLoc);gl.vertexAttrib3f(fibreLoc,0,0,0);}gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,baseIndex);gl.bindBuffer(gl.ARRAY_BUFFER,baseBuffer);bindOffset(0);}}
function db(){return new Promise((ok,no)=>{const req=indexedDB.open('anatomy-muscle-preview',1);req.onupgradeneeded=()=>req.result.createObjectStore('packs');req.onsuccess=()=>ok(req.result);req.onerror=()=>no(req.error);});}
async function cached(write){const d=await db();try{return await new Promise((ok,no)=>{const tx=d.transaction('packs',write?'readwrite':'readonly'),store=tx.objectStore('packs'),req=write?store.put(write,'v1'):store.get('v1');let value;req.onsuccess=()=>{value=req.result;};tx.oncomplete=()=>ok(value);tx.onerror=()=>no(tx.error);tx.onabort=()=>no(tx.error);});}finally{d.close();}}
async function loadDefault(allowRepository=false){
 if(loading||(loaded&&(!allowRepository||source==='repository')))return;
 loading=true;
 try{
  if(!allowRepository){
   try{const r=await fetch('./studio/m43-thorax-review.json');if(!r.ok)throw Error('M43 HTTP '+r.status);const snapshot=m43ChestSnapshot(await r.json());if(loaded)return;install(snapshot.data,'chest-m43',snapshot.corrections);return;}catch(e){console.warn('M43 fallback:',e);}
   const local=await cached().catch(()=>null);if(loaded)return;
   if(local){try{install(m41ChestPack(local),'chest-local');return;}catch(e){console.warn('M41 chest cache:',e);}}
  }
  const r=await fetch('./anatomy-muscles-preview.json');if(!r.ok)throw Error('HTTP '+r.status);
  const data=await r.json();
  if(allowRepository)install(data,'repository');else install(m41ChestPack(data),'chest-repository');
 }catch(e){report('Ошибка загрузки мышц: '+e.message);}finally{loading=false;}
}
if(input){const review=document.createElement('button');review.type='button';review.textContent='M38 · экспериментальный пакет (проверка)';review.onclick=()=>loadDefault(true);input.parentElement.append(review);const next=document.createElement('a');next.href='./muscle-atlas-m39.html';next.textContent='M39 · Новый атлас MyoSuite';next.style.cssText='display:block;color:inherit;padding:10px 0;text-decoration:underline';input.parentElement.append(next);const sculpt=document.createElement('a');sculpt.href='./studio/sculpt.html?workspace=thorax-m43';sculpt.textContent='M43 · Грудная клетка — открыть в Sculpt';sculpt.style.cssText='display:block;color:inherit;padding:10px 0;text-decoration:underline';input.parentElement.append(sculpt);const audit=document.createElement('button'),auditStatus=document.createElement('output');audit.type='button';audit.textContent='M40 · Проверка дыхания (11 фаз)';auditStatus.style.cssText='display:block;font-size:12px;white-space:pre-wrap';auditStatus.setAttribute('role','status');audit.onclick=async()=>{audit.disabled=true;try{const r=await auditM40((n,total)=>{auditStatus.textContent='M40 · '+n+'/'+total+' фаз';});auditStatus.textContent='M40: '+r.checkedScenarios+' сценариев; SDF '+r.fields+'/'+r.expectedFields+'; максимум остаточных вершин: '+r.rawResidualMax+' (с учётом исходного контакта).';}catch(e){auditStatus.textContent='M40: '+e.message;}finally{audit.disabled=false;}};input.parentElement.append(audit,auditStatus);const fit=document.createElement('button');fit.type='button';fit.textContent='M41 · Коррекция посадки (тест)';fit.setAttribute('aria-pressed','false');fit.onclick=()=>{m41Enabled=!m41Enabled;fit.setAttribute('aria-pressed',String(m41Enabled));last=-1;render();};input.parentElement.append(fit);}
if(input)input.addEventListener('change',async()=>{const file=input.files?.[0];if(!file)return;try{if(file.size>20*1024*1024)throw Error('Пакет слишком большой');const data=JSON.parse(await file.text());install(data,'local');await cached(data).catch(()=>{report(count+' сеток · повторный импорт после перезагрузки');});}catch(e){report('Ошибка: '+e.message);}finally{input.value='';}});
// MP45b: only recomputable CPU mirrors, never posed vertices or GPU geometry.
return {memoryCacheBytes(kind){const cache={skin:mp35SkinCache,atlas:mp39AtlasUpload,restTargets:mp21RestTargets}[kind];return cache?.stats().bytes||0;},clearMemoryCache(kind){const cache={skin:mp35SkinCache,atlas:mp39AtlasUpload,restTargets:mp21RestTargets}[kind];cache?.clear();},draw,loadDefault,setBreath,syncBreath,auditM40,setM41:value=>{m41Enabled=!!value;last=-1;render();return m41Enabled;},stats:()=>({loaded,count,triangles,source,atlasUpload:mp39AtlasUpload?.stats()||null,groups:groups.map(g=>({id:g.key,count:g.meshes.length,triangles:g.nf})),fitted:groups.reduce((n,g)=>n+g.meshes.filter(m=>m.fit).length,0),contact:{...contactStats,fields:contactStats.fields.slice()},volume:{...volumeStats,meanBefore:volumeStats.beforeSum/Math.max(1,volumeStats.measured),meanAfter:volumeStats.afterSum/Math.max(1,volumeStats.measured),meanFinal:volumeStats.finalSum/Math.max(1,volumeStats.finalMeasured),method:'covariance proxy, not enclosed volume'},detail:{...detailStats,refined:groups.reduce((n,g)=>n+g.meshes.filter(m=>m.detail).length,0),sourceTriangles:groups.reduce((n,g)=>n+g.meshes.reduce((a,m)=>a+m.sourceFaces,0),0)},fibres:{meshes:groups.reduce((n,g)=>n+g.meshes.filter(m=>m.fibre).length,0),strength:.12,pitchMm:5,method:'approximate rest-space direction; zoom fade'},tendons:{...tendonStats,prepared:groups.reduce((n,g)=>n+g.meshes.filter(m=>m.tendon?.count).length,0),method:'procedural end mask and bone-local endpoint blending; SDF takes priority'},motion:{...motionStats,localSkin:mp35SkinCache?.stats()||null,localCache:mp30MotionCache?.stats()||null,items:motionStats.items.map(x=>({...x})),method:'kinematic path-length proxy; not activation or force'},opponents:{...pairStats,groups:pairStats.groups.map(x=>({...x})),method:'function-specific, side-separated measured length opposition; no inferred neural drive'},cuff:{...cuffStats,groups:cuffStats.groups.map(g=>({...g,muscles:g.muscles.map(m=>({...m}))}))},forearm:{fitted:groups.reduce((n,g)=>n+g.meshes.filter(m=>m.fit?.region==='forearm').length,0),profiles:Object.keys(forearmProfiles).length,method:'bone candidates; finger and palm insertion proxies; original low LOD'},legs:{fitted:groups.reduce((n,g)=>n+g.meshes.filter(m=>m.fit?.region==='leg').length,0),profiles:Object.keys(legProfiles).length,contactBoneIds:[...legBoneIds],method:'bony attachment candidates; patellar and foot tendon routing not modelled'},digits:{hands:groups.reduce((n,g)=>n+g.meshes.filter(m=>m.fit?.region==='hand').length,0),feet:groups.reduce((n,g)=>n+g.meshes.filter(m=>m.fit?.region==='foot').length,0),profiles:Object.keys(digitProfiles).length,contactBoneIds:[...digitBoneIds],method:'bone candidates; grouped interossei and tendon insertion proxies; lumbricals and quadratus plantae deferred'},neck:{fitted:groups.reduce((n,g)=>n+g.meshes.filter(m=>m.fit?.region==='neck').length,0),profiles:Object.keys(neckProfiles).length,contactBoneIds:[...neckBoneIds],method:'bone candidates only; skin, eye, laryngeal and duplicate digastric structures deferred'},orbits:{registered:groups.reduce((n,g)=>n+g.meshes.filter(m=>m.orbit).length,0),left:groups.reduce((n,g)=>n+g.meshes.filter(m=>m.orbit?.side==='left').length,0),right:groups.reduce((n,g)=>n+g.meshes.filter(m=>m.orbit?.side==='right').length,0),gaze:gazeState(),lids:lidState(),orbitOnlyUpdates,contact:{...globeStats,items:globeStats.items.map(x=>({...x})),method:'rotated ellipsoid proxy; 0.5 mm threshold; diagnostic only'},method:'same skull frame; experimental globe-proximity gaze deformation'},throat:{registered:groups.reduce((n,g)=>n+g.meshes.filter(m=>m.throat).length,0),tongue:groups.reduce((n,g)=>n+g.meshes.filter(m=>m.throat?.region==='tongue').length,0),pharynx:groups.reduce((n,g)=>n+g.meshes.filter(m=>m.throat?.region==='pharynx').length,0),larynx:groups.reduce((n,g)=>n+g.meshes.filter(m=>m.throat?.region==='larynx').length,0),motion:swallowState(),method:'M28 staged tongue, palate and pharynx displacement proxy; no force, bolus, pressure or airway seal computation'},axial:{registered:groups.reduce((n,g)=>n+g.meshes.filter(m=>m.axial).length,0),profiles:Object.keys(axialProfiles).length,method:'up to four regional bone frames; grouped meshes; no separate fascicle or contact solver'},finalRegions:{registered:groups.reduce((n,g)=>n+g.meshes.filter(m=>m.finalFit).length,0),byRegion:Object.fromEntries(['chest','neck','pelvis','feet','hands'].map(r=>[r,groups.reduce((n,g)=>n+g.meshes.filter(m=>m.finalFit?.region===r).length,0)])),items:groups.flatMap(g=>g.meshes.filter(m=>m.finalFit).map(m=>({id:m.id,role:m.finalFit.role,region:m.finalFit.region,mode:m.finalFit.mode,frames:m.finalFit.ids.length}))),unresolved:groups.flatMap(g=>g.meshes.filter(m=>!m.finalFit&&finalProfiles[Number(m.id.match(/^FJ(\d+)M?$/)?.[1])]).map(m=>m.id)),duplicateCandidates:groups.flatMap(g=>g.meshes.filter(m=>m.finalFit?.role==='coccygeus-duplicate').map(m=>m.id)),method:'regional skeletal weights; tendon and larynx proxies, not routed tendons or collision correction'},respiration:{inspiration:breath,appliedPhase:lastBreath,sharedPhase:getBreath?.()??null,shared:Number.isFinite(getBreath?.()),...respirationStats,breathOnlyUpdates,breathUploads,breathVertices,fullUpdates,method:'M36 shared thoracic phase, partial diaphragm buffer update; no rib motion or pressure computation'},m35:{suppressed:m35Suppressed.map(x=>({...x})),edges:m35Quality.map(x=>({...x})),method:'unique edges >=0.5 mm; pose diagnostics, not collision or volume validation'},m38:{registered:groups.reduce((n,g)=>n+g.meshes.filter(m=>m.m38).length,0),items:m38Quality.map(x=>({...x})),method:'M37 weights preserved after offline regression; sampled bone proximity used only for pinning during bounded relaxation; candidate weights stored for research, not applied; open/nonmanifold source, not volume or collision validation'},m39:{expectedFields:m39Ids.size,loadedFields:m39Loaded,complete:m39Loaded===m39Ids.size,items:m39Quality.map(x=>({...x})),method:'legacy rib-muscle SDF vertex audit; 1.5 mm correction cap; pinned attachments; strain, raw overlap and triangle guard; incomplete field coverage is not collision-free'},m40:{running:m40Running,last:m40Last?{meshCount:m40Last.meshCount,fields:m40Last.fields,checkedScenarios:m40Last.checkedScenarios,vertexChecks:m40Last.vertexChecks,residualMax:m40Last.residualMax,rawResidualMax:m40Last.rawResidualMax}:null},m41:{enabled:m41Enabled,items:m41Quality,accepted:m41Quality.filter(x=>x.accepted).length,method:'experimental rest-space SDF fitting; max 3 mm; original atlas retained'},m43:{applied:groups.reduce((n,g)=>n+g.meshes.filter(m=>m.m43).length,0),source:source==='chest-m43'?'verified Sculpt snapshot':'fallback or full atlas',maxShift:Math.max(0,...groups.flatMap(g=>g.meshes.map(m=>m.m43?.shift||0)))},registration:'M43 reviewed rest-space snapshot; dynamic validation pending'})};}
return {create,labels,fittedWeights,correctContact,newContactStats,shapeProxy,volumeCorrect,newVolumeStats,volumeFinal,refineSurface,surfaceTopology,smoothSurface,newDetailStats,fibreCoordinates,tendonProfile,tendonAnchor,newTendonStats,motionSetup,motionState,newMotionStats,trackMotion,coordinateOpponents,newPairStats,coordinateCuff,newCuffStats,forearmFit,forearmProfiles,legFit,legProfiles,legContactBone,digitFit,digitProfiles,digitContactBone,neckProfiles,neckFit,neckContactBone,orbitProfiles,orbitProfile,orbitTransform,orbitInfluence,orbitGazeTransform,globeAudit,newGlobeStats,levatorTransform,throatProfiles,throatProfile,throatTransform,larynxMusclePoint,oralMusclePoint,axialProfiles,axialProfile,axialTransform,finalProfiles,finalProfile,finalTransform,respiratoryPoint,m35Edges,m35Diaphragm,m35Duplicate,m35EdgeAudit,m38SurfaceCache,m38Attach,m38Relax,m38Metrics,m38TriangleGuard,m39ThoraxBone,m39Contact,m40Frame,m40Field,m40AuditPhase,m41RestFit,m41ChestPack,m43ChestSnapshot,m43AttachSnapshot};
})());