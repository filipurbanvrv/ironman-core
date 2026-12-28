# Sestaví cvičence z CC0 dat MakeHuman: síť, kostra, váhy, oblečení. Výstup: human.npz
import numpy as np, json, os, re
D=os.environ['MAKEHUMAN']+'/data/'       # složka makehuman/ z repozitáře makehumancommunity
SEX=os.environ.get('HUMAN','m');OUT=os.environ.get('R3D','.')+('/human_f.npz' if SEX=='f' else '/human.npz')
V=[];F=[];FG=[];g=None;UV=[]
for l in open(D+'3dobjs/base.obj'):
    if l.startswith('v '): V.append([float(x) for x in l.split()[1:4]])
    elif l.startswith('g '): g=l.split()[1]
    elif l.startswith('f '):
        F.append([int(x.split('/')[0])-1 for x in l.split()[1:]]); FG.append(g)
V=np.array(V); print(len(V),len(F))
def target(p,w):
    for l in open(D+'targets/'+p+'.target'):
        if l.startswith('#') or not l.strip(): continue
        a=l.split(); V[int(a[0])]+=w*np.array([float(x) for x in a[1:4]])
m='macrodetails/'
if SEX=='f':
    target(m+'caucasian-female-young',1)
    target(m+'universal-female-young-averagemuscle-averageweight',.45)
    target(m+'universal-female-young-maxmuscle-averageweight',.35)
    target(m+'universal-female-young-averagemuscle-minweight',.2)
    target(m+'proportions/female-young-averagemuscle-averageweight-idealproportions',.5)
    for f,w in(('eyes/l-eye-scale-incr',.35),('eyes/r-eye-scale-incr',.35),('mouth/mouth-angles-up',.5),('head/head-oval',.4),('chin/chin-width-decr',.25)): target(f,w)
else:
    target(m+'caucasian-male-young',1)
    target(m+'universal-male-young-averagemuscle-averageweight',.1)
    target(m+'universal-male-young-maxmuscle-averageweight',.6)
    target(m+'universal-male-young-maxmuscle-minweight',.3)
    for f in os.listdir(D+'targets/'+m+'proportions'):
        if re.match(r'male-young-(average|max)muscle-averageweight-idealproportions',f): target(m+'proportions/'+f[:-7],.35 if 'average' in f.split('-')[2] else .3)
sk=json.load(open(D+'rigs/default.mhskel')); W=json.load(open(D+'rigs/default_weights.mhw'))['weights']
J={k:V[v].mean(0) for k,v in sk['joints'].items()}
bones=[];
def order(b,seen=set()):
    if b in seen: return
    p=sk['bones'][b]['parent']
    if p: order(p)
    seen.add(b); bones.append(b)
for b in sk['bones']: order(b)
idx={b:i for i,b in enumerate(bones)}
to=lambda P: np.stack([P[...,2],P[...,0],P[...,1]],-1)*.1      # MH (x vlevo,y nahoru,z vpřed) -> (x vpřed,y vlevo,z nahoru) v m
head=to(np.array([J[sk['bones'][b]['head']] for b in bones])); tail=to(np.array([J[sk['bones'][b]['tail']] for b in bones]))
par=np.array([idx[sk['bones'][b]['parent']] if sk['bones'][b]['parent'] else -1 for b in bones])
WM=np.zeros((len(V),len(bones)),np.float32)
for b,l in W.items():
    for v,w in l: WM[v,idx[b]]=w
s=WM.sum(1); print('bez vah:',(s==0).sum()); WM[s>0]/=s[s>0][:,None]
V=to(V)
if SEX=='f':                                                      # stejná výška jako muž, ať sedí společné pózy a stroje
    b_=np.unique(np.array(F)[np.array(FG)=='body']);k=1.748/np.ptp(V[b_][:,2]);V,head,tail=V*k,head*k,tail*k
grp=sorted(set(FG)); print([x for x in grp if not x.startswith('joint')])
np.savez(OUT,V=V,F=np.array(F),FG=np.array(FG),head=head,tail=tail,par=par,W=WM,bones=np.array(bones))
body=np.unique(np.array(F)[np.array(FG)=='body']); print('výška',V[body].min(0),V[body].max(0)); print(bones[:200])
