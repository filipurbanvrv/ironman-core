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
