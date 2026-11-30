import pathlib,json,shutil,trimesh,numpy as np
root=pathlib.Path('.');out=root/'ear-main';out.mkdir(exist_ok=True)
report=[]
for side in ('left','right'):
 parts=[trimesh.load(root/'ear-fragments'/f'{side}-0.1-part{i}.obj',process=False) for i in range(3)]
 original=trimesh.load(root/'ear-strict'/f'{side}.obj',process=False)
 main=parts[0];assert all(p.is_watertight and p.is_winding_consistent and p.volume>0 for p in parts)
 assert len(main.split(only_watertight=False))==1
 assert main.volume>=.94*original.volume
 # These isolated regions are archived, not silently deleted from source.
 for i in (1,2):shutil.copyfile(root/'ear-fragments'/f'{side}-0.1-part{i}.obj',out/f'{side}-excluded-{i}.obj')
 shutil.copyfile(root/'ear-fragments'/f'{side}-0.1-part0.obj',out/f'{side}.obj')
 rec={'side':side,'originalVolumeMm3':float(original.volume),'candidateVolumeMm3':float(main.volume),'retainedRatio':float(main.volume/original.volume),'isolatedVolumeMm3':float(sum(p.volume for p in parts[1:])),'isolatedMaxExtentMm':float(max(max(p.extents) for p in parts[1:])),'faces':len(main.faces),'euler':int(main.euler_number),'connected':True,'closed':True}
 report.append(rec);print('C18_MAIN '+json.dumps(rec))
(out/'report.json').write_text(json.dumps({'status':'diagnostic primary-domain candidate, isolated regions archived; not anatomically validated or approved for release','meshes':report},indent=2))
