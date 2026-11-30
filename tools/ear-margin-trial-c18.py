import json,pathlib,sys
import numpy as np
import trimesh
from scipy.interpolate import PchipInterpolator
root=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else 'ear-main');out=pathlib.Path(sys.argv[2] if len(sys.argv)>2 else 'c18-margin-trial');out.mkdir(exist_ok=True)
# Provisional hand-authored curve; no anatomical landmark registration. Negative y is anterior.
# Retain a posterior low tail and create an inferior notch candidate. Only lower 12 mm moves.
curve=PchipInterpolator([0,.12,.30,.48,.65,.82,1],[4.5,2.7,1.8,5.5,3.8,.7,3.2]);rows=[]
for side in ['left','right']:
 m=trimesh.load(root/(side+'.obj'),process=False);v=m.vertices.copy();z0=v[:,2].min();u=np.clip((v[:,1]+102)/28,0,1);t=np.clip((v[:,2]-z0)/12,0,1);w=1-3*t*t+2*t*t*t
 dz=curve(u)*w;q=v.copy();q[:,2]+=dz
 n=trimesh.Trimesh(vertices=q,faces=m.faces.copy(),process=False)
 assert n.is_watertight and n.is_winding_consistent and n.euler_number==m.euler_number and n.volume>0 and n.area_faces.min()>0
 assert np.array_equal(q[t==1],v[t==1]);assert np.min(1+curve(u)*(-6*t+6*t*t)/12)>0
 n.export(out/(side+'.obj'));rows.append({'side':side,'beforeVolumeMm3':float(m.volume),'afterVolumeMm3':float(n.volume),'maxDisplacementMm':float(dz.max()),'changedVertices':int((dz>1e-8).sum()),'euler':int(n.euler_number),'unchangedUpperVertices':int((t==1).sum())})
(out/'report.json').write_text(json.dumps({'status':'experimental lower margin shape trial; no anatomical or SDF approval','meshes':rows},indent=2));print('C18_MARGIN_TRIAL '+json.dumps(rows))
