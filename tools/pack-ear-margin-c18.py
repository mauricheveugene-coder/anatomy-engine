import pathlib,json,hashlib
import numpy as np
import trimesh
p=pathlib.Path('margin')
sdf=json.loads((p/'sdf-audit.json').read_text())
assert len(sdf['meshes'])==2 and all(c['minMm']>=0 for m in sdf['meshes'] for c in m['contacts']+m['jawContacts'])
pairs=json.loads(pathlib.Path('opposed/report.json').read_text())
assert len(pairs)==2 and all(m['reliablePairs']>1000 and 0.9<m['medianMm']<1.5 for m in pairs)
models=[]
for side,parent,euler in [('left',94,-12),('right',188,-14)]:
 m=trimesh.load(p/(side+'.obj'),process=False)
 assert m.is_watertight and m.is_winding_consistent and m.euler_number==euler and m.volume>0 and len(m.split(only_watertight=False))==1
 assert np.isfinite(m.vertices).all() and m.area_faces.min()>0
 models.append({'id':'auricle:'+side,'side':side,'parent':parent,'names':[{'name':side+' experimental reconstructed auricle'}],'v':m.vertices.flatten().tolist(),'tri':m.faces.flatten().tolist(),'euler':euler,'experimental':True})
pathlib.Path('auricle-data.json').write_text(json.dumps({'units':'mm','source':'BodyParts3D FJ2811 CC BY 4.0','experimental':True,'method':'exterior-derived reconstruction with provisional inferior margin deformation; not segmented cartilage','meshes':models},separators=(',',':')))
pathlib.Path('ATTRIBUTION-C18.txt').write_text('BodyParts3D, © The Database Center for Life Science, CC BY 4.0.\nhttps://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html\nhttps://creativecommons.org/licenses/by/4.0/\nModifications: reconstructed and simplified exterior-derived surfaces, SDF exclusion, hand-authored inferior margin deformation. Experimental, not anatomically validated.\n')
print('C18_MARGIN_PACK '+json.dumps({'meshes':len(models),'triangles':sum(len(m['tri'])//3 for m in models),'experimental':True}))
