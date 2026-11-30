import pathlib,zipfile,csv,re,json,math
from collections import defaultdict
out=pathlib.Path('auricle-source');out.mkdir(exist_ok=True)
names=defaultdict(list)
with open('isa_element_parts.txt',encoding='utf-8-sig') as f:
 for row in csv.reader(f,delimiter='\t'):
  if len(row)<3:continue
  concept,name,ident=row[:3]; n=name.strip().lower()
  if re.search(r'(auricul|pinna|external ear|auricle)',n) and 'cartilage' in n and re.fullmatch(r'[A-Za-z0-9_-]+',ident):
   names[ident].append({'name':name,'concept':concept})
report=[];missing=[]
with zipfile.ZipFile('bodyparts.zip') as z:
 lookup=defaultdict(list)
 for n in z.namelist():lookup[pathlib.PurePosixPath(n).name.lower()].append(n)
 for ident in sorted(names):
  matches=lookup[ident.lower()+'.obj']
  if len(matches)!=1:missing.append({'id':ident,'names':names[ident],'matches':matches});continue
  raw=z.read(matches[0]);verts=[];faces=0
  for line in raw.decode('utf-8').splitlines():
   p=line.split()
   if p and p[0]=='v':
    v=list(map(float,p[1:4]));assert len(v)==3 and all(map(math.isfinite,v));verts.append(v)
   elif p and p[0]=='f':faces+=1
  assert len(verts)>3 and faces>3,ident
  (out/(ident+'.obj')).write_bytes(raw)
  report.append({'id':ident,'names':names[ident],'vertices':len(verts),'faces':faces,'bounds':[[min(v[k] for v in verts),max(v[k] for v in verts)] for k in range(3)]})
(out/'manifest.json').write_text(json.dumps({'meshes':report,'missing':missing},indent=2))
(out/'ATTRIBUTION.txt').write_text('BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International.\nhttps://creativecommons.org/licenses/by/4.0/\nhttps://dbarchive.biosciencedbc.jp/data/bodyparts3d/LATEST/README_e.html\nOriginal OBJ meshes extracted without modification.\n')
print('C18_SOURCE '+json.dumps({'meshes':report,'missing':missing}))
assert report,'No auricular cartilage meshes found'
