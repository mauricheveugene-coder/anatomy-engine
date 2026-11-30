import pathlib,subprocess,json,base64,sys
import numpy as np
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from mpl_toolkits.mplot3d.art3d import Poly3DCollection
data=json.loads(subprocess.check_output(['node','-e',"const fs=require('fs'),vm=require('vm');const d=vm.runInNewContext(fs.readFileSync('skeleton-data.js','utf8')+'\\n;({raw,ix,bones})',{atob:s=>Buffer.from(s,'base64').toString('binary')});console.log(JSON.stringify(d))"]))
v=np.frombuffer(base64.b64decode(data['raw']),dtype='<i2').reshape(-1,3)/10
ix=np.frombuffer(base64.b64decode(data['ix']),dtype='<u2')
bones=data['bones']
meshes=json.loads(pathlib.Path(sys.argv[1] if len(sys.argv)>1 else 'auricle-data.json').read_text())['meshes']
assert meshes
meshes=[m for m in meshes if m['side']=='left'];vv=np.concatenate([np.array(m['v']).reshape(-1,3) for m in meshes]);lo=vv.min(axis=0)-[20,20,20];hi=vv.max(axis=0)+[20,20,20]
ids=[i for i,b in enumerate(bones) if any(w in b[0].lower() for w in ['temporal','parietal','zygomatic','occipital'])]
out=pathlib.Path('auricle-comparison');out.mkdir(exist_ok=True)
for name,show in [('before',False),('after',True)]:
 fig=plt.figure(figsize=(7,7),facecolor='#141414');ax=fig.add_subplot(111,projection='3d',facecolor='#141414')
 for i in ids:
  b=bones[i];t=v[ix[b[4]:b[4]+b[5]].reshape(-1,3).astype(int)+b[6]]
  t=t[np.all((t.mean(axis=1)>=lo)&(t.mean(axis=1)<=hi),axis=1)]
  ax.add_collection3d(Poly3DCollection(t,facecolor='#dfd0b1',edgecolor='none',alpha=.38))
 if show:
  for m in meshes:
   t=np.array(m['v']).reshape(-1,3)[np.array(m['tri']).reshape(-1,3)]
   ax.add_collection3d(Poly3DCollection(t,facecolor='#55c6e7',edgecolor='none',alpha=.95))
 ax.set_xlim(lo[0],hi[0]);ax.set_ylim(lo[1],hi[1]);ax.set_zlim(lo[2],hi[2]);ax.set_box_aspect(hi-lo);ax.view_init(elev=10,azim=-10);ax.set_axis_off()
 fig.subplots_adjust(0,0,1,1);fig.savefig(out/(name+'.png'),dpi=150,facecolor=fig.get_facecolor());plt.close(fig)
