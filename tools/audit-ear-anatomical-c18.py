"""Diagnostic area-weighted inward normal chord lengths, NOT MRI local thickness."""
import json, pathlib
import numpy as np
import trimesh
d=json.loads(pathlib.Path('auricle-data.json').read_text())
out=[]
for x in d['meshes']:
    m=trimesh.Trimesh(vertices=np.array(x['v']).reshape(-1,3),faces=np.array(x['tri']).reshape(-1,3),process=False)
    rng=np.random.default_rng(18)
    ids=rng.choice(len(m.faces),size=4096,replace=True,p=m.area_faces/m.area)
    p=m.triangles_center[ids];direction=-m.face_normals[ids]
    origin=p+direction*1e-4
    loc,ray,face=m.ray.intersects_location(origin,direction,multiple_hits=True)
    dist=np.einsum('ij,ij->i',loc-p[ray],direction[ray])
    valid=(dist>2e-4)&(face!=ids[ray])
    first=np.full(len(p),np.inf)
    np.minimum.at(first,ray[valid],dist[valid])
    hit=np.isfinite(first);a=first[hit]
    assert len(a)>0
    out.append({'side':x['side'],'volumeMm3':float(m.volume),'surfaceMm2':float(m.area),
                'euler':int(m.euler_number),'sampleCount':len(p),'validChords':int(hit.sum()),
                'normalChordMm':{'mean':float(a.mean()),'p05':float(np.quantile(a,.05)),
                    'median':float(np.median(a)),'p95':float(np.quantile(a,.95))},
                'referenceMeanThicknessMm':1.15,
                'warning':'Normal chords may cross folded regions and are not directly comparable to MRI local thickness. No automated anatomical pass.'})
report={'status':'baseline diagnostic only; no geometry changed','meshes':out}
pathlib.Path('c18-anatomical-baseline.json').write_text(json.dumps(report,indent=2))
print('C18_ANATOMICAL_BASELINE '+json.dumps(report))
