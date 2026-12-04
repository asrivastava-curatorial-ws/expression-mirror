from urllib.request import urlopen
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import base64,json,hashlib
ref='8609b25a15f417398a4d2b95dc91985cd1e0c0c3'
base=f'https://raw.githubusercontent.com/justadudewhohacks/face-api.js/{ref}/'
root=Path(__file__).resolve().parents[1]/'web'
def fetch(name):
 with urlopen(base+name,timeout=60) as f:return f.read()
names=['tiny_face_detector_model','face_expression_model','face_landmark_68_tiny_model']
paths=['dist/face-api.min.js','LICENSE']+[f'weights/{n}{e}' for n in names for e in ['-weights_manifest.json','-shard1']]
with ThreadPoolExecutor(6) as pool:data=dict(zip(paths,pool.map(fetch,paths)))
(root/'vendor/face-api.min.js').write_bytes(data[paths[0]])
(root/'licenses/face-api-MIT.txt').write_bytes(data['LICENSE'])
models={}
for n in names:
 manifest=json.loads(data[f'weights/{n}-weights_manifest.json'])
 assert len(manifest)==1
 m=manifest[0]
 binary=b''.join(data['weights/'+k] for k in m['paths'])
 models[n]={'spec':m['weights'],'data':base64.b64encode(binary).decode()}
(root/'vendor/models.js').write_text('window.MIRROR_MODELS='+json.dumps(models,separators=(',',':'))+';\n')
print([(n,len(v)) for n,v in data.items()])
