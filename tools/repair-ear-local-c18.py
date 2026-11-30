"""C18 local repair trials: retain source unless exact mesh topology improves."""
import json, pathlib
import numpy as np
import trimesh
import manifold3d as md

root=pathlib.Path('.')
data=json.loads((root/'auricle-data.json').read_text())
patches=json.loads((root/'C18-LOCAL-PATCHES.json').read_text())['selected']
out=root/'c18-local-repair';out.mkdir(exist_ok=True)
report=[];selected={}
def topology(m):
    return {'closed':bool(m.is_watertight),'winding':bool(m.is_winding_consistent),
            'components':len(m.split(only_watertight=False)),
            'euler':int(m.euler_number),'volumeMm3':float(m.volume),
            'minFaceArea':float(m.area_faces.min())}
for item in data['meshes']:
    side=item['side']
    orig=trimesh.Trimesh(vertices=np.array(item['v']).reshape(-1,3),faces=np.array(item['tri']).reshape(-1,3),process=False)
    base=topology(orig);origin=orig.vertices.mean(axis=0)
    def solid(m):
        q=md.Manifold(md.Mesh(vert_properties=np.asarray(m.vertices-origin,dtype=np.float32),tri_verts=np.asarray(m.faces,dtype=np.uint32)))
        if q.status()!=md.Error.NoError:raise ValueError(str(q.status()))
        return q
    def unpack(q):
        p=q.to_mesh()
        return trimesh.Trimesh(vertices=p.vert_properties[:,:3].astype(float)+origin,faces=p.tri_verts,process=False)
    a=solid(orig);best=None
    for patch in [p for p in patches if p['side']==side]:
        for grid in [patch,patch['other']]:
            for scale in [.70,.85,1.,1.15,1.30,1.50]:
                r=grid['h']*scale
                spheres=[]
                for point in grid['cells']:
                    ball=trimesh.creation.icosphere(subdivisions=2,radius=r)
                    ball.apply_translation(point)
                    spheres.append(solid(ball))
                q=a
                for ball in spheres:q=q+ball
                rec={'side':side,'gridMm':grid['h'],'radiusMm':r}
                if q.status()!=md.Error.NoError:
                    rec['error']=str(q.status());report.append(rec);continue
                m=unpack(q);t=topology(m)
                added=float(q.volume()-a.volume())
                removed=float((a-q).volume()) if not (a-q).is_empty() else 0.
                # All changes must be local and additive; compare original vertices
                # outside a conservative patch box to the candidate surface.
                cells=np.asarray(grid['cells']);lo=cells.min(axis=0)-r-.02;hi=cells.max(axis=0)+r+.02
                outside=orig.vertices[np.any((orig.vertices<lo)|(orig.vertices>hi),axis=1)]
                from scipy.spatial import cKDTree
                far=float(cKDTree(m.vertices).query(outside)[0].max()) if len(outside) else 0.
                rec.update({'topology':t,'deltaEuler':t['euler']-base['euler'],'addedMm3':added,'removedMm3':removed,'outsideVertexMaxMm':far})
                rec['gate']=bool(t['closed'] and t['winding'] and t['components']==1
                    and t['minFaceArea']>0 and t['euler']==base['euler']+2
                    and 0<added<=1.0 and abs(removed)<.0001 and far<.001)
                report.append(rec)
                if rec['gate'] and (best is None or added<best[0]):best=(added,m,rec)
    if best:
        selected[side]=best[2];best[1].export(out/(side+'.obj'))
    else:orig.export(out/(side+'.obj'))
summary={'status':'local diagnostic alternatives only; SDF and anatomical approval required','trials':report,'selected':selected}
(out/'report.json').write_text(json.dumps(summary,indent=2))
print('C18_LOCAL_REPAIR '+json.dumps(summary))
