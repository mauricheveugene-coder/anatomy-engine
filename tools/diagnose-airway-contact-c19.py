"""Diagnostic local rest-contact correction alternatives; never replaces source."""
import pathlib,json,itertools
import numpy as np
import trimesh
import manifold3d as md
root=pathlib.Path('airway-source')
audit=json.loads((root/'geometry-audit.json').read_text())
models={};seen=set();origin=np.array([0.,-100.,1400.])
for r in audit['meshes']:
    if r['geometrySha256'] in seen:continue
    seen.add(r['geometrySha256'])
    assert r['geometryGate'],r['sourceId']
    m=trimesh.load(root/(r['sourceId']+'.obj'),force='mesh',process=False)
    m.merge_vertices(digits_vertex=5,merge_tex=True,merge_norm=True)
    m.remove_unreferenced_vertices()
    q=md.Manifold(md.Mesh(vert_properties=np.asarray(m.vertices-origin,dtype=np.float32),tri_verts=np.asarray(m.faces,dtype=np.uint32)))
    assert q.status()==md.Error.NoError,r['sourceId']
    models[r['anatomicalRole']]=(m,q)
def intersect(a,b):
    q=a^b
    assert q.status()==md.Error.NoError
    return q
def volume(q):return 0. if q.is_empty() else float(q.volume())
def mesh(q):
    p=q.to_mesh()
    return trimesh.Trimesh(vertices=p.vert_properties[:,:3].astype(float)+origin,faces=p.tri_verts,process=False)
out=root/'contact-candidates';out.mkdir(exist_ok=True)
records=[]
for side in ('left','right'):
    role='arytenoid_'+side
    m,a=models[role];_,c=models['cricoid']
    hit=intersect(a,c);assert not hit.is_empty()
    patch=mesh(hit);patch.export(out/(role+'-overlap.obj'))
    # Diagnostic subtraction ONLY: establishes feasibility and measures the tissue
    # removed. Does not select a physiological joint gap or approve cutting cartilage.
    q=a-c
    assert q.status()==md.Error.NoError
    candidate=mesh(q)
    topology={'closed':bool(candidate.is_watertight),'winding':bool(candidate.is_winding_consistent),
              'components':len(candidate.split(only_watertight=False)),
              'eulerBefore':int(m.euler_number),'eulerAfter':int(candidate.euler_number)}
    other=[]
    for name,(_,b) in models.items():
        if name==role:continue
        other.append({'role':name,'beforeMm3':volume(intersect(a,b)),'afterMm3':volume(intersect(q,b))})
    removed=float(a.volume())-float(q.volume())
    rec={'role':role,'overlapBoundsMm':patch.bounds.tolist(),'overlapCentroidMm':patch.center_mass.tolist(),
         'overlapVolumeMm3':volume(hit),'removedMm3':removed,
         'retainedFraction':float(q.volume()/a.volume()),'topology':topology,'contacts':other}
    rec['diagnosticGate']=bool(topology['closed'] and topology['winding'] and topology['components']==1
        and topology['eulerAfter']==topology['eulerBefore'] and rec['retainedFraction']>=.98
        and all(x['afterMm3']<=x['beforeMm3']+1e-5 for x in other))
    candidate.export(out/(role+'-candidate.obj'))
    records.append(rec)
report={'status':'experimental alternatives only; joint morphology, thickness, SDF, motion and gap need review; no source replacement',
        'candidates':records}
(out/'report.json').write_text(json.dumps(report,indent=2))
print('C19_CONTACT_CANDIDATES '+json.dumps(report))
