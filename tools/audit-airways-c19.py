"""Diagnostic audit of C19 source meshes. No geometry modification or publication."""
import hashlib, json, math, pathlib
from collections import Counter, defaultdict
from itertools import permutations
root=pathlib.Path('airway-source')
src=json.loads((root/'manifest.json').read_text())
expected={
 'FJ2440':'cricoid','FJ2769':'cricoid','FJ2770':'epiglottis',
 'FJ2773':'cuneiform_left','FJ2775':'arytenoid_left','FJ2776':'corniculate_left',
 'FJ2792':'arytenoid_right','FJ2793':'corniculate_right','FJ2795':'cuneiform_right',
 'FJ2808':'thyroid'}
def load(path):
    v=[]; f=[]
    for line in path.read_text().splitlines():
        p=line.split()
        if not p: continue
        if p[0]=='v':
            a=tuple(float(x) for x in p[1:4])
            assert len(a)==3 and all(map(math.isfinite,a))
            v.append(a)
        elif p[0]=='f':
            a=[int(x.split('/')[0]) for x in p[1:]]
            assert all(x!=0 for x in a)
            a=[x-1 if x>0 else len(v)+x for x in a]
            assert len(a)==3, ('nontriangular face',path)
            f.append(a)
    assert v and f and all(0<=i<len(v) for t in f for i in t)
    return v,f
def audit(v,f):
    # Quantized positions are used only for the diagnostic, not to change source geometry.
    q=[tuple(round(x*100000) for x in p) for p in v]
    unique=sorted(set(q)); ids={p:i for i,p in enumerate(unique)}
    t=[tuple(ids[q[i]] for i in tri) for tri in f]
    canonical=sorted(tuple(sorted(tri)) for tri in t)
    # Include vertex coordinates: identical topology alone is not geometric equality.
    digest=hashlib.sha256(json.dumps([unique,canonical],separators=(',',':')).encode()).hexdigest()
    edges=Counter(); orient=Counter(); adj=defaultdict(set); deg=0; used=set()
    vol=0.
    for a,b,c in t:
        p,r,s=(unique[i] for i in (a,b,c))
        u=[r[k]-p[k] for k in range(3)]; w=[s[k]-p[k] for k in range(3)]
        cross=(u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0])
        if not any(cross): deg+=1
        vol+=sum(p[k]*cross[k] for k in range(3))/6e15
        used.update((a,b,c))
        for i,j in ((a,b),(b,c),(c,a)):
            e=tuple(sorted((i,j))); edges[e]+=1; orient[e]+=1 if i<j else -1
            adj[i].add(j);adj[j].add(i)
    remaining=set(used); components=0
    while remaining:
        components+=1; stack=[remaining.pop()]
        while stack:
            for j in adj[stack.pop()]:
                if j in remaining: remaining.remove(j);stack.append(j)
    return {'verticesRaw':len(v),'verticesWelded':len(unique),'faces':len(t),
            'duplicateFaces':len(t)-len(set(canonical)),'degenerateFaces':deg,
            'boundaryEdges':sum(n==1 for n in edges.values()),
            'nonManifoldEdges':sum(n>2 for n in edges.values()),
            'inconsistentWindingEdges':sum(n==2 and orient[e]!=0 for e,n in edges.items()),
            'componentsByVertex':components,'euler':len(used)-len(edges)+len(t),
            'signedVolumeMm3':vol,'geometrySha256':digest}
records=[]; groups=defaultdict(list)
for m in src['meshes']:
    ident=m['id']; v,f=load(root/(ident+'.obj'))
    r={'sourceId':ident,'anatomicalRole':expected.get(ident,'unreviewed'),'bounds':m['bounds'],**audit(v,f)}
    r['geometryGate']=(r['boundaryEdges']==r['nonManifoldEdges']==r['inconsistentWindingEdges']==r['degenerateFaces']==r['duplicateFaces']==0 and r['componentsByVertex']==1 and r['signedVolumeMm3']>0)
    records.append(r);groups[r['geometrySha256']].append(ident)
roles=defaultdict(list)
for r in records: roles[r['anatomicalRole']].append(r)
cricoid=roles.get('cricoid',[])
report={'status':'diagnostic only; no runtime integration; no self-intersection, SDF, joint or anatomical validation',
        'sourceFiles':len(records),'expectedLaryngealRoles':sorted(set(expected.values())),
        'missingRoles':sorted(set(expected.values())-set(roles)),
        'cricoidDuplicateVerified':len(cricoid)==2 and len({r['geometrySha256'] for r in cricoid})==1,
        'duplicateGeometryGroups':[x for x in groups.values() if len(x)>1],
        'tracheaBronchi':'No separate candidate in this inventory; do not substitute whole organ',
        'meshes':records}
(root/'geometry-audit.json').write_text(json.dumps(report,indent=2))
print('C19_GEOMETRY_AUDIT '+json.dumps(report))
