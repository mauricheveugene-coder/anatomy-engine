import pathlib,json,trimesh,numpy as np
root=pathlib.Path('.')
models=[]
for side,parent in [('left',94),('right',188)]:
 m=trimesh.load(root/'ear-main'/f'{side}.obj',process=False)
 assert m.is_watertight and m.is_winding_consistent and m.volume>0 and len(m.split(only_watertight=False))==1
 assert np.isfinite(m.vertices).all() and np.min(m.area_faces)>0
 models.append({'id':'auricle:'+side,'side':side,'parent':parent,'names':[{'name':side+' experimental reconstructed auricle'}],'v':m.vertices.flatten().tolist(),'tri':m.faces.flatten().tolist(),'euler':int(m.euler_number),'experimental':True})
(root/'auricle-data.json').write_text(json.dumps({'units':'mm','source':'BodyParts3D FJ2811 CC BY 4.0','experimental':True,'method':'exterior-derived voxel reconstruction, constrained topology correction, simplification, temporal SDF exclusion and primary connected domain selection','meshes':models},separators=(',',':')))
(root/'ATTRIBUTION-C18.txt').write_text('BodyParts3D, © The Database Center for Life Science, licensed under CC Attribution 4.0 International.\nhttps://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html\nhttps://creativecommons.org/licenses/by/4.0/\nSource FJ2811 External ear; modified through reconstruction, mesh simplification, SDF exclusion and component selection. Experimental approximation, not a segmented cartilage or clinically validated geometry.\n')
print('C18_PREVIEW_PACK',sum(len(m['tri'])//3 for m in models),'triangles')
