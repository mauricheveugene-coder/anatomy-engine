"""Experimental multi-axis internal reconstruction; not a segmented auricular cartilage."""
import json,pathlib,math
import numpy as np,trimesh
from scipy import ndimage as ndi
from skimage.measure import marching_cubes
from skimage.morphology import ball
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from mpl_toolkits.mplot3d.art3d import Poly3DCollection
root=pathlib.Path('.');out=root/'ear-v3';out.mkdir(exist_ok=True)
mesh=trimesh.load(root/'ear-reference/FJ2811.obj',force='mesh',process=False);mesh.merge_vertices(digits_vertex=5,merge_tex=True,merge_norm=True);mesh.update_faces(mesh.nondegenerate_faces());mesh.update_faces(mesh.unique_faces());mesh.remove_unreferenced_vertices();parts=mesh.split(only_watertight=False)
records=[]
for side,sign,parent in [('left',1,94),('right',-1,188)]:
 ear=max([p for p in parts if sign*p.centroid[0]>35],key=lambda p:p.area);assert ear.is_watertight
 lo,hi=ear.bounds;dy,dz=(hi-lo)[1:];zcut=lo[2]+.16*dz;step=.35;origin=lo-2
 axes=[np.arange(origin[k],hi[k]+2,step) for k in range(3)];xs,ys,zs=axes;shape=tuple(map(len,axes));inside=np.zeros(shape,bool);shell=np.zeros(shape,bool)
 a,b,c=np.transpose(ear.triangles,(1,0,2));u=b-a;v=c-a;det=u[:,1]*v[:,2]-u[:,2]*v[:,1];good=abs(det)>1e-8
 multi=0
 for j,y in enumerate(ys):
  for k,z in enumerate(zs):
   with np.errstate(divide='ignore',invalid='ignore'):
    s=((y-a[:,1])*v[:,2]-(z-a[:,2])*v[:,1])/det;t=(u[:,1]*(z-a[:,2])-u[:,2]*(y-a[:,1]))/det
   hit=good&(s>=-1e-8)&(t>=-1e-8)&(s+t<=1+1e-8);xx=sorted(set(np.round(a[hit,0]+s[hit]*u[hit,0]+t[hit]*v[hit,0],5)))
   if len(xx)%2:continue
   if len(xx)>2:multi+=1
   for l,h in zip(xx[::2],xx[1::2]):
    inside[:,j,k]|=(xs>=l)&(xs<=h)
    width=h-l
    if z<zcut or width<1.3:continue
    concha=math.exp(-(((y-lo[1])/dy-.38)/.25)**2-(((z-lo[2])/dz-.47)/.22)**2)
    th=min(width*.65,.9+.45*concha)
    shell[:,j,k]|=abs(xs-(l+h)/2)<=th/2
 for axis in (1,2):
  m=np.moveaxis(inside,axis,0);target=np.moveaxis(shell,axis,0)
  for ij in np.ndindex(m.shape[1:]):
   line=m[(slice(None),)+ij];bounds=np.flatnonzero(np.diff(np.r_[False,line,False]))
   for l,h in zip(bounds[::2],bounds[1::2]):
    width=(h-l)*step
    if not 1.4<=width<=4.2:continue
    mid=(l+h-1)/2;ii=np.arange(l,h);pick=ii[abs(ii-mid)*step<=.55]
    target[(pick,)+ij]=True
 clearance=ndi.distance_transform_edt(inside)*step
 valid=inside&(clearance>=.35)&(zs[None,None,:]>=zcut)
 shell &= valid
 shell=ndi.binary_closing(shell,structure=ball(2))&valid
 labels,n=ndi.label(shell,structure=np.ones((3,3,3)));counts=np.bincount(labels.ravel());counts[0]=0;shell=labels==counts.argmax()
 scalar=ndi.gaussian_filter(shell.astype(float),.8);scalar[~valid]=0
 vv,ff,_,_=marching_cubes(scalar,level=.36,spacing=(step,)*3,allow_degenerate=False);vv+=origin
 candidate=trimesh.Trimesh(vertices=vv,faces=ff,process=True);trimesh.repair.fix_normals(candidate)
 subparts=candidate.split(only_watertight=False);candidate=max(subparts,key=lambda x:x.volume);assert candidate.is_watertight and candidate.is_winding_consistent and candidate.volume>0
 candidate.export(out/(side+'.obj'))
 rec={'side':side,'parent':parent,'source':'FJ2811 exterior-derived multi-axis provisional model','v':candidate.vertices.flatten().tolist(),'tri':candidate.faces.flatten().tolist(),'volumeMm3':float(candidate.volume),'watertight':bool(candidate.is_watertight),'winding':bool(candidate.is_winding_consistent),'provisionalLobuleCutMm':float(zcut),'gridMm':step,'multiRayColumns':multi,'componentsBeforeLargest':len(subparts),'eulerNumber':candidate.euler_number}
 records.append(rec);print('C18_MULTI '+json.dumps({**{k:v for k,v in rec.items() if k not in ('v','tri')},'vertices':len(candidate.vertices),'faces':len(candidate.faces)}))
 for name,show in [('before',False),('after',True)]:
  fig=plt.figure(figsize=(7,7),facecolor='#141414');ax=fig.add_subplot(111,projection='3d',facecolor='#141414')
  ax.add_collection3d(Poly3DCollection(ear.triangles,facecolor='#d6ac80',edgecolor='none',alpha=.13 if show else .95))
  if show:
   normals=candidate.face_normals;light=np.array([.9,-.35,.4]);light/=np.linalg.norm(light);intensity=.52+.48*np.clip(normals@light,0,1);color=np.c_[np.array([.34,.77,.91])[None,:]*intensity[:,None],np.ones(len(normals))]
   ax.add_collection3d(Poly3DCollection(candidate.triangles,facecolors=color,edgecolor='none'))
  ax.set_xlim(lo[0]-3,hi[0]+3);ax.set_ylim(lo[1]-3,hi[1]+3);ax.set_zlim(lo[2]-3,hi[2]+3);ax.set_box_aspect(hi-lo+6);ax.view_init(elev=7,azim=-12 if sign>0 else 192);ax.set_axis_off();fig.subplots_adjust(0,0,1,1);fig.savefig(out/(side+'-'+name+'.png'),dpi=140,facecolor=fig.get_facecolor());plt.close(fig)
(out/'candidate.json').write_text(json.dumps({'status':'experimental','meshes':records}))
