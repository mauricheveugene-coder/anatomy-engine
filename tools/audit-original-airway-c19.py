import pathlib,json,itertools
import numpy as np
import trimesh
import manifold3d as md
p=pathlib.Path('C19_original')
data=json.loads((p/'airway-original.json').read_text());report=json.loads((p/'report.json').read_text())
assert report['importedGeometry'] is False
assert len(data['meshes'])==54
models=[]
for row in data['meshes']:
 m=trimesh.Trimesh(vertices=np.array(row['v']).reshape(-1,3),faces=np.array(row['tri']).reshape(-1,3),process=False)
 assert m.is_watertight and m.is_winding_consistent and m.volume>0 and m.euler_number==2
 s=md.Manifold(md.Mesh(vert_properties=np.asarray(m.vertices,dtype=np.float32),tri_verts=np.asarray(m.faces,dtype=np.uint32)))
 assert s.status()==md.Error.NoError,(row['id'],str(s.status()))
 models.append((row,m,s))
pairs=[]
for (a,x,ma),(b,y,mb) in itertools.combinations(models,2):
 if np.any(np.minimum(x.bounds[1],y.bounds[1])<np.maximum(x.bounds[0],y.bounds[0])):continue
 q=ma^mb
 assert q.status()==md.Error.NoError
 v=0 if q.is_empty() else float(q.volume())
 pairs.append({'a':a['id'],'b':b['id'],'overlapMm3':v})
out={'count':len(models),'totalPairs':len(models)*(len(models)-1)//2,'broadPhasePairs':len(pairs),'pairs':pairs,'maxOverlapMm3':max([r['overlapMm3'] for r in pairs]+[0]),'minimumSampledAnalyticLumenClearanceMm':min(r['minSampledAnalyticLumenClearanceMm'] for r in report['meshes']),'status':'exact pairwise engineering diagnostic; no clinical anatomy approval'}
(p/'solid-audit.json').write_text(json.dumps(out,indent=2))
print('C19_ORIGINAL_SOLID '+json.dumps(out))
assert out['maxOverlapMm3']<=.01,'mutual cartilage overlap: inspect before promoting'
# Translate original data into engine coordinates solely for the existing regional bone SDF audit.
dest=p/'sdf-input';dest.mkdir(exist_ok=True)
for record,m,_ in models:
 m.apply_translation(data['engineAnchorMm']);m.export(dest/(record['id']+'.obj'))
(dest/'tracheal-rings.json').write_text(json.dumps(data,separators=(',',':')))
