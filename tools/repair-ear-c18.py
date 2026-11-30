import pathlib, json, numpy as np, trimesh
from scipy import ndimage as ndi
from skimage.measure import marching_cubes
from skimage.morphology import ball
root=pathlib.Path('.');out=root/'ear-repaired';out.mkdir(exist_ok=True)
def raster(m,axes):
 xs,ys,zs=axes; occ=np.zeros(tuple(map(len,axes)),bool)
 a,b,c=np.transpose(m.triangles,(1,0,2));u=b-a;v=c-a;det=u[:,1]*v[:,2]-u[:,2]*v[:,1];good=abs(det)>1e-8
 yl=np.minimum.reduce([a[:,1],b[:,1],c[:,1]]);yh=np.maximum.reduce([a[:,1],b[:,1],c[:,1]]);zl=np.minimum.reduce([a[:,2],b[:,2],c[:,2]]);zh=np.maximum.reduce([a[:,2],b[:,2],c[:,2]])
 for j,y in enumerate(ys):
  sel=good&(yl<=y)&(yh>=y)
  for k,z in enumerate(zs):
   idx=np.flatnonzero(sel&(zl<=z)&(zh>=z))
   if not len(idx):continue
   aa,uu,vv,dd=a[idx],u[idx],v[idx],det[idx];s=((y-aa[:,1])*vv[:,2]-(z-aa[:,2])*vv[:,1])/dd;t=(uu[:,1]*(z-aa[:,2])-uu[:,2]*(y-aa[:,1]))/dd
   h=(s>=-1e-8)&(t>=-1e-8)&(s+t<=1+1e-8);xx=sorted(set(np.round(aa[h,0]+s[h]*uu[h,0]+t[h]*vv[h,0],5)))
   if len(xx)%2:continue
   for l,r in zip(xx[::2],xx[1::2]):occ[:,j,k]|=(xs>=l)&(xs<=r)
 return occ
src=trimesh.load(root/'ear-reference/FJ2811.obj',process=False);src.merge_vertices(digits_vertex=5,merge_tex=True,merge_norm=True);src.update_faces(src.nondegenerate_faces());src.update_faces(src.unique_faces());src.remove_unreferenced_vertices();parts=src.split(only_watertight=False)
records=[]
for side,sign,parent in [('left',1,94),('right',-1,188)]:
 ear=max([p for p in parts if sign*p.centroid[0]>35],key=lambda p:p.area);m=trimesh.load(root/'ear-optimized'/(side+'.obj'),process=False);assert m.is_watertight and m.is_winding_consistent
 lo,hi=ear.bounds;step=.4;origin=lo-3;axes=[np.arange(origin[k],hi[k]+3,step) for k in range(3)]
 inside=raster(ear,axes);occ=raster(m,axes);valid=inside&(axes[2][None,None,:]>=lo[2]+.16*(hi[2]-lo[2]));occ &= valid
 trials=[];accepted=[]
 for r in [1,2,3,4,5,6]:
  q=(ndi.binary_closing(occ,structure=ball(r))&valid)|occ
  scalar=ndi.gaussian_filter(q.astype(float),.8);scalar[~valid]=0
  v,f,_,_=marching_cubes(scalar,.45,spacing=(step,)*3,allow_degenerate=False);v+=origin;c=trimesh.Trimesh(vertices=v,faces=f,process=False);trimesh.repair.fix_normals(c);c=max(c.split(only_watertight=False),key=lambda p:p.volume)
  ratio=float(c.volume/m.volume)
  rec={'radiusVoxels':r,'euler':int(c.euler_number),'volumeRatio':ratio,'faces':len(c.faces),'closed':bool(c.is_watertight),'winding':bool(c.is_winding_consistent)}
  trials.append(rec);print('C18_REPAIR_TRIAL '+json.dumps({'side':side,**rec}))
  if c.is_watertight and c.is_winding_consistent and c.euler_number>m.euler_number and abs(ratio-1)<=.005:accepted.append((c,r,rec))
 assert accepted,'No low-volume-change topology improvement'
 c,r,rec=max(accepted,key=lambda q:(q[0].euler_number,-abs(q[2]['volumeRatio']-1)))
 c.export(out/(side+'.obj'))
 records.append({'side':side,'parent':parent,'beforeEuler':int(m.euler_number),'afterEuler':int(c.euler_number),'beforeFaces':len(m.faces),'afterFaces':len(c.faces),'selectedRadiusVoxels':r,'trials':trials})
(out/'report.json').write_text(json.dumps({'status':'experimental: topology improved, not release-ready; raster mask is not continuous source clearance proof','meshes':records},indent=2))
