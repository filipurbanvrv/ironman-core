# Spojí krátké nahrávky ze scripts/tts/clips do balíčků docs/voice/p_*.mp3 a zapíše rejstřík docs/voice-pack.json.
# Důvod: artefakt smí mít nejvýš 512 souborů. Nahrávky n_/i_ programu Core zůstávají samostatně v docs/voice.
import glob, hashlib, json, os
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'); C = ROOT + '/scripts/tts/clips/'; OUT = ROOT + '/docs/voice/'
ids = [e['id'] for e in json.load(open(ROOT + '/src/data/gym.json'))['exercises']]
keys = sorted(os.path.relpath(f, C)[:-4] for f in glob.glob(C + '**/*.mp3', recursive=True))
num = lambda k: float(k.split('_', 1)[1].replace('_', '.'))
kg = [k for k in keys if k.startswith(('g/kg_', 'g/as_'))]
packs = {'core': [k for k in keys if not k.startswith(('g/', 'reps_', 'db'))], 'num': [k for k in keys if k.startswith(('reps_', 'db'))],
  'gym': [k for k in keys if k.startswith('g/') and k[2:4] not in ('n_', 'i_') and k not in kg], 'kg1': [k for k in kg if num(k) <= 40], 'kg2': [k for k in kg if num(k) > 40], 'names': ['g/n_' + i for i in ids]}
for n in range(0, len(ids), 8): packs[f'info{n // 8 + 1}'] = ['g/i_' + i for i in ids[n:n + 8]]
for f in glob.glob(OUT + 'p_*.mp3'): os.remove(f)
clips, ver = {}, {}
for p, ks in packs.items():
    b = b''
    for k in ks: d = open(C + k + '.mp3', 'rb').read(); clips[k] = [p, len(b), len(d)]; b += d
    open(f'{OUT}p_{p}.mp3', 'wb').write(b); ver[p] = hashlib.md5(b).hexdigest()[:8]
json.dump({'packs': ver, 'clips': clips}, open(ROOT + '/docs/voice-pack.json', 'w'), separators=(',', ':')); print(len(clips), 'nahrávek v', len(packs), 'balíčcích')
