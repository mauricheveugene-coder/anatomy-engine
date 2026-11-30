import json,pathlib,numpy as np,trimesh
from scipy.spatial import cKDTree
out=pathlib.Path('b2-zanatomy')
objects={}
for p in out.glob('object-*.json'):
    d=json.loads(p.read_text())
    if d['name'] not in ['Coccyx','Sacrum','Sacrococcygeal symphysis']:continue
    m=trimesh.Trimesh(vertices=d['vertices'],faces=d['faces'],process=True)
    objects[d['name']]=m
    print('B2_MESH',json.dumps(dict(name=d['name'],vertices=len(m.vertices),triangles=len(m.faces),bounds=m.bounds.tolist(),extents=m.extents.tolist(),watertight=bool(m.is_watertight),components=len(m.split(only_watertight=False)),volume=float(m.volume))))
assert len(objects)==3
for a,b in [('Coccyx','Sacrum'),('Coccyx','Sacrococcygeal symphysis'),('Sacrum','Sacrococcygeal symphysis')]:
    d=cKDTree(objects[b].vertices).query(objects[a].vertices)[0]
    print('B2_DISTANCE',a,b,float(d.min()))
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
fig,axs=plt.subplots(1,3,figsize=(14,7))
for ax,(i,j) in zip(axs,[(0,1),(0,2),(1,2)]):
    for name,m in objects.items():ax.scatter(m.vertices[:,i],m.vertices[:,j],s=1,label=name)
    ax.set_aspect('equal');ax.set_xlabel('XYZ'[i]);ax.set_ylabel('XYZ'[j]);ax.legend()
fig.savefig(out/'source-comparison.png',dpi=180)
