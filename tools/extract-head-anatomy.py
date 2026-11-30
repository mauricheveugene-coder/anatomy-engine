import pathlib,zipfile,csv,re,json,math
from collections import defaultdict
out=pathlib.Path('head-source');out.mkdir(exist_ok=True)
groups=defaultdict(set)
names=defaultdict(list)
with open('isa_element_parts.txt',encoding='utf-8-sig') as f:
    for row in csv.reader(f,delimiter='\t'):
        if len(row)<3:continue
        concept,name,ident=row[:3]; n=name.strip().lower()
        group=None
        if re.fullmatch(r'(left|right) (upper|lower) .*secondary .*tooth',n):group='teeth'
        elif n=='tongue':group='tongue'
        elif re.fullmatch(r'(left|right) (genioglossus|hyoglossus|styloglossus|palatoglossus)',n):group='tongue-muscles'
        elif re.fullmatch(r'(left|right) (iris|cornea|lens|sclera|choroid|vitreous body|optic part of retina|corona ciliaris)',n) or re.fullmatch(r'anterior chamber of (left|right) eyeball',n):group='eyes'
        if group and re.fullmatch(r'[A-Za-z0-9_-]+',ident):
            groups[group].add(ident);names[ident].append({'group':group,'name':name,'concept':concept})
assert all(groups[g] for g in ['teeth','tongue','eyes']),dict(groups)
report=[];missing=[]
with zipfile.ZipFile('bodyparts.zip') as z:
    lookup=defaultdict(list)
    for n in z.namelist():lookup[pathlib.PurePosixPath(n).name.lower()].append(n)
    for ident in sorted(names):
        matches=lookup[ident.lower()+'.obj']
        if len(matches)!=1:
            missing.append({'id':ident,'matches':matches,'names':names[ident]});continue
        data=z.read(matches[0]);verts=[];faces=0
        for line in data.decode('utf-8',errors='replace').splitlines():
            p=line.split()
            if p and p[0]=='v':
                v=list(map(float,p[1:4]));assert len(v)==3 and all(map(math.isfinite,v));verts.append(v)
            elif p and p[0]=='f':faces+=1
        assert len(verts)>3 and faces>3,ident
        (out/(ident+'.obj')).write_bytes(data)
        report.append({'id':ident,'names':names[ident],'vertices':len(verts),'faces':faces,'bounds':[[min(v[k] for v in verts),max(v[k] for v in verts)] for k in range(3)]})
(out/'manifest.json').write_text(json.dumps({'meshes':report,'missing':missing},indent=2))
(out/'ATTRIBUTION.txt').write_text('BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International.\nhttps://creativecommons.org/licenses/by/4.0/\nhttps://dbarchive.biosciencedbc.jp/update_histories/180\nOriginal meshes extracted without modification.\n')
print(json.dumps({'groups':{g:len(v) for g,v in groups.items()},'meshes':len(report),'missing':missing}))
assert all(any(any(n['group']==g for n in m['names']) for m in report) for g in ['teeth','tongue','eyes'])
