"""Pairwise rest-pose cartilage overlap diagnostic, offline only."""
import pathlib,json,itertools,sys
import numpy as np
import trimesh
import manifold3d as md
root=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else 'airway-source')
audit=json.loads((root/'geometry-audit.json').read_text())
models={};seen=set();skipped=[]
for r in audit['meshes']:
    if r['geometrySha256'] in seen:continue
    seen.add(r['geometrySha256'])
    if not r['geometryGate']:
        skipped.append({'id':r['sourceId'],'reason':'source topology gate failed'});continue
    m=trimesh.load(root/(r['sourceId']+'.obj'),force='mesh',process=False)
    m.merge_vertices(digits_vertex=5,merge_tex=True,merge_norm=True)
    m.remove_unreferenced_vertices()
    assert m.is_watertight and m.is_winding_consistent and m.volume>0,r['sourceId']
    # Recenter for float32 precision. Common translation for every mesh.
    q=md.Manifold(md.Mesh(vert_properties=np.asarray(m.vertices-[0,-100,1400],dtype=np.float32),tri_verts=np.asarray(m.faces,dtype=np.uint32)))
    assert q.status()==md.Error.NoError,(r['sourceId'],str(q.status()))
    models[r['anatomicalRole']]=(m,q)
pairs=[]
for (a,(ma,qa)),(b,(mb,qb)) in itertools.combinations(models.items(),2):
    if np.any(np.minimum(ma.bounds[1],mb.bounds[1])<np.maximum(ma.bounds[0],mb.bounds[0])):
        pairs.append({'a':a,'b':b,'overlapMm3':0.0,'method':'disjoint bounding boxes'});continue
    q=qa^qb
    assert q.status()==md.Error.NoError,(a,b,str(q.status()))
    vol=float(q.volume()) if not q.is_empty() else 0.
    pairs.append({'a':a,'b':b,'overlapMm3':vol,'fractionOfSmaller':vol/min(ma.volume,mb.volume),'method':'solid intersection'})
report={'status':'rest-pose geometric diagnostic; no joint motion, deformation or clinical validation','skipped':skipped,'pairs':pairs}
(root/'mutual-contact-audit.json').write_text(json.dumps(report,indent=2))
print('C19_MUTUAL_CONTACT '+json.dumps(report))
