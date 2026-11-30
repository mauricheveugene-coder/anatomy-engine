"""Verify packed B2 geometry and matching SDF after quantization. No publishing."""
import json, pathlib, base64
import numpy as np, trimesh
from scipy.ndimage import map_coordinates
root=pathlib.Path('b2-stage')
native=json.loads(pathlib.Path('b2-candidates/native-bones.json').read_text())
s=trimesh.Trimesh(**{k:native['195'][k] for k in ('vertices','faces')},process=True)
c=trimesh.Trimesh(**{k:native['199'][k] for k in ('vertices','faces')},process=False)
jdata=json.loads((root/'candidate-joint.json').read_text())
j=trimesh.Trimesh(vertices=jdata['vertices'],faces=jdata['faces'],process=False)
assert c.is_watertight and c.is_winding_consistent and c.volume>0
assert len(c.split(only_watertight=False))==1
assert np.min(c.area_faces)>0
assert len(np.unique(c.vertices,axis=0))==len(c.vertices)
cm=trimesh.collision.CollisionManager(); cm.add_object('sacrum',s)
bonehit=bool(cm.in_collision_single(c)); jhit=bool(cm.in_collision_single(j))
gap=float(cm.min_distance_single(c)); jgap=float(cm.min_distance_single(j))
assert not bonehit and not jhit
assert .5<=gap<=6 and 0<=jgap<=2
near=s.vertices[np.all((s.vertices>=c.bounds[0]-1)&(s.vertices<=c.bounds[1]+1),axis=1)]
assert not c.contains(near).any() if len(near) else True
row=next(r for r in json.loads((root/'sdf-regions/sacral.json').read_text()) if r[0]==199)
_,origin,shape,encoded,step,quant=row
assert step==.5 and quant==.0625
grid=np.frombuffer(base64.b64decode(encoded),dtype='<i2').reshape(shape).astype(float)*quant
origin=np.array(origin)
assert grid.min()<0 and grid.max()>0
def sample(points):
    coords=(points-origin)/step
    assert np.all((coords>=0)&(coords<=np.array(shape)-1))
    return map_coordinates(grid,coords.T,order=1,mode='nearest')
err=np.abs(sample(c.vertices))
assert err.max()<=.75
rng=np.random.default_rng(42)
q=rng.uniform(c.bounds[0],c.bounds[1],size=(2000,3))
reference=-trimesh.proximity.signed_distance(c,q)
actual=sample(q)
far=np.abs(reference)>.75
assert np.all(np.sign(reference[far])==np.sign(actual[far]))
assert np.max(np.abs(actual-reference))<=.75
jm=trimesh.collision.CollisionManager(); jm.add_object('packed coccyx',c)
# Source joint is not yet attached to runtime; report its contact without claiming validation.
report=dict(vertices=len(c.vertices),triangles=len(c.faces),bone_sacrum_collision=bonehit,bone_sacrum_gap_mm=gap,joint_sacrum_collision=jhit,joint_sacrum_gap_mm=jgap,joint_coccyx_collision=bool(jm.in_collision_single(j)),joint_coccyx_gap_mm=float(jm.min_distance_single(j)),sdf_step_mm=step,sdf_max_surface_error_mm=float(err.max()),sdf_max_random_error_mm=float(np.max(np.abs(actual-reference))),random_samples=len(q),runtime_joint_integrated=False,manual_review_required=True)
(root/'packed-verification.json').write_text(json.dumps(report,indent=2))
print('B2_PACKED_REPORT',json.dumps(report))
