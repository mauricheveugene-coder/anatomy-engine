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
root=pathlib.Path('.');out=root/'ear-routed';out.mkdir(exist_ok=True)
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
from scipy.ndimage import distance_transform_edt, label
from skimage.graph import MCP_Geometric
def raster(m,axes):
 xs,ys,zs=axes; occ=np.zeros(tuple(map(len,axes)),bool)
 a,b,c=np.transpose(m.triangles,(1,0,2));u=b-a;v=c-a;det=u[:,1]*v[:,2]-u[:,2]*v[:,1];good=abs(det)>1e-8
 yl=np.minimum.reduce([a[:,1],b[:,1],c[:,1]]);yh=np.maximum.reduce([a[:,1],b[:,1],c[:,1]]);zl=np.minimum.reduce([a[:,2],b[:,2],c[:,2]]);zh=np.maximum.reduce([a[:,2],b[:,2],c[:,2]])
 for j,y in enumerate(ys):
  sel=good&(yl<=y)&(yh>=y)
  for k,z in enumerate(zs):
   idx=np.flatnonzero(sel&(zl<=z)&(zh>=z))
   if not len(idx):continue
   aa,uu,vv,dd=a[idx],u[idx],v[idx],det[idx];s=((y-aa[:,1])*vv[:,2]-(z-aa[:,2])*vv[:,1])/dd;t=(uu[:,1]*(z-aa[:,2])-uu[:,2]*(y-aa[:,1]))/dd
   h=(s>=-1e-8)&(t>=-1e-8)&(s+t<=1+1e-8);xx=sorted(set(np.round(aa[h,0]+s[h]*uu[h,0]+t[h]*vv[h,0],5)))
   if len(xx)%2:continue
   for l,r in zip(xx[::2],xx[1::2]):occ[:,j,k]|=(xs>=l)&(xs<=r)
 return occ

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
        main=as_mesh(result);base=result+manifold(fragment);oldvol=main.volume+fragment.volume;best=None
        h=.3;lo=np.minimum(main.bounds[0],fragment.bounds[0])-3;hi=np.maximum(main.bounds[1],fragment.bounds[1])+3
        axes=[np.arange(lo[k],hi[k]+h,h) for k in range(3)]
        grid=np.stack(np.meshgrid(*axes,indexing='ij'),axis=-1);shape=grid.shape[:3]
        bone=sample(f,grid.reshape(-1,3)).reshape(shape)
        valid=raster(exterior,axes)&(bone>=.1)&(grid[:,:,:,2]>=exterior.bounds[0,2]+.16*exterior.extents[2])
        clearance=distance_transform_edt(valid)*h
        mp,fp=points(main),points(fragment);mt,ft=cKDTree(mp),cKDTree(fp)
        ij=np.argwhere(valid);world=grid[valid];dm=mt.query(world)[0];df=ft.query(world)[0]
        labels,n=label(valid,structure=np.ones((3,3,3)))
        shared=(set(labels[tuple(ij[df<=.6].T)])&set(labels[tuple(ij[dm<=.6].T)]))-{0}
        print('C18_ROUTE_DOMAIN '+json.dumps({'side':side,'fragment':i,'validVoxels':len(ij),'components':n,'sharedComponents':len(shared)}))
        for minimum in [.5,.3,0]:
            if not shared:continue
            allowed=valid&(clearance>=minimum)&np.isin(labels,list(shared))
            starts=ij[(df<=.6)&allowed[tuple(ij.T)]];ends=ij[(dm<=.6)&allowed[tuple(ij.T)]]
            if not len(starts) or not len(ends):continue
            cost=np.full(shape,np.inf);cost[allowed]=1+(.5/np.maximum(clearance[allowed],h))**2
            solver=MCP_Geometric(cost,fully_connected=True,sampling=(h,)*3)
            dist,_=solver.find_costs([tuple(a) for a in starts],[tuple(b) for b in ends],find_all_ends=False)
            k=int(np.argmin(dist[tuple(ends.T)]))
            if not np.isfinite(dist[tuple(ends[k])]):continue
            route=lo+np.asarray(solver.traceback(tuple(ends[k])))*h
            path=[fp[ft.query(route[0])[1]],*route,mp[mt.query(route[-1])[1]]]
            length=sum(np.linalg.norm(v-u) for u,v in zip(path,path[1:]))
            if length>20:continue
            for radius in [.35,.45,.55,.65]:
                bridge=capsule(path[0],path[1],radius)
                for u,v in zip(path[1:],path[2:]):bridge+=capsule(u,v,radius)
                bridge=(bridge ^ envelope)-cutter
                if bridge.is_empty():continue
                trial=base+bridge
                if trial.status()!=md.Error.NoError:continue
                m=as_mesh(trial);delta=m.volume-oldvol;connected=components(trial);sdf=float(sample(f,points(m)).min())
                rec={'fragment':i,'radiusMm':radius,'minimumRoutingClearanceMm':minimum,'lengthMm':float(length),'addedVolumeMm3':float(delta),'minSdfMm':sdf,'components':connected,'pathMm':[x.tolist() for x in path]}
                print('C18_ROUTE_TRIAL '+json.dumps({'side':side,**rec}))
                if m.is_watertight and m.is_winding_consistent and connected==1 and -.001<=delta<=original.volume*.005 and sdf>=-.3:
                    best=(trial,rec);break
            if best:break
        if not best:
            print('C18_ROUTE_FAIL '+json.dumps({'side':side,'fragment':i,'sharedRoutingComponents':len(shared)}))
            success=False;break
        result,rec=best;cuts.append(rec);print('C18_ROUTE '+json.dumps({'side':side,**rec}))
    m=as_mesh(result)
    rec={'side':side,'accepted':success,'joins':cuts,'volumeRatio':float(m.volume/original.volume),'minSdfMm':float(sample(f,points(m)).min()),'components':components(result),'faces':len(m.faces),'euler':int(m.euler_number),'closed':bool(m.is_watertight),'winding':bool(m.is_winding_consistent)}
    reports.append(rec)
    print('C18_ROUTE_RESULT '+json.dumps(rec))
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
