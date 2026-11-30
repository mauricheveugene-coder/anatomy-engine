# Register the CT sacrum to native sacrum; preserve the CT distal shape.
import json, pathlib, numpy as np, trimesh
from scipy.spatial import cKDTree
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation
out=pathlib.Path('b2-candidates')
native=json.loads((out/'native-bones.json').read_text())
target=np.asarray(native['195']['vertices']); old=np.asarray(native['199']['vertices'])
src=trimesh.load_mesh('b2-source/SACRUM.stl',process=True)
# CT anterior direction is opposite to engine y (distal tip bends anterior).
# Enumerate proper axis sign combinations rather than assuming handedness.
v=np.asarray(src.vertices); upper=v[v[:,2]>1025]; tgt=target[target[:,2]>795]
rng=np.random.default_rng(42); upper=upper[rng.choice(len(upper),min(12000,len(upper)),replace=False)]
tree=cKDTree(tgt); best=None
for signs in [(1,1,1),(-1,-1,1)]:
    q=upper*np.array(signs); center=q.mean(0); q-=center
    scale=np.ptp(tgt[:,0])/np.ptp(q[:,0])
    def transform(p,x):
        return Rotation.from_rotvec(p[:3]).apply(x*np.exp(p[6]))+p[3:6]
    def residual(p):
        a=transform(p,q); d,ids=tree.query(a); return (a-tgt[ids]).ravel()
    p=np.r_[np.zeros(3),tgt.mean(0),np.log(scale)]
    fit=least_squares(residual,p,loss='soft_l1',f_scale=3,max_nfev=60)
    a=transform(fit.x,q); d,_=tree.query(a)
    reverse=cKDTree(a).query(tgt)[0]
    score=float(np.mean(np.minimum(d,15)**2)+np.mean(np.minimum(reverse,15)**2))
    print('REGISTRATION',json.dumps(dict(signs=signs,score=score,median=float(np.median(d)),p95=float(np.percentile(d,95)),scale=float(np.exp(fit.x[6])),rotation=fit.x[:3].tolist())))
    if best is None or score<best[0]:best=(score,signs,center,fit.x)
score,signs,center,p=best
for z in [1012,1015,1018]:
    m=trimesh.load_mesh(out/f'coccyx-{z}.stl',process=True)
    m.vertices=transform(p,np.asarray(m.vertices)*np.array(signs)-center)
    m.export(out/f'aligned-{z}.stl')
    print('ALIGNED',json.dumps(dict(cutZ=z,bounds=m.bounds.tolist(),extents=m.extents.tolist(),nativeOldBounds=[old.min(0).tolist(),old.max(0).tolist()])))
(out/'registration.json').write_text(json.dumps(dict(score=score,signs=signs,center=center.tolist(),parameters=p.tolist()),indent=2))
# Overlay actual aligned meshes with native sacrum, not a generated illustration.
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
fig,axs=plt.subplots(1,2,figsize=(10,8))
for ax,k in zip(axs,[0,1]):
    ax.scatter(target[:,k],target[:,2],s=.7,c='gray',label='Native sacrum')
    ax.scatter(old[:,k],old[:,2],s=1,c='orange',label='B1')
    for z,col in [(1012,'green'),(1015,'blue'),(1018,'purple')]:
        m=trimesh.load_mesh(out/f'aligned-{z}.stl')
        ax.scatter(m.vertices[:,k],m.vertices[:,2],s=.5,c=col,label=str(z))
    ax.set_aspect('equal');ax.legend()
fig.savefig(out/'registration.png',dpi=180)
