"""Original C19 parametric airway cartilage. No imported geometry.
Designer-selected adult dimensions in mm; not a scan.
X left, Y posterior, Z superior; local origin at inferior cricoid.
Anatomical facts: DOI 10.1186/s13104-018-3123-1; 10.1007/s00276-025-03579-y;
PMID 25894917; Gray's respiratory histology. No copied meshes or traced figures.
"""
import json,pathlib,sys
import numpy as np
import trimesh
from scipy.spatial import cKDTree
from skimage.measure import marching_cubes
O=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else 'C19_original');O.mkdir(parents=True,exist_ok=True)
ANCHOR=np.array([0.,-102.,1387.2]);Y=np.array([0.,1.,0.]);pi=np.pi
def norm(x):return x/np.linalg.norm(x)
def bez(a,b,c,d):
 a,b,c,d=map(lambda x:np.asarray(x,float),(a,b,c,d))
 return lambda t:(1-t)**3*a+3*(1-t)**2*t*b+3*(1-t)*t*t*c+t**3*d
paths={
 'trachea':(bez([0,0,0],[0,2,-33],[0,11,-66],[0,16,-101]),8.65,8.35),
 'right_main':(bez([0,16,-95],[-5,17,-104],[-13,17,-117],[-23,18,-132]),7.5,6.6),
 'left_main':(bez([0,16,-95],[9,17,-105],[25,18,-119],[47,20,-133]),6.7,5.7),
 'right_upper':(bez([-15,17,-120],[-22,16,-119],[-31,15,-114],[-41,14,-109]),4.6,3.8),
 'right_middle':(bez([-23,18,-132],[-30,9,-137],[-36,3,-141],[-42,0,-144]),4.0,3.4),
 'right_lower':(bez([-23,18,-132],[-26,21,-140],[-30,25,-151],[-34,28,-162]),5.0,4.0),
 'left_upper':(bez([47,20,-133],[54,14,-130],[61,9,-123],[68,6,-116]),4.6,3.8),
 'left_lower':(bez([47,20,-133],[51,23,-142],[55,27,-153],[60,30,-164]),4.9,4.0)}
curves={};centers=[];rad=[]
for name,(f,r0,r1) in paths.items():
 t=np.linspace(0,1,401);pts=np.array([f(i) for i in t]);dist=np.r_[0,np.cumsum(np.linalg.norm(np.diff(pts,axis=0),axis=1))]
 curves[name]=(f,r0,r1,dist,t);centers.extend(pts);rad.extend(r0+(r1-r0)*t)
centers=np.array(centers);rad=np.array(rad);tree=cKDTree(centers)
# Approximate union of sampled variable-radius balls on independently authored axes.
def lumen(p):
 p=np.asarray(p);shape=p.shape[:-1];d,i=tree.query(p.reshape(-1,3),k=24)
 return np.min(d-rad[i],axis=1).reshape(shape)
def frame(name,s):
 f,r0,r1,dist,t=curves[name];u=float(np.interp(s,dist,t));c=f(u);axis=norm(f(min(1,u+.001))-f(max(0,u-.001)));post=norm(Y-axis*np.dot(Y,axis));lat=norm(np.cross(post,axis))
 return c,axis,lat,post,r0+(r1-r0)*u
def arc(name,station,id,start,end,height,width,phase,shield=0,kind='ring'):
 n=max(19,int((end-start)/4)+1);m=10;angles=np.deg2rad(np.linspace(start,end,n));verts=[];fs=[]
 for j,a in enumerate(angles):
  u=j/(n-1);wave=.27*np.sin(2*a+phase)+.16*np.sin(3*a-phase)
  shift=wave+shield*.46*max(0.,-np.sin(a));c,axis,lat,post,r=frame(name,station+shift);direction=lat*np.cos(a)+post*np.sin(a)
  taper=.45+.55*np.sin(pi*u)**.38;h=height*(.84+.16*np.cos(a+phase)**2)*taper+shield*max(0.,-np.sin(a))*taper
  w=width*(.87+.13*np.sin(2*a+phase)**2)*taper
  for phi in np.linspace(0,2*pi,m,endpoint=False):
   zc=c+axis*(h/2*np.sin(phi));lo=r*.55;hi=r+22
   if lumen(zc+hi*direction)<0:raise ValueError('junction ray too broad')
   for _ in range(14):
    mid=(lo+hi)/2
    if lumen(zc+mid*direction)<0:lo=mid
    else:hi=mid
   if hi>r+4.5:raise ValueError('branch junction would distort cartilage')
   verts.append(zc+direction*(hi+.50+w*(1+np.cos(phi))/2))
 for j in range(n-1):
  for k in range(m):
   a=j*m+k;b=j*m+(k+1)%m;fs.extend([[a,b,b+m],[a,b+m,a+m]])
 for k in range(1,m-1):fs.extend([[0,k+1,k],[(n-1)*m,(n-1)*m+k,(n-1)*m+k+1]])
 mesh=trimesh.Trimesh(vertices=verts,faces=fs,process=False);mesh.fix_normals();return mesh
models=[];rejected=[]
def add(id,kind,mesh):
 assert mesh.is_watertight and mesh.is_winding_consistent and mesh.volume>0 and mesh.euler_number==2,(id,mesh.euler_number)
 p=np.vstack([mesh.vertices,mesh.triangles_center,mesh.vertices[mesh.edges_unique].mean(axis=1)])
 clearance=float(lumen(p).min())
 if clearance<.12:raise ValueError(f'own lumen clearance {clearance:.3f}')
 models.append((id,kind,mesh,clearance))
def attempt(name,s,id,start,end,h,w,phase,shield=0,kind='ring'):
 try:add(id,kind,arc(name,s,id,start,end,h,w,phase,shield,kind))
 except ValueError as e:rejected.append({'id':id,'reason':str(e)})
for i in range(17):
 s=4.2+5.4*i+.27*np.sin(i*1.38);g=34+7*np.sin(i*1.7);h=3.9+.43*np.sin(i*1.23);w=1.85+.22*np.cos(i*1.14)
 attempt('trachea',s,f'tracheal-{i+1:02}',90+g,450-g,h,w,i*.81,1.0 if i in (0,16) else 0,'tracheal')
for name,stations in [('right_main',[24,29,34]),('left_main',[24,30,36,42,48,54])]:
 for i,s in enumerate(stations):
  g=35+6*np.cos(i*1.9);attempt(name,s,f'{name}-{i+1:02}',90+g,450-g,3.2+.22*np.sin(i),1.5,i*.9,kind='main_bronchial')
for name,stations,sectors in [
 ('trachea',[95.8],[(135,245),(275,395)]),
 ('right_main',[13,18.5,29.5,34.8],[(135,245),(275,395)]),
 ('left_main',[13,18.5],[(135,245),(275,395)])]:
 for i,s in enumerate(stations):
  for j,(aa,bb) in enumerate(sectors):
   attempt(name,s,f'{name}-junction-{i+1}-{j+1}',aa,bb,2.9,1.35,.8*i+j,kind='junction_plate' if s<24 or name=='trachea' else 'main_bronchial')
for i,name in enumerate(['right_upper','right_middle','right_lower','left_upper','left_lower']):
 length=curves[name][3][-1]
 for j,s in enumerate([length*.59,length*.82]):
  for k in range(2):
   start=115+38*np.sin(i*1.1+j*.9)+k*178;span=92+14*np.cos(i+j+k)
   attempt(name,s,f'{name}-plate-{j+1}-{k+1}',start,start+span,2.7+.3*np.sin(i+j),1.05,i+j+k,kind='lobar_plate')
# Independent carinal cartilage variant, a provisional design within our own lumen geometry.
x=np.arange(-2,3.01,.22);y=np.arange(7,25.01,.22);z=np.arange(-126,-105,.22)
X,Yg,Z=np.meshgrid(x,y,z,indexing='ij');P=np.stack([X,Yg,Z],-1)
ell=((X-.5)/1.02)**2+((Yg-16.5)/7.4)**2+((Z+117)/5.7)**2-1
field=np.maximum(ell,.34-lumen(P));field[[0,-1],:,:]=np.maximum(field[[0,-1],:,:],1);field[:,[0,-1],:]=np.maximum(field[:,[0,-1],:],1);field[:,:,[0,-1]]=np.maximum(field[:,:,[0,-1]],1)
if np.min(field)<0:
 v,f,_,_=marching_cubes(field,level=0,spacing=(.22,.22,.22));v+=np.array([x[0],y[0],z[0]])
 mesh=trimesh.Trimesh(vertices=v,faces=f,process=True);mesh.fix_normals();parts=mesh.split(only_watertight=False)
 try:
  assert len(parts)==1,'carina disconnected'
  add('carina-independent','carina',mesh)
 except (ValueError,AssertionError) as e:rejected.append({'id':'carina-independent','reason':str(e)})
else:rejected.append({'id':'carina-independent','reason':'no gap in analytic lumen'})
packed=[];rows=[]
for id,kind,m,c in models:
 m.export(O/(id+'.obj'));packed.append({'id':id,'role':kind,'v':m.vertices.flatten().tolist(),'tri':m.faces.flatten().tolist(),'experimental':True});rows.append({'id':id,'role':kind,'triangles':len(m.faces),'volumeMm3':float(m.volume),'minSampledAnalyticLumenClearanceMm':c})
report={'status':'original parametric adult anatomy candidate; not specimen-level segmentation or clinical validation','engineAnchorMm':ANCHOR.tolist(),'coordinateConvention':'X left Y posterior Z superior','counts':{k:sum(r['role']==k for r in rows) for k in sorted({r['role'] for r in rows})},'meshes':rows,'rejected':rejected,'triangleCount':sum(r['triangles'] for r in rows),'analyticLumenOnly':True,'importedGeometry':False,'centerlines':{n:[curves[n][0](u).tolist() for u in np.linspace(0,1,51)] for n in curves}}
(O/'airway-original.json').write_text(json.dumps({'units':'mm','experimental':True,'source':'Anatomy Engine original parametric geometry; no imported meshes','engineAnchorMm':ANCHOR.tolist(),'meshes':packed},separators=(',',':')))
(O/'report.json').write_text(json.dumps(report,indent=2));print('C19_ORIGINAL '+json.dumps({k:v for k,v in report.items() if k not in ('meshes','centerlines')}))
