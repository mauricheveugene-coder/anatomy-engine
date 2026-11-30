import pathlib, json, hashlib
import numpy as np
import trimesh
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
p=pathlib.Path('b2-source/SACRUM.stl')
m=trimesh.load_mesh(p,process=True)
assert len(m.faces)>1000 and np.isfinite(m.vertices).all()
parts=sorted(m.split(only_watertight=False),key=lambda c:len(c.faces),reverse=True)
def stats(c):
    return dict(vertices=len(c.vertices),faces=len(c.faces),bounds=c.bounds.tolist(),extents=c.extents.tolist(),watertight=bool(c.is_watertight),volume=float(c.volume),center=c.centroid.tolist())
report=dict(sha256=hashlib.sha256(p.read_bytes()).hexdigest(),mesh=stats(m),components=len(parts),parts=[stats(c) for c in parts[:50]])
pathlib.Path('b2-source/report.json').write_text(json.dumps(report,indent=2))
print(json.dumps(report))
# Orthographic projections of actual source geometry, colored by connected component.
fig,axs=plt.subplots(1,3,figsize=(15,6))
for ax,(i,j) in zip(axs,[(0,1),(0,2),(1,2)]):
    for k,c in enumerate(parts[:50]):
        ax.scatter(c.vertices[:,i],c.vertices[:,j],s=.25,label=str(k))
    ax.set_aspect('equal');ax.set_xlabel('XYZ'[i]+' (mm)');ax.set_ylabel('XYZ'[j]+' (mm)')
fig.savefig('b2-source/projections.png',dpi=180)

# Measure the distal profile in 2 mm slabs. CT z is provisionally treated
# as superior/inferior; verify against the sacral geometry before cutting.
profile=[]
for z in np.arange(m.bounds[0,2]+1,m.bounds[1,2],2):
    section=m.section(plane_origin=[0,0,z],plane_normal=[0,0,1])
    if section is None: continue
    pts=section.vertices
    loops=[]
    for loop in section.discrete:
        if len(loop)<4: continue
        xy=loop[:,:2]
        area=abs(np.dot(xy[:,0],np.roll(xy[:,1],1))-np.dot(xy[:,1],np.roll(xy[:,0],1)))/2
        loops.append(dict(area=float(area),center=xy.mean(axis=0).tolist(),width=float(np.ptp(xy[:,0])),depth=float(np.ptp(xy[:,1]))))
    profile.append(dict(z=float(z),loops=sorted(loops,key=lambda x:x['area'],reverse=True)))
pathlib.Path('b2-source/distal-profile.json').write_text(json.dumps(profile,indent=2))
print('DISTAL_PROFILE '+json.dumps(profile[:35]))
