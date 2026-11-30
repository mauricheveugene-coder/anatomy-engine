import pathlib,numpy as np,trimesh,json,vtk
from vtk.util.numpy_support import numpy_to_vtk,numpy_to_vtkIdTypeArray,vtk_to_numpy
root=pathlib.Path('.');out=root/'ear-strict';out.mkdir(exist_ok=True)
def poly(m):
 p=vtk.vtkPolyData();pts=vtk.vtkPoints();pts.SetData(numpy_to_vtk(np.asarray(m.vertices),deep=True));cells=vtk.vtkCellArray();cells.SetData(numpy_to_vtkIdTypeArray(np.arange(0,3*(len(m.faces)+1),3,dtype=np.int64),deep=True),numpy_to_vtkIdTypeArray(np.asarray(m.faces,dtype=np.int64).ravel(),deep=True));p.SetPoints(pts);p.SetPolys(cells);return p
def distances(src,dst):
 loc=vtk.vtkStaticCellLocator();loc.SetDataSet(poly(dst));loc.BuildLocator();d=[];closest=[0.,0.,0.];cid=vtk.reference(0);sub=vtk.reference(0);dist=vtk.reference(0.)
 for p in np.vstack((src.vertices,src.triangles_center)):
  loc.FindClosestPoint(p,closest,cid,sub,dist);d.append(float(dist)**.5)
 return np.quantile(d,[.5,.95,.99,1]).tolist()

res=[]
for side in ('left','right'):
 m=trimesh.load(root/'ear-repaired'/f'{side}.obj',process=False);p=poly(m)
 for r in [.9,.85,.8,.75,.7,.6,.5,.4,.3]:
  d=vtk.vtkQuadricDecimation();d.SetInputData(p);d.SetTargetReduction(r);d.VolumePreservationOn();d.Update();q=d.GetOutput();v=vtk_to_numpy(q.GetPoints().GetData()).copy();f=vtk_to_numpy(q.GetPolys().GetConnectivityArray()).reshape(-1,3).copy();c=trimesh.Trimesh(vertices=v,faces=f,process=False)
  ratio=c.volume/m.volume;valid=c.is_watertight and c.is_winding_consistent and c.euler_number==m.euler_number and abs(ratio-1)<.01 and min(c.area_faces)>1e-10
  print('C18_STRICT_TRIAL '+json.dumps({'side':side,'reduction':r,'faces':len(f),'valid':bool(valid),'ratio':float(ratio)}))
  if not valid:continue
  fwd,rev=distances(m,c),distances(c,m)
  if max(fwd[-1],rev[-1])<=.5 and max(fwd[1],rev[1])<=.15:
   c.export(out/f'{side}.obj');rec={'side':side,'beforeFaces':len(m.faces),'afterFaces':len(c.faces),'euler':int(c.euler_number),'volumeRatio':float(ratio),'forwardMm':fwd,'reverseMm':rev};res.append(rec);print('C18_STRICT_PASS '+json.dumps(rec));break
 else:raise RuntimeError('No acceptable direct decimation '+side)
(out/'report.json').write_text(json.dumps(res,indent=2))
