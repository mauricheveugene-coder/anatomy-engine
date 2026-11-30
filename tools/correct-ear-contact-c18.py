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
root=pathlib.Path('.');out=root/'ear-corrected';out.mkdir(exist_ok=True)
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
reports=[]
for side,id in [('left',94),('right',188)]:
    original=trimesh.load(root/'ear-strict'/f'{side}.obj',process=False)
    f=field(fields[id]);base=manifold(original)
    before=sample(f,points(original))
    trials=[];accepted=[]
    for margin in [.1,.25,.4,.55]:
        cutter=exclusion(f,original,margin)
        q=base-manifold(cutter)
        if q.status()!=md.Error.NoError:continue
        c=as_mesh(q)
        if c.is_empty:continue
        # Keep all components for inspection; do not silently discard surface fragments.
        parts=sorted(c.split(only_watertight=False),key=lambda p:p.volume,reverse=True)
        n=len(parts)
        fragments=[{'volumeMm3':float(p.volume),'volumeRatio':float(p.volume/original.volume),'boundsMm':p.bounds.tolist(),'extentMm':p.extents.tolist(),'faces':len(p.faces)} for p in parts]
        for i,p in enumerate(parts):
            p.export(out/f'{side}-{margin}-part{i}.obj')
        # Remove only clearly tiny disconnected remnants of the invalid original base.
        # These are provisional geometric thresholds, not anatomical segmentation criteria.
        tiny=n>1 and sum(p.volume for p in parts[1:])/original.volume<=.002 and all(max(p.extents)<=2 for p in parts[1:])
        if tiny:
            c=parts[0]
        retained=len(c.split(only_watertight=False))
        d=sample(f,points(c))
        rec={'side':side,'marginMm':margin,'beforeMinMm':float(before.min()),'afterMinMm':float(d.min()),'beforeBelowThreshold':int((before<-.3).sum()),'afterBelowThreshold':int((d<-.3).sum()),'volumeRatio':float(c.volume/original.volume),'beforeFaces':len(original.faces),'afterFaces':len(c.faces),'components':n,'retainedComponents':retained,'fragments':fragments,'removedTinyFragments':bool(tiny),'closed':bool(c.is_watertight),'winding':bool(c.is_winding_consistent),'euler':int(c.euler_number)}
        print('C18_CUT_TRIAL '+json.dumps(rec));trials.append(rec)
        if c.is_watertight and c.is_winding_consistent and d.min()>=-.3 and retained==1 and .85<=rec['volumeRatio']<=1.00001:
            accepted.append((c,cutter,rec))
            break
    if not accepted:
        reports.append({'side':side,'accepted':False,'trials':trials});continue
    c,cutter,rec=accepted[0];c.export(out/f'{side}.obj')
    reports.append({'side':side,'accepted':True,'selected':rec,'trials':trials})
    lo,hi=original.bounds;lo-=3;hi+=3
    for name,m in [('before',original),('after',c)]:
        fig=plt.figure(figsize=(7,7),facecolor='#141414');ax=fig.add_subplot(111,projection='3d',facecolor='#141414')
        normals=m.face_normals;light=np.array([.85,-.35,.4]);light/=np.linalg.norm(light);light[0]*=1 if side=='left' else -1
        color=np.array([.34,.77,.91])[None,:]*(.48+.52*np.clip(normals@light,0,1))[:,None]
        # Red marks points on faces within bone by the engine's interpolated field.
        hit=sample(f,m.triangles_center)<-.3;color[hit]=[.95,.25,.24]
        ax.add_collection3d(Poly3DCollection(m.triangles,facecolors=color,edgecolor='none'))
        ax.set_xlim(lo[0],hi[0]);ax.set_ylim(lo[1],hi[1]);ax.set_zlim(lo[2],hi[2]);ax.set_box_aspect(hi-lo);ax.view_init(elev=7,azim=165 if side=='left' else 15);ax.set_axis_off();fig.subplots_adjust(0,0,1,1);fig.savefig(out/f'{side}-{name}.png',dpi=140,facecolor=fig.get_facecolor());plt.close(fig)
(out/'report.json').write_text(json.dumps({'status':'diagnostic rest geometry correction; not elastic mechanics; no anatomical validation','meshes':reports},indent=2))
assert len(reports)==2 and all(r['accepted'] for r in reports),'No acceptable bilateral correction'
