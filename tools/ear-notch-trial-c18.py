"""Terminal-notch candidates, approximate coordinates from lateral projection; no automatic anatomical acceptance."""
import json,pathlib
import numpy as np
import trimesh
import manifold3d as md
from scipy.spatial import cKDTree
out=pathlib.Path('c18-notch-trial');out.mkdir(exist_ok=True)
report=[]
for side in ('left','right'):
    m=trimesh.load('margin/'+side+'.obj',process=False)
    origin=m.vertices.mean(axis=0)
    def solid(mesh):
        s=md.Manifold(md.Mesh(vert_properties=np.asarray(mesh.vertices-origin,dtype=np.float32),tri_verts=np.asarray(mesh.faces,dtype=np.uint32)))
        if s.status()!=md.Error.NoError:raise ValueError(str(s.status()))
        return s
    def unpack(s):
        p=s.to_mesh()
        return trimesh.Trimesh(vertices=p.vert_properties[:,:3].astype(float)+origin,faces=p.tri_verts,process=False)
    a=solid(m);rows=[];candidates=[]
    # Terminal notch is anterior (negative y), superior to the existing meatal aperture.
    # Position is an explicitly approximate trial, not registered to a specimen.
    for depth,height in [(4.,1.5),(5.5,2.),(7.,2.5)]:
        cutter=trimesh.creation.icosphere(subdivisions=3,radius=1)
        cutter.apply_scale([18.,depth,height])
        cutter.apply_translation([origin[0],-100.,1514.])
        c=solid(cutter);q=a-c
        row={'side':side,'depthRadiusMm':depth,'heightRadiusMm':height,'centerYZ':[-100.,1514.]}
        if q.status()!=md.Error.NoError or q.is_empty():
            row['gate']=False;row['error']=str(q.status());rows.append(row);continue
        n=unpack(q);removed=float(a.volume()-q.volume())
        outside=m.vertices[(m.vertices[:,1]>-100+depth+.02)|(np.abs(m.vertices[:,2]-1514.)>height+.02)]
        far=float(cKDTree(n.vertices).query(outside)[0].max())
        components=len(n.split(only_watertight=False))
        row.update({'removedMm3':removed,'retainedFraction':float(q.volume()/a.volume()),'components':components,'closed':bool(n.is_watertight),'winding':bool(n.is_winding_consistent),'euler':int(n.euler_number),'outsideVertexMaxMm':far})
        row['gate']=bool(n.is_watertight and n.is_winding_consistent and n.volume>0 and components==1 and n.area_faces.min()>0 and n.euler_number==m.euler_number and 0<removed<.03*a.volume() and far<.001)
        rows.append(row)
        if row['gate']:
            n.export(out/(side+'-depth-'+str(depth)+'.obj'))
            candidates.append((removed,n,row))
    if candidates:
        _,n,r=min(candidates,key=lambda x:x[0]);n.export(out/(side+'.obj'))
        report.append({'side':side,'trials':rows,'selectedTechnicalCandidate':r})
    else:
        m.export(out/(side+'.obj'));report.append({'side':side,'trials':rows,'selectedTechnicalCandidate':None})
(out/'report.json').write_text(json.dumps({'status':'experimental notch alternatives; location and proportions not anatomically validated','meshes':report},indent=2))
print('C18_NOTCH_TRIAL '+json.dumps(report))
