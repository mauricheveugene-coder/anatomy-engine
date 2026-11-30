import pathlib,numpy as np,trimesh,json,vtk
from scipy import ndimage as ndi
from skimage.measure import marching_cubes,euler_number
from skimage.morphology import ball
from vtk.util.numpy_support import numpy_to_vtk,numpy_to_vtkIdTypeArray,vtk_to_numpy
root=pathlib.Path('.');out=root/'ear-local';out.mkdir(exist_ok=True)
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

def poly(m):
 p=vtk.vtkPolyData();pts=vtk.vtkPoints();pts.SetData(numpy_to_vtk(np.asarray(m.vertices),deep=True));cells=vtk.vtkCellArray();cells.SetData(numpy_to_vtkIdTypeArray(np.arange(0,3*(len(m.faces)+1),3,dtype=np.int64),deep=True),numpy_to_vtkIdTypeArray(np.asarray(m.faces,dtype=np.int64).ravel(),deep=True));p.SetPoints(pts);p.SetPolys(cells);return p
def distances(src,dst):
 loc=vtk.vtkStaticCellLocator();loc.SetDataSet(poly(dst));loc.BuildLocator();d=[];closest=[0.,0.,0.];cid=vtk.reference(0);sub=vtk.reference(0);dist=vtk.reference(0.)
 for p in src.vertices:
  loc.FindClosestPoint(p,closest,cid,sub,dist);d.append(float(dist)**.5)
 return np.quantile(d,[.5,.95,.99,1]).tolist()
src=trimesh.load(root/'ear-reference/FJ2811.obj',process=False);src.merge_vertices(digits_vertex=5,merge_tex=True,merge_norm=True);src.update_faces(src.nondegenerate_faces());src.update_faces(src.unique_faces());src.remove_unreferenced_vertices();parts=src.split(only_watertight=False)
records=[]
for side,sign in [('left',1),('right',-1)]:
 ear=max([p for p in parts if sign*p.centroid[0]>35],key=lambda p:p.area);m=trimesh.load(root/'ear-repaired'/(side+'.obj'),process=False);lo,hi=ear.bounds;step=.4;origin=lo-3;axes=[np.arange(origin[k],hi[k]+3,step) for k in range(3)]
 inside=raster(ear,axes);occ=raster(m,axes);valid=inside&(axes[2][None,None,:]>=lo[2]+.16*(hi[2]-lo[2]));occ &= valid
 budget=int(occ.sum()*.025);used=0;changes=[]
 for r in range(1,9):
  added=ndi.binary_closing(occ,structure=ball(r))&valid&~occ
  labels,n=ndi.label(added,structure=np.ones((3,3,3)));areas=np.bincount(labels.ravel());areas[0]=0;boxes=ndi.find_objects(labels)
  for i in np.argsort(areas[1:])+1:
   size=int(areas[i])
   if size+used>budget:continue
   bounds=tuple(slice(max(0,s.start-2),min(occ.shape[k],s.stop+2)) for k,s in enumerate(boxes[i-1]));p=occ[bounds];mask=labels[bounds]==i
   before=euler_number(p,connectivity=3);after=euler_number(p|mask,connectivity=3)
   if after>before:p|=mask;used+=size;changes.append({'radius':r,'voxels':size,'deltaEuler':int(after-before)})
 scalar=ndi.gaussian_filter(occ.astype(float),.8);scalar[~valid]=0
 for level in [.4,.425,.45,.475,.5]:
  v,f,_,_=marching_cubes(scalar,level,spacing=(step,)*3,allow_degenerate=False);v+=origin;c=trimesh.Trimesh(vertices=v,faces=f,process=False);trimesh.repair.fix_normals(c);c=max(c.split(only_watertight=False),key=lambda p:p.volume)
  if not(c.is_watertight and c.is_winding_consistent and c.euler_number>m.euler_number and abs(c.volume/m.volume-1)<.025):continue
  # Do not let equal volume hide deletion or displacement of an anatomical fold.
  pre=distances(m,c);post=distances(c,m)
  rec={'side':side,'level':level,'beforeEuler':int(m.euler_number),'afterEuler':int(c.euler_number),'volumeRatio':float(c.volume/m.volume),'faces':len(c.faces),'addedVoxels':used,'changes':changes,'sourceToCandidateMm':pre,'candidateToSourceMm':post}
  rec['shapeGate']=max(pre[-1],post[-1])<=1 and max(pre[1],post[1])<=.3
  print('C18_LOCAL '+json.dumps(rec));records.append(rec);c.export(out/(side+f'-{level}.obj'))
  if not rec['shapeGate']:continue
  for r in [.9,.85,.8,.7,.6,.5]:
   d=vtk.vtkQuadricDecimation();d.SetInputData(poly(c));d.SetTargetReduction(r);d.VolumePreservationOn();d.Update();p=d.GetOutput();v=vtk_to_numpy(p.GetPoints().GetData()).copy();f=vtk_to_numpy(p.GetPolys().GetConnectivityArray()).reshape(-1,3).copy();q=trimesh.Trimesh(vertices=v,faces=f,process=False)
   if not(q.is_watertight and q.is_winding_consistent and q.euler_number==c.euler_number and abs(q.volume/c.volume-1)<.01 and min(q.area_faces)>1e-10):continue
   fwd,rev=distances(m,q),distances(q,m)
   if max(fwd[-1],rev[-1])>1 or max(fwd[1],rev[1])>.3:continue
   q.export(out/(side+'-accepted.obj'));rec['optimized']={'faces':len(q.faces),'sourceToCandidateMm':fwd,'candidateToSourceMm':rev};break
(out/'report.json').write_text(json.dumps({'status':'diagnostic; sampled vertex-to-triangle distance gate, not anatomical validation','meshes':records},indent=2))
