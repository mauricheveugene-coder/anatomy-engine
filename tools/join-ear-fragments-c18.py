"""Subtract temporal-bone SDF exclusion region from reconstructed cartilage.
Diagnostic only: this changes erroneous rest geometry, not elastic deformation.
"""
import pathlib,json,base64,numpy as np,trimesh,manifold3d as md
from scipy.ndimage import map_coordinates
from skimage.measure import marching_cubes
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from mpl_toolkits.mplot3d.art3d import Poly3DCollection
root=pathlib.Path('.');out=root/'ear-joined';out.mkdir(exist_ok=True)
manifest=json.loads((root/'sdf-regions/manifest.json').read_text())
raw=json.loads((root/'sdf-regions'/manifest['regions']['cranial']['file']).read_text())
fields={r[0]:r for r in raw}
def manifold(m):
    assert m.is_watertight and m.is_winding_consistent and m.volume>0
    q=md.Manifold(md.Mesh(vert_properties=np.asarray(m.vertices,dtype=np.float32),tri_verts=np.asarray(m.faces,dtype=np.uint32)))
    assert q.status()==md.Error.NoError, str(q.status())
    return q
def as_mesh(q):
    p=q.to_mesh();return trimesh.Trimesh(vertices=p.vert_properties[:,:3],faces=p.tri_verts,process=False)
def field(r):
    _,origin,n,b64,*rest=r
    step=rest[0] if rest else 2
    quant=rest[1] if len(rest)>1 else .125
    grid=np.frombuffer(base64.b64decode(b64),dtype='<i2').reshape(n).astype(float)*quant
    return np.array(origin),step,grid
def sample(f,pts):
    o,step,g=f
    return map_coordinates(g,((pts-o)/step).T,order=1,mode='constant',cval=100,prefilter=False)
def points(m):
    return np.vstack((m.vertices,m.triangles_center,m.vertices[m.edges_unique].mean(axis=1)))
def exclusion(f,m,margin):
    # Fine trilinearly interpolated field around cartilage; cap cutter at bounding box
    # outside cartilage. Padding must not intersect candidate.
    lo=m.bounds[0]-5;hi=m.bounds[1]+5
    h=.4
    axes=[np.arange(lo[k],hi[k]+h,h) for k in range(3)]
    p=np.stack(np.meshgrid(*axes,indexing='ij'),axis=-1)
    g=sample(f,p.reshape(-1,3)).reshape(p.shape[:-1])
    g=np.pad(g,1,constant_values=100)
    v,t,_,_=marching_cubes(g,margin,spacing=(h,)*3,allow_degenerate=False)
    v+=lo-h
    bone=trimesh.Trimesh(vertices=v,faces=t,process=True)
    trimesh.repair.fix_normals(bone,multibody=True)
    assert bone.is_watertight and bone.is_winding_consistent
    return bone

from scipy.spatial import cKDTree
def load(path):
    return trimesh.load(path,force='mesh',process=False)
def capsule(a,b,r):
    a,b=np.asarray(a),np.asarray(b)
    result=manifold(trimesh.creation.icosphere(subdivisions=2,radius=r).apply_translation(a))
    result+=manifold(trimesh.creation.icosphere(subdivisions=2,radius=r).apply_translation(b))
    if np.linalg.norm(b-a)>1e-6:
        result+=manifold(trimesh.creation.cylinder(radius=r,segment=[a,b],sections=16))
    return result
def components(q):
    return len(as_mesh(q).split(only_watertight=False))
source=load(root/'ear-reference/FJ2811.obj')
source.merge_vertices(digits_vertex=5,merge_tex=True,merge_norm=True)
source.update_faces(source.nondegenerate_faces());source.update_faces(source.unique_faces());source.remove_unreferenced_vertices()
source_parts=source.split(only_watertight=False)
reports=[]
for side,id,sign in [('left',94,1),('right',188,-1)]:
    original=load(root/'ear-strict'/f'{side}.obj')
    f=field(fields[id])
    exterior=max([p for p in source_parts if sign*p.centroid[0]>35],key=lambda p:p.area)
    trimesh.repair.fix_normals(exterior,multibody=True)
    envelope=manifold(exterior)
    cutter=manifold(exclusion(f,original,.1))
    parts=[load(root/'ear-fragments'/f'{side}-0.1-part{i}.obj') for i in range(3)]
    result=manifold(parts[0])
    cuts=[];success=True
    for i,fragment in enumerate(parts[1:],1):
        main=as_mesh(result)
        tree=cKDTree(main.vertices)
        dist,idx=tree.query(fragment.vertices,k=8)
        pair_order=np.argsort(dist.ravel())
        pairs=[]
        for order in pair_order:
            j,k=np.unravel_index(order,dist.shape)
            a=fragment.vertices[j];b=main.vertices[idx[j,k]]
            if dist[j,k]>6:break
            if any(np.linalg.norm(a-aa)<.4 and np.linalg.norm(b-bb)<.4 for aa,bb in pairs):continue
            pairs.append((a,b))
            if len(pairs)>=32:break
        other=manifold(fragment);base=result+other
        oldvol=main.volume+fragment.volume
        best=None
        for radius in [.35,.45,.55,.65]:
            for a,b in pairs:
                for offset in [0,.5,1,1.5,2,2.5]:
                    mid=(a+b)/2+np.array([sign*offset,0,0])
                    path=[a,mid,b] if offset else [a,b]
                    pts=np.concatenate([np.linspace(u,v,25) for u,v in zip(path,path[1:])])
                    # Avoid trying paths deeply inside bone; boolean clipping still mandatory.
                    if sample(f,pts).min()<-.4:continue
                    bridge=capsule(path[0],path[1],radius)
                    for u,v in zip(path[1:],path[2:]):bridge+=capsule(u,v,radius)
                    bridge=(bridge ^ envelope)-cutter
                    if bridge.is_empty():continue
                    trial=base+bridge
                    if trial.status()!=md.Error.NoError:continue
                    m=as_mesh(trial)
                    if not(m.is_watertight and m.is_winding_consistent and components(trial)==1):continue
                    delta=m.volume-oldvol
                    if not(-.001<=delta<=original.volume*.005):continue
                    # Exact union preserves both input parts; recheck all surface samples.
                    clearance=float(sample(f,points(m)).min())
                    if clearance<-.3:continue
                    rec={'fragment':i,'radiusMm':radius,'offsetMm':offset,'distanceMm':float(np.linalg.norm(a-b)),'addedVolumeMm3':float(delta),'minSdfMm':clearance,'pathMm':[x.tolist() for x in path]}
                    best=(trial,rec);break
                if best:break
            if best:break
        if not best:
            print('C18_JOIN_FAIL '+json.dumps({'side':side,'fragment':i,'testedPairs':len(pairs),'nearestMm':float(dist.min())}))
            success=False;break
        result,rec=best;cuts.append(rec);print('C18_JOIN '+json.dumps({'side':side,**rec}))
    m=as_mesh(result)
    rec={'side':side,'accepted':success,'joins':cuts,'volumeRatio':float(m.volume/original.volume),'minSdfMm':float(sample(f,points(m)).min()),'components':components(result),'faces':len(m.faces),'euler':int(m.euler_number),'closed':bool(m.is_watertight),'winding':bool(m.is_winding_consistent)}
    reports.append(rec)
    print('C18_JOIN_RESULT '+json.dumps(rec))
    if not success:continue
    assert .85<=rec['volumeRatio']<=1.01
    m.export(out/f'{side}.obj')
    lo,hi=original.bounds;lo-=3;hi+=3
    for name,p in [('before',trimesh.util.concatenate(parts)),('after',m)]:
        fig=plt.figure(figsize=(7,7),facecolor='#141414');ax=fig.add_subplot(111,projection='3d',facecolor='#141414')
        normals=p.face_normals;light=np.array([.85*sign,-.35,.4]);light/=np.linalg.norm(light)
        color=np.array([.34,.77,.91])[None,:]*(.48+.52*np.clip(normals@light,0,1))[:,None]
        ax.add_collection3d(Poly3DCollection(p.triangles,facecolors=color,edgecolor='none'))
        ax.set_xlim(lo[0],hi[0]);ax.set_ylim(lo[1],hi[1]);ax.set_zlim(lo[2],hi[2]);ax.set_box_aspect(hi-lo);ax.view_init(elev=7,azim=165 if side=='left' else 15);ax.set_axis_off()
        fig.subplots_adjust(0,0,1,1);fig.savefig(out/f'{side}-{name}.png',dpi=140,facecolor=fig.get_facecolor());plt.close(fig)
(out/'report.json').write_text(json.dumps({'status':'experimental geometric bridges; not anatomically segmented tissue','meshes':reports},indent=2))
assert len(reports)==2 and all(r['accepted'] and r['components']==1 and r['closed'] and r['winding'] for r in reports)
