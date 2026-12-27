# Použití: python3 build.py <cesta k modelu .onnx> [klíč nebo id cviku …]; bez klíčů vygeneruje vše.
import json, os, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
import wave, warnings
warnings.filterwarnings('ignore')
from piper import PiperVoice, SynthesisConfig
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
M, ONLY = sys.argv[1], sys.argv[2:]
VOICE = PiperVoice.load(M, config_path=M + '.json')
CFG = SynthesisConfig(length_scale=1.08, noise_scale=0.6, noise_w_scale=0.75)   # o kousek pomaleji = srozumitelnější
# výslovnost anglických výrazů pro český hlas (jen pro řeč, text v aplikaci zůstává)
import re
PRON = [(r"\(world's greatest stretch\)", ''), (r"world's greatest stretch", 'vórlds grejtest streč'),
        (r'\bY-T-W-L\b', 'Ypsilon, Té, Dvojité vé, El,'), (r'\bFace pull\b', 'Fejs pul'), (r'\bface pull\b', 'fejs pul'),
        (r'\bDead bug\b', 'Ded bag'), (r'\bdead bug\b', 'ded bag'), (r'\bBird dog\b', 'Bérd dog'),
        (r'\bhollow body\b', 'holou body'), (r'\bhollow\b', 'holou'), (r'\bHollow hold\b', 'Holou hold'),
        (r'\bflutter\b', 'flatr'), (r'\b90/90\b', 'devadesát devadesát'), (r'\bstreamline\b', 'strímlajn'),
        (r'\bhip hinge\b', 'hip hindž'), (r'\bpush\b', 'puš'), (r'\bpull\b', 'pul'), (r'\bcatch\b', 'keč'),
        (r'\bdropped elbow\b', 'dropt elbou'), (r'\bkg\b', 'kilogramu'), (r'\bPike\b', 'Pajk'), (r'\bRPE\b', 'er pé é'), (r'\b[Pp]ullover\b', 'pulouvr'), (r'30°', 'třicet stupňů'), (r'\b(\d) s\b', r'\1 sekundy')]
def pron(t):
    for a, b in PRON: t = re.sub(a, b, t)
    return re.sub(r'\s+', ' ', t).replace(' .', '.').strip()
def synth(text, path):
    with wave.open(path, 'wb') as w: VOICE.synthesize_wav(pron(text), w, syn_config=CFG)
ex = json.load(open(ROOT + '/src/data/exercises.json'))['exercises']
P = {
  'zaciname': 'Začínáme.', 'pauza': 'Pauza.', 'dalsi_cvik': 'Další cvik:', 'dalsi': 'Další:',
  'druha_strana': 'Druhá strana.', 'deset': 'Ještě deset sekund.', 'polovina': 'Polovina tréninku.',
  'hotovo': 'Hotovo. Skvělá práce!', 'plus15': 'Plus patnáct sekund.', 'side_L': 'Levá strana.', 'side_P': 'Pravá strana.',
  'test_0': 'Test. Plank, maximální výdrž.', 'test_1': 'Test. Kliky, maximum opakování za šedesát sekund.',
  'test_2': 'Test. Boční plank vlevo, maximální výdrž.', 'test_3': 'Test. Boční plank vpravo, maximální výdrž.',
  'test_4': 'Test. Hollow hold, maximální výdrž.',
  'voicetest': 'Test hlasu. Plank na předloktích. Lokty pod rameny, tělo v jedné linii. Klidné dýchání.',
}
for n in range(1, 41): P[f'reps_{n}'] = f'{n} opakování.'
KG = {5: 'půl kila', 10: 'jedno kilo', 15: 'jeden a půl kila', 20: 'dvě kila', 25: 'dva a půl kila', 30: 'tři kila', 35: 'tři a půl kila', 40: 'čtyři kila'}
P['db_0'] = 'Bez činky.'
for k, t in KG.items(): P[f'db1_{k}'] = f'Jedna činka, {t}.'; P[f'db2_{k}'] = f'Dvě činky, každá {t}.'
for e in ex:
    P['n_' + e['id']] = e['name']['cs'] + '.'
    P['i_' + e['id']] = e['swimTransfer'] + ' Technika: ' + '. '.join(e['technique']) + '.'
out = ROOT + '/docs/voice'; os.makedirs(out, exist_ok=True)
tmp = tempfile.mkdtemp()
ALL = P
if ONLY: P = {k: t for k, t in P.items() if any(k == o or k in ('n_' + o, 'i_' + o) or (o.endswith('*') and k.startswith(o[:-1])) for o in ONLY)}
for k, t in P.items(): synth(t, f'{tmp}/{k}.wav')          # espeak není vláknově bezpečný → sériově
def enc(k):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f'{tmp}/{k}.wav', '-af', 'silenceremove=start_periods=1:start_threshold=-50dB,loudnorm=I=-16:TP=-1.5,highpass=f=70,apad=pad_dur=0.1',
                    '-ac', '1', '-ar', '22050', '-b:a', '56k', f'{out}/{k}.mp3'], check=True)
with ThreadPoolExecutor(2) as x: list(x.map(enc, P))
json.dump(ALL, open(f'{out}/index.json', 'w'), ensure_ascii=False, indent=0)
print(len(P), 'nahrávek')
