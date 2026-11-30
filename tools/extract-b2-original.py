import zipfile,pathlib,re,json,shutil
import trimesh
p=pathlib.Path('b2-original');p.mkdir(exist_ok=True)
with zipfile.ZipFile(p/'final.zip') as z:
    names=[n for n in z.namelist() if n.lower().endswith('.stl') and re.search(r'coccyx|sacrum',n,re.I)]
    print('ORIGINAL_FILES',json.dumps(names))
    assert any('coccyx' in n.lower() for n in names)
    assert any('sacrum' in n.lower() for n in names)
    for n in names:
        dest=p/pathlib.Path(n).name
        with z.open(n) as i,dest.open('wb') as o:shutil.copyfileobj(i,o)
        m=trimesh.load_mesh(dest,process=True)
        print('ORIGINAL_BONE',json.dumps(dict(file=dest.name,vertices=len(m.vertices),faces=len(m.faces),bounds=m.bounds.tolist(),watertight=bool(m.is_watertight))))
