# Experimental extraction from the actual BoneHub male CT mesh.
# The z=1015 plane is a geometric landmark, not a clinically verified joint.
import pathlib, json, numpy as np, trimesh
src=trimesh.load_mesh('b2-source/SACRUM.stl',process=True)
out=pathlib.Path('b2-candidates');out.mkdir(exist_ok=True)
report=[]
for z in [1012,1015,1018]:
    cut=src.slice_plane([0,0,z],[0,0,-1],cap=True)
    cut.remove_unreferenced_vertices()
    assert cut.is_watertight and cut.volume>0 and np.isfinite(cut.vertices).all()
    cut.export(out/f'coccyx-{z}.stl')
    report.append(dict(cutZ=z,faces=len(cut.faces),vertices=len(cut.vertices),bounds=cut.bounds.tolist(),extents=cut.extents.tolist(),volume=float(cut.volume),watertight=bool(cut.is_watertight)))
(out/'report.json').write_text(json.dumps(report,indent=2))
print('B2_CANDIDATES '+json.dumps(report))
