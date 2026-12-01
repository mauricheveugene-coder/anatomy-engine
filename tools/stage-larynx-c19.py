"""Stage bilateral contact candidates for independent re-audit, never publish."""
import pathlib,json,shutil,hashlib
import numpy as np
import trimesh
root=pathlib.Path('airway-source')
audit=json.loads((root/'geometry-audit.json').read_text())
correction=json.loads((root/'contact-candidates/report.json').read_text())
byrole={r['role']:r for r in correction['candidates']}
assert set(byrole)=={'arytenoid_left','arytenoid_right'}
assert all(r['diagnosticGate'] for r in byrole.values()),'Contact candidates did not pass provisional topology/volume gate'
stage=pathlib.Path('airway-c19-staged');stage.mkdir(exist_ok=True)
seen=set();records=[];packed=[]
for r in audit['meshes']:
    if r['geometrySha256'] in seen:continue
    seen.add(r['geometrySha256'])
    role=r['anatomicalRole'];ident=r['sourceId']
    src=root/(ident+'.obj')
    if role in byrole:src=root/'contact-candidates'/(role+'-candidate.obj')
    m=trimesh.load(src,force='mesh',process=False)
    m.merge_vertices(digits_vertex=5,merge_tex=True,merge_norm=True)
    m.remove_unreferenced_vertices()
    assert m.is_watertight and m.is_winding_consistent and m.volume>0 and len(m.split(only_watertight=False))==1,role
    assert np.isfinite(m.vertices).all() and np.min(m.area_faces)>0,role
    m.export(stage/(ident+'.obj'))
    records.append({**r,'geometrySha256':hashlib.sha256((stage/(ident+'.obj')).read_bytes()).hexdigest(),'bounds':m.bounds.tolist(),'geometryGate':True})
    packed.append({'id':'larynx:'+role,'role':role,'sourceId':ident,'parent':47,'experimental':True,'v':m.vertices.flatten().tolist(),'tri':m.faces.flatten().tolist()})
assert len(packed)==9
(stage/'geometry-audit.json').write_text(json.dumps({'status':'staged candidate meshes; topology rechecked; no release','meshes':records},indent=2))
(stage/'larynx-preview.json').write_text(json.dumps({'experimental':True,'units':'mm','source':'BodyParts3D CC BY 4.0','attachment':'provisional rigid hyoid frame; not swallowing/phonation mechanics','meshes':packed},separators=(',',':')))
(stage/'ATTRIBUTION.txt').write_text('BodyParts3D, © The Database Center for Life Science, CC BY 4.0.\nhttps://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html\nhttps://creativecommons.org/licenses/by/4.0/\nModifications: vertex welding, indexing, provisional local contact subtraction on both arytenoids. Experimental; not medically validated.\n')
print('C19_STAGE '+json.dumps({'meshes':len(packed),'triangles':sum(len(m['tri'])//3 for m in packed),'status':'staged only, independent contact re-audit required'}))
