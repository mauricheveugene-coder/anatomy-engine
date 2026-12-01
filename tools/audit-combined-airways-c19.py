import json,pathlib,itertools
import numpy as np
import trimesh
import manifold3d as md
root=pathlib.Path('c19-combined-airways');root.mkdir(exist_ok=True)
models=[]
for d,name in [('c19-tracheal-candidates','tracheal-rings.json'),('c19-bronchial-candidates','bronchial-rings.json')]:
 for m in json.loads((pathlib.Path(d)/name).read_text())['meshes']:
  t=trimesh.Trimesh(vertices=np.array(m['v']).reshape(-1,3),faces=np.array(m['tri']).reshape(-1,3),process=False)
  assert t.is_watertight and t.is_winding_consistent and t.volume>0
  solid=md.Manifold(md.Mesh(vert_properties=np.asarray(t.vertices-[0,-90,1300],dtype=np.float32),tri_verts=np.asarray(t.faces,dtype=np.uint32)))
  assert solid.status()==md.Error.NoError
  models.append((m,t,solid))
  t.export(root/(m['id']+'.obj'))
rows=[]
for (a,x,ma),(b,y,mb) in itertools.combinations(models,2):
 if np.any(np.minimum(x.bounds[1],y.bounds[1])<np.maximum(x.bounds[0],y.bounds[0])):continue
 q=ma^mb
 assert q.status()==md.Error.NoError
 v=0 if q.is_empty() else float(q.volume())
 rows.append({'a':a['id'],'b':b['id'],'overlapMm3':v})
(root/'pair-audit.json').write_text(json.dumps(rows,indent=2))
(root/'tracheal-rings.json').write_text(json.dumps({'experimental':True,'meshes':[m for m,_,_ in models]},separators=(',',':')))
print('C19_COMBINED_PAIRS '+json.dumps({'meshCount':len(models),'pairs':rows}))
assert all(r['overlapMm3']<=0.01 for r in rows),'overlapping cartilage candidates'
