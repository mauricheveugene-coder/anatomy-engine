"""B2.7 fit the source joint between the packed coccyx and native sacrum.
Only rigid local correction; fail closed if contact is not feasible."""
import pathlib,json,numpy as np,trimesh
from scipy.spatial.transform import Rotation
root=pathlib.Path('b2-stage')
native=json.loads(pathlib.Path('b2-candidates/native-bones.json').read_text())
s=trimesh.Trimesh(**{k:native['195'][k] for k in ('vertices','faces')},process=True)
c=trimesh.Trimesh(**{k:native['199'][k] for k in ('vertices','faces')},process=False)
data=json.loads((root/'candidate-joint.json').read_text())
v=np.array(data['vertices']); f=np.array(data['faces']); center=v.mean(0)
ms=trimesh.collision.CollisionManager(); ms.add_object('sacrum',s)
mc=trimesh.collision.CollisionManager(); mc.add_object('coccyx',c)
def geometry(angle,dy,dz):
    return Rotation.from_euler('x',angle,degrees=True).apply(v-center)+center+[0,dy,dz]
def evaluate(angle,dy,dz):
    p=geometry(angle,dy,dz)
    m=trimesh.Trimesh(vertices=p,faces=f,process=False)
    hs=bool(ms.in_collision_single(m)); hc=bool(mc.in_collision_single(m))
    ds=float(ms.min_distance_single(m)); dc=float(mc.min_distance_single(m))
    return dict(angle_deg=float(angle),dy_mm=float(dy),dz_mm=float(dz),sacrum_collision=hs,coccyx_collision=hc,sacrum_gap_mm=ds,coccyx_gap_mm=dc)
def score(r):
    return r['sacrum_gap_mm']+r['coccyx_gap_mm']+.03*np.hypot(r['dy_mm'],r['dz_mm'])+.005*abs(r['angle_deg'])
def penalty(r):
    return 10*(int(r['sacrum_collision'])+int(r['coccyx_collision']))+score(r)
def ok(r):
    return not r['sacrum_collision'] and not r['coccyx_collision'] and .01<=r['sacrum_gap_mm']<=.75 and .01<=r['coccyx_gap_mm']<=.75
results=[evaluate(a,y,z) for a in range(-15,16,5) for y in np.arange(-2,2.01,.5) for z in np.arange(-2,2.01,.5)]
seeds=sorted(results,key=penalty)[:5]
for r in seeds:
    for da in [-2,0,2]:
        for dy in [-.2,0,.2]:
            for dz in [-.2,0,.2]:
                results.append(evaluate(r['angle_deg']+da,r['dy_mm']+dy,r['dz_mm']+dz))
valid=[]
for r in sorted(filter(ok,results),key=score):
    m=trimesh.Trimesh(vertices=geometry(r['angle_deg'],r['dy_mm'],r['dz_mm']),faces=f,process=False)
    def contained(other,closed):
        pts=other.vertices
        pts=pts[np.all((pts>=closed.bounds[0])&(pts<=closed.bounds[1]),axis=1)]
        return bool(closed.contains(pts).any()) if len(pts) else False
    if not contained(s,m) and not contained(c,m) and not contained(m,c):
        valid.append(r)
best=valid[0] if valid else None
report=dict(tested=len(results),accepted=len(valid),best=best,closest=sorted(results,key=penalty)[:3],manual_review_required=True,runtime_integrated=False,notes='Engineering contact tolerance only. Rigid joint correction preserves source shape. No publication.')
(root/'joint-fit-report.json').write_text(json.dumps(report,indent=2))
print('B2_JOINT_REPORT',json.dumps(report))
if best:
    p=geometry(best['angle_deg'],best['dy_mm'],best['dz_mm'])
    m=trimesh.Trimesh(vertices=p,faces=f,process=False)
    assert m.is_watertight and m.is_winding_consistent and m.volume>0
    (root/'fitted-joint.json').write_text(json.dumps(dict(vertices=p.tolist(),faces=f.tolist(),units='mm',license='CC BY-SA 4.0')))
    with (root/'ATTRIBUTION.txt').open('a') as h:
        h.write('Additional modification: rigid alignment of sacrococcygeal symphysis. Derived joint mesh CC BY-SA 4.0.\n')
