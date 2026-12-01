"""C19 thyroid/cricoid rest contact trial on actual original candidate geometry.
No registration accepted and no meshes modified. Solid volume is not joint function.
"""
import json,pathlib,sys
import numpy as np
import trimesh
import manifold3d as md
root=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else 'thyroid-joint-report')
root.mkdir(parents=True,exist_ok=True)
def load(p):
    m=trimesh.load(p,force='mesh',process=False)
    m.merge_vertices(digits_vertex=7,merge_tex=True,merge_norm=True)
    m.remove_unreferenced_vertices()
    assert m.is_watertight and m.is_winding_consistent and m.volume>0,p
    return m
thy=load('thyroid/sdf-input/thyroid-original.obj')
cri=load('cricoid/sdf-input/cricoid-original.obj')
origin=np.array([0.,-100.,1400.])
def solid(m,shift):
    q=md.Manifold(md.Mesh(vert_properties=np.asarray(m.vertices-origin+shift,dtype=np.float32),tri_verts=np.asarray(m.faces,dtype=np.uint32)))
    assert q.status()==md.Error.NoError,str(q.status())
    return q
c=solid(cri,np.zeros(3))
shifts=[np.zeros(3)]
for axis in range(3):
    for d in [-1,-.75,-.5,-.25,.25,.5,.75,1]:
        v=np.zeros(3);v[axis]=d;shifts.append(v)
rows=[]
for shift in shifts:
    q=solid(thy,shift)^c
    assert q.status()==md.Error.NoError,str(q.status())
    vol=float(q.volume()) if not q.is_empty() else 0.
    assert np.isfinite(vol) and vol>=-1e-8
    rows.append({'shiftMm':shift.tolist(),'overlapMm3':max(0.,vol),'fractionOfSmaller':max(0.,vol)/min(thy.volume,cri.volume)})
base=rows[0]
best=min(rows,key=lambda r:(r['overlapMm3'],np.linalg.norm(r['shiftMm'])))
report={'status':'rest-pose solid intersection diagnostic; zero overlap not anatomical acceptance; no mesh edits','thyroidTriangles':len(thy.faces),'cricoidTriangles':len(cri.faces),'baseline':base,'minimumOverlapTrial':best,'rows':rows}
(root/'joint-contact.json').write_text(json.dumps(report,indent=2))
# Orthographic projection of actual mesh edges, common scale, not a medical illustration.
sh=np.asarray(best['shiftMm'])
pts=np.vstack([thy.vertices,thy.vertices+sh,cri.vertices])
lo=pts.min(axis=0);hi=pts.max(axis=0)
scale=min(245/max(hi[0]-lo[0],1),225/max(hi[2]-lo[2],1))
def path(m,shift,x):
    v=m.vertices+shift;v=np.c_[x+20+(v[:,0]-lo[0])*scale,280-(v[:,2]-lo[2])*scale]
    return ''.join('M'+','.join(f'{a:.2f}' for a in v[i])+'L'+','.join(f'{a:.2f}' for a in v[j]) for i,j in m.edges_unique)
svg=['<svg xmlns="http://www.w3.org/2000/svg" width="640" height="330" viewBox="0 0 640 330"><rect width="640" height="330" fill="#141b24"/><g font-family="Arial" font-size="12" fill="#e1e9f2">']
for i,(row,label) in enumerate([(base,'BASELINE'),(best,'MINIMUM OVERLAP TRIAL')]):
    x=10+i*320
    svg.append(f'<text x="{x+10}" y="22">{label}</text><path d="{path(cri,np.zeros(3),x)}" fill="none" stroke="#52c6d5" stroke-width=".35" opacity=".65"/><path d="{path(thy,np.asarray(row["shiftMm"]),x)}" fill="none" stroke="#d7bb80" stroke-width=".30" opacity=".55"/><text x="{x+10}" y="300">{row["overlapMm3"]:.4f} mm3 overlap</text>')
svg.append('<text x="12" y="320">Actual candidate wireframes · front projection · not anatomical acceptance</text></g></svg>')
(root/'joint-comparison.svg').write_text(''.join(svg))
print('C19_THYROID_CRICOID '+json.dumps({k:v for k,v in report.items() if k!='rows'}))
assert len(rows)==25
