"""B2.3 triangle-level clearance and midline diagnostic; never publish runtime."""
import runpy, pathlib, json, numpy as np, trimesh
from scipy.spatial import cKDTree
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt

g=runpy.run_path('tools/register-b2-zanatomy.py')
target=g['target']; old=g['old']; aligned=g['aligned']; objects=g['objects']
native=g['native']; out=pathlib.Path('b2-fit')
sac=trimesh.Trimesh(vertices=target,faces=native['195']['faces'],process=True)
c=aligned['Coccyx']; j=aligned['Sacrococcygeal symphysis']; s=aligned['Sacrum']
# Midline from the full native sacrum, not the asymmetric nearest-vertex subset.
mid=float((target[:,0].min()+target[:,0].max())/2)
distal=target[target[:,2]<=target[:,2].min()+5]
a=np.median(distal,axis=0)
a[0]=mid
# Source superior joint surface is estimated from proximity, symmetrized on X.
dj=cKDTree(s).query(j)[0]
b=np.median(j[dj<=np.quantile(dj,.25)],axis=0)
b[0]=(j[:,0].min()+j[:,0].max())/2
base=a-b
cm=trimesh.collision.CollisionManager()
cm.add_object('native_sacrum',sac)
def mesh(name,v):
    return trimesh.Trimesh(vertices=v,faces=objects[name].faces,process=False)
def evaluate(shift):
    co=mesh('Coccyx',c+shift); jo=mesh('Sacrococcygeal symphysis',j+shift)
    hit=bool(cm.in_collision_single(co))
    jhit=bool(cm.in_collision_single(jo))
    gap=float(cm.min_distance_single(co))
    jgap=float(cm.min_distance_single(jo))
    # Reciprocal containment sample on native sacral vertices near closed coccyx.
    near=target[np.all((target>=co.bounds[0]-1)&(target<=co.bounds[1]+1),axis=1)]
    inside=int(co.contains(near).sum()) if len(near) else 0
    return dict(shift_mm=shift.tolist(),bone_triangle_collision=hit,bone_surface_distance_mm=gap,joint_triangle_collision=jhit,joint_surface_distance_mm=jgap,native_vertices_inside_coccyx=inside)
results=[]
# Preserve source shape and joint relationship; allow only local translations.
for dy in np.arange(-3,3.01,.5):
    for dz in np.arange(-2,3.01,.5):
        shift=base+np.array([0,dy,dz])
        r=evaluate(shift)
        r['delta_yz_mm']=[float(dy),float(dz)]
        results.append(r)
# Prefer no bone intersection, no joint triangle intersection, small gap and minimal translation.
valid=[r for r in results if not r['bone_triangle_collision'] and not r['joint_triangle_collision'] and r['native_vertices_inside_coccyx']==0 and .5<=r['bone_surface_distance_mm']<=6 and 0<=r['joint_surface_distance_mm']<=2]
def score(r):
    dy,dz=r['delta_yz_mm']
    return r['joint_surface_distance_mm']+0.12*np.hypot(dy,dz)
best=min(valid,key=score) if valid else None
report=dict(native_midline_mm=mid,base_shift_mm=base.tolist(),tested=len(results),accepted_candidates=len(valid),best=best,manual_review_required=True,notes='Triangle intersection and minimum surface distance from FCL; native sacrum need not be watertight. Joint gap bounds are engineering diagnostic thresholds, not clinical validation.')
(out/'triangle-report.json').write_text(json.dumps(report,indent=2))
(out/'triangle-candidates.json').write_text(json.dumps(results))
print('B2_TRIANGLE_REPORT',json.dumps(report))
if best is not None:
    shift=np.array(best['shift_mm']); cv=c+shift; jv=j+shift
    # Export candidate only; downstream integration must be explicit.
    for name,v,filename in [('Coccyx',cv,'candidate-coccyx.json'),('Sacrococcygeal symphysis',jv,'candidate-joint.json')]:
        m=mesh(name,v)
        assert m.is_watertight and m.is_winding_consistent and m.volume>0
        (out/filename).write_text(json.dumps(dict(vertices=v.tolist(),faces=m.faces.tolist(),units='mm',license='CC BY-SA 4.0')))
    fig,axs=plt.subplots(1,2,figsize=(10,8))
    for ax,k in zip(axs,[0,1]):
        for v,color,label in [(target,'gray','Native sacrum'),(old,'orange','Old coccyx'),(cv,'green','Candidate coccyx'),(jv,'purple','Source joint')]:
            ax.scatter(v[:,k],v[:,2],s=1,c=color,alpha=.7,label=label)
        ax.set_ylim(min(cv[:,2].min(),old[:,2].min())-5,target[:,2].min()+45)
        ax.set_aspect('equal'); ax.legend(); ax.set_xlabel('XY'[k]+' (mm)'); ax.set_ylabel('Z (mm)')
    fig.savefig(out/'triangle-overlay.png',dpi=180)
    with (out/'ATTRIBUTION.txt').open('a') as f:
        f.write('Additional modifications: local rigid translation; candidate bone and joint meshes. Derived candidate meshes and overlay licensed CC BY-SA 4.0.\n')
