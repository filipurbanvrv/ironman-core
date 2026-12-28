# Pózy a stroje pro program Posilovna / Doma (postava HUMAN=f). Osy a zápis póz stejné jako v poses.py.
# gym=funkce(K) kreslí stroj přes stavebnici Kit z render.py; souřadnice jsou ve stejném prostoru jako póza.
from poses import *
from poses import X as OLD
import rig, numpy as np
X={}
def ex(id,k=None,mode='pp',cam=(-62,12),mus=(),fn=None,sec=2.4,**p): X[id]=dict(k=k,mode=mode,cam=cam,mus=mus,fn=fn,sec=sec,**p)
A=lambda *v:np.array(v,float)
nn=rig.n
GR=dict(grip=.95)
TOE=((1,.12,0),(0,0,1))
def SIT(zs,t=98,**k): return E(dict(t=t,pos=(0,0,zs+.10),ground='',an=(.44,.15,.10),kp=(1,.15,.4),ft=TOE,ua=(.1,.25,-1),fa=(1,.0,-.1),nf=2),k)
def seat(K,zs,t=98,L=.42,back=.60,x=.03):
    K.box((x,0,zs-.04),(L,.36,.08),'pad',bev=.025);K.tube([(x,0,zs-.08),(x,0,.03)],.035);K.box((x-.05,0,.02),(.62,.42,.04),'frame')
    if back:
        d=A(cos(rd(t)),0,sin(rd(t)));f=A(sin(rd(t)),0,-cos(rd(t)));c=A(*K.p['pos'])+d*(back/2+.02)-f*.165
        K.box(c,(back,.30,.07),'pad',d,f,.025);K.tube([c-f*.05,(c-f*.05)[:1].tolist()+[0,.04]],.03)
def roller(K,s,side,up=.05,r=.05,w=.44):
    """válec o holeň: side +1 před holení, -1 za lýtkem"""
    a,k=(K.j('foot.L')+K.j('foot.R'))/2,(K.j('lowerleg01.L')+K.j('lowerleg01.R'))/2
    d=nn(a-k);f=np.cross(A(0,1,0),d)*-1;f=f if f[0]*(-d[2])+f[2]*d[0]>0 else -f
    c=a-d*up+f*side*(.055+r);K.disc(c,(0,1,0),r,w,'pad');return c,k
hipl=lambda K:(K.j('upperleg01.L')+K.j('upperleg01.R'))/2
# ===== STROJE =====
LP=SIT(.42,t=122,wr=(.02,.27,.50),ep=(-1,.6,0),hd=(.6,0,-.8),pn=(0,-1,0),ft=((.12,.16,1),(-1,0,.12)),**GR)
def g_lp(K):
    seat(K,.42,122,.40,.66);a=(K.j('foot.L')+K.j('foot.R'))/2;x=a[0]+.125
    K.box((x,0,a[2]+.10),(.05,.62,.50),'frame',(1,0,.12),(-.12,0,1));K.box((x-.028,0,a[2]+.10),(.012,.58,.46),'iron',(1,0,.12),(-.12,0,1))
    for y in(-.2,.2): K.tube([(.05,y,.16),(1.62,y,.16)],.025)
    K.box((x+.10,0,.24),(.22,.34,.10),'frame');K.tube([(x+.10,0,.24),(x+.03,0,a[2])],.03);K.tower(1.72,0,(x-.55)*.5,1.6,pi);K.cable((x+.2,0,.24),(1.6,0,.24))
    for y in(-.27,.27): K.tube([(-.10,y,.36),(.06,y,.52)],.018,'iron')
ex('leg_press',[(E(LP,an=(.52,.15,.66),kp=(-.2,.35,1)),1.7,.2),(E(LP,an=(.86,.15,.66),kp=(-.2,.2,1)),1.6,.3)],cam=(-58,13),mus=['quad','glute','ham'],gym=g_lp,fit=[(1.75,0,1.0),(-.5,0,1.1)])
SQ=E(STAND,th=(.02,.20,-1),sh=(-.05,.14,-1),ft=((1,.30,0),(0,0,1)))
SQD=dict(t=62,th=(.92,.40,-.22),sh=(-.38,-.02,-1),nf=-10)
def squat_rack(K,smith):
    n_=K.j('neck01');b=A(n_[0]-.085,0,n_[2]-.015);K.bar(b,1.9 if not smith else 1.75,((.78,.20),) if not smith else ((.70,.16),))
    for y in(-.62,.62):
        if smith: K.post(-.08,y,2.15,.07);K.tube([(b[0]-.0,y,.05),(b[0],y,2.12)],.013,'chrome')
        else: K.post(-.62,y,1.85,.07);K.box((-.56,y,1.42),(.10,.05,.05),'iron');K.tube([(-.62,y,.52),(.15,y,.52)],.022,'iron')
    if smith: K.box((-.08,0,2.15),(.08,1.32,.08))
    else: K.box((-.62,0,1.82),(.07,1.30,.07))
BK=dict(aloc=False,wr=(-.10,.40,1.40),ep=(-.6,.4,-1),hd=(.1,-.3,1),pn=(1,.1,0),**GR)
def sq(smith,lo,hi):
    # ruce drží osu: poloha se dopočte z krku vyřešené pózy
    r=[]
    for p in(lo,hi):
        G,H=rig.solve(p);k=H[rig.BI['neck01']];r.append(E(p,wr=(k[0]-.13,.38,k[2]-.05),ep=(-.7,.3,-1),hd=(.35,-.25,.6),pn=(1,.1,-.2),**GR))
    return r
for id,sm in(('back_squat',0),('smith_squat',1)):
    a,b=sq(sm,E(SQ,t=86),E(SQ,SQD))
    ex(id,[(a,1.6,.2),(b,1.5,.3)],cam=(-50,10),mus=['quad','glute','ham'],gym=(lambda K,sm=sm:squat_rack(K,sm)))
def legext(k_):
    def f(K):
        zs=.55;seat(K,zs);side=1 if k_ else -1;c,k=roller(K,None,side);pv=(k[0],-.30,k[2]);q=(c[0],-.30,c[2]);K.tube([pv,q],.025);K.disc(pv,(0,1,0),.06,.08,'iron');K.tube([q,(c[0],0,c[2])],.018,'iron')
        K.tower(-.75,0,.0+.35*K.p.get('u',0),1.6);K.tube([(-.1,-.30,.30),pv],.03);K.tube([(-.72,-.17,.10),(-.1,-.30,.30)],.03)
        if not k_: K.disc((k[0]-.10,0,k[2]+.125),(0,1,0),.05,.40,'pad');K.tube([(k[0]-.10,-.30,k[2]+.125),pv],.02)
        for y in(-.25,.25): K.tube([(-.02,y,zs-.05),(-.02,y,zs+.12)],.016,'iron')
    return f
LE=SIT(.55,an=None,th=(1,.06,.0),wr=(-.02,.27,.70),ep=(-1,.5,.1),hd=(0,0,-1),pn=(0,-1,0),kp=(0,0,1),**GR)
ex('leg_extension',[(E(LE,sh=(.12,0,-1),ft=10,u=0),1.4,.15),(E(LE,sh=(1,0,.0),ft=0,u=1),1.5,.5)],cam=(-60,12),mus=['quad'],gym=legext(1),fit=[(-.9,0,1.0)])
ex('leg_curl',[(E(LE,sh=(1,0,-.06),ft=5,u=0),1.4,.15),(E(LE,sh=(-.42,0,-.9),ft=0,u=1),1.5,.5)],cam=(-60,12),mus=['ham'],gym=legext(0),fit=[(-.9,0,1.0)])
def g_ab(inner):
    def f(K):
        seat(K,.45,102)
        for s,g in(('L',1),('R',-1)):
            k=K.j('lowerleg01.'+s);h=K.j('upperleg01.'+s);d=nn(k-h);o=np.cross((0,0,1),d)*g*(-1 if inner else 1);c=k-d*.03+o*.115;K.box(c,(.20,.05,.17),'pad',d,bev=.02)
            K.tube([c+o*.03,(c[0]+d[0]*.02,c[1]+o[1]*.05,.30),(.12,g*.10,.24)],.02);
            K.tube([(-.02,g*.27,.45),(-.02,g*.27,.62)],.016,'iron')
        K.tower(-.80,0,.25*K.p.get('u',0),1.6);K.box((-.35,0,.10),(.8,.10,.08))
    return f
AB=SIT(.45,t=102,an=None,sh=(.05,0,-1),ft=TOE,wr=(-.02,.29,.60),ep=(-1,.5,.1),hd=(0,0,-1),pn=(0,-1,0),kp=(0,0,1),**GR)
ab0,ab1=E(AB,th=(1,.12,0),u=0),E(AB,th=(.80,.62,0),u=1)
ex('hip_abduction',[(ab0,1.3,.15),(ab1,1.4,.5)],cam=(-34,16),mus=['glute'],gym=g_ab(0),fit=[(-.9,0,1.2)])
ex('hip_adduction',[(E(ab1,u=0),1.3,.15),(E(ab0,u=1),1.4,.5)],cam=(-34,16),mus=['quad'],gym=g_ab(1),fit=[(-.9,0,1.2)])
def press_m(over):
    def f(K):
        seat(K,.46,96);K.tower(-.95,0,.3*K.p.get('u',0),1.7)
        for s,g in(('L',1),('R',-1)):
            h=K.hand(s);pv=A(-.32,g*.42,.95 if over else 1.62)
            if over: K.tube([pv,(h[0]-.02,g*.42,h[2]),(h[0]-.0,h[1]-g*.05,h[2])],.022)
            else: K.tube([pv,(h[0]+.0,g*.44,h[2]+.02),(h[0],h[1]-g*.05,h[2])],.022)
            K.disc(pv,(0,1,0),.05,.06,'iron');K.tube([h+A(0,.075,0),h-A(0,.075,0)],.017,'iron')
            K.tube([pv,(-.36,g*.17,.10)],.03)
        K.box((-.55,0,.05),(.7,.34,.07))
    return f
CP=SIT(.46,t=96,pn=(.3,0,-1),hd=(1,0,.2),ep=(-.3,1,-.45),**GR)
ex('chest_press',[(E(CP,wr=(.17,.33,.90),u=0),1.4,.15),(E(CP,wr=(.47,.25,.92),u=1),1.4,.4)],cam=(-48,12),mus=['chest','tri','fdelt'],gym=press_m(0),fit=[(-1,0,1.6)])
SPM=SIT(.46,t=96,pn=(1,0,-.1),hd=(0,0,1),ep=(.1,1,-.6),**GR)
ex('shoulder_press',[(E(SPM,wr=(.08,.30,1.05),u=0),1.4,.15),(E(SPM,wr=(.02,.22,1.44),u=1),1.4,.3)],cam=(-42,10),mus=['delt','tri'],gym=press_m(1),fit=[(-1,0,1.6)])
def fly(rev):
    def f(K):
        seat(K,.46,90 if rev else 96,back=0 if rev else .6)
        if rev: K.box((.215,0,.86),(.07,.26,.34),'pad');K.tube([(.25,0,.84),(.45,0,.84),(.45,0,.05)],.03)
        x=.62 if rev else -.45;K.tower(x+(.35 if rev else -.35),0,.3*K.p.get('u',0),1.9,pi if rev else 0)
        for s,g in(('L',1),('R',-1)):
            h=K.hand(s);top=A(.05,g*.18,1.75);e=A(h[0],h[1],1.72) ;K.tube([top,e+A(0,0,.02),h+A(0,0,.10)],.022);K.tube([h-A(0,0,.08),h+A(0,0,.10)],.017,'iron');K.tube([top,(x,g*.12,1.78)],.03)
            K.disc(top,(0,0,1),.05,.06,'iron')
    return f
PF=SIT(.46,t=94,**GR)
ex('pec_fly',[(E(PF,ua=(.05,1,-.05),fa=(.45,1,.0),pn=(1,-.4,0),u=0),1.4,.2),(E(PF,ua=(1,.32,-.05),fa=(1,-.25,0),pn=(0,-1,0),u=1),1.4,.4)],cam=(-36,14),mus=['chest','fdelt'],gym=fly(0))
RV=SIT(.46,t=88,**GR)
ex('reverse_fly_machine',[(E(RV,ua=(1,.14,-.02),fa=(1,.0,.0),pn=(0,-1,0),u=0),1.4,.2),(E(RV,ua=(.0,1,-.02),fa=(.22,1,.0),pn=(1,-.2,0),u=1),1.4,.5)],cam=(140,14),mus=['rdelt','upback'],gym=fly(1))
def g_lat(K):
    seat(K,.46,90,back=0);K.tower(.98,0,.55*K.p.get('u',0),2.15,pi)
    a,b=K.hand('L'),K.hand('R');m_=(a+b)/2;K.tube([a+A(-.02,.13,-.07),a+A(0,.05,0),b-A(0,.05,0),b+A(-.02,-.13,-.07)],.015,'chrome')
    K.box((.52,0,2.20),(1.0,.07,.07));K.pulley((m_[0]+.02,0,2.12));K.cable(m_,(m_[0]+.02,0,2.08));K.disc((.36,0,.71),(0,1,0),.05,.44,'pad');K.tube([(.36,0,.71),(.52,0,.66),(.52,0,.05)],.03);K.box((.5,0,.05),(1.0,.08,.07))
LT=SIT(.46,t=92,an=(.34,.15,.10),pn=(1,0,.1),hd=(0,.1,1),ep=(.1,1,-.6),**GR)
ex('lat_pulldown',[(E(LT,wr=(.20,.44,1.44),u=0),1.5,.2),(E(LT,t=106,wr=(.17,.44,1.04),u=1,nf=-6),1.4,.4)],cam=(142,14),mus=['lat','upback','bi'],gym=g_lat,fit=[(1.0,0,2.1)])
def g_row(K):
    zs=.34;seat(K,zs,90,L=.5,back=0);K.tower(1.42,0,.5*K.p.get('u',0),1.7,pi);m_=(K.hand('L')+K.hand('R'))/2+A(.02,0,0)
    for g in(-1,1): K.tube([m_+A(-.01,g*.07,-.05),m_+A(-.01,g*.07,.05)],.014,'iron');K.tube([m_+A(0,g*.07,0),m_+A(.12,0,0)],.010,'chrome')
    K.cable(m_+A(.12,0,0),(1.28,0,.72));K.pulley((1.28,0,.70));K.box((.70,0,.10),(1.4,.10,.08));K.box((.955,0,.34),(.04,.52,.32),'iron',(1,0,.35),(-.35,0,1))
RW=SIT(.34,t=90,an=(.80,.15,.32),kp=(0,.2,1),ft=((.35,.05,1),(-1,0,.35)),pn=(0,-1,0),hd=(1,0,0),ep=(-1,.35,-.3),**GR)
ex('seated_row',[(E(RW,t=80,wr=(.56,.085,.74),u=0),1.5,.2),(E(RW,t=94,flex=-5,wr=(.17,.10,.66),u=1),1.4,.5)],cam=(-66,13),mus=['upback','lat','bi'],gym=g_row)
def g_ap(K):
    k=K.j('lowerleg01.L');z=k[2]-.085
    K.box((-.12,0,z),(.44,.40,.08),'pad',bev=.02);K.tube([(.08,0,z-.03),(.55,0,z-.12)],.03)
    for y in(-.42,.42): K.post(.55,y,2.25,.07);K.tube([(.55,y,2.12),(.02,y*.95,2.12)],.022);
    K.tube([(.04,-.52,2.06),(.04,.52,2.06)],.018,'iron');K.box((.55,0,2.22),(.07,.9,.07));K.tower(.85,0,.4-.4*K.p.get('u',0),2.0,pi)
APz=dict(t=90,ground='',th=(.02,.09,-1),sh=(-1,.02,-.05),ft=LAY,wr=(.02,.36,2.0),ep=(-.1,1,-.5),hd=(0,0,1),pn=(1,0,0),**GR)
ex('assisted_pullup',[(E(APz,pos=(-.06,0,1.09),u=0),1.7,.2),(E(APz,pos=(-.08,0,1.40),u=1,nf=-8),1.5,.4)],cam=(-46,8),mus=['lat','bi','upback'],gym=g_ap,fit=[(0,0,2.25),(.9,0,0)])
def g_be(K):
    K.box((.02,0,.83),(.30,.42,.09),'pad',(.7,0,.7),(-.7,0,.7),.03)
    a=(K.j('foot.L')+K.j('foot.R'))/2;K.tube([(.02,0,.80),(.02,0,.05)],.035);K.tube([(.0,0,.62),(-.70,0,.14)],.03);K.disc(a+A(-.09,0,.14),(0,1,0),.05,.42,'pad');K.box(a+A(.02,0,-.12),(.30,.42,.03),'iron',(.7,0,-.7),(.7,0,.7))
    K.box((-.2,0,.03),(1.3,.10,.05));K.box((-.75,0,.03),(.08,.55,.05));K.box((.35,0,.03),(.08,.55,.05));K.tube([a+A(-.09,0,.14),a+A(-.13,0,.02)],.02)
BE=dict(pos=(-.05,0,1.0),ground='',an=(-.56,.12,.38),kp=(.7,0,-.7),ft=((.75,.1,-.65),(.65,0,.75)),aloc=True,ua=(.62,.10,-.78),fa=(.10,-.85,.5),grip=.2)
ex('back_extension',[(E(BE,t=-32,flex=12,nf=0),1.6,.2),(E(BE,t=47,flex=0,nf=0),1.5,.5)],cam=(-68,10),mus=['glute','ham','back'],gym=g_be)
def g_cr(K):
    s=(K.j('upperarm01.L')+K.j('upperarm01.R'))/2;K.box((.04,0,.05),(.24,.60,.10),'iron')
    for g in(-1,1): K.box((s[0]-.02,g*.15,s[2]+.115),(.26,.11,.07),'pad',bev=.02);K.tube([(s[0]+.10,g*.15,s[2]+.12),(.52,g*.12,s[2]+.02)],.025)
    K.post(.55,0,1.75,.09);K.tower(.92,0,.12*K.p.get('u',0),1.75,pi);K.box((.5,0,.04),(1.0,.12,.06))
CR=E(STAND,th=(0,.05,-1),sh=(-.01,.0,-1),ground='legs',pin=None,wr=(.27,.19,1.50),ep=(.2,.6,-1),hd=(.3,0,1),pn=(1,0,0),**GR)
def crp(ft,z,u):
    p=E(CR,ft=ft,ground='',pos=(-.02,0,z),u=u);return E(p,wr=(.27,.17,z+.60))
ex('calf_raise',[(crp(((1,.1,.22),(-.22,0,1)),1.045,0),1.1,.2),(crp(((1,.1,-.75),(.75,0,1)),1.125,1),1.1,.6)],cam=(-60,8),mus=['calf'],gym=g_cr)
def g_ac(K):
    seat(K,.46,96,back=0);h=(K.hand('L')+K.hand('R'))/2;sh=(K.j('upperarm01.L')+K.j('upperarm01.R'))/2;K.box((-.17,0,.66),(.07,.30,.34),'pad',bev=.02);K.tube([(-.2,0,.7),(-.25,0,.05)],.03)
    pv=A(-.05,-.30,.72)
    for g in(-1,1): K.tube([(pv[0],g*.30,.72),(h[0]-.04,g*.28,h[2]),K.hand('L' if g>0 else 'R')],.022);K.disc((pv[0],g*.30,.72),(0,1,0),.05,.05,'iron');K.tube([(pv[0],g*.30,.72),(-.2,g*.20,.05)],.028)
    K.tower(-.72,0,.3*K.p.get('u',0),1.6);K.box((-.4,0,.05),(.7,.12,.07))
AC=SIT(.46,t=95,wr=(.13,.19,1.18),ep=(1,.4,-.4),hd=(-.2,0,1),pn=(0,-1,0),**GR)
ex('ab_machine',[(E(AC,t=97,flex=0,u=0),1.4,.2),(E(AC,t=92,flex=38,wr=(.37,.19,1.03),u=1,nf=8),1.4,.5)],cam=(-58,12),mus=['abs'],gym=g_ac,fit=[(-.85,0,1.5)])
# ===== KLADKY =====
def cab(x,z,hands='LR',y=0,yaw=pi,at=None,rope=False):
    def f(K):
        K.tower(x,y,.35*K.p.get('u',0),2.15,yaw);c=(x+cos(yaw)*.17,y+sin(yaw)*.17,z);K.box((c[0]-cos(yaw)*.04,c[1]-sin(yaw)*.04,z),(.10,.09,.12),'iron',(cos(yaw),sin(yaw),0));K.pulley(c,(-sin(yaw),cos(yaw),0) )
        P_=[K.hand(s) for s in hands] if at is None else [at(K)]
        m_=sum(P_)/len(P_)
        if rope and len(P_)==2:
            q=m_+nn(A(*c)-m_)*.14
            for h in P_: K.tube([q,h],.010,'pad')
            K.cable(q,c)
        elif len(P_)==2: K.tube([P_[0]+(P_[0]-P_[1])*.3,P_[1]+(P_[1]-P_[0])*.3],.014,'chrome');K.cable(m_,c)
        else: K.cable(m_,c)
    return f
re=lambda id,src,**k:X.__setitem__(id,dict({a:b for a,b in OLD[src].items() if a!='band'},**k))
uu=lambda K,*u:[(E(p,u=v),a,b) for (p,a,b),v in zip(K,u)]
re('cable_pull_through','band_pull_through',gym=cab(-1.05,.30,yaw=0,rope=True),k=uu(OLD['band_pull_through']['k'],0,1))
re('face_pull','band_face_pull',gym=cab(1.25,1.62,rope=True),k=uu(OLD['band_face_pull']['k'],0,1))
re('cable_pallof','pallof_press',gym=cab(.25,1.28,y=1.05,yaw=-pi/2),cam=(-34,12),k=uu(OLD['pallof_press']['k'],0,1))
re('cable_woodchop','band_woodchop',gym=cab(.45,2.05,y=1.10,yaw=-pi/2),cam=(-30,12),k=uu(OLD['band_woodchop']['k'],0,1))
CK=E(STAND,t=66,flex=4,thL=(.02,.03,-1),shL=(-.10,.0,-1),wr=(.62,.16,1.12),ep=(0,.6,-1),hd=(.7,0,.6),pn=(1,0,-.2),pin=('foot.L',(0,.08)),ground='legs',ftL=TOE,nf=-18,**GR)
g_ck=lambda K:(cab(.95,.20,at=lambda K:K.j('foot.R')+A(0,0,.03))(K),K.disc(K.j('foot.R')+A(0,0,.035),nn(K.j('foot.R')-K.j('lowerleg01.R')),.052,.05,'iron'),K.tube([(.72,-.24,1.14),(.72,.24,1.14)],.016,'iron'),K.tube([(.72,.17,1.14),(.95,.17,1.14)],.016,'iron'),K.tube([(.72,-.17,1.14),(.95,-.17,1.14)],.016,'iron'))
ex('cable_kickback',[(E(CK,thR=(.28,-.03,-.95),shR=(-.10,0,-1),ftR=15,u=0),1.4,.15),(E(CK,thR=(-.62,-.03,-.80),shR=(-.72,0,-.70),ftR=10,u=1),1.4,.5)],cam=(-70,10),mus=['glute','ham'],gym=g_ck)
TP=E(STAND,t=82,aloc=False,ua=(.06,.14,-1),pn=(-.2,-.6,-.6),nf=-4,**GR)
ex('triceps_pushdown',[(E(TP,fa=(.95,-.12,.42),pn=(0,-1,-.3),u=0),1.2,.15),(E(TP,fa=(.22,.04,-1),pn=(0,-1,0),u=1),1.2,.5)],cam=(-58,10),mus=['tri'],gym=cab(.85,2.0,rope=True))
CC=E(STAND,ua=(.02,.10,-1),**GR)
ex('cable_curl',[(E(CC,fa=(.34,.10,-1),pn=(1,0,.3),u=0),1.3,.15),(E(CC,fa=(.62,.02,.85),pn=(-.8,0,.6),u=1),1.3,.4)],cam=(-54,10),mus=['bi'],gym=cab(.95,.20))
CRN=E(KNL,ua=(.62,.10,.55),fa=(-.55,-.05,.85),pn=(0,-1,0),**GR)
ex('cable_crunch',[(E(CRN,t=80,th=(-.02,.05,-1),wr=(.18,.10,1.18),ep=(.3,1,-.3),flex=5,u=0),1.4,.2),(E(CRN,t=66,flex=58,th=(.10,.05,-1),wr=(.42,.10,.62),ep=(.3,1,-.3),nf=12,u=1),1.5,.5)],cam=(-64,12),mus=['abs'],gym=cab(.95,1.95,rope=True))
CL=E(STAND,wrR=(.14,-.18,.96),epR=(-.6,-1,0),hdR=(.3,.7,-.4),pnR=(-1,.2,0),gripR=.3,gripL=.95)
ex('cable_lateral_raise',[(E(CL,uaL=(.10,.10,-1),faL=(.22,-.22,-1),pnL=(-1,0,0),u=0),1.3,.15),(E(CL,uaL=(.18,1,-.02),faL=(.30,1,-.04),pnL=(0,0,-1),u=1),1.4,.4)],cam=(-16,10),mus=['delt'],gym=cab(.12,.20,hands='L',y=-1.0,yaw=pi/2))
# ===== VOLNÉ ČINKY (posilovna i doma) =====
GO=dict(wr=(.27,.045,1.18),ep=(.1,.8,-1),hd=(.1,-.3,1),pn=(0,-1,0),grip=.6)
def gob(p):
    G,H=rig.solve(p);k=H[rig.BI['spine01']];f=nn(G[rig.BI['spine01']]@A(1,0,0));q=k+f*.23;return E(p,GO,wr=(q[0],.045,q[2]-.02))
def g_gob(K):
    m_=(K.hand('L')+K.hand('R'))/2;K.tube([m_-A(0,0,.10),m_+A(0,0,.10)],.014,'chrome')
    for z in(-.10,.10): K.tube([m_+A(0,0,z-.03),m_+A(0,0,z+.03)],.045,'iron')
ex('goblet_squat',[(gob(E(SQ,t=87)),1.6,.2),(gob(E(SQ,SQD,t=70)),1.5,.35)],cam=(-46,10),mus=['quad','glute','abs'],gym=g_gob)
DBH=dict(pn=(-1,0,0),**GR)
def hng(t,b,**k): return E(STAND,t=t,th=(.02+.26*(90-t)/70,.10,-1),sh=(-.10*(90-t)/70-.02,.04,-1),nf=-(90-t)*.3,ground='legs',**k)
ex('db_rdl',[(E(hng(89,0),ua=(.12,.12,-1),fa=(.12,.06,-1),**DBH),1.7,.2),(E(hng(18,0),ua=(.02,.08,-1),fa=(-.05,.04,-1),**DBH),1.6,.3)],cam=(-64,10),mus=['ham','glute','back'],db=['L','R'])
def g_bar(K): m_=(K.hand('L')+K.hand('R'))/2;K.bar(m_,1.75,((.66,.20),))
ex('barbell_rdl',[(E(hng(89,0),ua=(.16,.22,-1),fa=(.16,.10,-1),**DBH),1.7,.2),(E(hng(18,0),ua=(.02,.16,-1),fa=(-.04,.08,-1),**DBH),1.6,.3)],cam=(-54,12),mus=['ham','glute','back'],gym=g_bar)
SD=E(STAND,ua=(.02,.16,-1),fa=(.04,.05,-1),pn=(0,-1,0),**GR)
LG=E({k:v for k,v in SD.items() if k!='pin'},ground='',anL=(.10,.10,.10),ftL=TOE,kpL=(1,.05,.2),kpR=(1,-.05,-.2))
ex('reverse_lunge',[(E(LG,pos=(.05,0,.945),anR=(.0,-.10,.10),ftR=((1,-.1,0),(0,0,1)),toesR=0),1.5,.2),(E(LG,t=84,pos=(-.22,0,.56),anR=(-.70,-.10,.20),ftR=((.45,0,-1),(1,0,.45)),toesR=55),1.5,.3)],cam=(-60,10),mus=['glute','quad'],db=['L','R'])
BU=E(LG,anL=(.32,.10,.10),anR=(-.62,-.10,.53),ftR=((-1,0,-.15),(-.15,0,-1)))
def g_bu(K): K.bench((-.80,-.05),1.0,.43,pi/2)
ex('bulgarian_split_squat',[(E(BU,t=80,pos=(.02,0,.86)),1.5,.2),(E(BU,t=72,pos=(-.08,0,.60)),1.5,.3)],cam=(-58,10),mus=['glute','quad'],db=['L','R'],gym=g_bu)
def g_su(K): K.box((.42,0,.20),(.46,.60,.40),'pad',bev=.03)
ST=E(LG,anL=(.40,.10,.50))
ex('step_up',[(E(ST,t=74,pos=(.06,0,.93),anR=(-.02,-.10,.11),ftR=((1,-.1,-.15),(.15,0,1))),1.5,.2),(E(ST,t=88,pos=(.38,0,1.343),anR=(.36,-.10,.50),ftR=((1,-.1,0),(0,0,1))),1.5,.3)],cam=(-58,10),mus=['glute','quad'],db=['L','R'],gym=g_su)
LB=dict(t=180,flex=3,ground='',pos=(.35,0,.545),an=(.72,.20,.10),kp=(.6,.1,1),ft=TOE,nf=4)
def g_bn(bar):
    def f(K):
        K.bench((-.05,0),1.15,.44)
        if bar:
            K.bar((K.hand('L')+K.hand('R'))/2,1.75,((.68,.17),))
            for y in(-.52,.52): K.post(-.42,y,1.05,.06);K.box((-.38,y,1.03),(.10,.05,.05),'iron')
    return f
BPd=dict(pn=(1,0,0),hd=(0,0,1),**GR)
ex('db_bench_press',[(E(LB,ua=(.25,1,-.10),fa=(.02,.05,1),**BPd),1.5,.2),(E(LB,ua=(.12,.18,1),fa=(.0,-.05,1),**BPd),1.4,.3)],cam=(-52,16),mus=['chest','tri','fdelt'],db=['L','R'],gym=g_bn(0))
ex('bench_press',[(E(LB,ua=(.42,1,-.10),fa=(-.05,.0,1),**BPd),1.5,.2),(E(LB,ua=(.16,.42,1),fa=(-.02,.10,1),**BPd),1.4,.3)],cam=(-52,16),mus=['chest','tri','fdelt'],gym=g_bn(1))
FP=E(SU,GB,grip=.95,pn=(1,0,0))
ex('db_floor_press',[(E(FP,ua=(.55,1,-.02),fa=(.0,.02,1)),1.4,.2),(E(FP,ua=(.12,.18,1),fa=(.0,-.05,1)),1.4,.3)],cam=(-56,16),mus=['chest','tri','fdelt'],db=['L','R'])
SH=E(STAND,pn=(1,0,0),**GR)
ex('db_shoulder_press',[(E(SH,ua=(.22,.85,-.45),fa=(.02,.10,1)),1.4,.15),(E(SH,ua=(.06,.38,1),fa=(.02,.0,1)),1.4,.3)],cam=(-38,8),mus=['delt','tri'],db=['L','R'])
RWd=E(hinge(20),grip=.95,pn=(0,-1,0))
ex('db_row',[(E(RWd,ua=(.06,.10,-1),fa=(.02,.02,-1)),1.3,.15),(E(RWd,ua=(-.92,.30,.02),fa=(.18,-.02,-1)),1.3,.5)],cam=(-58,12),mus=['upback','lat','bi'],db=['L','R'])
ex('lateral_raise',[(E(STAND,ua=(.02,.14,-1),fa=(.10,.06,-1),pn=(0,-1,0),**GR),1.3,.15),(E(STAND,ua=(.16,1,-.03),fa=(.30,1,-.05),pn=(0,0,-1),**GR),1.4,.4)],cam=(-26,10),mus=['delt'],db=['L','R'])
ex('db_curl',[(E(CC,fa=(.18,.14,-1),pn=(1,0,.2)),1.3,.15),(E(CC,fa=(.55,.02,.9),pn=(-.8,0,.6)),1.3,.4)],cam=(-46,10),mus=['bi'],db=['L','R'])
OT=E(STAND,ua=(.10,.20,1),pn=(0,-1,.1),nf=-2,**GR)
def g_ot(K): m_=(K.hand('L')+K.hand('R'))/2;K.tube([m_-A(0,0,.12),m_+A(0,0,.06)],.014,'chrome');[K.tube([m_+A(0,0,z-.03),m_+A(0,0,z+.03)],.045,'iron') for z in(-.12,.06)]
ex('overhead_triceps',[(E(OT,fa=(-.75,-.30,-.62)),1.3,.2),(E(OT,fa=(-.05,-.28,1)),1.3,.4)],cam=(-66,8),mus=['tri'],gym=g_ot)
def ht(up):
    # lopatky opřené o hranu lavičky, chodidla na místě, pánev jde nahoru
    p=E(t=178 if up else 140,flex=0,nf=26 if up else 10,ground='',pos=(0,0,.5),pin=('spine02',(-.36,0,.47)),an=(.40,.17,.10),kp=(.5,.12,1),ft=TOE,**GR)
    G,H=rig.solve(p);h=(H[rig.BI['upperleg01.L']]+H[rig.BI['upperleg01.R']])/2;f=G[rig.BI['root']]@A(1,0,0);c=h+f*.13+G[rig.BI['root']]@A(0,0,1)*.0
    return E(p,wr=(c[0]-.07,.36,c[2]+.02),ep=(-.5,1,0),hd=(1,0,-.1),pn=(0,0,-1),bx=float(c[0]),bz=float(c[2]))
def g_ht(K): K.bench((-.52,0),1.15,.42,pi/2);c=A(K.p['bx'],0,K.p['bz']);K.disc(c,(0,1,0),.05,.42,'pad');K.bar(c,1.75,((.66,.22),))
ex('hip_thrust',[(ht(0),1.4,.2),(ht(1),1.4,.7)],cam=(-62,12),mus=['glute','ham'],gym=g_ht)
BHT=lambda K:(K.box((-.62,0,.21),(.55,1.3,.42),'pad',bev=.05),[K.disc(K.hand(s),(0,1,0),.012,.12,'chrome') for s in 'LR'],[K.disc(K.hand(s)+A(0,g*.075,0),(0,1,0),.032,.05) for s in 'LR' for g in(-1,1)])
def htd(up):
    p=ht(up);return E(p,wr=(p['bx']-.07,.14,p['bz']+.02))
ex('db_hip_thrust',[(htd(0),1.4,.2),(htd(1),1.4,.7)],cam=(-62,12),mus=['glute','ham'],gym=BHT)
KBH=dict(pn=(0,-1,0),grip=.95)
def g_kb(K): m_=(K.hand('L')+K.hand('R'))/2;d=nn(m_-(K.j('wrist.L')+K.j('wrist.R'))/2);K.disc(m_,(0,1,0),.014,.16,'iron');ball_(K,m_+d*.15,.09);[K.tube([m_+A(0,g*.075,0),m_+d*.09+A(0,g*.05,0)],.013,'iron') for g in(-1,1)]
def ball_(K,c,r):
    import render;render.ball(K.o,np.array(c)+K.off,r,K.M['iron'])
KBS=E(STAND,th=(.02,.22,-1),sh=(-.03,.16,-1))
ex('kb_swing',[(E(KBS,t=26,th=(.34,.26,-1),sh=(-.24,.14,-1),wr=(-.06,.045,.56),ep=(0,1,.3),hd=(-.6,0,-.8),nf=-22,**KBH),.75,.05),(E(KBS,t=92,wr=(.52,.045,1.32),ep=(0,1,-.6),hd=(1,0,.0),**KBH),.75,.08)],cam=(-60,10),mus=['glute','ham','back'],gym=g_kb)
KBD=E(STAND,ft=((1,.55,0),(0,0,1)))
ex('sumo_deadlift',[(E(KBD,t=46,th=(.55,.62,-.62),sh=(-.12,.10,-1),wr=(.16,.045,.38),ep=(0,1,.2),hd=(0,0,-1),nf=-14,**KBH),1.5,.2),(E(KBD,t=89,th=(.0,.36,-1),sh=(-.02,.32,-1),wr=(.13,.045,.80),ep=(0,1,.2),hd=(.05,0,-1),**KBH),1.4,.4)],cam=(-38,12),mus=['glute','quad','ham'],gym=g_kb)
def trx(t):
    b=body(t);return E(t=t,th=(b[0],.05,b[2]),sh=(b[0],.02,b[2]),ft=((.55,.1,1),(-1,0,.55)),pin=(FEET,(1.10,0)),ground='legs',ep=(.2,.8,-.7),pn=(0,-1,0),nf=4,**GR)
def g_trx(K):
    for s in 'LR': h=K.hand(s);K.disc(h,(0,0,1),.016,.13,'iron');K.tube([h,(.62,0,2.25)],.008,'pin')
    K.post(.62,-1.0,2.3);K.post(.62,1.0,2.3);K.box((.62,0,2.28),(.07,2.05,.07))
ex('trx_row',[(E(trx(132),wr=(.62,.12,1.06),hd=(.6,0,.6)),1.4,.2),(E(trx(118),wr=(.60,.20,1.14),hd=(1,0,.4)),1.4,.5)],cam=(-62,10),mus=['upback','lat','bi'],gym=g_trx)
# ===== DOMA: GUMY, KOLEČKO =====
def g_wheel(K):
    m_=(K.hand('L')+K.hand('R'))/2;K.disc(m_,(0,1,0),.013,.34,'chrome');K.disc((m_[0],0,.085),(0,1,0),.085,.05,'iron');K.disc((m_[0],0,.085),(0,1,0),.05,.056,'pin')
AW=E(KNL,ep=(0,1,.1),hd=(1,-.1,-.35),pn=(0,0,-1),**GR)
ex('ab_wheel',[(E(AW,t=22,flex=22,th=(-.05,.05,-1),wr=(.52,.13,.12),nf=6),1.8,.2),(E(AW,t=8,flex=6,th=(-.80,.05,-.60),wr=(1.27,.13,.12),nf=-4),1.8,.3)],cam=(-68,13),mus=['abs','lat'],gym=g_wheel,mat=True)
def loop(b,f):
    def g(K):
        P_={s:K.j(b+'.'+s)*(1-f)+K.j(('upperleg01' if b=='lowerleg01' else 'lowerleg01')+'.'+s)*f for s in 'LR'};r=.072 if b=='lowerleg01' else .055
        a,c=P_['L'],P_['R'];d=nn(a-c);dn=nn(K.j(b+'.L')-K.j(('upperleg01' if b=='lowerleg01' else 'lowerleg01')+'.L'));u=nn(np.cross(d,dn));q=[]
        for t in np.linspace(-pi/2,pi/2,9): q.append(a+d*cos(t)*r+u*sin(t)*r)
        for t in np.linspace(pi/2,3*pi/2,9): q.append(c+d*cos(t)*r+u*sin(t)*r)
        q.append(q[0])
        for w in(-.018,-.006,.006,.018): K.tube([v+dn*w for v in q],.007,'band')
    return g
CLm=dict(t=0,roll=-90,flex=8,ground='torso',pin=('spine05',(0,0)),thL=(-.72,-.70,0),shL=(-.75,.66,.0),ftL=20,ftR=20,uaL=(1,-.35,.03),faL=(.72,.7,.0),epL=(1,0,0),pnL=(0,0,1),gripL=.1,uaR=(.35,-1,-.45),faR=(.5,-.3,-.75),gripR=.1,ns=6)
clam=lambda z,sz:dict(thR=(-.72,-.70+z*.25,z),shR=(-.78,.60,sz))
ex('band_clamshell',[(E(CLm,clam(.0,.0)),1.2,.15),(E(CLm,clam(.72,-.72)),1.3,.5)],cam=(104,24),mus=['glute'],gym=loop('lowerleg01',.14),mat=True)
WK=E(STAND,t=74,th=(.36,.14,-1),sh=(-.30,.02,-1),ua=(.35,.2,-1),fa=(.8,-.62,.55),grip=.4,ground='legs',nf=-6)
def wk(l,r,x,lift=0): return E(WK,pin=None,ground='',pos=(0,x,.875),anL=(.0,l,.10+(lift if lift>0 else 0)),anR=(.0,-r,.10+(-lift if lift<0 else 0)),kpL=(1,.12,.1),kpR=(1,-.12,.1),ft=TOE)
ex('band_side_walk',[(wk(.12,.12,0),.7,.1),(wk(.42,.12,.14,.0),.7,.2),(wk(.42,-.18,.30,.0),.7,.2),(wk(.42,.12,.14,.0),.7,.2)],'loop',cam=(158,10),mus=['glute'],gym=loop('lowerleg01',.12))
gb=OLD['glute_bridge']
X['band_glute_bridge']=dict(gb,gym=loop('lowerleg01',.14),mat=True)
KBK=E({k:v for k,v in STAND.items() if k!='pin'},t=70,thL=(.05,.03,-1),shL=(-.12,.0,-1),pin=('foot.L',(0,.08)),ground='legs',ftL=TOE,wr=(.46,.14,1.02),ep=(-.2,1,-.8),hd=(1,-.1,-.1),pn=(0,0,-1),grip=.2,nf=-14)
def g_chair(K): K.box((.72,0,.45),(.42,.44,.05),'pad',bev=.015);K.box((.52,0,.76),(.035,.44,.42),'pad',bev=.015);[K.tube([(x,y,0),(x,y,.97 if x<.6 else .43)],.016) for x in(.52,.92) for y in(-.20,.20)]
ex('band_kickback',[(E(KBK,thR=(.10,-.03,-1),shR=(-.12,0,-1),ftR=10),1.2,.15),(E(KBK,thR=(-.55,-.05,-.84),shR=(-.68,0,-.74),ftR=8),1.3,.5)],cam=(-66,10),mus=['glute','ham'],gym=lambda K:(g_chair(K),loop('foot',.12)(K)))
def bsq(p): return E(p,ua=(.45,.35,-1),fa=(.35,-.62,.85),grip=.3)
ex('band_squat',[(bsq(E(SQ,t=87)),1.5,.2),(bsq(E(SQ,SQD,t=66)),1.4,.35)],cam=(-42,10),mus=['glute','quad'],gym=loop('lowerleg01',.14))
def g_br(K):
    f=(K.j('foot.L')+K.j('foot.R'))/2+A(.09,0,.02)
    for s in 'LR': K.tube([K.hand(s),f+A(0,.05 if s=='L' else -.05,0)],.007,'band')
RSd=E(SU,t=92,th=(1,.08,.04),sh=(1,.0,-.02),ft=((.1,.1,1),(-1,0,.1)),pin=('spine05',(0,0)),ground='legs',pn=(0,-1,0),hd=(1,0,0),ep=(-1,.4,-.2),nf=0,**GR)
ex('band_seated_row',[(E(RSd,t=86,wr=(.52,.12,.38)),1.3,.2),(E(RSd,t=95,flex=-4,wr=(.10,.17,.34)),1.3,.5)],cam=(-62,14),mus=['upback','lat','bi'],gym=g_br,mat=True)
# ===== KARDIO =====
def _tread(u):
    r={}
    for s,ph,g in(('L',0,1),('R',.5,-1)):
        q=(u+ph)%1
        if q<.6: x=.30-.62*q/.6;z=.0
        else: w=(q-.6)/.4;x=-.32+.62*w;z=.13*sin(pi*w)
        r['an'+s]=(x,g*.09,.24+x*.10+z);a=(-.25 if q>.6 else 0)*sin(pi*max(0,(q-.6)/.4));r['ft'+s]=((1,g*.05,.10+a),(-.10-a,0,1))
        sw=.5*cos(2*pi*(u+ph));r['ua'+s]=(-sw*.75,g*.16,-1);r['fa'+s]=(.75-sw*.5,-g*.10,-.35)
    return E(dict(t=84,pos=(-.03,0,1.065+.012*cos(4*pi*u)),ground='',kpL=(1,0,.1),kpR=(1,0,.1),grip=.4,twist=6*sin(2*pi*u)),r)
def g_tread(K):
    d=(1,0,.10);K.box((.0,0,.115),(1.75,.56,.10),'frame',d);K.box((.0,0,.168),(1.62,.44,.012),'glass',d)
    for y in(-.30,.30): K.tube([(.72,y,.18),(.86,y,1.12),(.40,y,1.06)],.026)
    K.box((.88,0,1.25),(.05,.62,.34),'glass',(1,0,-.35),(.35,0,1));K.box((.86,0,1.08),(.10,.62,.07))
ex('treadmill',fn=_tread,sec=1.2,cam=(-54,10),mus=['calf','glute','quad'],gym=g_tread)
def _bike(u):
    r={}
    for s,ph,g in(('L',0,1),('R',.5,-1)):
        a=-2*pi*(u+ph);r['an'+s]=(.22+.165*cos(a)-.06,g*.10,.36+.165*sin(a)+.06);r['ft'+s]=((1,0,-.18),(.18,0,1))
    return E(dict(t=66,pos=(-.10,0,.985),ground='',kpL=(1,.05,.4),kpR=(1,-.05,.4),wr=(.44,.20,1.08),ep=(-.3,.5,-1),hd=(1,0,.2),pn=(0,-1,-.3),grip=.8,nf=-14),r)
def g_bike(K):
    K.box((-.12,0,.90),(.26,.17,.07),'pad',bev=.03);K.tube([(-.13,0,.87),(-.02,0,.32)],.032);K.tube([(-.02,0,.32),(.22,0,.36),(.52,0,.42),(.46,0,.95)],.035);K.disc((.56,0,.36),(0,1,0),.24,.07,'iron');K.disc((.22,0,.36),(0,1,0),.09,.08,'iron')
    for s,g in(('L',1),('R',-1)): f=K.j('foot.'+s)+A(.07,0,-.095);K.tube([(.22,g*.05,.36),(f[0],g*.05,f[2])],.016,'chrome');K.box(f,(.10,.09,.025),'iron')
    K.tube([(.46,0,.95),(.50,-.20,1.03),(.56,-.20,1.09)],.016,'iron');K.tube([(.46,0,.95),(.50,.20,1.03),(.56,.20,1.09)],.016,'iron');K.box((.56,0,1.14),(.04,.24,.17),'glass',(1,0,-.4),(.4,0,1))
    for x in(-.35,.70): K.box((x,0,.03),(.08,.56,.05))
    K.box((.17,0,.05),(1.1,.08,.06))
ex('bike',fn=_bike,sec=1.0,cam=(-62,10),mus=['quad','glute','calf'],gym=g_bike)
def _ell(u):
    r={}
    for s,ph,g in(('L',0,1),('R',.5,-1)):
        a=2*pi*(u+ph);r['an'+s]=(.05-.26*cos(a),g*.12,.36+.09*sin(a));k=-.08*sin(a);r['ft'+s]=((1,0,-.10+k),(.10-k,0,1));r['wr'+s]=(.34+.17*cos(a),g*.25,1.24)
    return E(dict(t=86,pos=(.0,0,1.13+.012*cos(4*pi*u)),ground='',kpL=(1,0,.2),kpR=(1,0,.2),ep=(-.5,.8,-.8),hd=(.3,0,1),pn=(0,-1,0),grip=.95,twist=5*cos(2*pi*u)),r)
def g_ell(K):
    K.box((.25,0,.05),(1.7,.10,.07));[K.box((x,0,.03),(.08,.60,.05)) for x in(-.6,1.0)];K.disc((.85,0,.42),(0,1,0),.27,.12,'iron');K.post(.62,0,1.35,.08);K.box((.64,0,1.45),(.05,.30,.22),'glass',(1,0,-.35),(.35,0,1))
    for s,g in(('L',1),('R',-1)):
        f=K.j('foot.'+s)+A(.06,0,-.095);K.box(f,(.32,.13,.03),'iron');h=K.hand(s);pv=A(.56,g*.25,.85);lo=pv+(pv-h)*1.0;K.tube([h+A(0,0,.10),h-A(0,0,.10),pv,lo],.018);K.tube([lo,f-A(0,0,.02)],.02);K.tube([f-A(0,0,.02),(.85+.15*cos(1),g*.12,.42)],.018)
        K.tube([(.62,0,.85),pv],.02)
ex('elliptical',fn=_ell,sec=1.5,cam=(-54,10),mus=['quad','glute','upback'],gym=g_ell)
RO=dict(ground='',an=(.80,.09,.26),kp=(0,.15,1),ft=((.55,0,1),(-1,0,.55)),pn=(0,0,-1),hd=(1,0,0),ep=(-1,.5,0),nf=0,**GR)
def g_ro(K):
    x=K.p['pos'][0];K.box((.45,0,.235),(2.15,.09,.06));K.box((x-.01,0,.33),(.28,.30,.06),'pad',bev=.025);K.box((x,0,.285),(.20,.14,.05),'iron')
    a=(K.j('foot.L')+K.j('foot.R'))/2;K.box(a+A(.07,0,-.02),(.03,.36,.30),'iron',(1,0,.55),(-.55,0,1))
    K.disc((1.38,0,.48),(0,1,0),.27,.16,'iron');K.disc((1.38,0,.48),(0,1,0),.10,.17,'pin');m_=(K.hand('L')+K.hand('R'))/2;K.disc(m_,(0,1,0),.015,.50,'chrome');K.cable(m_,(1.18,0,.58));K.box((1.38,0,.10),(.10,.62,.05));K.box((-.55,0,.10),(.08,.40,.16))
    K.tube([(1.38,0,.70),(1.25,0,1.0)],.018);K.box((1.23,0,1.05),(.03,.22,.16),'glass',(1,0,-.2),(.2,0,1))
ro=[(E(RO,t=64,pos=(.27,0,.455),wr=(.95,.17,.66)),1.0,.05),(E(RO,t=68,pos=(-.02,0,.455),wr=(.70,.17,.66)),.35,0),(E(RO,t=112,flex=-3,pos=(-.10,0,.455),wr=(.14,.19,.68)),.6,.15)]
ex('rower',ro,cam=(-64,12),mus=['quad','glute','upback','lat'],gym=g_ro)
def _st(u):
    r={}
    for s,ph,g in(('L',0,1),('R',.5,-1)):
        q=(u+ph)%1
        if q<.55: w=q/.55;x=.22-.44*w;z=.62-.40*w
        else: w=(q-.55)/.45;x=-.22+.44*w;z=.22+.40*w+.10*sin(pi*w)
        r['an'+s]=(x,g*.09,z+.02);r['ft'+s]=((1,0,-.12*(q>.55)),(.12*(q>.55),0,1))
    return E(dict(t=78,pos=(-.06,0,1.20+.015*cos(4*pi*u)),ground='',kpL=(1,0,.2),kpR=(1,0,.2),wr=(.42,.30,1.24),ep=(-.6,.6,-.6),hd=(1,0,.3),pn=(0,-.3,-1),grip=.6,nf=-4),r)
def g_st(K):
    ph=[(K.p['anL'][2]),(K.p['anR'][2])]
    q=K.p.get('q',0)
    for i in range(5):
        z=.10+i*.20-q*.20;x=-.33+i*.22-q*.22
        if z>0.02: K.box((x+.02,0,z),(.26,.52,.035),'iron')
    for y in(-.31,.31): K.box((.12,y,.30),(1.15,.05,.60));K.tube([(-.10,y,.60),(.10,y,1.16),(.52,y,1.24),(.62,y,.60)],.024)
    K.box((.66,0,1.45),(.05,.50,.30),'glass',(1,0,-.35),(.35,0,1));K.tube([(.60,0,.6),(.64,0,1.40)],.035);K.box((.55,0,.45),(.30,.55,.80))
def _st2(u): p=_st(u);p['q']=(u*2)%1;return p
ex('stairs',fn=_st2,sec=1.6,cam=(-58,10),mus=['glute','quad','calf'],gym=g_st)
# ===== převzaté pohyby bez strojů a s gumou =====
for id in('plank','knee_plank','side_plank','dead_bug','bird_dog','single_leg_bridge','cat_cow','worlds_greatest','hip_flexor_stretch','figure4','childs_pose','doorway_pec','cross_body','triceps_stretch','band_pull_apart','band_bent_row','band_lat_pulldown','band_pull_through','pallof_press','knee_pushup','pushup','triceps_kickback','arm_circles','reverse_fly','jumping_jacks','breathing_9090'): X[id]=OLD[id]
BSQ=E(STAND,ua=(1,.12,.0),fa=(1,-.05,.0),grip=.1)
ex('bw_squat',[(E(SQ,t=88,ua=(.4,.18,-1),fa=(.6,-.1,-1),grip=.1),1.3,.1),(E(SQ,SQD,t=66,ua=(1,.12,.12),fa=(1,-.05,.1),grip=.1),1.3,.2)],cam=(-50,10),mus=['quad','glute'])
HS=E(STAND,t=88,thL=(.0,.09,-1),shL=(-.03,.0,-1))
ex('hamstring_stretch',[(E(HS,t=58,flex=6,ground='',pos=(-.05,0,.82),anL=(-.02,.10,.10),kpL=(1,.1,.2),ftL=TOE,anR=(.52,-.10,.09),kpR=(0,0,1),ftR=((.55,0,1),(-1,0,.55)),wrL=(.10,.13,.72),wrR=(.13,-.13,.66),ep=(-.4,1,.3),hd=(.7,0,-.7),pn=(-.5,0,-.7),grip=.15,br=0),1.7,.3),(E(HS,t=44,flex=6,ground='',pos=(-.09,0,.81),anL=(-.02,.10,.10),kpL=(1,.1,.2),ftL=TOE,anR=(.52,-.10,.09),kpR=(0,0,1),ftR=((.55,0,1),(-1,0,.55)),wrL=(.14,.13,.66),wrR=(.20,-.13,.60),ep=(-.4,1,.3),hd=(.7,0,-.7),pn=(-.5,0,-.7),grip=.15,br=1),1.7,.5)],cam=(-66,10),mus=['ham','calf'])
ex('db_calf_raise',[(E(SD),1.1,.2),(E(SD,ft=((1,.1,-1.1),(1.1,0,1)),toes=48),1.1,.6)],cam=(-60,8),mus=['calf'],db=['L','R'])
def _march(u):
    r={}
    for s,ph,g in(('L',0,1),('R',.5,-1)):
        a=2*pi*(u+ph);h=max(0,sin(a))**1.2;c=cos(rd(88*h));k=sin(rd(88*h))
        r['th'+s]=(k,g*.05,-c);r['sh'+s]=(-.05-.12*h,0,-1);r['ft'+s]=((1,g*.1,-.25*h),(.25*h,0,1));sw=sin(a);r['ua'+s]=(-.55*sw,g*.2,-1);r['fa'+s]=(.95-.5*sw,-g*.08,.10)
    return E({k:v for k,v in STAND.items() if k not in('pin','thL','thR','shL','shR','ftL','ftR','uaL','uaR','faL','faR')},r,grip=.4,twist=6*sin(2*pi*u))
ex('march',fn=_march,sec=1.3,cam=(-46,10),mus=['hipflex','quad','abs'])
