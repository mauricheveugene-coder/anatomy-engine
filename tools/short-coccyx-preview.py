import json,numpy as np,matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.collections import PolyCollection
import trimesh
d=json.load(open('comparison/meshes.json'))
s=trimesh.Trimesh(vertices=d['sac']['v'],faces=d['sac']['f'],process=True)
for label,name in [('old','before'),('after','after')]:
 c=trimesh.Trimesh(vertices=d[label]['v'],faces=d[label]['f'],process=False)
 assert c.is_watertight and c.is_winding_consistent and c.volume>0
 cm=trimesh.collision.CollisionManager();cm.add_object('sacrum',s)
 if label=='after': assert not cm.in_collision_single(c)
 fig,ax=plt.subplots(figsize=(3,4),dpi=140,facecolor='#19191b');ax.set_facecolor('#19191b')
 polys=[];colors=[];depth=[]
 for mesh in [s,c]:
  tri=mesh.triangles
  norm=mesh.face_normals
  shade=np.clip(.54+.40*(norm@np.array([.78,-.32,.53])),.30,1)
  polys.extend(tri[:,:,[1,2]]*[-1,1]);colors.extend(shade[:,None]*np.array([.90,.84,.72]));depth.extend(tri[:,:,0].mean(axis=1))
 order=np.argsort(depth)
 ax.add_collection(PolyCollection(np.array(polys)[order],facecolors=np.array(colors)[order],edgecolors='none',antialiased=False))
 ax.set_xlim(-18,65);ax.set_ylim(742,870);ax.set_aspect('equal');ax.axis('off');fig.subplots_adjust(0,0,1,1)
 fig.savefig('comparison/'+name+'.png',dpi=140);plt.close(fig)
