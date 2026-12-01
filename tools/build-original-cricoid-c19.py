"""Original parametric cricoid; no imported vertices.
Adult morphometric targets: https://www.ijorl.com/index.php/ijorl/article/view/668.
Dimensions are reference means, not subject-specific anatomy.
"""
import pathlib,json,sys
import numpy as np
import trimesh
out=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else 'C19_cricoid');out.mkdir(parents=True,exist_ok=True)
anchor=[0.,-102.,1387.2]; targets={'inner_transverse_mm':17.52,'inner_ap_mm':14.11,'anterior_arch_mm':7.69,'posterior_lamina_mm':21.17}
N=144;M=24;vertices=[];faces=[]
for j,t in enumerate(np.linspace(0,2*np.pi,N,endpoint=False)):
    a=(1+np.sin(t))/2; h=7.69+(21.17-7.69)*(a*a*(3-2*a))**1.7
    thickness=2.1+1.6*a*a
    for p in np.linspace(0,2*np.pi,M,endpoint=False):
        c=np.sign(np.cos(p))*abs(np.cos(p))**.35; s=np.sign(np.sin(p))*abs(np.sin(p))**.35
        r=thickness/2*(1+c)
        vertices.append([(8.76+r)*np.cos(t),(7.055+r)*np.sin(t),h*(1+s)/2])
for j in range(N):
    for k in range(M):
        a=j*M+k;b=j*M+(k+1)%M;c=((j+1)%N)*M+(k+1)%M;d=((j+1)%N)*M+k
        faces.extend([[a,b,c],[a,c,d]])
m=trimesh.Trimesh(vertices=vertices,faces=faces,process=False);m.fix_normals()
assert m.is_watertight and m.is_winding_consistent and m.volume>0 and m.euler_number==0
v=m.vertices.reshape(N,M,3); inner=v[:,M//2,:]
measured={'inner_transverse_mm':float(inner[0,0]-inner[N//2,0]),'inner_ap_mm':float(inner[N//4,1]-inner[3*N//4,1]),'anterior_arch_mm':float(np.ptp(v[3*N//4,:,2])),'posterior_lamina_mm':float(np.ptp(v[N//4,:,2]))}
errors={k:abs(measured[k]-x)/x*100 for k,x in targets.items()};assert max(errors.values())<=1.5
m.export(out/'cricoid-original.obj')
data={'experimental':True,'engineAnchorMm':anchor,'source':'Original parametric mesh, no copied geometry','meshes':[{'id':'cricoid-original','role':'cricoid','v':m.vertices.flatten().tolist(),'tri':m.faces.flatten().tolist()}]}
(out/'cricoid-original.json').write_text(json.dumps(data,separators=(',',':')))
report={'targets':targets,'measured':measured,'relativeErrorPct':errors,'triangles':len(m.faces),'volumeMm3':float(m.volume),'euler':m.euler_number,'closed':bool(m.is_watertight),'status':'parameter conformity only, not anatomical accuracy; thickness and posterior profile author-selected; joint facets and motion remain unvalidated'}
(out/'report.json').write_text(json.dumps(report,indent=2)); print('C19_ORIGINAL_CRICOID '+json.dumps(report))
# Independently verify separation from the original generated airway.
if len(sys.argv)>2:
    airway=pathlib.Path(sys.argv[2]); other=json.loads((airway/'airway-original.json').read_text())
    assert other['engineAnchorMm']==anchor
    gap=float(min(m.bounds[0,2]-max(row['v'][2::3]) for row in other['meshes']))
    assert gap>0,('cricoid-airway overlap possible',gap)
    print('C19_CRICOID_JUNCTION '+json.dumps({'axialGapMm':gap,'airwayMeshes':len(other['meshes'])}))
dest=out/'sdf-input';dest.mkdir(exist_ok=True)
m.apply_translation(anchor);m.export(dest/'cricoid-original.obj')
(dest/'tracheal-rings.json').write_text(json.dumps(data,separators=(',',':')))
