# Pózy všech cviků ve 3D. Osy: x = dopředu, y = vlevo, z = nahoru (metry). Klíč bez L/R = obě strany zrcadlově.
from math import sin,cos,radians as rd,pi
VEC=('ua','fa','th','sh','wr','an','ep','kp','hd','pn','wc')
def m(v):
    if v is None: return None
    return tuple(m(x) for x in v) if isinstance(v[0],tuple) else (v[0],-v[1],v[2])
def E(*ds,**k):
    r={}
    for d in ds+(k,):
        for a,v in d.items():
            if a in VEC or (a=='ft' and isinstance(v,tuple)):
                for s in 'LR': 
                    for x in ('wr','ua','fa','wc') if a in('wr','ua','wc') else (): 
                        if a!=x and not(a=='ua' and x=='fa'): r.pop(x+s,None)
                r[a+'L']=v;r[a+'R']=m(v)
            else:
                if a[:2] in('wr','ua','wc') and len(a)==3:
                    for x in('wr','ua','fa','wc'):
                        if x!=a[:2] and not(a[:2]=='ua' and x=='fa' and x+a[2] in d): r.pop(x+a[2],None)
                r[a]=v
    return {a:v for a,v in r.items() if v is not None}
FLAT=((1,.18,0),(0,0,1));TOES=((.15,0,-1),(1,0,.15));LAY=((-1,0,-.05),(-.05,0,-1))
FEET=['foot.L','foot.R'];KN=['lowerleg01.L','lowerleg01.R']
def body(t): return (-cos(rd(t)),0,-sin(rd(t)))
def chord(t,f): return dict(t=t+f/2,flex=f)
STAND=E(t=90,th=(0,.06,-1),sh=(-.03,.03,-1),ft=FLAT,pin=(FEET,(0,0)),ua=(0,.22,-1),fa=(.16,.08,-1))
def hinge(t,**k): return E(STAND,t=t,th=(.10+.10*(90-t)/60,.10,-1),sh=(-.16,.05,-1),nf=-(90-t)*.35,**k)
def legs(t): b=body(t);return dict(th=(b[0],.04,b[2]),sh=(b[0],.02,b[2]))
HAND=dict(hd=(1,.05,0),pn=(0,0,-1),grip=.05)
PL=E(t=6.5,**legs(6.5),ft=TOES,toes=55,pin=(FEET,(0,0)),ground='legs',wr=(1.56,.12,.045),ep=(-.4,.25,-1),hd=(1,-.1,0),pn=(0,-1,-.15),grip=.75,nf=-8)
HP=E(t=18.5,**legs(18.5),ft=TOES,toes=55,pin=(FEET,(0,0)),ground='legs',wr=(1.27,.25,.045),ep=(-.8,.5,.1),nf=-10,**HAND)
def PU(y=.27,ep=(-.75,.75,.25)): return E(HP,t=3.2,**legs(3.2),wr=(1.27,y,.045),ep=ep,nf=-12)
QD=E(t=9,th=(0,.0,-1),sh=(-1,0,0),ft=LAY,pin=(KN,(0,0)),ground='legs',wr=(.46,.2,.045),ep=(-1,.3,0),nf=-8,**HAND)
SU=E(t=180,flex=4,th=(1,.08,0),sh=(1,.03,0),ft=((.35,.15,1),(-1,0,.3)),pin=('spine05',(0,0)),ground='torso',ua=(1,.32,.0),fa=(1,.2,-.02),nf=8)
PR=E(t=0,th=(-1,.08,0),sh=(-1,.05,0),ft=LAY,pin=('spine05',(0,0)),ground='torso',ua=(1,.25,.02),fa=(1,.1,.0),nf=-4,hd=None)
KNL=E(t=90,th=(0,.05,-1),sh=(-1,.0,0),ft=LAY,pin=(KN,(0,0)),ground='legs',ua=(0,.22,-1),fa=(.15,.05,-1))
CH=E(chord(-3,34),th=(.92,.42,-.36),sh=(-1,-.22,0),ft=LAY,pin=(KN,(0,0)),ground='legs',wr=(.56,.2,.05),ep=(0,1,.2),nf=-4,**HAND)
def SP(**k):
    b=body(16.5);return E(dict(t=16.5,roll=-90,ground='legs',pin=('foot.L',(0,0)),thL=b,shL=b,thR=b,shR=(b[0],-.03,b[2]),ftL=10,ftR=10,
        wrL=(1.27,-.25,.045),epL=(0,.25,-1),hdL=(0,-1,0),pnL=(1,0,0),gripL=.7,uaR=(0,0,1),faR=(0,-.02,1),gripR=.1,pnR=(0,-1,0)),k)
R_HIP=dict(wrL=(.06,.30,1.05),epL=(-.6,1,0),hdL=(.3,-.8,-.3),pnL=(-.2,-.8,-.2))
THIGH=dict(wrL=(.17,.16,.72),epL=(-.3,.8,.3),hdL=(.3,-.1,-1),pnL=(-1,0,-.2))
# X[id] = dict(k=[(póza, přechod s, výdrž s)], mode 'pp'|'loop', cam=(azimut, elevace), mus=[...], props=[...]) ; fn = plynulý cyklus
X={}
def ex(id,k=None,mode='pp',cam=(-62,12),mus=(),fn=None,sec=2.4,**p): X[id]=dict(k=k,mode=mode,cam=cam,mus=mus,fn=fn,sec=sec,**p)
def hold(P,cam,mus,d=None,**p): return dict(k=[(E(P,br=0),1.5,.3),(E(P,d or {},br=1),1.5,.3)],cam=cam,mus=mus,**p)

# --- ZAHŘÁTÍ ---
def _circ(u):
    a=2*pi*u;r=.42;v=(r*cos(a)+.05,1,r*sin(a)+.02);return E(STAND,ua=v,fa=(v[0],1,v[2]),pn=(0,0,-1),grip=.1)
ex('arm_circles',fn=_circ,sec=2.2,cam=(-38,10),mus=['delt','rot'])
WM=E(STAND,th=(0,.36,-1),sh=(-.04,.30,-1),aloc=True,ua=(0,1,.0),fa=(0,1,.02),grip=.1)
WD=dict(chord(10,14),th=(.16,.36,-1),sh=(-.12,.30,-1))
ex('windmills',[(WM,1.1,.15),(E(WM,WD,twist=62,nt=30),1.1,.35),(WM,1.1,.15),(E(WM,WD,twist=-62,nt=-30),1.1,.35)],'loop',cam=(-28,14),mus=['obl','ham','upback'])
TS=E(QD,uaR=None,faR=None,aloc=True,wcR=(-.10,-.10,.05),hdR=None,pnR=None)
for a in('wrR','hdR','pnR'): TS.pop(a,None)
ex('tspine_rot_kneel',[(E(TS,twist=28,epR=(.9,-.35,-.1),eploc=True,nt=8),1.4,.2),(E(TS,twist=-52,epR=(-.1,-1,.1),eploc=True,nt=-22),1.4,.6)],cam=(-58,14),mus=['upback','obl'])
ex('cat_cow',[(E(QD,chord(17,50),nf=35),1.8,.4),(E(QD,chord(9,-40),nf=-34),1.8,.4)],cam=(-80,8),mus=['back','abs'])
WG=E(t=16,flex=6,pos=(-.44,0,.42),ground='',anR=(0,-.13,.10),kpR=(1,-.1,.4),anL=(-1.26,.12,.135),kpL=(0,0,-1),ftR=((1,-.1,0),(0,0,1)),ftL=TOES,toesL=55,wrL=(.12,.2,.045),epL=(-.8,.5,.2),hdL=(1,0,0),pnL=(0,0,-1),gripL=.05,nf=-8)
ex('worlds_greatest',[(E(WG,t=6,uaR=(.45,-.15,-.9),faR=(.75,.25,-.55),gripR=.1),1.6,.4),(E(WG,twist=-68,uaR=(.0,-.12,1),faR=(.0,-.05,1),gripR=.1,nt=-30),1.6,.8)],cam=(-66,10),mus=['hipflex','upback','ham'])
JJ=E(STAND,th=(.02,.0,-1),sh=(-.05,.0,-1),grip=.1)
ex('jumping_jacks',[(JJ,.28,.0),(E(JJ,th=(.02,.2,-1),sh=(-.03,.18,-1),lift=.07,ua=(.02,1,.1),fa=(.02,1,.15),ft=((1,.15,-.5),(.5,0,1))),.28,0),(E(JJ,th=(.03,.42,-1),sh=(-.06,.36,-1),ua=(.03,.42,.9),fa=(.03,.12,1)),.28,.06)],cam=(-22,8),mus=['calf','delt'])
IW=E(STAND,ground='legs')
ex('inchworm',[(IW,1.1,.2),(E(IW,chord(-62,48),th=(.17,.06,-1),sh=(-.03,.03,-1),wr=(.30,.17,.045),ep=(-.6,.7,.2),nf=10,**HAND),1.1,.15),(E(IW,t=-54,th=(-.36,.06,-.92),sh=(-.40,.03,-.92),wr=(.76,.2,.045),ep=(-.6,.7,.2),nf=5,ft=((1,.1,-.35),(.35,0,1)),toes=20,**HAND),1.2,.15),(E(HP,wr=(1.27,.21,.045)),1.0,.35)],cam=(-78,8),mus=['abs','delt','ham'])
def _swim(u):
    r={}
    for s,ph in(('R',0),('L',.5)):
        a=2*pi*((u+ph)%1);sg=1 if s=='L' else -1            # 0 = natažená vpřed, záběr dolů a dozadu, přenos nahoře
        ux,uz=cos(-a),sin(-a);rec=max(0,uz);pull=max(0,-uz)
        r['ua'+s]=(ux,sg*(.18+.75*rec),uz*.9);b=.95*rec+.35*pull
        r['fa'+s]=(ux+b*(.9 if uz>0 else .25),sg*(.12+.25*rec),uz*(1-1.25*rec)-.35*pull)
    return E(hinge(22),r,twist=26*sin(2*pi*u),grip=.1,nf=-30)
ex('swim_arm_swings',fn=_swim,sec=2.6,cam=(-60,12),mus=['delt','lat','upback'])
ex('band_dislocates',[(E(STAND,ua=(.62,.62,-.6),fa=(.62,.62,-.6),grip=.95),1.3,.1),(E(STAND,ua=(.12,.66,.8),fa=(.05,.66,.8),grip=.95),1.3,0),(E(STAND,ua=(-.62,.70,-.30),fa=(-.62,.66,-.35),grip=.95),1.3,.2)],cam=(-48,10),mus=['delt','chest','rot'],band=['hands'])
# --- AKTIVACE ---
ex('band_pull_apart',[(E(STAND,ua=(1,-.02,.02),fa=(1,-.05,.02),pn=(0,-.3,-1),grip=.95),1.3,.2),(E(STAND,ua=(.12,1,.0),fa=(.22,1,.0),pn=(.1,0,-1),grip=.95),1.3,.5)],cam=(-32,10),mus=['upback','rdelt'],band=['hands'])
YT=E(PR,flex=-7,nf=0,grip=.15)
ex('ytwl_prone',[(E(YT,ua=(.85,.62,.12),fa=(.85,.55,.16),pn=(.55,-.8,0)),.9,.5),(E(YT,ua=(.05,1,.12),fa=(.05,1,.16),pn=(1,0,0)),.9,.5),(E(YT,ua=(-.55,.85,.14),fa=(.62,.62,.2),pn=(.6,-.6,0)),.9,.5),(E(YT,ua=(-.02,1,.14),fa=(1,.06,.16),pn=(0,-1,0)),.9,.5)],cam=(-42,48),mus=['upback','rdelt','rot'],mode='loop')
ex('scap_pushup',[(E(HP,prot=-13,chord=0,flex=-4,nf=-8),1.1,.25),(E(HP,t=24.5,**legs(18.8),prot=20,flex=9),1.1,.3)],cam=(-68,12),mus=['serr','upback'])
ER=E(STAND,R_HIP,uaR=(.05,-.13,-1),gripR=.95)
ex('band_er',[(E(ER,faR=(.62,.75,-.02),pnR=(-.8,.6,0)),1.3,.2),(E(ER,faR=(.62,-.78,.02),pnR=(.75,.6,0)),1.3,.5)],cam=(-22,12),mus=['rot'],band=[('handR',(.45,1.7,1.13))])
ex('band_ir',[(E(ER,faR=(.55,-.82,.02),pnR=(.8,.5,0)),1.3,.2),(E(ER,faR=(.62,.75,-.02),pnR=(-.8,.6,0)),1.3,.5)],cam=(-14,12),mus=['chest','rot'],band=[('handR',(.45,-1.75,1.13))])
ex('wall_slides',[(E(STAND,ua=(-.06,1,-.12),fa=(-.02,.12,1),pn=(1,0,0),grip=.05),1.8,.3),(E(STAND,ua=(-.06,.5,.86),fa=(-.02,.22,1),pn=(1,0,0),grip=.05),1.8,.4)],cam=(-26,8),mus=['serr','upback'],wall=('x',-.17))
SL=dict(t=0,roll=-90,flex=6,ground='torso',pin=('spine05',(0,0)),thL=(-.78,-.62,0),shL=(-.8,.6,.0),thR=(-.78,-.62,-.03),shR=(-.8,.6,-.03),ftL=30,ftR=30,uaL=(1,-.35,.03),faL=(.72,.7,.0),epL=(1,0,0),pnL=(0,0,1),gripL=.1,uaR=(-1,-.08,.02),gripR=.95,ns=6)
ex('sidelying_er',[(E(SL,faR=(.0,-1,-.32),pnR=(1,0,0)),1.3,.2),(E(SL,faR=(.0,-.45,1),pnR=(1,0,0)),1.4,.5)],cam=(-78,20),mus=['rot'],db=['R'])
ex('breathing_9090',**hold(E(SU,th=(.0,.10,1),sh=(1,.0,.02),ft=((0,.1,1),(-1,0,0)),grip=.15,pn=(0,0,-1)),(-68,14),['abs'],dict(flex=6)),wall=('x',.60))
ex('band_face_pull',[(E(STAND,ua=(1,.0,.16),fa=(1,-.22,.16),pn=(0,-.2,-1),grip=.95),1.3,.2),(E(STAND,ua=(-.16,1,-.06),fa=(.45,-.62,.72),pn=(.8,.2,-.5),grip=.95),1.3,.6)],cam=(-46,10),mus=['rdelt','upback','rot'],band=[('handL',(2.0,0,1.62)),('handR',(2.0,0,1.62))])
# --- CORE ---
ex('plank',**hold(PL,(-66,12),['abs','glute']))
KP=E(PL,t=13.5,th=(body(13.5)[0],.05,body(13.5)[2]),sh=(-.86,0,.5),ft=20,toes=0,pin=(KN,(0,0)),wr=(1.12,.12,.045))
ex('knee_plank',**hold(KP,(-66,12),['abs']))
DB=E(SU,flex=10,nf=8,ua=(.02,.0,1),fa=(0,0,1),th=(0,.06,1),sh=(1,0,.0),grip=.1)
def dbg(a,l): return {**({'ua'+a:(-1,.12 if a=='L' else -.12,.13),'fa'+a:(-1,.06 if a=='L' else -.06,.13)} if a else {}),'th'+l:(1,.06 if l=='L' else -.06,.16),'sh'+l:(1,0,.10)}
ex('dead_bug',[(DB,1.2,.15),(E(DB,dbg('R','L')),1.2,.35),(DB,1.2,.15),(E(DB,dbg('L','R')),1.2,.35)],'loop',cam=(-66,18),mus=['abs'])
BD=E(DB,ua=(.02,-.05,1),fa=(-.05,-.05,1),grip=.95,pn=(1,0,0))
ex('band_dead_bug',[(BD,1.1,.15),(E(BD,dbg('','L')),1.1,.35),(BD,1.1,.15),(E(BD,dbg('','R')),1.1,.35)],'loop',cam=(-62,16),mus=['abs','lat'],band=[('handL',(-1.75,0,.55)),('handR',(-1.75,0,.55))])
HO=E(SU,t=178,flex=30,nf=12,ua=(-1,.18,.46),fa=(-1,.08,.44),th=(1,.05,.27),sh=(1,.02,.27),ft=45,grip=.1,ground='torso')
ex('hollow_hold',**hold(HO,(-72,12),['abs','hipflex']))
def rock(a):
    r=lambda v:(v[0]*cos(rd(a))+v[2]*sin(rd(a)),v[1],-v[0]*sin(rd(a))+v[2]*cos(rd(a)))
    q=dict(HO);q['t']=HO['t']+(-a)*1.0
    for k in q:
        if k[:2] in('ua','fa','th','sh'): q[k]=r(q[k])
    return q
ex('hollow_rock',[(rock(9),.7,0),(rock(-9),.7,0)],cam=(-72,12),mus=['abs','hipflex'])
LL=E(PL,t=5.5,**legs(5.5),wr=(1.71,.12,.045),ep=(-.2,.3,-1))
ex('long_lever_plank',**hold(LL,(-66,12),['abs','lat','serr']))
ex('body_saw',[(E(PL,pin=(FEET,(.06,0))),1.4,.15),(E(PL,t=5.4,**legs(5.4),pin=(FEET,(-.11,0))),1.4,.15)],cam=(-66,12),mus=['abs','delt'],towel=True)
RB=dict(ep=(0,.4,-1),hd=(1,-.2,.0),pn=(0,-.6,-1),grip=.7)
ex('ab_rollout_ball',[(E(KNL,t=52,th=(-.10,.05,-1),wr=(.62,.07,.63),ballx=.50,**RB),1.7,.2),(E(KNL,t=17,flex=3,th=(-.50,.05,-1),wr=(1.10,.07,.62),ballx=.97,nf=-6,**RB),1.7,.4)],cam=(-70,12),mus=['abs','lat'],ball=.29)
PA=E(STAND,th=(.03,.16,-1),sh=(-.10,.10,-1),grip=.95,hd=(1,-.25,0),pn=(0,-1,0))
ex('pallof_press',[(E(PA,wr=(.24,.045,1.27),ep=(-.4,1,-.6)),1.4,.2),(E(PA,wr=(.50,.04,1.29),ep=(-.2,1,-.6)),1.4,.8)],cam=(-40,12),mus=['obl','abs'],band=[('handL',(.25,1.9,1.3))])
ex('side_plank',**hold(SP(),(-84,10),['obl','delt']))
ex('side_plank_rotation',[(SP(),1.4,.3),(SP(twist=48,uaR=(-.05,-.25,-1),faR=(-.05,.85,-.55),pnR=(0,0,-1),nt=15),1.4,.3)],cam=(-74,16),mus=['obl','upback'])
QB=E(QD,pin=('spine05',(0,0)),wr=(.44,.2,.045))
def bd(a,l):
    y=.06 if a=='L' else -.06;return {'ua'+a:(1,y,.16),'fa'+a:(1,y*.5,.16),'hd'+a:(1,0,.1),'pn'+a:(0,-1 if a=='L' else 1,0),'th'+l:(-1,-y*.5,.04),'sh'+l:(-1,0,.03),'ft'+l:((-.4,0,-1),(1,0,-.4))}
ex('bird_dog',[(QB,1.2,.15),(E(QB,bd('R','L'),),1.2,.6),(QB,1.2,.15),(E(QB,bd('L','R'),),1.2,.6)],'loop',cam=(-60,14),mus=['back','glute'])
RT=E(t=122,flex=8,ground='torso',pin=('spine05',(0,0)),an=(.62,.11,.10),kp=(.3,.05,1),ft=FLAT,aloc=True,ua=(.62,-.10,-.75),fa=(.9,-.62,.25),grip=.9,pn=(0,-1,0),nf=8)
ex('russian_twist',[(E(RT,twist=44,nt=-8),.95,.1),(E(RT,twist=-44,nt=8),.95,.1)],cam=(-40,16),mus=['obl','abs'],db=['mid'])
def tap(P,s,sx,z):
    o=1 if s=='L' else -1;return E(P,{'wr'+s:(sx+.07,-o*.045,z-.05),'ep'+s:(.1,o*.8,-1),'hd'+s:(-.25,-o*.8,.6),'pn'+s:(-.3,-o*.2,1),'grip'+s:.15})
H2=E(HP,th=(HP['thL'][0],.17,HP['thL'][2]),sh=(HP['shL'][0],.12,HP['shL'][2]),wr=(1.27,.2,.045))
ex('plank_shoulder_taps',[(H2,.7,.05),(tap(H2,'R',1.20,.45),.7,.15),(H2,.7,.05),(tap(H2,'L',1.20,.45),.7,.15)],'loop',cam=(-50,12),mus=['obl','abs','delt'])
WC=E(STAND,th=(.05,.24,-1),sh=(-.14,.17,-1),grip=.95,ep=(.1,.6,-1))
ex('band_woodchop',[(E(WC,twist=34,nt=10,wrL=(.30,.26,1.74),wrR=(.33,.19,1.70)),1.5,.2),(E(WC,t=80,twist=-36,nt=-5,wrL=(.40,-.20,1.0),wrR=(.36,-.26,.96)),1.5,.4)],cam=(-24,12),mus=['obl','delt','glute'],band=[('handL',(.45,1.7,2.15))])
BR=E(QD,t=6,sh=(-1,0,.0),ft=TOES,toes=55)
ex('bear_plank_taps',[(BR,.7,.05),(tap(BR,'R',.40,.47),.7,.15),(BR,.7,.05),(tap(BR,'L',.40,.47),.7,.15)],'loop',cam=(-50,12),mus=['abs','obl','delt'])
# --- ZADNÍ ŘETĚZEC ---
ex('superman',[(E(PR,grip=.1),1.2,.2),(E(PR,flex=-22,nf=4,ua=(1,.22,.10),fa=(1,.12,.10),th=(-1,.1,.20),sh=(-1,.05,.18),grip=.1),1.2,1.0)],cam=(-70,14),mus=['back','glute'])
def _fl(u):
    a=sin(2*pi*u*3);b=sin(2*pi*u);q=lambda s:.10+.075*s
    return E(PR,flex=-15,nf=2,grip=.1,thL=(-1,.07,q(a)),shL=(-1,.03,q(a)-.03*a),thR=(-1,-.07,q(-a)),shR=(-1,-.03,q(-a)+.03*a),ftL=0,ftR=0,uaL=(1,.2,.14+.13*b),faL=(1,.1,.14+.13*b),uaR=(1,-.2,.14-.13*b),faR=(1,-.1,.14-.13*b))
ex('prone_flutter',fn=_fl,sec=2.0,cam=(-66,14),mus=['back','glute'])
GB=dict(pin=(['neck01'],(-.55,0)),an=(.50,.12,.10),kp=(.4,.05,1),ft=FLAT,pn=(0,0,-1),grip=.1)
ex('glute_bridge',[(E(SU,GB),1.3,.2),(E(SU,GB,t=212,flex=6,nf=30,ua=(1,.32,-.05),fa=(1,.2,0)),1.3,.8)],cam=(-72,12),mus=['glute','ham'])
SG={k:v for k,v in E(GB).items() if k not in('anR','kpR','ftR')}
S1=E({k:v for k,v in SU.items() if k not in('thR','shR','ftR')},SG)
ex('single_leg_bridge',[(E(S1,thR=(.55,-.1,.83),shR=(.75,-.03,.66),ftR=25),1.3,.2),(E(S1,t=211,flex=6,nf=30,ua=(1,.32,-.05),fa=(1,.2,0),thR=(.86,-.08,.5),shR=(.86,-.03,.5),ftR=25),1.3,.7)],cam=(-72,12),mus=['glute','ham','obl'])
ex('back_extension_prone',[(E(PR,ua=(-1,.28,.02),fa=(-1,.12,.0),grip=.15,pn=(0,-1,0)),1.3,.2),(E(PR,flex=-27,nf=6,ua=(-1,.30,.10),fa=(-1,.16,.10),grip=.15,pn=(0,-1,0)),1.3,.7)],cam=(-70,14),mus=['back','upback'])
ex('prone_swimmer_arms',[(E(YT,ua=(.9,.5,.13),fa=(.95,.4,.16),pn=(.4,-.8,0)),1.1,.2),(E(YT,ua=(.05,1,.13),fa=(.12,1,.16),pn=(.7,0,-.7)),1.1,0),(E(YT,ua=(-.93,.42,.12),fa=(-1,.15,.1),pn=(0,0,1)),1.1,.35)],cam=(-46,44),mus=['upback','lat','rdelt'])
ex('band_pull_through',[(E(hinge(24),wr=(-.02,.05,.60),ep=(0,1,.2),pn=(0,-1,0),hd=(-.4,0,-1),grip=.95),1.4,.15),(E(STAND,wr=(.17,.06,.92),ep=(-.6,1,0),pn=(0,-1,0),hd=(-.1,0,-1),grip=.95),1.3,.5)],cam=(-66,10),mus=['glute','ham'],band=[('handL',(-1.7,0,.25)),('handR',(-1.7,0,.25))])
# --- PAŽE ---
H7=hinge(74);AN=(1.7,0,2.15)
ex('band_straight_arm_pulldown',[(E(H7,ua=(.86,.12,.46),fa=(.9,.05,.42),pn=(-.3,0,-1),grip=.95),1.4,.2),(E(H7,ua=(-.12,.2,-1),fa=(.06,.08,-1),pn=(-1,0,0),grip=.95),1.4,.5)],cam=(-58,10),mus=['lat','tri'],band=[('handL',AN),('handR',AN)])
HF=E(hinge(40),THIGH,gripR=.6)
ex('band_freestyle_pull',[(E(HF,twist=14,uaR=(.94,-.12,.30),faR=(1,.0,.10),pnR=(0,0,-1)),.8,.15),(E(HF,twist=6,uaR=(.86,-.50,.02),faR=(.45,.12,-1),pnR=(-1,0,-.3)),.7,.05),(E(HF,twist=-6,uaR=(-.05,-.62,-.62),faR=(.15,.30,-1),pnR=(-1,0,0)),.6,0),(E(HF,twist=-14,uaR=(-.92,-.18,-.18),faR=(-.75,.02,-.66),pnR=(-.5,.2,1)),.6,.25)],cam=(-60,12),mus=['lat','tri','rdelt'],band=[('handR',(1.9,-.2,1.45))])
TK=E(hinge(32),THIGH,uaR=(-1,-.10,.06),gripR=.95,pnR=(0,1,0))
ex('triceps_kickback',[(E(TK,faR=(.12,.0,-1)),1.1,.15),(E(TK,faR=(-1,-.02,.02)),1.1,.6)],cam=(-74,12),mus=['tri'],db=['R'])
RF=E(hinge(20),aloc=False,grip=.95)
ex('reverse_fly',[(E(RF,ua=(.10,.06,-1),fa=(.05,-.10,-1),pn=(0,-1,0)),1.3,.15),(E(RF,ua=(.12,1,.12),fa=(.22,1,-.10),pn=(0,-.2,-1)),1.3,.5)],cam=(-36,16),mus=['rdelt','upback'],db=['L','R'])
ex('pushup',[(E(HP,wr=(1.27,.27,.045)),1.3,.15),(PU(),1.3,.15)],cam=(-62,12),mus=['chest','tri','fdelt'])
def KU(t): b=body(t);return E(HP,t=t,th=(b[0],.05,b[2]),sh=(-.85,0,.52),ft=20,toes=0,pin=(KN,(0,0)),wr=(.80,.27,.045),nf=-10)
ex('knee_pushup',[(KU(34),1.3,.15),(E(KU(10),ep=(-.75,.75,.25)),1.3,.15)],cam=(-62,12),mus=['chest','tri'])
P0_=E(HP,wr=(1.27,.27,.045))
ex('pushup_plus',[(PU(),1.3,.15),(E(P0_,prot=-4),1.3,.05),(E(P0_,t=24.5,**legs(18.8),flex=9,prot=20),.8,.6)],cam=(-62,12),mus=['serr','chest','tri'])
PK=E(HP,t=-54,th=(-.36,.10,-.92),sh=(-.40,.06,-.92),ft=((.8,.05,-.75),(.75,0,.8)),toes=35,wr=(.76,.24,.045),nf=8)
ex('pike_pushup',[(PK,1.4,.15),(E(PK,t=-68,th=(-.42,.10,-.90),sh=(-.46,.06,-.88),ep=(-.9,.45,.1),nf=-22),1.4,.15)],cam=(-72,10),mus=['fdelt','tri'])
ex('close_grip_pushup',[(E(HP,wr=(1.22,.17,.045),ep=(-1,.1,.1)),1.3,.15),(PU(.17,(-1,.12,.35)) | dict(wrL=(1.22,.17,.045),wrR=(1.22,-.17,.045)),1.3,.15)],cam=(-62,12),mus=['tri','chest'])
BB=hinge(38)
ex('band_bent_row',[(E(BB,ua=(.10,.05,-1),fa=(.0,-.05,-1),pn=(0,-1,0),grip=.95),1.2,.15),(E(BB,ua=(-.93,.28,.12),fa=(.32,-.05,-1),pn=(0,-1,0),grip=.95),1.2,.5)],cam=(-60,12),mus=['lat','upback','bi'],band=[('handL','footL'),('handR','footR')])
ex('band_lat_pulldown',[(E(KNL,ua=(.40,.30,.88),fa=(.35,-.02,.95),pn=(1,0,-.3),grip=.95),1.3,.2),(E(KNL,flex=-5,ua=(-.12,.55,-.82),fa=(.42,.06,.9),pn=(1,0,-.2),grip=.95),1.3,.5)],cam=(-46,10),mus=['lat','bi','upback'],band=[('handL',(1.0,0,2.15)),('handR',(1.0,0,2.15))])
def AR(t): b=body(t);return E(t=t,th=(b[0],.05,b[2]),sh=(b[0],.02,b[2]),ft=((.35,.1,1),(-1,0,.35)),pin=(FEET,(1.14,0)),ground='legs',wr=(.0,.30,.93),ep=(.3,1,-.6),hd=(0,0,1),pn=(1,0,0),grip=.95,nf=6)
ex('australian_row',[(AR(165),1.3,.2),(AR(148),1.3,.5)],cam=(-64,12),mus=['lat','upback','bi'],bar=(0,1.02))
def PUp(z,**k): return E(t=90,pos=(-.04,0,z),ground='',th=(.08,.04,-1),sh=(-.45,.0,-.9),ft=35,wr=(.0,.32,2.20),ep=(.05,1,-.6),hd=(0,0,1),pn=(1,0,0),grip=.95,**k)
ex('pullup',[(PUp(1.27),1.5,.2),(PUp(1.60,flex=-10,nf=-8),1.5,.4)],cam=(-34,2),mus=['lat','bi'],bar=(0,2.29))
def DR(t): b=body(t);return E(t=t,th=(b[0],.08,b[2]),sh=(b[0],.05,b[2]),ft=((1,.1,.0),(0,0,1)),pin=(FEET,(.12,0)),ground='legs',wr=(.11,.375,1.24),ep=(-.6,.5,-.6),hd=(1,.12,.15),pn=(.1,1,0),grip=.45,nf=4)
ex('door_row',[(DR(111),1.3,.2),(DR(97),1.3,.5)],cam=(-140,12),mus=['lat','upback','bi'],door=.21)
PP=E(PR,flex=-8,nf=0,grip=.2)
ex('prone_lat_pulldown',[(E(PP,ua=(1,.25,.14),fa=(1,.12,.14),pn=(.1,-1,0)),1.1,.15),(E(PP,ua=(-.35,.92,.15),fa=(.85,.18,.18),pn=(0,-1,0)),1.1,0),(E(PP,flex=-13,ua=(-.86,.48,.14),fa=(.95,.12,.12),pn=(0,-1,0)),.8,.6)],cam=(-46,36),mus=['lat','upback'])
# --- PROTAŽENÍ ---
CS=E(CH,wrL=(.44,.50,.05),wrR=(.52,.26,.05),side=-0,roll=0)
ex('lat_stretch',[(E(CS,yaw=0,side=14,br=0),1.7,.4),(E(CS,side=24,wrL=(.40,.56,.05),wrR=(.50,.32,.05),br=1),1.7,.4)],cam=(-34,32),mus=['lat'])
DP=E(STAND,thR=(.36,-.03,-1),shR=(.12,-.03,-1),thL=(-.20,.05,-1),shL=(-.38,.03,-1),ftL=((1,.1,-.45),(.45,0,1)),toesL=25,pin=(FEET,(0,0)),ground='legs',uaL=(.05,.22,-1),faL=(.2,.05,-1))
for k in('uaR','faR'): DP.pop(k,None)
ex('doorway_pec',[(E(DP,twist=2,uaR=(.02,-1,.02),faR=(.05,-.04,1),pnR=(1,.1,0),gripR=.05,br=0),1.7,.3),(E(DP,twist=24,nt=6,uaR=(-.28,-1,.02),faR=(.05,-.04,1),pnR=(1,.1,0),gripR=.05,br=1),1.7,.6)],cam=(-30,10),mus=['chest'],post=(.13,-.52))
CB=E(STAND,uaR=(.72,.72,-.02),faR=(.30,1,.02),pnR=(-1,.3,0),gripR=.15,wrL=(.38,.24,1.37),epL=(.2,.6,-1),hdL=(-.35,-.6,.7),pnL=(-1,0,-.1),gripL=.35)
ex('cross_body',[(E(CB,br=0),1.7,.3),(E(CB,uaR=(.60,.84,-.02),faR=(.16,1,.04),wrL=(.33,.26,1.38),br=1),1.7,.5)],cam=(-20,10),mus=['rdelt'])
TR=E(STAND,uaR=(.10,-.20,1),faR=(-.42,.42,-.85),epR=(1,-.3,0),pnR=(1,0,.1),gripR=.1,wrL=(-.02,.02,1.72),epL=(-.1,1,.3),hdL=(-.1,-1,-.05),pnL=(.1,-.2,-1),gripL=.45,nf=6)
ex('triceps_stretch',[(E(TR,br=0),1.7,.3),(E(TR,side=-7,uaR=(.02,-.08,1),faR=(-.42,.40,-.85),br=1),1.7,.5)],cam=(-24,8),mus=['tri','lat'])
ex('childs_pose',[(E(CH,br=0),1.8,.3),(E(CH,br=1,flex=CH['flex']+3),1.8,.3)],cam=(-66,16),mus=['back','lat'])
TN=E(QD)
for k in('wrR','epR','hdR','pnR'): TN.pop(k,None)
ex('thread_needle',[(E(TN,twist=-46,nt=-18,uaR=(.05,-.45,.9),faR=(.05,-.38,.92),gripR=.1),1.6,.3),(E(TN,chord(-24,14),twist=38,nt=20,ns=-10,uaR=(.10,1,-.25),faR=(.05,1,.03),pnR=(0,0,1),gripR=.1,wrL=(.72,.26,.045),epL=(-.3,1,.4)),1.8,.9)],cam=(-54,16),mus=['upback','rdelt'])
HX=dict(t=90,ground='',anL=(.46,.10,.10),kpL=(1,.1,.3),ftL=((1,.1,0),(0,0,1)),anR=(-.53,-.11,.065),kpR=(.3,0,-1),ftR=((-1,0,-.05),(-.05,0,-1)),wrL=(.33,.16,.70),epL=(-.6,.8,0),hdL=(.9,-.1,-.4),pnL=(0,0,-1),wrR=(.02,-.24,.55+.15),epR=(-1,-.5,0),hdR=(.5,.6,-.3),pnR=(0,.8,0),grip=.2)
ex('hip_flexor_stretch',[(E(HX,pos=(-.04,0,.52),br=0),1.7,.3),(E(HX,pos=(.13,0,.475),t=93,wrL=(.36,.16,.66),wrR=(.17,-.24,.66),br=1),1.7,.6)],cam=(-66,10),mus=['hipflex','quad'])
F4=E({k:v for k,v in SU.items() if k not in('thR','shR','ftR')},nf=16,flex=8)
ex('figure4',[(E(F4,thL=(.30,.06,1),shL=(1,.0,.10),ftL=0,anR=(.17,.10,.60),kpR=(.55,-1,.25),ftR=((.1,.4,1),(-.2,1,0)),wrL=(.05,.24,.38),wrR=(.05,.00,.36),ep=(-.5,1,-.2),hd=(.9,-.2,.2),pn=(0,-1,.3),grip=.5,br=0),1.7,.3),(E(F4,thL=(-.12,.06,1),shL=(1,.0,.20),ftL=0,anR=(-.01,.10,.62),kpR=(.55,-1,.25),ftR=((.1,.4,1),(-.2,1,0)),wrL=(-.10,.24,.38),wrR=(-.10,.0,.36),ep=(-.5,1,-.2),hd=(.9,-.2,.2),pn=(0,-1,.3),grip=.5,br=1),1.7,.5)],cam=(-60,16),mus=['glute'])
ex('sphinx',**hold(E(PR,flex=-46,nf=-4,wr=(.66,.18,.045),ep=(-.6,.3,-1),hd=(1,-.05,0),pn=(0,0,-1),grip=.1,ground='torso'),(-66,12),['abs'],dict(flex=-49)))
# --- NOVÉ CVIKY S ČINKAMI ---
PO=E(SU,GB,grip=.95,pn=(0,-1,0))
ex('db_pullover',[(E(PO,ua=(.06,.10,1),fa=(.02,.0,1)),1.6,.2),(E(PO,ua=(-1,.14,.26),fa=(-1,.02,.16)),1.6,.4)],cam=(-66,14),mus=['lat','chest','tri'],db=['L','R'])
SC=E(STAND,grip=.95)
ex('scaption',[(E(SC,ua=(.06,.20,-1),fa=(.12,.12,-1),pn=(0,-1,0)),1.3,.15),(E(SC,ua=(.86,.52,.03),fa=(.88,.48,.05),pn=(.5,-.86,0)),1.3,.5)],cam=(-34,10),mus=['delt','rot','upback'],db=['L','R'])
DD=E(DB,ua=(.02,.10,1),fa=(0,.06,1),grip=.95,pn=(0,-1,0))
ex('db_dead_bug',[(DD,1.2,.15),(E(DD,dbg('R','L')),1.2,.35),(DD,1.2,.15),(E(DD,dbg('L','R')),1.2,.35)],'loop',cam=(-66,18),mus=['abs','lat'],db=['L','R'])
if __name__=='__main__':
    import json
    ids={e['id'] for e in json.load(open('/home/claude/ironman-core/src/data/exercises.json'))['exercises']}
    print(len(X),'chybí',ids-set(X),'navíc',set(X)-ids)
