"""Original procedural tracheal cartilage candidates; BodyParts3D airway is registration reference only."""
import json,pathlib,zipfile,math,csv,re
import numpy as np
import trimesh
out=pathlib.Path('c19-tracheal-candidates');out.mkdir(exist_ok=True)
refs=out/'reference';refs.mkdir(exist_ok=True)
# Require explicit semantic identity for reference IDs before using geometry.
catalog={}
with open('isa_element_parts.txt',encoding='utf-8-sig') as f:
    for row in csv.reader(f,delimiter='\t'):
        if len(row)>=3:catalog.setdefault(row[2],[]).append(row[1])
expected={'FJ2541':r'\btrachea\b','FJ2450':r'\bbronch','FJ2539':r'\bbronch'}
for ident,pattern in expected.items():
    names=catalog.get(ident,[])
    assert any(re.search(pattern,n,re.I) for n in names),(ident,names)
print('C19_REFERENCE_IDENTITIES '+json.dumps({i:catalog[i] for i in expected}))
ids=['FJ2541','FJ2450','FJ2539']
if not all((refs/(ident+'.obj')).is_file() for ident in ids):
    with zipfile.ZipFile('bodyparts.zip') as archive:
        for ident in ids:
            matches=[n for n in archive.namelist() if pathlib.PurePosixPath(n).name.lower()==ident.lower()+'.obj']
            assert len(matches)==1, (ident,matches)
            (refs/(ident+'.obj')).write_bytes(archive.read(matches[0]))
trachea=trimesh.load(refs/'FJ2541.obj',force='mesh',process=True)
assert np.isfinite(trachea.vertices).all()
lo,hi=trachea.bounds
# Coordinates inherited from the licensed whole-organ model. A z-plane
# section is only an approximate cross-section for this first static trial.
length=float(hi[2]-lo[2]); assert 70<length<160,('unexpected trachea bounds',trachea.bounds.tolist())
n=int(np.clip(round(length/5.5),16,22))
zs=np.linspace(hi[2]-3.5,lo[2]+3.5,n)
report=[];packed=[]
def ring(z,center,rx,ry,height=4.,thickness=1.5):
    # Posterior membranous gap +Y. D-shaped C arc with capped ends.
    # Radial thickness and gap angle are provisional author-chosen values.
    angles=np.linspace(math.radians(130),math.radians(410),57)
    v=[];f=[]
    for a in angles:
        for delta,h in [(-thickness/2,-height/2),(thickness/2,-height/2),(thickness/2,height/2),(-thickness/2,height/2)]:
            v.append([center[0]+(rx+delta)*math.cos(a),center[1]+(ry+delta)*math.sin(a),z+h])
    for i in range(len(angles)-1):
        for j in range(4):
            a=4*i+j;b=4*i+(j+1)%4;c=b+4;d=a+4
            f.extend([[a,b,c],[a,c,d]])
    f.extend([[0,2,1],[0,3,2]])
    a=4*(len(angles)-1);f.extend([[a,a+1,a+2],[a,a+2,a+3]])
    m=trimesh.Trimesh(vertices=v,faces=f,process=False);m.fix_normals()
    assert m.is_watertight and m.is_winding_consistent and m.volume>0 and m.euler_number==2
    return m
for i,z in enumerate(zs):
    section=trachea.section(plane_origin=[0,0,z],plane_normal=[0,0,1])
    if section is None:
        report.append({'index':i+1,'z':float(z),'rejected':'no reference section'});continue
    # Require exactly one continuous section curve, not a split branch.
    paths=section.discrete
    if len(paths)!=1 or len(paths[0])<8 or np.linalg.norm(paths[0][0]-paths[0][-1])>.1:
        report.append({'index':i+1,'z':float(z),'rejected':'ambiguous or open reference section'});continue
    pts=paths[0][:,:2];a,b=pts.min(axis=0),pts.max(axis=0);center=(a+b)/2;r=(b-a)/2
    if np.min(r)<4 or np.max(r)>18:
        report.append({'index':i+1,'z':float(z),'rejected':'implausible section radius','radii':r.tolist()});continue
    # Reference surface may represent lumen or outer wall: do not infer
    # actual cartilage thickness or accept these as specimen segmentation.
    m=ring(z,center,*r,height=min(4.,float(abs(zs[1]-zs[0]))*.8))
    name=f'tracheal-ring-{i+1:02d}';m.export(out/(name+'.obj'))
    packed.append({'id':name,'experimental':True,'v':m.vertices.flatten().tolist(),'tri':m.faces.flatten().tolist()})
    report.append({'index':i+1,'z':float(z),'centerXY':center.tolist(),'radiiMm':r.tolist(),'volumeMm3':float(m.volume),'euler':int(m.euler_number)})
assert len(packed)>0
# Ring axial bounds must be disjoint; capped meshes may not overlap adjacent rings.
intervals=sorted((min(m['v'][2::3]),max(m['v'][2::3])) for m in packed)
assert all(a[1]<b[0] for a,b in zip(intervals,intervals[1:])),'adjacent ring overlap'
result={'status':'static parametric candidate only; reference organ not cartilage; no bone SDF, dynamics, bronchial reconstruction or anatomical approval','source':'BodyParts3D FJ2541, FJ2450, FJ2539','referenceBoundsMm':trachea.bounds.tolist(),'plannedRings':n,'generatedRings':len(packed),'rings':report}
(out/'report.json').write_text(json.dumps(result,indent=2))
(out/'tracheal-rings.json').write_text(json.dumps({'experimental':True,'meshes':packed},separators=(',',':')))
(out/'ATTRIBUTION.txt').write_text('Reference geometry: BodyParts3D, © The Database Center for Life Science, CC BY 4.0. https://creativecommons.org/licenses/by/4.0/\nNew ring meshes generated from approximate transverse sections, not original cartilage segmentation. Morphology references: PMID 29338790; PMC5900092; PMC4775257.\n')
print('C19_TRACHEAL_CANDIDATES '+json.dumps(result))
assert packed,'No usable tracheal sections'
