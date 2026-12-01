"""External reference-envelope fit, NOT validated lumen or cartilage segmentation."""
import json,pathlib,sys
import numpy as np
import trimesh
from shapely.geometry import Polygon,Point,LineString
from shapely.ops import unary_union
root=pathlib.Path(sys.argv[1]);rings=pathlib.Path(sys.argv[2]);out=pathlib.Path(sys.argv[3]);out.mkdir(exist_ok=True,parents=True)
refs={n:trimesh.load(root/'reference'/f'{i}.obj',force='mesh') for n,i in [('trachea','FJ2541'),('left','FJ2450'),('right','FJ2539')]}
old=trimesh.load(rings/'tracheal-ring-19.obj',force='mesh');zlo,zhi=old.bounds[:,2]
origin=np.array([0.,-85.]);angles=np.linspace(np.deg2rad(130),np.deg2rad(410),int(sys.argv[4]) if len(sys.argv)>4 else 113);unit=np.column_stack([np.cos(angles),np.sin(angles)])
def polygons(m,z):
 sec=m.section(plane_origin=[0,0,z],plane_normal=[0,0,1]);p=[]
 if sec is not None:
  for v in sec.discrete:
   if len(v)<4 or np.linalg.norm(v[0]-v[-1])>1e-5 or np.min(np.linalg.norm(v[:,:2]-origin,axis=1))>28:continue
   q=Polygon(v[:,:2]);assert q.is_valid,(z,q.wkt);p.append(q)
 return p
def ref(z):
 p=unary_union([p for m in refs.values() for p in polygons(m,z)])
 assert p.geom_type=='Polygon' and p.contains(Point(origin)),(z,p.geom_type)
 return p
def radii(p):
 vals=[]
 for u in unit:
  hit=p.boundary.intersection(LineString([origin,origin+100*u]))
  assert hit.geom_type in ('Point','MultiPoint')
  # Conservative radial outer envelope; concavities with multiple hits may be bridged.
  pts=[hit] if hit.geom_type=='Point' else list(hit.geoms)
  vals.append(max(np.linalg.norm(np.array(pt.coords[0])-origin) for pt in pts))
 return np.array(vals)
# Retain original axial span, gap angle, width. Clearance and bevel are provisional.
zs=np.linspace(zlo+1e-5,zhi-1e-5,int(sys.argv[5]) if len(sys.argv)>5 else 25);verts=[];N=len(angles);M=len(zs)
for z in zs:
 p=ref(z);edge=min(z-zlo,zhi-z);bevel=max(0.,.4-edge)
 ri=radii(p.buffer(.35+bevel));ro=radii(p.buffer(1.85-bevel));assert np.min(ro-ri)>0
 for rr in (ri,ro):verts.extend(np.column_stack((origin+rr[:,None]*unit,np.full(N,z))))
faces=[]
def ix(k,s,j):return (2*k+s)*N+j
def quad(a,b,c,d):faces.extend([[a,b,c],[a,c,d]])
for k in range(M-1):
 for s in (0,1):
  for j in range(N-1):quad(ix(k,s,j),ix(k,s,j+1),ix(k+1,s,j+1),ix(k+1,s,j))
 for j in (0,N-1):quad(ix(k,0,j),ix(k,1,j),ix(k+1,1,j),ix(k+1,0,j))
for k in (0,M-1):
 for j in range(N-1):quad(ix(k,0,j),ix(k,0,j+1),ix(k,1,j+1),ix(k,1,j))
new=trimesh.Trimesh(vertices=verts,faces=faces,process=False);new.fix_normals()
assert new.is_watertight and new.is_winding_consistent and new.volume>0 and new.euler_number==2
rows=[]
for z in np.linspace(zlo+.02,zhi-.02,81):
 p=ref(z);a=unary_union(polygons(old,z));b=unary_union(polygons(new,z))
 rows.append(dict(z=float(z),beforeOverlap=float(a.intersection(p).area),afterOverlap=float(b.intersection(p).area),beforeArea=float(a.area),afterArea=float(b.area)))
assert max(r['afterOverlap'] for r in rows)<.01
new.export(out/'tracheal-ring-19.obj')
result={'status':'experimental external envelope fit, not verified lumen or cartilage segmentation','oldVolumeMm3':float(old.volume),'newVolumeMm3':float(new.volume),'beforeMaxSectionOverlapMm2':max(r['beforeOverlap'] for r in rows),'afterMaxSectionOverlapMm2':max(r['afterOverlap'] for r in rows),'sections':rows,'oldTriangles':len(old.faces),'newTriangles':len(new.faces),'closed':bool(new.is_watertight),'source':'BodyParts3D FJ2541/FJ2450/FJ2539 CC BY 4.0','assumedClearanceMm':.35,'assumedRadialWidthMm':1.5,'preservedAxialBoundsMm':[float(zlo),float(zhi)]}
(out/'report.json').write_text(json.dumps(result,indent=2))
print('C19_CARINA_ENVELOPE '+json.dumps({k:v for k,v in result.items() if k!='sections'}))
