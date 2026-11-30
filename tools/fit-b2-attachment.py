"""Diagnostic local attachment correction. No runtime edits."""
import runpy, json, pathlib, base64
import numpy as np
from scipy.ndimage import map_coordinates
from scipy.spatial import cKDTree
import trimesh
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt

g=runpy.run_path('tools/register-b2-zanatomy.py')
target=g['target']; old=g['old']; aligned=g['aligned']; objects=g['objects']
c=aligned['Coccyx']; j=aligned['Sacrococcygeal symphysis']; s=aligned['Sacrum']
out=pathlib.Path('b2-fit')
# Use distal native sacral surface, not old coccyx size or outline.
distal=target[target[:,2]<=target[:,2].min()+5]
assert len(distal)>=5
native_anchor=np.median(distal,axis=0)
# The source joint surface closest to its sacrum defines its superior attachment.
dj=cKDTree(s).query(j)[0]
source_anchor=np.median(j[dj<=np.quantile(dj,.25)],axis=0)
translation=native_anchor-source_anchor
direction=c.mean(0)-source_anchor; direction/=np.linalg.norm(direction)
assert direction[2]<-.5
rows=json.loads(pathlib.Path('sdf-regions/sacral.json').read_text())
row=next(r for r in rows if r[0]==195)
_,origin,shape,encoded,*meta=row
step=meta[0] if meta else 2
quant=meta[1] if len(meta)>1 else .125
origin=np.array(origin)
grid=np.frombuffer(base64.b64decode(encoded),dtype='<i2').reshape(shape).astype(float)*quant
def field(points):
    coord=(points-origin)/step
    valid=np.all((coord>=0)&(coord<=np.array(shape)-1),axis=1)
    result=np.full(len(points),np.nan)
    result[valid]=map_coordinates(grid,coord[valid].T,order=1,mode='nearest')
    return result
faces=np.asarray(objects['Coccyx'].faces)
jointfaces=np.asarray(objects['Sacrococcygeal symphysis'].faces)
# Deterministic dense surface samples: vertices plus barycentric subdivision.
def surface(v,f):
    tri=v[f]
    return np.concatenate([v]+[(i*tri[:,0]+k*tri[:,1]+(5-i-k)*tri[:,2])/5 for i in range(6) for k in range(6-i)])
samples=surface(c,faces)
nativefaces=np.asarray(g['native']['195']['faces'])
native_samples=surface(target,nativefaces)
results=[]
for extra in np.arange(0,8.01,.5):
    shift=translation+direction*extra
    cv=c+shift
    ds=field(samples+shift)
    covered=np.isfinite(ds)
    # Sacral points inside the closed coccyx are a reciprocal penetration check.
    near=native_samples[np.all((native_samples>=cv.min(0)-2)&(native_samples<=cv.max(0)+2),axis=1)]
    mesh=trimesh.Trimesh(vertices=cv,faces=faces,process=False)
    signed=trimesh.proximity.signed_distance(mesh,near) if len(near) else np.array([])
    penetration=float(max(0,signed.max())) if len(signed) else 0
    m=float(np.nanmin(ds)) if covered.any() else None
    gap=float(cKDTree(target).query(cv)[0].min())
    # No automatic acceptance: SDF is sampled, uncovered points are not proven clear.
    result=dict(extra_mm=float(extra),shift_mm=shift.tolist(),sdf_min_mm=m,sdf_covered=int(covered.sum()),samples=len(ds),reciprocal_penetration_mm=penetration,nearest_vertex_mm=gap)
    results.append(result)
    print('B2_LOCAL_CANDIDATE',json.dumps(result))
valid=[r for r in results if r['sdf_min_mm'] is not None and r['sdf_min_mm']>=.5 and r['reciprocal_penetration_mm']<=.1]
best=valid[0] if valid else min(results,key=lambda r: (r['reciprocal_penetration_mm']+max(0,.5-(r['sdf_min_mm'] if r['sdf_min_mm'] is not None else -100)),r['extra_mm']))
shift=np.array(best['shift_mm']); cv=c+shift; jv=j+shift
report=dict(native_anchor_mm=native_anchor.tolist(),source_anchor_mm=source_anchor.tolist(),direction=direction.tolist(),candidate=best,sampled_threshold_met=bool(valid),manual_review_required=True,collision_verified=False,notes='SDF outside domain untested; vertex gap is not exact clearance; no runtime changes.')
(out/'local-report.json').write_text(json.dumps(report,indent=2))
print('B2_LOCAL_REPORT',json.dumps(report))
fig,axs=plt.subplots(1,2,figsize=(10,8))
for ax,k in zip(axs,[0,1]):
    for v,color,label in [(target,'gray','Native sacrum'),(old,'orange','Old coccyx'),(c,'steelblue','Global fit'),(cv,'green','Local fit'),(jv,'purple','Source joint')]:
        ax.scatter(v[:,k],v[:,2],s=1,c=color,alpha=.7,label=label)
    ax.set_ylim(min(cv[:,2].min(),old[:,2].min())-5,target[:,2].min()+45)
    ax.set_aspect('equal'); ax.legend(); ax.set_xlabel('XY'[k]+' (mm)'); ax.set_ylabel('Z (mm)')
fig.savefig(out/'local-overlay.png',dpi=180)
