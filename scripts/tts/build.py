import json, os, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
sys.path.insert(0, '.')
from synth import synth
ex = json.load(open('/home/claude/ironman-core/src/data/exercises.json'))['exercises']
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
for e in ex:
    P['n_' + e['id']] = e['name']['cs'] + '.'
    P['i_' + e['id']] = e['swimTransfer'] + ' Technika: ' + '. '.join(e['technique']) + '.'
out = '/home/claude/ironman-core/web/voice'; os.makedirs(out, exist_ok=True)
tmp = '/home/claude/tts/wav'; os.makedirs(tmp, exist_ok=True)
for k, t in P.items(): synth(t, f'{tmp}/{k}.wav')          # espeak není vláknově bezpečný → sériově
def enc(k):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f'{tmp}/{k}.wav', '-af', 'loudnorm=I=-16:TP=-1.5,highpass=f=80',
                    '-ac', '1', '-ar', '22050', '-b:a', '48k', f'{out}/{k}.mp3'], check=True)
with ThreadPoolExecutor(2) as x: list(x.map(enc, P))
json.dump(P, open(f'{out}/index.json', 'w'), ensure_ascii=False, indent=0)
print(len(P), 'nahrávek')
