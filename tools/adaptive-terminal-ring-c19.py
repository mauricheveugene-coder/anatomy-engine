"""Adaptive QEM on the exact accepted high-resolution engineering trial, not anatomical validation."""
import pathlib,json,shutil,itertools
import numpy as np
import trimesh
import manifold3d as md
from shapely.geometry import Polygon,Point
from shapely.ops import unary_union
root=pathlib.Path('reference')
if not (root/'reference').exists():root=root/'c19-tracheal-candidates'
p=pathlib.Path('previous/selected')
if not p.exists():p=pathlib.Path('previous/terminal-optimized/selected')
out=pathlib.Path('adaptive-terminal');out.mkdir(exist_ok=True)
a=pathlib.Path('larynx/airway-c19-staged')
if not a.exists():a=pathlib.Path('larynx')
hi=trimesh.load(p/'tracheal-ring-19.obj',force='mesh')
assert len(hi.faces)==11296
data=json.loads((p/'tracheal-rings.json').read_text())
models=[(r['id'],trimesh.load(p/(r['id']+'.obj'),force='mesh')) for r in data['meshes'] if r['id']!='tracheal-ring-19']
for row in json.loads((a/'geometry-audit.json').read_text())['meshes']:
 models.append((row['anatomicalRole'],trimesh.load(a/(row['sourceId']+'.obj'),force='mesh')))
refs=[trimesh.load(root/'reference'/f'{i}.obj',force='mesh') for i in ['FJ2541','FJ2450','FJ2539']]
origin=np.array([0.,-85.])
def polygons(m,z):
 sec=m.section(plane_origin=[0,0,z],plane_normal=[0,0,1]);result=[]
 if sec is not None:
  for v in sec.discrete:
   if len(v)<4 or np.linalg.norm(v[0]-v[-1])>1e-5 or np.min(np.linalg.norm(v[:,:2]-origin,axis=1))>28:continue
   q=Polygon(v[:,:2]);assert q.is_valid
   result.append(q)
 return result
zs=np.linspace(hi.bounds[0,2]+.02,hi.bounds[1,2]-.02,81)
sections=[unary_union([q for m in refs for q in polygons(m,z)]) for z in zs]
assert all(q.geom_type=='Polygon' and q.contains(Point(origin)) for q in sections)
def solid(m):
 s=md.Manifold(md.Mesh(vert_properties=np.asarray(m.vertices-[0,-100,1300],dtype=np.float32),tri_verts=np.asarray(m.faces,dtype=np.uint32)))
 assert s.status()==md.Error.NoError,str(s.status());return s
np.random.seed(19)
q=np.vstack([hi.vertices,trimesh.sample.sample_surface(hi,20000)[0]])
report=[];passing=[]
for count in [11296,8000,6000,4000,2500,1500]:
 try:
  m=hi.copy() if count==11296 else hi.simplify_quadric_decimation(face_count=count,aggression=2)
  assert m.is_watertight and m.is_winding_consistent and m.euler_number==2 and m.volume>0 and len(m.split(only_watertight=False))==1
  np.random.seed(19)
  samples=np.vstack([m.vertices,trimesh.sample.sample_surface(m,20000)[0]])
  _,d1,_=trimesh.proximity.closest_point(hi,samples);_,d2,_=trimesh.proximity.closest_point(m,q)
  dev=float(max(d1.max(),d2.max()))
  overlaps=[]
  for z,ref in zip(zs,sections):
   parts=polygons(m,z)
   assert parts,'missing cartilage cross section'
   overlaps.append(float(unary_union(parts).intersection(ref).area))
  s=solid(m);pairs=[]
  for name,b in models:
   if np.any(np.minimum(m.bounds[1],b.bounds[1])<np.maximum(m.bounds[0],b.bounds[0])):continue
   x=s^solid(b);assert x.status()==md.Error.NoError
   pairs.append({'id':name,'overlapMm3':0. if x.is_empty() else float(x.volume())})
  row={'target':count,'triangles':len(m.faces),'volumeMm3':float(m.volume),'sampledMaxDeviationMm':dev,'maxSectionOverlapMm2':max(overlaps),'axialBoundsDeviationMm':float(np.max(np.abs(m.bounds[:,2]-hi.bounds[:,2]))),'pairs':pairs}
  row['gate']=dev<=.15 and abs(m.volume-hi.volume)/hi.volume<=.02 and max(overlaps)<.01 and row['axialBoundsDeviationMm']<=.05 and all(x['overlapMm3']<=.01 for x in pairs)
  if row['gate']:passing.append((len(m.faces),m,row))
 except Exception as e:row={'target':count,'gate':False,'rejected':str(e)}
 report.append(row)
(out/'report.json').write_text(json.dumps({'status':'engineering-only envelope trial','trials':report},indent=2))
print('C19_ADAPTIVE_TRIALS '+json.dumps(report))
assert passing,'No candidate passed; keep previous artifact'
_,m,selected=min(passing,key=lambda x:x[0]);dest=out/'selected';dest.mkdir(exist_ok=True)
for record in data['meshes']:
 name=record['id']
 if name=='tracheal-ring-19':
  m.export(dest/(name+'.obj'));record['v']=m.vertices.flatten().tolist();record['tri']=m.faces.flatten().tolist()
 else:shutil.copyfile(p/(name+'.obj'),dest/(name+'.obj'))
(dest/'tracheal-rings.json').write_text(json.dumps(data,separators=(',',':')))
(dest/'selection.json').write_text(json.dumps(selected,indent=2))
print('C19_ADAPTIVE_SELECTED '+json.dumps(selected))
