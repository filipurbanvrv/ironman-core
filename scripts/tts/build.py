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
        (r'\b[Ll]eg press\b', 'Leg pres'), (r'\b[Hh]ip thrust\b', 'Hip trast'), (r'\bhip thrust\w*', 'hip trast'), (r'\b[Kk]ettlebell swing\b', 'Ketlbel sving'), (r'\b([Kk])ettlebell', r'\1etlbel'), (r'\b[Gg]oblet\b', 'Goblet'),
        (r'\bPallof press\b', 'Palof pres'), (r'\bPec deck\b', 'Pek dek'), (r'\bBench press\b', 'Benč pres'), (r'\bSmithov', 'Smitov'), (r'\bswing\b', 'sving'), (r'45°', 'čtyřicet pět stupňů'), (r'(\d)–(\d)', r'\1 až \2'),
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
# program Síla pro ženy (klíče g/…)
gym = json.load(open(ROOT + '/src/data/gym.json'))['exercises']
for e in gym:
    P['g/n_' + e['id']] = e['name']['cs'] + '.'
    P['g/i_' + e['id']] = e['why'].rstrip('.') + '. ' + '. '.join(e['technique']) + '.'
P.update({'g/ramp': 'Rozcvičovací série.', 'g/last': 'Poslední série.', 'g/switch': 'Vyměň strany.', 'g/band_1': 'Lehká guma.', 'g/band_2': 'Střední guma.', 'g/band_3': 'Silná guma.',
  'g/go_cardio': 'Jdi do kardio zóny.', 'g/go_rack': 'Jdi ke stojanům s osou.', 'g/go_machines': 'Jdi ke strojům.', 'g/go_cables': 'Jdi ke kladkám.', 'g/go_free': 'Jdi k činkám a lavičkám.', 'g/go_mat': 'Jdi na podložku.'})
def kgw(h):                                       # h = půlkila
    n, half = divmod(h, 2)
    if not half: return f"{ {1: 'jeden', 2: 'dva'}.get(n, n)} " + ('kilogram' if n == 1 else 'kilogramy' if n in (2, 3, 4) else 'kilogramů')
    return 'půl kilogramu' if n == 0 else ('jeden' if n == 1 else 'dva' if n == 2 else str(n)) + ' a půl kilogramu'
half = {1, 3, *(2 * k for k in [*range(1, 11), 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32]), *range(5, 281, 5), *range(290, 521, 10)}   # musí obsahovat vše, co vrací scale() v gym.ts
for h in sorted(half): P['g/kg_' + (str(h // 2) if h % 2 == 0 else f'{h // 2}_5')] = f'Závaží {kgw(h)}.'
for k in range(5, 81, 5): P[f'g/as_{k}'] = f'Dopomoc {kgw(2 * k)}.'
out = ROOT + '/docs/voice'; clips = ROOT + '/scripts/tts/clips'; os.makedirs(clips + '/g', exist_ok=True)   # clips = krátké nahrávky, do aplikace jdou v balíčcích
tmp = tempfile.mkdtemp(); os.makedirs(tmp + '/g')
ALL = P
if ONLY: P = {k: t for k, t in P.items() if any(k == o or k in ('n_' + o, 'i_' + o) or (o.endswith('*') and k.startswith(o[:-1])) for o in ONLY)}
for k, t in P.items(): synth(t, f'{tmp}/{k}.wav')          # espeak není vláknově bezpečný → sériově
def enc(k):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f'{tmp}/{k}.wav', '-af', 'silenceremove=start_periods=1:start_threshold=-50dB,loudnorm=I=-16:TP=-1.5,highpass=f=70,apad=pad_dur=0.1',
                    '-ac', '1', '-ar', '22050', '-b:a', '56k', f"{out if k[:2] in ('n_', 'i_') else clips}/{k}.mp3"], check=True)
with ThreadPoolExecutor(2) as x: list(x.map(enc, P))
json.dump(ALL, open(f'{out}/index.json', 'w'), ensure_ascii=False, indent=0)
print(len(P), 'nahrávek')
subprocess.run([sys.executable, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'pack.py')], check=True)
