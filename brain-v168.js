// V168. Outer brain surfaces fitted to the native cranial cavity, in millimetres.
// Each vertex follows the rigid skull frame. The frontal bone supplies motion only.
const AnatomyBrainV168=(typeof AnatomyVesselsV166!=='undefined'?AnatomyVesselsV166:
 typeof module!=='undefined'?require('./vessels-v166.js'):null)?.makeLayer?.(
 {"ids":["brain-right","brain-left","cerebellum","brainstem"],"hidden":[],"namedCount":4,"parts":[{"n":60000,"bones":[46],"ranges":[[0,-1,359988]]},{"n":60000,"bones":[46],"ranges":[[1,-1,359988]]},{"n":38994,"bones":[46],"ranges":[[2,-1,233952]]},{"n":13001,"bones":[46],"ranges":[[3,-1,77994]]}],"size":5847736,"chunk":524288,"vertices":171995,"crc":[4080747681,448534491,623342372,4186741993,2844098024,769208001,3664559869,3355277105,1947191649,4187668309,3224830422,593611090]},
 {key:'brain',prefix:'brain-v168-',version:'V168',material:'brain',fetchKey:'brainFetch'}
);
if(typeof module!=='undefined')module.exports=AnatomyBrainV168;
