"""Reproduce the carina reference diagnostic without guessing cartilage boundaries."""
import json,pathlib,sys
import numpy as np
import trimesh
from scipy.spatial import cKDTree
root=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else 'c19-tracheal-candidates')
rings=pathlib.Path(sys.argv[2] if len(sys.argv)>2 else 'c19-combined-airways')
refs={n:trimesh.load(root/'reference'/f'{i}.obj',force='mesh') for n,i in [('trachea','FJ2541'),('left','FJ2450'),('right','FJ2539')]}
parts={n:trimesh.load(rings/(n+'.obj'),force='mesh') for n in ['tracheal-ring-19','bronchial-left-01','bronchial-right-01']}
report={'reference':{n:{'watertight':bool(m.is_watertight),'components':len(m.split(only_watertight=False)),'bounds':m.bounds.tolist()} for n,m in refs.items()},'terminalRingSampleDistances':{},'sections':[],'limitations':'reference organ surfaces are not segmented cartilage or verified lumen surfaces; sampled nearest vertex distances are not exact surface clearance'}
for side in ('left','right'):
 d,_=cKDTree(parts[f'bronchial-{side}-01'].vertices).query(parts['tracheal-ring-19'].vertices)
 report['terminalRingSampleDistances'][side]=float(min(d))
for z in [1297,1293,1289,1287,1285,1281]:
 row={'z':z,'reference':{},'cartilage':{}}
 for key,models in [('reference',refs),('cartilage',parts)]:
  for name,m in models.items():
   section=m.section(plane_origin=[0,0,z],plane_normal=[0,0,1]);curves=[]
   if section is not None:
    for p in section.discrete:
     if np.min(np.linalg.norm(p[:,:2]-[0,-84],axis=1))<=28:curves.append(p[:,:2].tolist())
   row[key][name]=curves
 report['sections'].append(row)
pathlib.Path('C19-CARINA-SECTIONS.json').write_text(json.dumps(report,indent=2))
print('C19_CARINA_REFERENCE '+json.dumps({k:v for k,v in report.items() if k!='sections'}))
