import pathlib, zipfile, json, math
ids=['FJ3239','FJ3242','FJ3245','FJ3248','FJ3251','FJ3254','FJ3255','FJ3333','FJ3335','FJ3337','FJ3339','FJ3341','FJ3343','FJ3345']
out=pathlib.Path('cartilage-source');out.mkdir(exist_ok=True)
report=[]
with zipfile.ZipFile('bodyparts.zip') as z:
    for i,ident in enumerate(ids):
        matches=[n for n in z.namelist() if pathlib.PurePosixPath(n).name.lower()==ident.lower()+'.obj']
        assert len(matches)==1,(ident,matches)
        data=z.read(matches[0])
        verts=[]; faces=0
        for line in data.decode('utf-8',errors='replace').splitlines():
            p=line.split()
            if p and p[0]=='v':
                v=list(map(float,p[1:4]));assert len(v)==3 and all(map(math.isfinite,v));verts.append(v)
            elif p and p[0]=='f': faces+=1
        assert len(verts)>3 and faces>3,ident
        (out/(ident+'.obj')).write_bytes(data)
        report.append(dict(id=ident,side='left' if i<7 else 'right',rib=i%7+1,vertices=len(verts),faces=faces,bounds=[[min(v[k] for v in verts),max(v[k] for v in verts)] for k in range(3)]))
(out/'manifest.json').write_text(json.dumps(report,indent=2))
(out/'ATTRIBUTION.txt').write_text('BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International.\nhttps://creativecommons.org/licenses/by/4.0/\nhttps://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html\nSource OBJ files extracted without geometry modification. License clarification: https://dbarchive.biosciencedbc.jp/update_histories/180\n')
print(json.dumps(report))
