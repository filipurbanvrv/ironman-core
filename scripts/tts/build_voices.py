# Hlasy obou programů: m = hluboký klidný mužský, f = jemný ženský. Model Supertonic 3 (licence OpenRAIL-M), syntetický hlas.
# clips/g{m,f} = program Síla pro ženy a společné hlášky, clips/c{m,f} = program Core a paže.
# Použití: pip install supertonic; python3 build_voices.py m|f [klíč nebo id cviku …]; potom python3 pack.py
import json, os, subprocess, sys, tempfile
import numpy as np, soundfile as sf
from supertonic import TTS
from pron import pron
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'); V, ONLY = sys.argv[1], sys.argv[2:]
STYLE, SPEED = {'m': ('M5', .92), 'f': ('F5', .94)}[V]
P = {'pauza': 'Dej si pauzu.', 'dalsi_cvik': 'Další cvik:', 'hotovo': 'Hotovo. Skvělá práce!', 'voicetest': 'Ahoj, tady je tvůj trenérský hlas. Nadechni se, uvolni ramena a jdeme na to.'}
for n in range(1, 41): P[f'reps_{n}'] = f'{n} opakování.'
P['reps_21'], P['reps_31'] = 'Dvacet jedna opakování.', 'Třicet jedna opakování.'
gym = json.load(open(ROOT + '/src/data/gym.json'))['exercises']
for e in gym:
    P['n_' + e['id']] = e['name']['cs'] + '.'
    P['i_' + e['id']] = e['why'].rstrip('.') + '. ' + '. '.join(e['technique']) + '.'
P.update({'ramp': 'Rozcvičovací série.', 'last': 'Poslední série.', 'switch': 'Vyměň strany.', 'band_1': 'Lehká guma.', 'band_2': 'Střední guma.', 'band_3': 'Silná guma.',
  'go_cardio': 'Přejdi do kardio zóny.', 'go_rack': 'Přejdi ke stojanům s osou.', 'go_machines': 'Přejdi ke strojům.', 'go_cables': 'Přejdi ke kladkám.', 'go_free': 'Přejdi k činkám a lavičkám.', 'go_mat': 'Přejdi na podložku.'})
def kgw(h):                                       # h = půlkila
    n, half = divmod(h, 2)
    if not half: return f"{ {1: 'jeden', 2: 'dva'}.get(n, n)} " + ('kilogram' if n == 1 else 'kilogramy' if n in (2, 3, 4) else 'kilogramů')
    return 'půl kilogramu' if n == 0 else ('jeden' if n == 1 else 'dva' if n == 2 else str(n)) + ' a půl kilogramu'
half = {1, 3, *(2 * k for k in [*range(1, 11), 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32]), *range(5, 281, 5), *range(290, 521, 10)}   # musí obsahovat vše, co vrací scale() v gym.ts
for h in sorted(half): P['kg_' + (str(h // 2) if h % 2 == 0 else f'{h // 2}_5')] = f'Závaží {kgw(h)}.'
for k in range(5, 81, 5): P[f'as_{k}'] = f'Dopomoc {kgw(2 * k)}.'
C = {'zaciname': 'Začínáme.', 'dalsi': 'Další:', 'druha_strana': 'Druhá strana.', 'deset': 'Ještě deset sekund.', 'polovina': 'Máš za sebou polovinu tréninku.', 'plus15': 'Plus patnáct sekund.',
  'side_L': 'Levá strana.', 'side_P': 'Pravá strana.', 'test_0': 'Test. Plank, maximální výdrž.', 'test_1': 'Test. Kliky, maximum opakování za šedesát sekund.', 'test_2': 'Test. Boční plank vlevo, maximální výdrž.',
  'test_3': 'Test. Boční plank vpravo, maximální výdrž.', 'test_4': 'Test. Hollow hold, maximální výdrž.', 'db_0': 'Bez činky.'}
for k, w in {5: 'půl kila', 10: 'jedno kilo', 15: 'jeden a půl kila', 20: 'dvě kila', 25: 'dva a půl kila', 30: 'tři kila', 35: 'tři a půl kila', 40: 'čtyři kila'}.items(): C[f'db1_{k}'] = f'Jedna činka, {w}.'; C[f'db2_{k}'] = f'Dvě činky, každá {w}.'
for e in json.load(open(ROOT + '/src/data/exercises.json'))['exercises']:
    C['n_' + e['id']] = e['name']['cs'] + '.'
    C['i_' + e['id']] = e['swimTransfer'] + ' Technika: ' + '. '.join(e['technique']) + '.'
P = {f'g{V}/{k}': t for k, t in P.items()} | {f'c{V}/{k}': t for k, t in C.items()}
out = f'{ROOT}/scripts/tts/clips'
for d in 'gc': os.makedirs(f'{out}/{d}{V}', exist_ok=True)
if ONLY: P = {k: t for k, t in P.items() if any(k[3:] in (o, 'n_' + o, 'i_' + o) for o in ONLY)}
tts = TTS(intra_op_num_threads=2); st = tts.get_voice_style(STYLE); tmp = tempfile.mkdtemp()
# víc hloubky a zblízka: přidané basy, ztlumené sykavky, jemná komprese
FX = 'silenceremove=start_periods=1:start_threshold=-50dB,areverse,silenceremove=start_periods=1:start_threshold=-50dB,areverse,highpass=f=60,bass=g=3:f=150,treble=g=-1.5:f=6500,acompressor=threshold=-22dB:ratio=2.5:attack=15:release=180,loudnorm=I=-16:TP=-1.5,adelay=40,apad=pad_dur=0.12'
SHARD = os.environ.get('SHARD')                    # např. 0/2 = první polovina, pro souběžné běhy
if SHARD: a, b = map(int, SHARD.split('/')); P = dict(list(P.items())[a::b])
for k, t in P.items():
    if not ONLY and os.path.exists(f'{out}/{k}.mp3'): continue
    w, _ = tts.synthesize(pron(t).replace(':', '.'), voice_style=st, lang='cs', total_steps=12, speed=SPEED, silence_duration=.35)
    sf.write(f'{tmp}/a.wav', np.asarray(w).squeeze(), tts.sample_rate)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f'{tmp}/a.wav', '-af', FX, '-ac', '1', '-ar', '24000', '-b:a', '56k', f'{out}/{k}.mp3'], check=True)
print(V, len(P), 'nahrávek')
