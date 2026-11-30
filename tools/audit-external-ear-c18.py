import pathlib,zipfile,json,collections
import numpy as np
import trimesh
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from mpl_toolkits.mplot3d.art3d import Poly3DCollection
out=pathlib.Path('ear-reference');out.mkdir(exist_ok=True)
with zipfile.ZipFile('bodyparts.zip') as z:
 hits=[n for n in z.namelist() if pathlib.PurePosixPath(n).name.lower()=='fj2811.obj']
 assert len(hits)==1,hits
 (out/'FJ2811.obj').write_bytes(z.read(hits[0]))
m=trimesh.load(out/'FJ2811.obj',force='mesh',process=True)
parts=m.split(only_watertight=False)
report={'source':'BodyParts3D FJ2811, FMA52781 External ear — tissue identity not verified','components':[]}
for i,p in enumerate(parts):
 report['components'].append({'index':i,'vertices':len(p.vertices),'faces':len(p.faces),'bounds':p.bounds.tolist(),'watertight':bool(p.is_watertight),'winding':bool(p.is_winding_consistent),'volumeMm3':float(p.volume),'areaMm2':float(p.area)})
print('C18_REFERENCE '+json.dumps(report))
(out/'report.json').write_text(json.dumps(report,indent=2))
for side,sign in [('left',1),('right',-1)]:
 selected=[p for p in parts if sign*p.centroid[0]>0]
 if not selected:continue
 v=np.concatenate([p.vertices for p in selected]);lo=v.min(0)-3;hi=v.max(0)+3
 fig=plt.figure(figsize=(7,7),facecolor='#141414');ax=fig.add_subplot(111,projection='3d',facecolor='#141414')
 for p in selected:
  c=Poly3DCollection(p.triangles,facecolor='#d6ac80',edgecolor='#5c5044',linewidth=.08,alpha=.95)
  ax.add_collection3d(c)
 ax.set_xlim(lo[0],hi[0]);ax.set_ylim(lo[1],hi[1]);ax.set_zlim(lo[2],hi[2]);ax.set_box_aspect(hi-lo);ax.view_init(elev=7,azim=-12 if sign>0 else 192);ax.set_axis_off()
 fig.subplots_adjust(0,0,1,1);fig.savefig(out/(side+'.png'),dpi=140,facecolor=fig.get_facecolor());plt.close(fig)
