"""Identify mutually opposed normal-ray surface pairs; diagnostic, not clinical thickness."""
import pathlib,json
import numpy as np
import trimesh
p=pathlib.Path('margin');out=pathlib.Path('c18-opposed-surfaces');out.mkdir(exist_ok=True)
report=[]
for side in ['left','right']:
    m=trimesh.load(p/(side+'.obj'),process=False)
    centers=m.triangles_center;norm=m.face_normals
    # Deterministic area-weighted sample; keep the exact face identities.
    rng=np.random.default_rng(1802)
    ids=np.unique(rng.choice(len(m.faces),size=8192,replace=True,p=m.area_faces/m.area))
    x=centers[ids];direction=-norm[ids]
    loc,ray,face=m.ray.intersects_location(x+direction*1e-4,direction,multiple_hits=True)
    dist=np.einsum('ij,ij->i',loc-x[ray],direction[ray])
    valid=(dist>2e-4)&(face!=ids[ray])
    order=np.argsort(dist[valid]);r=ray[valid][order];f=face[valid][order];q=loc[valid][order];ds=dist[valid][order]
    _,first=np.unique(r,return_index=True);r=r[first];f=f[first];q=q[first];ds=ds[first]
    alignment=np.einsum('ij,ij->i',norm[ids[r]],norm[f])
    # Require reverse inward ray to return near the original point.
    reverse=-norm[f];back,ri,bf=m.ray.intersects_location(q+reverse*1e-4,reverse,multiple_hits=True)
    rd=np.einsum('ij,ij->i',back-q[ri],reverse[ri])
    ok=(rd>2e-4)&(bf!=f[ri]);order=np.argsort(rd[ok]);rr=ri[ok][order];bb=back[ok][order]
    _,ix=np.unique(rr,return_index=True);rr=rr[ix];bb=bb[ix]
    err=np.full(len(r),np.inf);err[rr]=np.linalg.norm(bb-x[r[rr]],axis=1)
    reliable=(alignment<=-.8)&(err<=.35)&(ds<=5)
    records=[{'face':int(ids[r[i]]),'oppositeFace':int(f[i]),'point':x[r[i]].tolist(),'oppositePoint':q[i].tolist(),'chordMm':float(ds[i]),'normalDot':float(alignment[i]),'returnErrorMm':float(err[i])} for i in np.flatnonzero(reliable)]
    (out/(side+'-pairs.json')).write_text(json.dumps(records,separators=(',',':')))
    a=ds[reliable]
    report.append({'side':side,'sampledFaces':len(ids),'rayHits':len(r),'reliablePairs':len(a),'medianMm':float(np.median(a)) if len(a) else None,'p95Mm':float(np.quantile(a,.95)) if len(a) else None,'above2mm':int((a>2).sum()),'method':'opposed normal dot <= -0.8; reverse return <= 0.35 mm; chord <= 5 mm; not anatomical segmentation'})
(out/'report.json').write_text(json.dumps(report,indent=2))
print('C18_OPPOSED_SURFACES '+json.dumps(report))
