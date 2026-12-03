(()=>{
// Anatomy modular platform V1. Original coordination layer; no external dependencies.
'use strict';
const catalog=[
 [
  "skeleton",
  "Skeleton Engine",
  "embedded",
  [],
  [
   "engine.js",
   "anatomy-shared-engines.js",
   "joint-math.js",
   "ik.js",
   "skeleton-compare-v18.js"
  ]
 ],
 [
  "collision",
  "Collision Engine",
  "partial",
  [
   "skeleton"
  ],
  [
   "anatomy-shared-engines.js",
   "colliders.js",
   "sdf-regions.js",
   "anatomy-tissue-audit.js"
  ]
 ],
 [
  "muscle",
  "Muscle Engine",
  "partial",
  [
   "skeleton",
   "collision"
  ],
  [
   "muscle-core.js",
   "muscle-tendon-audit.js",
   "muscle-math.js",
   "muscle-preview.js",
   "muscle-groups.js",
   "jaw-muscles.js",
   "face-muscles.js",
   "xpbd-tissue.js"
  ]
 ],
 [
  "ligament",
  "Ligament Engine",
  "partial",
  [
   "skeleton",
   "collision"
  ],
  [
   "ligament-engine.js",
   "ligament-dynamics.js",
   "ligament-study-v1.js",
   "ligament-scale-audit.js"
  ]
 ],
 [
  "tendon",
  "Tendon Engine",
  "partial",
  [
   "skeleton",
   "muscle",
   "collision"
  ],
  [
   "tendon-core.js",
   "tendon-worker.js"
  ]
 ],
 [
  "cartilage",
  "Cartilage Engine",
  "partial",
  [
   "skeleton",
   "collision"
  ],
  [
   "cartilage-engine.js",
   "cartilage-core.js",
   "articular-engine.js",
   "articular-contact.js",
   "disc-engine.js",
   "c16-disc-engine.js",
   "meniscus-engine.js",
   "labrum-engine.js",
   "pubic-disc-engine.js",
   "nasal-engine.js"
  ]
 ],
 [
  "organ",
  "Organ Engine",
  "partial",
  [
   "skeleton",
   "collision"
  ],
  [
   "organ-engine.js",
   "soft-tissue-engine.js",
   "abdominal-v45.js",
   "abdominal-v50.js",
   "thoracic-v60.js",
   "thoracic-v70.js",
   "digestive-v70.js",
   "bowel-atlas-v145.js"
  ]
 ],
 [
  "nerve",
  "Nerve Engine",
  "partial",
  [
   "skeleton"
  ],
  [
   "anatomy-route-core.js",
   "nervous-v100.js"
  ]
 ],
 [
  "vascular",
  "Vascular Engine",
  "partial",
  [
   "skeleton"
  ],
  [
   "anatomy-route-core.js",
   "vascular-v80.js",
   "vascular-v90.js"
  ]
 ],
 [
  "skin",
  "Skin Engine",
  "partial",
  [
   "skeleton",
   "muscle"
  ],
  [
   "skin-core.js",
   "face-muscles.js"
  ]
 ],
 [
  "fat",
  "Fat Engine",
  "partial",
  [
   "skeleton",
   "muscle",
   "skin",
   "collision"
  ],
  ["fat-core.js","xpbd-tissue.js"]
 ],
 [
  "dental",
  "Dental Engine",
  "partial",
  [
   "skeleton"
  ],
  [
   "dental-core.js",
   "dental-engine.js",
   "jaw-kinematics.js"
  ]
 ],
 [
  "lymphatic",
  "Lymphatic Engine",
  "partial",
  [
   "skeleton"
  ],
  [
   "anatomy-route-core.js",
   "lymphatic-v110.js"
  ]
 ],
 [
  "render",
  "Render Engine",
  "partial",
  [],
  [
   "renderer.js",
   "anatomy-mobile-scheduler.js",
   "anatomy-module-host.js"
  ]
 ]
];
function createRuntime(catalog,clock=()=>performance.now()){
 const modules=new Map(),stats=new Map(),services=new Map();let profiling=false;
 for(const [id,name,status,dependencies,files] of catalog){if(modules.has(id))throw Error('Duplicate module: '+id);modules.set(id,{id,name,status,dependencies:[...dependencies],files:[...files]});}
 const ordered=[],visited=new Set(),visiting=new Set();
 function visit(id){if(visited.has(id))return;if(visiting.has(id))throw Error('Module dependency cycle: '+id);const m=modules.get(id);if(!m)throw Error('Unknown dependency: '+id);visiting.add(id);m.dependencies.forEach(visit);visiting.delete(id);visited.add(id);ordered.push(id);}
 modules.forEach((_,id)=>visit(id));
 function run(id,task){if(!modules.has(id))throw Error('Unknown module: '+id);if(!profiling)return task();const start=clock();let s=stats.get(id);if(!s){s={calls:0,errors:0,totalMs:0,maxMs:0,lastMs:0};stats.set(id,s);}try{return task();}catch(e){s.errors++;throw e;}finally{const ms=Math.max(0,clock()-start);s.calls++;s.totalMs+=ms;s.lastMs=ms;s.maxMs=Math.max(s.maxMs,ms);}}
 return Object.freeze({run,configure({profile=false}={}){profiling=!!profile;},reset(){stats.clear();},provide(name,getter){if(services.has(name)||typeof getter!=='function')throw Error('Invalid shared service: '+name);services.set(name,getter);},read(name){if(!services.has(name))throw Error('Unknown shared service: '+name);return services.get(name)();},snapshot(){return {profiling,order:ordered.slice(),services:[...services.keys()],modules:ordered.map(id=>{const m=modules.get(id),s=stats.get(id);return {...m,dependencies:m.dependencies.slice(),files:m.files.slice(),observed:!!s,metrics:s?{...s,meanMs:s.totalMs/s.calls}:null};})};}});
}
const api=Object.freeze({create:clock=>createRuntime(catalog,clock),createRuntime});
if(typeof window!=='undefined')window.AnatomyModuleHost=api;
if(typeof module!=='undefined')module.exports=api;

})();
