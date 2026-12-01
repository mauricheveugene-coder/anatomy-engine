import pathlib,json,itertools
import numpy as np
import trimesh
import manifold3d as md
root=pathlib.Path('anatomical-review');root.mkdir(exist_ok=True)
a=pathlib.Path('larynx/airway-c19-staged')
if not a.exists():a=pathlib.Path('larynx')
b=pathlib.Path('rings/c19-combined-airways')
if not b.exists():b=pathlib.Path('rings')
audit=json.loads((a/'geometry-audit.json').read_text())
models=[]
for row in audit['meshes']:
 models.append((row['anatomicalRole'],trimesh.load(a/(row['sourceId']+'.obj'),force='mesh',process=True),'larynx'))
for path in sorted(b.glob('*.obj')):
 models.append((path.stem,trimesh.load(path,force='mesh',process=True),'airway'))
assert len(models)==35,len(models)
solids={};details=[]
for name,m,group in models:
 assert m.is_watertight and m.is_winding_consistent and m.volume>0
 s=md.Manifold(md.Mesh(vert_properties=np.asarray(m.vertices-[0,-100,1350],dtype=np.float32),tri_verts=np.asarray(m.faces,dtype=np.uint32)))
 assert s.status()==md.Error.NoError,(name,str(s.status()))
 solids[name]=s
 details.append({'name':name,'group':group,'boundsMm':m.bounds.tolist(),'extentsMm':m.extents.tolist(),'euler':int(m.euler_number),'components':len(m.split(only_watertight=False)),'volumeMm3':float(m.volume)})
pairs=[]
for (an,x,g),(bn,y,h) in itertools.combinations(models,2):
 if g==h:continue
 if np.any(np.minimum(x.bounds[1],y.bounds[1])<np.maximum(x.bounds[0],y.bounds[0])):continue
 q=solids[an]^solids[bn];assert q.status()==md.Error.NoError
 pairs.append({'a':an,'b':bn,'overlapMm3':0. if q.is_empty() else float(q.volume())})
result={'status':'diagnostic only; no geometry changed or anatomical acceptance','meshes':details,'crossGroupPairs':pairs,'positiveCrossGroupOverlaps':[r for r in pairs if r['overlapMm3']>0.01]}
(root/'report.json').write_text(json.dumps(result,indent=2))
print('C19_CROSS_GROUP_AUDIT '+json.dumps({'count':len(models),'pairs':pairs,'epiglottis':next(r for r in details if r['name']=='epiglottis')}))
