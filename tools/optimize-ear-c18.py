import pathlib,json,numpy as np,trimesh,vtk
from vtk.util.numpy_support import numpy_to_vtk,numpy_to_vtkIdTypeArray,vtk_to_numpy
root=pathlib.Path('ear-v3');out=pathlib.Path('ear-optimized');out.mkdir(exist_ok=True)
data=json.loads((root/'candidate.json').read_text());result=[]
for m in data['meshes']:
 side=m['side'];original=trimesh.load(root/(side+'.obj'),process=False)
 assert original.is_watertight and original.is_winding_consistent
 pts=vtk.vtkPoints();pts.SetData(numpy_to_vtk(np.asarray(original.vertices),deep=True))
 cells=vtk.vtkCellArray();cells.SetData(numpy_to_vtkIdTypeArray(np.arange(0,3*(len(original.faces)+1),3,dtype=np.int64),deep=True),numpy_to_vtkIdTypeArray(np.asarray(original.faces,dtype=np.int64).ravel(),deep=True))
 poly=vtk.vtkPolyData();poly.SetPoints(pts);poly.SetPolys(cells)
 for reduction in [.9,.85,.8,.7,.6,.5]:
  dec=vtk.vtkDecimatePro();dec.SetInputData(poly);dec.SetTargetReduction(reduction);dec.PreserveTopologyOn();dec.SplittingOff();dec.BoundaryVertexDeletionOff();dec.Update()
  p=dec.GetOutput();v=vtk_to_numpy(p.GetPoints().GetData()).copy();f=vtk_to_numpy(p.GetPolys().GetConnectivityArray()).reshape(-1,3).copy()
  candidate=trimesh.Trimesh(vertices=v,faces=f,process=False)
  ratio=candidate.volume/original.volume
  if candidate.is_watertight and candidate.is_winding_consistent and candidate.euler_number==original.euler_number and abs(ratio-1)<.02 and min(candidate.area_faces)>1e-10:break
 else:raise RuntimeError('No acceptable decimation '+side)
 record={'side':side,'originalFaces':len(original.faces),'faces':len(candidate.faces),'volumeRatio':float(ratio),'eulerNumber':candidate.euler_number,'watertight':bool(candidate.is_watertight),'winding':bool(candidate.is_winding_consistent)}
 print('C18_OPT '+json.dumps(record));candidate.export(out/(side+'.obj'));result.append({**m,**record,'id':'auricle:'+side,'v':candidate.vertices.flatten().tolist(),'tri':candidate.faces.flatten().tolist(),'volumeMm3':float(candidate.volume)})
(out/'candidate.json').write_text(json.dumps({'status':'experimental: topology preserved, anatomical reconstruction still requires review','meshes':result}))
