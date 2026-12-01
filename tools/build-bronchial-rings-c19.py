import json,pathlib,math,sys
import numpy as np
import trimesh
root=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else 'c19-tracheal-candidates');out=pathlib.Path(sys.argv[2] if len(sys.argv)>2 else 'c19-bronchial-candidates');out.mkdir(exist_ok=True)
# Manually selected proximal main-bronchus centerline landmarks from axial source sections; no distal branches or carina segmentation.
landmarks={'left':('FJ2450',[9.6,-82.7,1286.7],[27.5,-76.5,1266.7]),'right':('FJ2539',[-9.6,-83.5,1288.0],[-20.2,-80.7,1273.0])}
models=[];report=[]
def cross(a,b):return a[...,0]*b[...,1]-a[...,1]*b[...,0]
for side,(ident,start,end) in landmarks.items():
 m=trimesh.load(root/'reference'/(ident+'.obj'),force='mesh',process=True)
 a,b=np.array(start),np.array(end);axis=(b-a)/np.linalg.norm(b-a)
 posterior=np.array([0.,1.,0.]);posterior-=axis*np.dot(posterior,axis);posterior/=np.linalg.norm(posterior)
 lateral=np.cross(posterior,axis);lateral/=np.linalg.norm(lateral)
 for i,d in enumerate(np.arange(4.,np.linalg.norm(b-a)-1.,5.0)):
  origin=a+d*axis;sec=m.section(plane_origin=origin,plane_normal=axis)
  rec={'side':side,'distanceMm':float(d)};report.append(rec)
  if sec is None:rec['rejected']='no section';continue
  candidates=[]
  for p in sec.discrete:
   if len(p)<8 or np.linalg.norm(p[0]-p[-1])>.1:continue
   xy=np.column_stack(((p-origin)@lateral,(p-origin)@posterior));center=(xy.min(0)+xy.max(0))/2;r=np.ptp(xy,axis=0)/2
   if np.linalg.norm(center)<5 and min(r)>3 and max(r)<11 and max(r)/min(r)<1.9:candidates.append((xy,center))
  if len(candidates)!=1:rec['rejected']='ambiguous or branch section';continue
  xy,center=candidates[0];xy-=center
  angles=np.linspace(math.radians(130),math.radians(410),57);verts=[];faces=[];radii=[]
  for ang in angles:
   u=np.array([math.cos(ang),math.sin(ang)]);p=xy[:-1];q=xy[1:]-p;den=cross(u,q);valid=np.abs(den)>1e-10
   r=np.divide(cross(p,q),den,out=np.zeros(len(q)),where=valid);t=np.divide(cross(p,u),den,out=np.zeros(len(q)),where=valid)
   hits=np.unique(np.round(r[valid&(r>0)&(t>=-1e-8)&(t<=1+1e-8)],5))
   if len(hits)!=1:break
   radii.append(hits[0]);rad=lateral*u[0]+posterior*u[1]
   # Rounded cross-section entirely outside the sampled reference contour at ring midpoint. Not a verified airway wall or lumen model.
   for phi in np.linspace(0,2*np.pi,8,endpoint=False):
    verts.append(origin+center[0]*lateral+center[1]*posterior+(hits[0]+.65+.65*math.cos(phi))*rad+1.6*math.sin(phi)*axis)
  if len(radii)!=len(angles):rec['rejected']='non-star-shaped section';continue
  for j in range(len(angles)-1):
   for k in range(8):
    v=j*8+k;w=j*8+(k+1)%8;faces.extend([[v,w,w+8],[v,w+8,v+8]])
  for k in range(1,7):faces.extend([[0,k+1,k],[448,448+k,448+k+1]])
  mesh=trimesh.Trimesh(vertices=verts,faces=faces,process=False);mesh.fix_normals()
  assert mesh.is_watertight and mesh.is_winding_consistent and mesh.volume>0 and mesh.euler_number==2
  name=f'bronchial-{side}-{i+1:02d}';mesh.export(out/(name+'.obj'));models.append({'id':name,'experimental':True,'v':mesh.vertices.flatten().tolist(),'tri':mesh.faces.flatten().tolist()});rec.update(id=name,volumeMm3=float(mesh.volume),radiusRangeMm=[float(min(radii)),float(max(radii))])
assert {r['side'] for r in report if 'id' in r}=={'left','right'},report
(out/'bronchial-rings.json').write_text(json.dumps({'experimental':True,'meshes':models},separators=(',',':')))
(out/'report.json').write_text(json.dumps({'status':'proximal static candidates only; unvalidated carina, wall thickness and distal branches','meshes':report},indent=2));print('C19_BRONCHIAL_CANDIDATES '+json.dumps(report))
