"""C19: trial of anatomically motivated removal of two duplicated procedural rings.
Source: inferior cricoid border joins first tracheal ring via cricotracheal ligament
(NCBI NBK539821, NBK553185). Not a segmented specimen or validated first-ring shape.
Never alter cricoid, remaining tracheal or bronchial geometry in this trial.
"""
import json,pathlib,shutil,itertools
import numpy as np
import trimesh
import manifold3d as md
a=pathlib.Path('larynx/airway-c19-staged')
if not a.exists():a=pathlib.Path('larynx')
b=pathlib.Path('rings/c19-combined-airways')
if not b.exists():b=pathlib.Path('rings')
out=pathlib.Path('c19-junction-trial');out.mkdir(exist_ok=True)
audit=json.loads((a/'geometry-audit.json').read_text())
models=[]
for row in audit['meshes']:
 name=row['anatomicalRole']
 m=trimesh.load(a/(row['sourceId']+'.obj'),force='mesh',process=True)
 models.append((name,m,'larynx'))
cricoid=next(m for name,m,g in models if name=='cricoid')
data=json.loads((b/'tracheal-rings.json').read_text())
removed={'tracheal-ring-01','tracheal-ring-02'}
assert removed.issubset({m['id'] for m in data['meshes']})
kept=[m for m in data['meshes'] if m['id'] not in removed]
assert len(kept)==24
for m in kept:
 path=b/(m['id']+'.obj')
 shutil.copyfile(path,out/path.name)
 models.append((m['id'],trimesh.load(path,force='mesh',process=True),'airway'))
first=next(m for n,m,g in models if n=='tracheal-ring-03')
gap=float(cricoid.bounds[0,2]-first.bounds[1,2])
# Conservative global axial separation, not a local ligament measurement.
assert 3<=gap<=6,gap
assert all(m.bounds[1,2]<=first.bounds[1,2]+1e-6 for n,m,g in models if n.startswith('tracheal-'))
solids={}
for n,m,g in models:
 assert m.is_watertight and m.is_winding_consistent and m.volume>0
 s=md.Manifold(md.Mesh(vert_properties=np.asarray(m.vertices-[0,-100,1350],dtype=np.float32),tri_verts=np.asarray(m.faces,dtype=np.uint32)))
 assert s.status()==md.Error.NoError,(n,str(s.status()))
 solids[n]=s
pairs=[]
for (an,x,g),(bn,y,h) in itertools.combinations(models,2):
 if g==h=='larynx':continue
 if np.any(np.minimum(x.bounds[1],y.bounds[1])<np.maximum(x.bounds[0],y.bounds[0])):continue
 q=solids[an]^solids[bn];assert q.status()==md.Error.NoError
 pairs.append({'a':an,'b':bn,'overlapMm3':0. if q.is_empty() else float(q.volume())})
assert all(r['overlapMm3']<=0.01 for r in pairs),pairs
(out/'tracheal-rings.json').write_text(json.dumps({**data,'meshes':kept},separators=(',',':')))
result={'status':'experimental junction correction only; no specimen-level anatomical approval','beforeCount':35,'afterCount':len(models),'removed':sorted(removed),'trachealCount':sum(n.startswith('tracheal-') for n,m,g in models),'bronchialCount':sum(n.startswith('bronchial-') for n,m,g in models),'cricoidInferiorZMm':float(cricoid.bounds[0,2]),'firstRingSuperiorZMm':float(first.bounds[1,2]),'axialGapMm':gap,'pairs':pairs,'maxAirwayInvolvingOverlapMm3':max([r['overlapMm3'] for r in pairs]+[0]),'preservedSourceGeometry':True,'remainingMeshesUnchanged':True}
(out/'junction-report.json').write_text(json.dumps(result,indent=2))
print('C19_JUNCTION_TRIAL '+json.dumps(result))
