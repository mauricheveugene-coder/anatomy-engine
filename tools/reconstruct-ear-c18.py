"""Experimental cartilage mid-surface reconstruction from external ear geometry.
Not segmented cartilage. No automatic release. Inspect every candidate and revise landmarks.
"""
import json,pathlib,math
import numpy as np
import trimesh
from scipy.ndimage import label
from collections import Counter
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from mpl_toolkits.mplot3d.art3d import Poly3DCollection
src=pathlib.Path('ear-reference/FJ2811.obj')
out=pathlib.Path('ear-candidates');out.mkdir(exist_ok=True)
mesh=trimesh.load(src,force='mesh',process=True)
components=mesh.split(only_watertight=False)
records=[]
for side,sign,parent in [('left',1,94),('right',-1,188)]:
 parts=[p for p in components if sign*p.centroid[0]>35]
 assert parts,side
 ear=max(parts,key=lambda p:p.area)
 assert ear.is_watertight,'Closed reference required for ray-pair reconstruction'
 lo,hi=ear.bounds;dy,dz=(hi-lo)[1:];assert 15<dy<65 and 30<dz<90,(side,ear.bounds.tolist())
 # Initial adjustable landmarks: exclude inferior lobule (not a measured boundary).
 # The fraction is a provisional geometric estimate, not a population measurement.
 zcut=lo[2]+.16*dz;step=.8
 ys=np.arange(lo[1]+step/2,hi[1],step);zs=np.arange(zcut,hi[2],step)
 grid=np.array([(y,z) for z in zs for y in ys])
 origins=np.c_[np.full(len(grid),hi[0]+5 if sign>0 else lo[0]-5),grid]
 directions=np.tile([-sign,0.,0.],(len(grid),1))
 loc,ray,_=ear.ray.intersects_location(origins,directions,multiple_hits=True)
 hits={}
 for p,i in zip(loc,ray):hits.setdefault(int(i),[]).append(float(p[0]))
 points=np.full((len(zs),len(ys),3),np.nan);thickness=np.zeros(points.shape[:2]);multi=0
 for i,x in hits.items():
  x=sorted(set(round(t,6) for t in x),reverse=sign>0)
  if len(x)<2 or len(x)%2:continue
  if len(x)>2:multi+=1
  # The most lateral closed interval is the initial cartilage candidate.
  a,b=x[:2];width=abs(a-b)
  if width<1.6:continue
  y,z=grid[i];r,c=divmod(i,len(ys));points[r,c]=[(a+b)/2,y,z]
  # Region-dependent thickness proposal: concha and tragal region thicker than rim.
  u=(y-lo[1])/dy;w=(z-lo[2])/dz
  concha=math.exp(-((u-.38)/.25)**2-((w-.47)/.22)**2)
  thickness[r,c]=min(width*.65,0.9+.45*concha)
 mask=np.isfinite(points[:,:,0]);labels,n=label(mask)
 if n==0:raise ValueError('No valid paired surface rays '+side)
 counts=np.bincount(labels.ravel());counts[0]=0;mask=labels==counts.argmax()
 # Triangulate only local connected cells, omitting large jumps and preserving the reference folds.
 idx={};mid=[];th=[]
 for r,c in zip(*np.where(mask)):
  idx[r,c]=len(mid);mid.append(points[r,c]);th.append(thickness[r,c])
 mid=np.array(mid);th=np.array(th);tri=[]
 for r in range(len(zs)-1):
  for c in range(len(ys)-1):
   for coords in [[(r,c),(r,c+1),(r+1,c+1)],[(r,c),(r+1,c+1),(r+1,c)]]:
    if not all(q in idx for q in coords):continue
    t=[idx[q] for q in coords];p=mid[t]
    if max(np.linalg.norm(p[1]-p[0]),np.linalg.norm(p[2]-p[1]),np.linalg.norm(p[0]-p[2]))<=3.2:tri.append(t)
 surface=trimesh.Trimesh(vertices=mid,faces=tri,process=False);surface.remove_unreferenced_vertices()
 patches=surface.split(only_watertight=False);surface=max(patches,key=lambda p:p.area)
 # Recover local measured ray width by nearest sampled grid point.
 from scipy.spatial import cKDTree
 v=surface.vertices;th=th[cKDTree(mid).query(v)[1]];f=surface.faces.copy()
 # Extrude along the sampled lateral axis; this is a geometric thickness approximation.
 # A local-normal thickness refinement and explicit anatomical boundary are still required.
 a=v.copy();b=v.copy();a[:,0]+=sign*th/2;b[:,0]-=sign*th/2
 if sign<0:f=f[:,::-1]
 edges=Counter();direct={}
 for t in f:
  for i,j in zip(t,np.roll(t,-1)):
   key=tuple(sorted((int(i),int(j))));edges[key]+=1;direct[key]=(int(i),int(j))
 N=len(v);faces=[list(t) for t in f]+[list(t[::-1]+N) for t in f]
 for key,count in edges.items():
  if count==1:
   i,j=direct[key];faces.extend([[j,i,i+N],[j,i+N,j+N]])
 candidate=trimesh.Trimesh(vertices=np.vstack([a,b]),faces=faces,process=True)
 trimesh.repair.fix_normals(candidate)
 assert candidate.is_watertight and candidate.is_winding_consistent and candidate.volume>0,side
 candidate.export(out/(side+'.obj'))
 rec={'side':side,'parent':parent,'source':'FJ2811 exterior-derived provisional model','v':candidate.vertices.flatten().tolist(),'tri':candidate.faces.flatten().tolist(),'volumeMm3':float(candidate.volume),'watertight':bool(candidate.is_watertight),'winding':bool(candidate.is_winding_consistent),'provisionalLobuleCutMm':float(zcut),'lateralThicknessRangeMm':[float(th.min()),float(th.max())],'multipleRayIntervals':multi}
 records.append(rec);print('C18_CANDIDATE '+json.dumps({k:v for k,v in rec.items() if k not in ['v','tri']}))
 for name,show in [('before',False),('after',True)]:
  fig=plt.figure(figsize=(7,7),facecolor='#141414');ax=fig.add_subplot(111,projection='3d',facecolor='#141414')
  ax.add_collection3d(Poly3DCollection(ear.triangles,facecolor='#d6ac80',edgecolor='none',alpha=.15 if show else .95))
  if show:ax.add_collection3d(Poly3DCollection(candidate.triangles,facecolor='#55c6e7',edgecolor='#36849a',linewidth=.05,alpha=.95))
  ax.set_xlim(lo[0]-3,hi[0]+3);ax.set_ylim(lo[1]-3,hi[1]+3);ax.set_zlim(lo[2]-3,hi[2]+3);ax.set_box_aspect(hi-lo+6);ax.view_init(elev=7,azim=-12 if sign>0 else 192);ax.set_axis_off()
  fig.subplots_adjust(0,0,1,1);fig.savefig(out/(side+'-'+name+'.png'),dpi=140,facecolor=fig.get_facecolor());plt.close(fig)
(out/'candidate.json').write_text(json.dumps({'status':'experimental, not segmented cartilage; no release','meshes':records}))
