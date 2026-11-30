"""Register Z-Anatomy sacrum to native sacrum; diagnostic only, never modify runtime."""
import json, pathlib
import numpy as np
from scipy.spatial import cKDTree
from scipy.spatial.transform import Rotation
from scipy.optimize import least_squares
import trimesh
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt

root=pathlib.Path('b2-zanatomy')
out=pathlib.Path('b2-fit'); out.mkdir(exist_ok=True)
objects={}
for path in root.glob('object-*.json'):
    d=json.loads(path.read_text())
    if d['name'] in ('Sacrum','Coccyx','Sacrococcygeal symphysis'):
        objects[d['name']]=trimesh.Trimesh(vertices=np.array(d['vertices'])*1000,faces=d['faces'],process=True)
assert len(objects)==3
native=json.loads(pathlib.Path('b2-candidates/native-bones.json').read_text())
target=np.asarray(native['195']['vertices'],dtype=float)
old=np.asarray(native['199']['vertices'],dtype=float)
source=np.asarray(objects['Sacrum'].vertices)
assert objects['Coccyx'].is_watertight
assert np.ptp(source[:,2])>50 and np.ptp(target[:,2])>50
rng=np.random.default_rng(42)
def sample(x,n):
    return x[rng.choice(len(x),min(n,len(x)),replace=False)]
# Fit upper/middle sacrum, excluding distal joint from the objective.
s=sample(source[source[:,2]>np.min(source[:,2])+0.16*np.ptp(source[:,2])],3500)
t=sample(target[target[:,2]>np.min(target[:,2])+0.16*np.ptp(target[:,2])],3500)
tree=cKDTree(t)
center=s.mean(0)
scale0=np.ptp(t[:,0])/np.ptp(s[:,0])
assert .4<scale0<2.5
def apply(p,x,sign):
    return Rotation.from_rotvec(p[:3]).apply((x-center)*sign*np.exp(p[6]))+p[3:6]
results=[]
for sign in [np.array([1,1,1]),np.array([-1,-1,1])]:
    def residual(p):
        a=apply(p,s,sign)
        _,idx=tree.query(a)
        _,rev=cKDTree(a).query(t)
        return np.r_[(a-t[idx]).ravel(),(a[rev]-t).ravel()]
    p0=np.r_[np.zeros(3),t.mean(0),np.log(scale0)]
    lo=np.r_[[-.55]*3, t.mean(0)-60, np.log(scale0*.7)]
    hi=np.r_[[.55]*3, t.mean(0)+60, np.log(scale0*1.3)]
    p=least_squares(residual,p0,bounds=(lo,hi),loss='soft_l1',f_scale=3,max_nfev=55).x
    a=apply(p,source,sign)
    d=cKDTree(target).query(a)[0]; e=cKDTree(a).query(target)[0]
    score=float(np.sqrt((np.mean(d*d)+np.mean(e*e))/2))
    results.append((score,sign,p))
    print('B2_FIT_CANDIDATE',json.dumps(dict(sign=sign.tolist(),rmse=score,median=float(np.median(d)),p95=float(np.percentile(d,95)),scale=float(np.exp(p[6])))))
score,sign,p=min(results,key=lambda x:x[0])
aligned={name:apply(p,np.asarray(mesh.vertices),sign) for name,mesh in objects.items()}
c=aligned['Coccyx']; j=aligned['Sacrococcygeal symphysis']
dist=cKDTree(target).query(c)[0]
# Vertex proximity is not a signed collision test; never auto-approve.
report=dict(rmse_mm=score,scale=float(np.exp(p[6])),orientation=sign.tolist(),rotation=p[:3].tolist(),coccyx_bounds_mm=[c.min(0).tolist(),c.max(0).tolist()],old_bounds_mm=[old.min(0).tolist(),old.max(0).tolist()],nearest_native_sacrum_vertex_mm=float(dist.min()),manual_review_required=True,collision_verified=False)
(out/'report.json').write_text(json.dumps(report,indent=2))
print('B2_FIT_REPORT',json.dumps(report))
fig,axs=plt.subplots(1,2,figsize=(11,9))
for ax,k in zip(axs,[0,1]):
    for v,color,label in [(target,'gray','Native sacrum'),(aligned['Sacrum'],'steelblue','Source sacrum aligned'),(old,'orange','Native coccyx'),(c,'green','Source coccyx aligned'),(j,'purple','Source joint')]:
        ax.scatter(v[:,k],v[:,2],s=1,alpha=.6,c=color,label=label)
    ax.set_aspect('equal'); ax.legend(); ax.set_xlabel('XY'[k]+' (mm)'); ax.set_ylabel('Z (mm)')
fig.savefig(out/'overlay.png',dpi=180)
# Diagnostic image derives from Z-Anatomy / BodyParts3D; include attribution.
(out/'ATTRIBUTION.txt').write_text('Z-Anatomy - The libre 3D atlas of anatomy - CC BY-SA 4.0\nBodyParts3D - The Database Center for Life Science - CC BY-SA 2.1 Japan\nhttps://github.com/Z-Anatomy/Models-of-human-anatomy/blob/master/License.txt\nhttps://creativecommons.org/licenses/by-sa/4.0/\nModification: coordinate registration and diagnostic projection. Derived overlay licensed CC BY-SA 4.0.\n')
