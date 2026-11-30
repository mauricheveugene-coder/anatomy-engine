import json,base64,re,pathlib
import numpy as np
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from mpl_toolkits.mplot3d.art3d import Poly3DCollection
s=pathlib.Path('skeleton-data.js').read_text()
# Read the existing packed coordinates and bone metadata via Node rather than guessing JS syntax.
import subprocess
j=json.loads(subprocess.check_output(['node','-e',"const fs=require('fs'),vm=require('vm');const d=vm.runInNewContext(fs.readFileSync('skeleton-data.js','utf8')+'\\n;({raw,ix,bones})',{atob:s=>Buffer.from(s,'base64').toString('binary')});console.log(JSON.stringify(d))"]))
v=np.frombuffer(base64.b64decode(j['raw']),dtype='<i2').reshape(-1,3)/10
ix=np.frombuffer(base64.b64decode(j['ix']),dtype='<u2')
bones=j['bones'];d=json.loads(pathlib.Path('articular-c15-shells/articular-data.json').read_text())
ids=[0,101,195,199]
for name,show in [('before',False),('after',True)]:
 fig=plt.figure(figsize=(8,7),facecolor='#141414');ax=fig.add_subplot(111,projection='3d',facecolor='#141414')
 for i in ids:
  b=bones[i];t=v[ix[b[4]:b[4]+b[5]].reshape(-1,3).astype(int)+b[6]]
  ax.add_collection3d(Poly3DCollection(t,facecolor='#dfd0b1',edgecolor='none',alpha=.92))
 if show:
  for m in d['meshes']+[json.loads(pathlib.Path('articular-c15-shells/pubic-disc.json').read_text())['mesh']]:
   vv=np.array(m['v']).reshape(-1,3);tt=np.array(m['tri']).reshape(-1,3)
   ax.add_collection3d(Poly3DCollection(vv[tt],facecolor='#55c6e7',edgecolor='none'))
 allpts=np.array([bones[i][k] for i in ids for k in [2,3]]);lo=allpts.min(0);hi=allpts.max(0);mid=(lo+hi)/2
 ax.set_xlim(mid[0]-180,mid[0]+180);ax.set_ylim(mid[1]-180,mid[1]+180);ax.set_zlim(lo[2]-10,hi[2]+10);ax.set_box_aspect((360,360,hi[2]-lo[2]+20));ax.view_init(elev=12,azim=-82);ax.set_axis_off()
 fig.subplots_adjust(0,0,1,1);fig.savefig('articular-c15-preview/'+name+'.png',dpi=150,facecolor=fig.get_facecolor());plt.close(fig)
