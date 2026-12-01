"""Original parametric thyroid shield, no external mesh input.
Engineering targets informed by adult morphometry, not a single specimen.
DOI:10.1186/s41935-021-00219-5; PMID:39015142; Patel et al. 2016.
"""
import json,pathlib,sys
import numpy as np
import trimesh
O=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else 'C19_thyroid');O.mkdir(parents=True,exist_ok=True)
N=121;M=41;angle=86.13;half=np.deg2rad(angle/2)
anchor=[0.,-102.,1387.2]
# Mixed-cohort design targets; chord-based definitions for our own model.
widths=[27.1,27.4];heights=[27.7,28.6]
s=np.linspace(-1,1,N);v=np.linspace(0,1,M)
def smooth(x):
 t=np.clip(x,0,1);return t*t*(3-2*t)
def center(a,b):
 u=abs(a);i=int(a>=0);w=widths[i];h=heights[i]
 q=(np.sqrt(u*u+.055**2)-.055)/(np.sqrt(1+.055**2)-.055)
 horn=smooth((u-.83)/.17)**2
 top=15+(28.15+(h-28.15)*smooth(u/.35))-7*np.exp(-(u/.16)**2)+15*horn
 bottom=15+2*np.exp(-(u/.17)**2)-9*horn
 x=np.sign(a)*w*np.sin(half)*u
 y=-20+w*np.cos(half)*q-1.0*np.sin(np.pi*q)
 x*=1-.22*horn*max(0.,1-2*b)**3-.06*horn*max(0.,2*b-1)**3
 y+=.9*horn*max(0.,1-2*b)**3
 return np.array([x,y,bottom+(top-bottom)*b])
verts=[]
for a in s:
 for b in v:
  c=center(a,b);d=center(min(1,a+1e-4),b)-center(max(-1,a-1e-4),b)
  n=np.array([-d[1],d[0],0.]);n/=np.linalg.norm(n)
  t=(2.0+.55*np.exp(-((abs(a)-.78)/.10)**2))*(.70+.30*np.sin(np.pi*b)**.4)
  for sign in (-1,1):verts.append(c+sign*n*t/2)
faces=[]
def ix(i,j,k):return (i*M+j)*2+k
def quad(a,b,c,d):faces.extend([[a,b,c],[a,c,d]])
for i in range(N-1):
 for j in range(M-1):
  for k in (0,1):quad(ix(i,j,k),ix(i+1,j,k),ix(i+1,j+1,k),ix(i,j+1,k))
 for j in (0,M-1):quad(ix(i,j,0),ix(i+1,j,0),ix(i+1,j,1),ix(i,j,1))
for i in (0,N-1):
 for j in range(M-1):quad(ix(i,j,0),ix(i,j+1,0),ix(i,j+1,1),ix(i,j,1))
m=trimesh.Trimesh(vertices=verts,faces=faces,process=False);m.fix_normals()
assert m.is_watertight and m.is_winding_consistent and m.volume>0 and m.euler_number==2
assert np.min(m.area_faces)>0 and len(m.split(only_watertight=False))==1
V=m.vertices.reshape(N,M,2,3).mean(axis=2);mid=N//2;halfj=M//2
L=V[0,halfj,:2]-V[mid,halfj,:2];R=V[-1,halfj,:2]-V[mid,halfj,:2]
measure={'right_mid_chord_mm':float(np.linalg.norm(L)),'left_mid_chord_mm':float(np.linalg.norm(R)),'right_mid_height_mm':float(V[N//4,-1,2]-V[N//4,0,2]),'left_mid_height_mm':float(V[3*N//4,-1,2]-V[3*N//4,0,2]),'interlaminar_chord_angle_deg':float(np.rad2deg(np.arccos(np.dot(L,R)/(np.linalg.norm(L)*np.linalg.norm(R)))))}
target={'right_mid_chord_mm':widths[0],'left_mid_chord_mm':widths[1],'right_mid_height_mm':heights[0],'left_mid_height_mm':heights[1],'interlaminar_chord_angle_deg':angle}
err={k:abs(measure[k]-a)/a*100 for k,a in target.items()}
report={'status':'experimental original geometry; mixed-study engineering dimensions, not clinical or specimen accuracy','targets':target,'measured':measure,'relativeErrorPct':err,'dimensionGate':max(err.values())<=1.5,'triangles':len(m.faces),'volumeMm3':float(m.volume),'euler':int(m.euler_number),'boundsMm':m.bounds.tolist(),'importedGeometry':False}
m.export(O/'thyroid-original.obj');data={'experimental':True,'engineAnchorMm':anchor,'source':'Original parametric geometry','meshes':[{'id':'thyroid-original','role':'thyroid','v':m.vertices.flatten().tolist(),'tri':m.faces.flatten().tolist()}]};(O/'thyroid-original.json').write_text(json.dumps(data,separators=(',',':')))
(O/'report.json').write_text(json.dumps(report,indent=2));print('C19_ORIGINAL_THYROID '+json.dumps(report));assert report['dimensionGate']
dest=O/'sdf-input';dest.mkdir(exist_ok=True);m.apply_translation(anchor);m.export(dest/'thyroid-original.obj');(dest/'tracheal-rings.json').write_text(json.dumps(data,separators=(',',':')))
