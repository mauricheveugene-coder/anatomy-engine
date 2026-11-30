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

# Export source surface itself as lightweight SVG for inspection, not a
# reconstructed silhouette. Render both orthographic views of distal 65 mm.
from matplotlib.collections import PolyCollection
v=np.asarray(m.vertices); tri=v[m.faces]
distal=tri[tri[:,:,2].min(axis=1)<m.bounds[0,2]+65]
fig,axes=plt.subplots(1,2,figsize=(11,9))
for ax,h,depth,name in [(axes[0],0,1,'Coronal'),(axes[1],1,0,'Sagittal')]:
    order=np.argsort(distal[:,:,depth].mean(axis=1))
    faces=distal[order][:,:,[h,2]]
    normals=np.cross(distal[order,1]-distal[order,0],distal[order,2]-distal[order,0])
    light=np.abs(normals[:,depth])/np.maximum(np.linalg.norm(normals,axis=1),1e-12)
    shades=.45+.45*light
    colors=np.column_stack([shades,shades*.9,shades*.76])
    ax.add_collection(PolyCollection(faces,facecolors=colors,edgecolors='none'))
    ax.autoscale();ax.set_aspect('equal');ax.set_title(name)
    ax.set_ylabel('CT Z (mm)')
    ax.set_yticks(np.arange(975,1041,5));ax.grid(alpha=.22)
fig.tight_layout()
fig.savefig('b2-source/distal-views.png',dpi=180)
# Compare candidate cut profiles without asserting a fused anatomical boundary.
for z in [1008,1012,1016,1020]:
    section=m.section(plane_origin=[0,0,z],plane_normal=[0,0,1])
    print('CUT_CANDIDATE',z,'height',z-m.bounds[0,2],'section_bounds',section.bounds.tolist() if section is not None else None)
