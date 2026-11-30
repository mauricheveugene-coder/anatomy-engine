import bpy, json, pathlib
out=pathlib.Path('b2-zanatomy');out.mkdir(exist_ok=True)
matches=[]
for o in bpy.data.objects:
    if o.type=='MESH' and any(k in o.name.lower() for k in ('coccyx','sacrum','sacrococcygeal')):
        matches.append(o)
        print('B2_OBJECT',o.name,len(o.data.vertices),len(o.data.polygons))
for i,o in enumerate(matches):
    mesh=o.data
    mesh.calc_loop_triangles()
    v=[list(o.matrix_world @ x.co) for x in mesh.vertices]
    f=[list(t.vertices) for t in mesh.loop_triangles]
    (out/f'object-{i}.json').write_text(json.dumps(dict(name=o.name,vertices=v,faces=f)))
assert any('coccyx' in o.name.lower() for o in matches),'no coccyx object'
