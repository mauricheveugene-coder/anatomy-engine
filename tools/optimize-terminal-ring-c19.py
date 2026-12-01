import pathlib,json,subprocess,sys,shutil,itertools
import numpy as np
import trimesh
import manifold3d as md
from scipy.spatial import cKDTree
root=pathlib.Path('reference');rings=pathlib.Path('junction');out=pathlib.Path('terminal-optimized');out.mkdir(exist_ok=True)
a=pathlib.Path('larynx/airway-c19-staged')
if not a.exists():a=pathlib.Path('larynx')
if not (rings/'tracheal-rings.json').exists():rings=rings/'c19-junction-trial'
if not (root/'reference').exists():root=root/'c19-tracheal-candidates'
models=[]
data=json.loads((rings/'tracheal-rings.json').read_text())
for m in data['meshes']:
 if m['id']!='tracheal-ring-19':models.append((m['id'],trimesh.load(rings/(m['id']+'.obj'),force='mesh')))
for row in json.loads((a/'geometry-audit.json').read_text())['meshes']:
 models.append((row['anatomicalRole'],trimesh.load(a/(row['sourceId']+'.obj'),force='mesh')))
def solid(m):
 s=md.Manifold(md.Mesh(vert_properties=np.asarray(m.vertices-[0,-100,1300],dtype=np.float32),tri_verts=np.asarray(m.faces,dtype=np.uint32)))
 assert s.status()==md.Error.NoError,str(s.status());return s
def trial(n,z):
 p=out/f'{n}x{z}';p.mkdir(exist_ok=True)
 r=subprocess.run([sys.executable,'tools/refine-terminal-ring-envelope-c19.py',str(root),str(rings),str(p),str(n),str(z)],capture_output=True,text=True)
 if r.returncode:return None,{'grid':[n,z],'rejected':r.stderr[-1200:]}
 return trimesh.load(p/'tracheal-ring-19.obj',force='mesh'),json.loads((p/'report.json').read_text())
hi,h=trial(113,25);assert hi is not None,h
report=[];passing=[]
for n,z in [(113,25),(85,17),(57,13),(43,9),(29,7)]:
 m,r=(hi,h.copy()) if (n,z)==(113,25) else trial(n,z)
 if m is None:report.append(r);continue
 # Compare bidirectional sampled surface distances to high-resolution fit.
 np.random.seed(19)
 p=np.vstack([m.vertices,trimesh.sample.sample_surface(m,20000)[0]])
 np.random.seed(19)
 q=np.vstack([hi.vertices,trimesh.sample.sample_surface(hi,20000)[0]])
 # Exact closest point to triangle surface, rather than vertex distance.
 _,d1,_=trimesh.proximity.closest_point(hi,p);_,d2,_=trimesh.proximity.closest_point(m,q)
 deviation=float(max(d1.max(),d2.max()))
 s=solid(m);pairs=[]
 for name,b in models:
  if np.any(np.minimum(m.bounds[1],b.bounds[1])<np.maximum(m.bounds[0],b.bounds[0])):continue
  x=s^solid(b);assert x.status()==md.Error.NoError
  pairs.append({'id':name,'overlapMm3':0. if x.is_empty() else float(x.volume())})
 row={'grid':[n,z],'triangles':len(m.faces),'volumeMm3':float(m.volume),'sampledMaxDeviationMm':deviation,'maxSectionOverlapMm2':r['afterMaxSectionOverlapMm2'],'pairs':pairs,'closed':bool(m.is_watertight)}
 row['gate']=bool(m.is_watertight and m.is_winding_consistent and m.euler_number==2 and deviation<=.15 and abs(m.volume-hi.volume)/hi.volume<=.02 and all(x['overlapMm3']<=.01 for x in pairs))
 report.append(row)
 if row['gate']:passing.append((len(m.faces),m,row))
(out/'optimization-report.json').write_text(json.dumps({'status':'engineering trial; external envelope is not segmented cartilage or measured lumen','trials':report},indent=2))
print('C19_TERMINAL_OPTIMIZATION '+json.dumps(report))
assert passing,'No candidate passed; previous junction artifact remains unchanged'
_,m,selected=min(passing,key=lambda x:x[0])
p=out/'selected';p.mkdir(exist_ok=True)
for record in data['meshes']:
 name=record['id']
 if name=='tracheal-ring-19':
  m.export(p/(name+'.obj'));record['v']=m.vertices.flatten().tolist();record['tri']=m.faces.flatten().tolist()
 else:shutil.copyfile(rings/(name+'.obj'),p/(name+'.obj'))
(p/'tracheal-rings.json').write_text(json.dumps(data,separators=(',',':')))
(p/'selection.json').write_text(json.dumps(selected,indent=2))
print('C19_TERMINAL_SELECTED '+json.dumps(selected))
