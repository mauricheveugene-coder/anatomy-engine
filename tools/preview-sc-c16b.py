import pathlib, subprocess, json, base64
import numpy as np
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from mpl_toolkits.mplot3d.art3d import Poly3DCollection
root=pathlib.Path('.')
data=json.loads(subprocess.check_output(['node','-e',"const fs=require('fs'),vm=require('vm');const d=vm.runInNewContext(fs.readFileSync('skeleton-data.js','utf8')+'\\n;({raw,ix,bones})',{atob:s=>Buffer.from(s,'base64').toString('binary')});console.log(JSON.stringify(d))"]))
v=np.frombuffer(base64.b64decode(data['raw']),dtype='<i2').reshape(-1,3)/10
ix=np.frombuffer(base64.b64decode(data['ix']),dtype='<u2')
bones=data['bones']
shells=[m for m in json.loads((root/'articular-c16-data.json').read_text())['meshes'] if m['joint']=='sternoclavicular']
discs=[m for m in json.loads((root/'c16-joint-discs.json').read_text())['meshes'] if m['joint']=='sternoclavicular']
assert len(shells)==4 and len(discs)==2
# Same source bone geometry, camera, scale and transparency in both panels.
allv=np.concatenate([np.array(m['v']).reshape(-1,3) for m in discs])
center=allv.mean(axis=0)
lo=center-np.array([43,29,30]);hi=center+np.array([43,29,30])
out=root/'sc-comparison';out.mkdir(exist_ok=True)
for label,show in [('before',False),('after',True)]:
 fig=plt.figure(figsize=(8,6),facecolor='#141414');ax=fig.add_subplot(111,projection='3d',facecolor='#141414')
 for i in [198,60,167]:
  b=bones[i];t=v[ix[b[4]:b[4]+b[5]].reshape(-1,3).astype(int)+b[6]]
  t=t[np.all((t.mean(axis=1)>=lo)&(t.mean(axis=1)<=hi),axis=1)]
  ax.add_collection3d(Poly3DCollection(t,facecolor='#dfd0b1',edgecolor='none',alpha=.25))
 if show:
  for m in shells+discs:
   t=np.array(m['v']).reshape(-1,3)[np.array(m['tri']).reshape(-1,3)]
   ax.add_collection3d(Poly3DCollection(t,facecolor='#49c9e8' if m in discs else '#83aaca',edgecolor='none',alpha=1))
 ax.set_xlim(lo[0],hi[0]);ax.set_ylim(lo[1],hi[1]);ax.set_zlim(lo[2],hi[2]);ax.set_box_aspect(hi-lo);ax.view_init(elev=18,azim=-85);ax.set_axis_off()
 fig.subplots_adjust(0,0,1,1);fig.savefig(out/(label+'.png'),dpi=150,facecolor=fig.get_facecolor());plt.close(fig)
