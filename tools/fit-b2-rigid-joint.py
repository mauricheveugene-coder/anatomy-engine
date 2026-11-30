"""B2.4 rigid joint-centered rotation search. Diagnostic, not runtime."""
import runpy, pathlib, json, numpy as np, trimesh
from scipy.spatial import cKDTree
from scipy.spatial.transform import Rotation
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
g=runpy.run_path('tools/register-b2-zanatomy.py')
target=g['target']; old=g['old']; aligned=g['aligned']; objects=g['objects']
native=g['native']; out=pathlib.Path('b2-fit')
sac=trimesh.Trimesh(vertices=target,faces=native['195']['faces'],process=True)
c=aligned['Coccyx']; j=aligned['Sacrococcygeal symphysis']; s=aligned['Sacrum']
mid=float((target[:,0].min()+target[:,0].max())/2)
a=np.median(target[target[:,2]<=target[:,2].min()+5],axis=0); a[0]=mid
dj=cKDTree(s).query(j)[0]
b=np.median(j[dj<=np.quantile(dj,.25)],axis=0); b[0]=(j[:,0].min()+j[:,0].max())/2
cm=trimesh.collision.CollisionManager(); cm.add_object('native_sacrum',sac)
def mesh(name,v):
    return trimesh.Trimesh(vertices=v,faces=objects[name].faces,process=False)
def transformed(angle,dy,dz):
    rot=Rotation.from_euler('x',angle,degrees=True)
    shift=a+np.array([0,dy,dz])
    return rot.apply(c-b)+shift,rot.apply(j-b)+shift
def evaluate(angle,dy,dz):
    cv,jv=transformed(angle,dy,dz)
    co=mesh('Coccyx',cv); jo=mesh('Sacrococcygeal symphysis',jv)
    hit=bool(cm.in_collision_single(co)); jhit=bool(cm.in_collision_single(jo))
    gap=float(cm.min_distance_single(co)); jgap=float(cm.min_distance_single(jo))
    return dict(angle_deg=float(angle),dy_mm=float(dy),dz_mm=float(dz),bone_collision=hit,joint_collision=jhit,bone_gap_mm=gap,joint_gap_mm=jgap)
def eligible(r):
    return not r['bone_collision'] and not r['joint_collision'] and .5<=r['bone_gap_mm']<=6 and 0<=r['joint_gap_mm']<=2
def score(r):
    return r['joint_gap_mm']+.12*np.hypot(r['dy_mm'],r['dz_mm'])+.025*abs(r['angle_deg'])
results=[evaluate(angle,dy,dz) for angle in range(-30,31,5) for dy in range(-6,7,2) for dz in range(-6,5)]
coarse_valid=sorted([r for r in results if eligible(r)],key=score)
def penalty(r):
    return 100*int(r['bone_collision'])+30*int(r['joint_collision'])+max(0,.5-r['bone_gap_mm'])+max(0,r['bone_gap_mm']-6)+max(0,r['joint_gap_mm']-2)+.01*abs(r['angle_deg'])
seeds=coarse_valid[:3] or sorted(results,key=penalty)[:3]
for seed in seeds:
    for da in [-2,0,2]:
        for dy in [-.5,0,.5]:
            for dz in [-.5,0,.5]:
                results.append(evaluate(seed['angle_deg']+da,seed['dy_mm']+dy,seed['dz_mm']+dz))
valid=[]
for r in sorted([r for r in results if eligible(r)],key=score):
    cv,jv=transformed(r['angle_deg'],r['dy_mm'],r['dz_mm'])
    co=mesh('Coccyx',cv); jo=mesh('Sacrococcygeal symphysis',jv)
    contained=[]
    for m in [co,jo]:
        near=target[np.all((target>=m.bounds[0]-1)&(target<=m.bounds[1]+1),axis=1)]
        contained.append(int(m.contains(near).sum()) if len(near) else 0)
    if sum(contained)==0:
        r['native_vertices_inside_bone_and_joint']=contained
        valid.append(r)
best=valid[0] if valid else None
report=dict(tested=len(results),accepted=len(valid),best=best,nearest_rejected=sorted(results,key=penalty)[:5],source_joint_preserved=True,manual_review_required=True,notes='Engineering search bounds, not clinical validation; source shape unchanged. No runtime edits.')
(out/'rigid-report.json').write_text(json.dumps(report,indent=2))
print('B2_RIGID_REPORT',json.dumps(report))
if best:
    cv,jv=transformed(best['angle_deg'],best['dy_mm'],best['dz_mm'])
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
    fig.savefig(out/'rigid-overlay.png',dpi=180)
    with (out/'ATTRIBUTION.txt').open('a') as f:
        f.write('Additional modifications: rigid rotation and translation; candidate meshes and overlay licensed CC BY-SA 4.0.\n')
