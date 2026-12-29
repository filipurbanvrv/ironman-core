# Spojí krátké nahrávky ze scripts/tts/clips do balíčků docs/voice/p_*.mp3 a zapíše rejstřík docs/voice-pack.json.
# Důvod: artefakt smí mít nejvýš 512 souborů. g{m,f} = Síla pro ženy a společné hlášky, c{m,f} = Core a paže.
import glob, hashlib, json, os
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'); C = ROOT + '/scripts/tts/clips/'; OUT = ROOT + '/docs/voice/'
ids = [e['id'] for e in json.load(open(ROOT + '/src/data/gym.json'))['exercises']]
keys = sorted(os.path.relpath(f, C)[:-4] for f in glob.glob(C + '**/*.mp3', recursive=True))
core = [e['id'] for e in json.load(open(ROOT + '/src/data/exercises.json'))['exercises']]; packs = {}
num = lambda k: float(k.split('_', 1)[1].replace('_', '.'))
for v in ('gm', 'gf'):                            # oba hlasy programu Síla pro ženy
    ks = [k for k in keys if k.startswith(v + '/')]; pre = lambda *p: [k for k in ks if k[3:].startswith(p)]
    kg = pre('kg_', 'as_'); info = [f'{v}/i_{i}' for i in ids]
    packs |= {v: [k for k in ks if k not in kg and k[3:5] not in ('n_', 'i_')], v + '_kg1': [k for k in kg if num(k) <= 40], v + '_kg2': [k for k in kg if num(k) > 40], v + '_names': [f'{v}/n_{i}' for i in ids]}
    for n in range(0, len(ids), 8): packs[f'{v}_info{n // 8 + 1}'] = info[n:n + 8]
for v in ('cm', 'cf'):                            # stejné dva hlasy v programu Core a paže
    packs |= {v: [k for k in keys if k.startswith(v + '/') and k[3:5] not in ('n_', 'i_')], v + '_names': [f'{v}/n_{i}' for i in core]}
    for n in range(0, len(core), 8): packs[f'{v}_info{n // 8 + 1}'] = [f'{v}/i_{i}' for i in core[n:n + 8]]
for f in glob.glob(OUT + 'p_*.mp3'): os.remove(f)
clips, ver = {}, {}
for p, ks in packs.items():
    b = b''
    for k in ks: d = open(C + k + '.mp3', 'rb').read(); clips[k] = [p, len(b), len(d)]; b += d
    open(f'{OUT}p_{p}.mp3', 'wb').write(b); ver[p] = hashlib.md5(b).hexdigest()[:8]
json.dump({'packs': ver, 'clips': clips}, open(ROOT + '/docs/voice-pack.json', 'w'), separators=(',', ':')); print(len(clips), 'nahrávek v', len(packs), 'balíčcích')
