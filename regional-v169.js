// Original V169 educational exterior surfaces in native skeleton millimetres.
// Each named structure has independent sealed branches or nodes. Intersections
// at junctions are intentional. The limbs use local frames, the torso uses V165.
// Blocks are loaded by the individual layers, never at boot.
const AnatomyRegionalV169=(function(V){
 const faceItems=[
  {"id":"right-external-carotid","name":"Правая наружная сонная артерия","type":"artery"},
  {"id":"right-facial-artery","name":"Правая лицевая артерия","type":"artery"},
  {"id":"right-superficial-temporal","name":"Правая поверхностная височная артерия","type":"artery"},
  {"id":"right-internal-jugular","name":"Правая внутренняя яремная вена","type":"vein"},
  {"id":"right-facial-vein","name":"Лицевая вена справа","type":"vein"},
  {"id":"right-superficial-temporal-vein","name":"Поверхностная височная и занижнечелюстная вены справа","type":"vein"},
  {"id":"left-external-carotid","name":"Левая наружная сонная артерия","type":"artery"},
  {"id":"left-facial-artery","name":"Левая лицевая артерия","type":"artery"},
  {"id":"left-superficial-temporal","name":"Левая поверхностная височная артерия","type":"artery"},
  {"id":"left-internal-jugular","name":"Левая внутренняя яремная вена","type":"vein"},
  {"id":"left-facial-vein","name":"Лицевая вена слева","type":"vein"},
  {"id":"left-superficial-temporal-vein","name":"Поверхностная височная и занижнечелюстная вены слева","type":"vein"}
 ];
 const face=V.makeLayer({
  ids:faceItems.map(p=>p.id),"hidden":[],"namedCount":12,"size":1203624,"chunk":524288,"vertices":35436,"crc":[3105962075,4049619373,2132982607],
  parts:[
   {"n":32604,"bones":[11,24,46,102],"ranges":[[0,-1,4368],[1,-1,19908],[2,-1,30408],[4,-1,21840],[5,-1,21000],[6,-1,4368],[7,-1,19908],[8,-1,30408],[10,-1,21840],[11,-1,21000]]},
   {"n":2832,"bones":[17,11,24,46],"ranges":[[3,-1,8484],[9,-1,8484]]}
  ]
 },{key:'face',prefix:'face-v169-',version:'V169',material:'vessel',fetchKey:'faceFetch'});
 const lymphItems=[
  {"id":"cisterna","name":"Цистерна грудного протока","kind":"cisterna"},
  {"id":"thoracic-duct","name":"Грудной проток","kind":"duct"},
  {"id":"mesenteric","name":"Брыжеечные лимфоузлы","kind":"node"},
  {"id":"celiac","name":"Чревные лимфоузлы","kind":"node"},
  {"id":"intestinal-trunk","name":"Кишечный лимфатический ствол","kind":"duct"},
  {"id":"right-lymphatic-duct","name":"Правый лимфатический проток","kind":"duct"},
  {"id":"right-bronchial","name":"Трахеобронхиальные узлы справа","kind":"node"},
  {"id":"right-mediastinal","name":"Средостенные узлы справа","kind":"node"},
  {"id":"right-bronchomediastinal","name":"Правый бронхосредостенный ствол","kind":"duct"},
  {"id":"right-inguinal-superficial","name":"Поверхностные паховые узлы справа","kind":"node"},
  {"id":"right-inguinal-deep","name":"Глубокие паховые узлы справа","kind":"node"},
  {"id":"right-iliac","name":"Подвздошные узлы справа","kind":"node"},
  {"id":"right-lumbar","name":"Поясничные узлы справа","kind":"node"},
  {"id":"right-inguinal","name":"Правый паховый коллектор","kind":"duct"},
  {"id":"right-lumbar-trunk","name":"Правый поясничный ствол","kind":"duct"},
  {"id":"right-abdominal-collectors","name":"Поверхностные сосуды брюшной стенки справа","kind":"duct"},
  {"id":"right-cervical-upper","name":"Верхние глубокие шейные узлы справа","kind":"node"},
  {"id":"right-cervical-lower","name":"Нижние глубокие шейные узлы справа","kind":"node"},
  {"id":"right-supraclavicular","name":"Надключичные узлы справа","kind":"node"},
  {"id":"right-cervical","name":"Правый шейный коллектор","kind":"duct"},
  {"id":"right-jugular-trunk","name":"Правый яремный ствол","kind":"duct"},
  {"id":"right-submandibular","name":"Поднижнечелюстные узлы справа","kind":"node"},
  {"id":"right-submental","name":"Подподбородочные узлы справа","kind":"node"},
  {"id":"right-parotid","name":"Околоушные узлы справа","kind":"node"},
  {"id":"right-mastoid","name":"Сосцевидные узлы справа","kind":"node"},
  {"id":"right-occipital","name":"Затылочные узлы справа","kind":"node"},
  {"id":"right-facial-lymph","name":"Лимфатические сосуды лица справа","kind":"duct"},
  {"id":"right-scalp-lymph","name":"Лимфатические сосуды волосистой части головы справа","kind":"duct"},
  {"id":"right-axillary-apical","name":"Верхушечные подмышечные узлы справа","kind":"node"},
  {"id":"right-axillary-central","name":"Центральные подмышечные узлы справа","kind":"node"},
  {"id":"right-axillary-lateral","name":"Латеральные подмышечные узлы справа","kind":"node"},
  {"id":"right-pectoral","name":"Грудные подмышечные узлы справа","kind":"node"},
  {"id":"right-axillary","name":"Правый подмышечный коллектор","kind":"duct"},
  {"id":"right-subclavian-trunk","name":"Правый подключичный ствол","kind":"duct"},
  {"id":"right-pectoral-lymph","name":"Сосуды грудной стенки справа","kind":"duct"},
  {"id":"right-cubital","name":"Локтевой узлы справа","kind":"node"},
  {"id":"right-hand-lymph","name":"Сосуды кисти и пальцев справа","kind":"duct"},
  {"id":"right-forearm-lymph","name":"Правый коллектор предплечья","kind":"duct"},
  {"id":"right-arm-lymph","name":"Правый коллектор плеча","kind":"duct"},
  {"id":"right-popliteal","name":"Подколенные узлы справа","kind":"node"},
  {"id":"right-foot-lymph","name":"Сосуды стопы и пальцев справа","kind":"duct"},
  {"id":"right-leg-deep","name":"Правый коллектор голени","kind":"duct"},
  {"id":"right-thigh-deep","name":"Правый коллектор бедра","kind":"duct"},
  {"id":"right-leg-superficial","name":"Поверхностные сосуды нижней конечности справа","kind":"duct"},
  {"id":"left-bronchial","name":"Трахеобронхиальные узлы слева","kind":"node"},
  {"id":"left-mediastinal","name":"Средостенные узлы слева","kind":"node"},
  {"id":"left-bronchomediastinal","name":"Левый бронхосредостенный ствол","kind":"duct"},
  {"id":"left-inguinal-superficial","name":"Поверхностные паховые узлы слева","kind":"node"},
  {"id":"left-inguinal-deep","name":"Глубокие паховые узлы слева","kind":"node"},
  {"id":"left-iliac","name":"Подвздошные узлы слева","kind":"node"},
  {"id":"left-lumbar","name":"Поясничные узлы слева","kind":"node"},
  {"id":"left-inguinal","name":"Левый паховый коллектор","kind":"duct"},
  {"id":"left-lumbar-trunk","name":"Левый поясничный ствол","kind":"duct"},
  {"id":"left-abdominal-collectors","name":"Поверхностные сосуды брюшной стенки слева","kind":"duct"},
  {"id":"left-cervical-upper","name":"Верхние глубокие шейные узлы слева","kind":"node"},
  {"id":"left-cervical-lower","name":"Нижние глубокие шейные узлы слева","kind":"node"},
  {"id":"left-supraclavicular","name":"Надключичные узлы слева","kind":"node"},
  {"id":"left-cervical","name":"Левый шейный коллектор","kind":"duct"},
  {"id":"left-jugular-trunk","name":"Левый яремный ствол","kind":"duct"},
  {"id":"left-submandibular","name":"Поднижнечелюстные узлы слева","kind":"node"},
  {"id":"left-submental","name":"Подподбородочные узлы слева","kind":"node"},
  {"id":"left-parotid","name":"Околоушные узлы слева","kind":"node"},
  {"id":"left-mastoid","name":"Сосцевидные узлы слева","kind":"node"},
  {"id":"left-occipital","name":"Затылочные узлы слева","kind":"node"},
  {"id":"left-facial-lymph","name":"Лимфатические сосуды лица слева","kind":"duct"},
  {"id":"left-scalp-lymph","name":"Лимфатические сосуды волосистой части головы слева","kind":"duct"},
  {"id":"left-axillary-apical","name":"Верхушечные подмышечные узлы слева","kind":"node"},
  {"id":"left-axillary-central","name":"Центральные подмышечные узлы слева","kind":"node"},
  {"id":"left-axillary-lateral","name":"Латеральные подмышечные узлы слева","kind":"node"},
  {"id":"left-pectoral","name":"Грудные подмышечные узлы слева","kind":"node"},
  {"id":"left-axillary","name":"Левый подмышечный коллектор","kind":"duct"},
  {"id":"left-subclavian-trunk","name":"Левый подключичный ствол","kind":"duct"},
  {"id":"left-pectoral-lymph","name":"Сосуды грудной стенки слева","kind":"duct"},
  {"id":"left-cubital","name":"Локтевой узлы слева","kind":"node"},
  {"id":"left-hand-lymph","name":"Сосуды кисти и пальцев слева","kind":"duct"},
  {"id":"left-forearm-lymph","name":"Левый коллектор предплечья","kind":"duct"},
  {"id":"left-arm-lymph","name":"Левый коллектор плеча","kind":"duct"},
  {"id":"left-popliteal","name":"Подколенные узлы слева","kind":"node"},
  {"id":"left-foot-lymph","name":"Сосуды стопы и пальцев слева","kind":"duct"},
  {"id":"left-leg-deep","name":"Левый коллектор голени","kind":"duct"},
  {"id":"left-thigh-deep","name":"Левый коллектор бедра","kind":"duct"},
  {"id":"left-leg-superficial","name":"Поверхностные сосуды нижней конечности слева","kind":"duct"}
 ];
 const lymph=V.makeLayer({
  ids:lymphItems.map(p=>p.id),"hidden":[],"namedCount":82,"size":3659168,"chunk":524288,"vertices":107816,"crc":[2033137215,2797539566,3666224267,1864071949,3614481254,4123209692,1047062072],
  parts:[
   {"n":35040,"bones":[],"ranges":[[0,-1,1800],[1,-1,6384],[2,-1,12600],[3,-1,5400],[4,-1,16416],[5,-1,840],[6,-1,7200],[7,-1,7200],[8,-1,8352],[9,-1,14400],[10,-1,5400],[11,-1,9000],[12,-1,10800],[13,-1,7056],[14,-1,3240],[15,-1,10080],[44,-1,7200],[45,-1,7200],[46,-1,8424],[47,-1,14400],[48,-1,5400],[49,-1,9000],[50,-1,10800],[51,-1,7056],[52,-1,3240],[53,-1,10080]]},
   {"n":24164,"bones":[11,24,46,102],"ranges":[[16,-1,5400],[17,-1,7200],[18,-1,5400],[19,-1,2448],[20,-1,2016],[21,-1,5400],[22,-1,1800],[23,-1,5400],[24,-1,2856],[25,-1,2856],[26,-1,16488],[27,-1,14832],[54,-1,5400],[55,-1,7200],[56,-1,5400],[57,-1,2448],[58,-1,1944],[59,-1,5400],[60,-1,1800],[61,-1,5400],[62,-1,2856],[63,-1,2856],[64,-1,16488],[65,-1,14832]]},
   {"n":14502,"bones":[167,172,154,166],"ranges":[[28,-1,5400],[29,-1,5400],[30,-1,5400],[31,-1,5400],[32,-1,6408],[33,-1,2520],[34,-1,10512],[35,-1,5400],[36,-1,14256],[37,-1,13176],[38,-1,12744]]},
   {"n":9798,"bones":[169,189,187],"ranges":[[39,-1,7200],[40,-1,11952],[41,-1,11952],[42,-1,6624],[43,-1,20880]]},
   {"n":14514,"bones":[60,77,90,72],"ranges":[[66,-1,5400],[67,-1,5400],[68,-1,5400],[69,-1,5400],[70,-1,6408],[71,-1,2592],[72,-1,10512],[73,-1,5400],[74,-1,14256],[75,-1,13176],[76,-1,12744]]},
   {"n":9798,"bones":[74,95,93],"ranges":[[77,-1,7200],[78,-1,11952],[79,-1,11952],[80,-1,6624],[81,-1,20880]]}
  ]
 },{key:'lymph',prefix:'lymph-v169-',version:'V169',material:'lymph',fetchKey:'lymphFetch'});
 const replaced=new Set(faceItems.map(p=>p.id));
 const extra=faceItems.filter(p=>!V.spec.ids.includes(p.id));
 return {face,lymph,faceItems,lymphItems,replaced,extra};
})(typeof AnatomyVesselsV166!=='undefined'?AnatomyVesselsV166:require('./vessels-v166.js'));
if(typeof module!=='undefined')module.exports=AnatomyRegionalV169;
