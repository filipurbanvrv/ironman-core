import numpy as np
import os
R3D=os.environ.get('R3D',os.path.dirname(os.path.abspath(__file__)));SEX=os.environ.get('HUMAN','m')   # pracovní složka, postava m/f
Z=np.load(R3D+('/human_f.npz' if SEX=='f' else '/human.npz'),allow_pickle=False)
V0=Z['V'];HD=Z['head'];TL=Z['tail'];PAR=Z['par'];BN=[str(b) for b in Z['bones']];BI={b:i for i,b in enumerate(BN)}
W=Z['W']
import scipy.sparse as sp
WS=sp.csr_matrix(W)
def n(v): v=np.asarray(v,float); return v/(np.linalg.norm(v)+1e-12)
def rot(ax,deg):
    a=n(ax);t=np.radians(deg);K=np.array([[0,-a[2],a[1]],[a[2],0,-a[0]],[-a[1],a[0],0]])
    return np.eye(3)+np.sin(t)*K+(1-np.cos(t))*K@K
def rv(R):
    c=np.clip((np.trace(R)-1)/2,-1,1);t=np.arccos(c)
    if t<1e-6: return np.array([0,0,1.]),0.
    ax=np.array([R[2,1]-R[1,2],R[0,2]-R[2,0],R[1,0]-R[0,1]])
    if np.linalg.norm(ax)<1e-5:
        w,v=np.linalg.eigh((R+R.T)/2); return v[:,-1],np.degrees(t)
    return n(ax),np.degrees(t)
def frac(R,f): a,t=rv(R); return rot(a,t*f)
def between(a,b):
    a,b=n(a),n(b);ax=np.cross(a,b);s=np.linalg.norm(ax)
    if s<1e-7: return np.eye(3) if a@b>0 else rot(n(np.cross(a,[0.3,.5,.8])),180)
    return rot(ax,np.degrees(np.arctan2(s,a@b)))
def basis(d,b):
    d=n(d);b=n(np.asarray(b,float)-d*(d@b));return np.stack([d,b,np.cross(d,b)],1)
X,Y,Zv=np.eye(3)
def J(b): return HD[BI[b]]
ARM=[i for i,b in enumerate(BN) if any(k in b for k in('upperarm','lowerarm','wrist','finger','metacarpal'))]
LEG=[i for i,b in enumerate(BN) if any(k in b for k in('upperleg','lowerleg','foot','toe'))]
HEADB=[i for i in range(len(BN)) if False]
wArm=W[:,ARM].sum(1);wLeg=W[:,LEG].sum(1)
def desc(b):
    r=[BI[b]]
    for i in range(len(BN)):
        if PAR[i] in r: r.append(i)
    return r
HEADB=desc('head');wHead=W[:,HEADB].sum(1)
_u=np.zeros(len(V0),bool);_FG=Z['FG'];_F=Z['F'];_u[np.unique(_F[np.isin(_FG,['body','helper-tights'])])]=True
def palm0(s):
    a=J('finger2-1.'+s)-J('finger5-1.'+s);h=TL[BI['finger3-1.'+s]]-J('wrist.'+s)
    p=np.cross(n(h),n(a)); return n(p if s=='L' else -p),n(J('finger3-1.'+s)-J('wrist.'+s))
P0={s:palm0(s) for s in'LR'}
for s in 'LR':                       # dlaň směřuje dolů/dovnitř v základní póze
    p,h=P0[s]
    if p[2]>0: P0[s]=(-p,h)
GROUNDV={}
def solve(p):
    """p: slovník parametrů pózy (viz poses.py) -> (G,H) globální rotace a polohy kostí"""
    N=len(BN);G=np.repeat(np.eye(3)[None],N,0);H=HD.copy()
    get=p.get
    # pánev: t = sklon trupu v rovině xz (90 = vzpřímeně, 0 = hlava dopředu, břichem dolů, 180 = hlava dozadu, na zádech)
    Rp=rot(Zv,get('yaw',0))@rot(Y,90-get('t',90))@rot(Zv,get('roll',0))
    fl,sd,tw=get('flex',0),get('side',0),get('twist',0)
    Rc=rot(Zv,tw)@rot(X,-sd)@rot(Y,fl)
    nk=rot(Zv,get('nt',0))@rot(X,-get('ns',0))@rot(Y,get('nf',0))
    set_={}
    G[BI['root']]=Rp
    for i,b in enumerate(['spine05','spine04','spine03','spine02','spine01']): set_[b]=Rp@frac(Rc,(i+1)/5)
    chest=Rp@Rc
    for i,b in enumerate(['neck01','neck02','neck03','head']): set_[b]=chest@frac(nk,(i+1)/4)
    def fk(only=None):
        for i in range(N):
            b=BN[i];q=PAR[i]
            if q<0: H[i]=root;G[i]=Rp;continue
            G[i]=set_[b] if b in set_ else G[q]
            H[i]=H[q]+G[q]@(HD[i]-HD[q])
    root=np.array(get('pos',(0,0,1.)),float)
    # --- nohy ---
    def legs():
        for s,sg in(('L',1),('R',-1)):
            hip=H[BI['upperleg01.'+s]];kn0,an0,hp0=J('lowerleg01.'+s),J('foot.'+s),J('upperleg01.'+s)
            l1,l2=np.linalg.norm(kn0-hp0),np.linalg.norm(an0-kn0)
            pole=get('kp'+s);front=Rp@X
            if get('an'+s) is not None:
                T=np.array(get('an'+s),float);dv=T-hip;L=min(np.linalg.norm(dv),(l1+l2)*.9995);dv=n(dv)
                pl=np.array(pole if pole is not None else front,float);pl=n(pl-dv*(dv@pl))
                a=(l1*l1-l2*l2+L*L)/(2*L);h=np.sqrt(max(l1*l1-a*a,0))
                kn=hip+dv*a+pl*h;d1=n(kn-hip);d2=n(hip+dv*L-kn);bd=-pl
            else:
                d1,d2=n(get('th'+s)),n(get('sh'+s));bd=d2-d1*(d1@d2)
                q=np.array(pole if pole is not None else front,float)
                if np.linalg.norm(bd)<.06: bd=-(q-d1*(d1@q))
            B0=basis(kn0-hp0,-X);G1=basis(d1,bd)@B0.T
            hx=np.cross(d1,n(bd-d1*(d1@bd)));B2=basis(an0-kn0,-X)
            G2=np.stack([d2,np.cross(hx,d2),hx],1)@B2.T
            set_['upperleg01.'+s]=G1;set_['upperleg02.'+s]=G1;set_['lowerleg01.'+s]=G2;set_['lowerleg02.'+s]=G2
            ft=get('ft'+s,get('ft',0))
            if isinstance(ft,(int,float)): Gf=G2@rot(Y,ft)       # + = propnutá špička
            else:                                                  # (směr špičky, normála nártu)
                tf,up=ft;Gf=basis(tf,up)@basis(X,Zv).T
            set_['foot.'+s]=Gf
            tb=get('toes'+s,get('toes',0))
            for k in '12345': set_[f'toe{k}-1.{s}']=Gf@rot(Y,-tb)
    fk();legs();fk();legs();fk()
    pin=get('pin')
    if pin:
        for _ in range(2):
            b=pin[0];c=np.mean([H[BI[q]] for q in b],0) if isinstance(b,(list,tuple)) else H[BI[b]]
            root+=np.array([pin[1][0]-c[0],pin[1][1]-c[1],(pin[1][2]-c[2]) if len(pin[1])>2 else 0]);fk();legs();fk()
    gr=get('ground','all')
    if gr:
        mask={'all':wArm<.3,'torso':(wArm<.3)&(wLeg<.3)&(wHead<.3),'legs':wLeg>.6}[gr]&_u
        for _ in range(3):
            z=skin(G,H,mask)[:,2].min();root[2]-=z-get('lift',0);fk();legs();fk()
    # --- paže ---
    for it in range(3):
        for s,sg in(('L',1),('R',-1)):
            sh0,el0,wr0=J('upperarm01.'+s),J('lowerarm01.'+s),J('wrist.'+s)
            l1,l2=np.linalg.norm(el0-sh0),np.linalg.norm(wr0-el0)
            sh=H[BI['upperarm01.'+s]];pole=get('ep'+s)
            if pole is not None and get('eploc'): pole=chest@np.array(pole,float)
            if get('wr'+s) is not None or get('wc'+s) is not None:
                T=np.array(get('wr'+s),float) if get('wr'+s) is not None else H[BI['head']]+G[BI['head']]@np.array(get('wc'+s),float);dv=T-sh;L=min(np.linalg.norm(dv),(l1+l2)*.9995);dv=n(dv)
                pl=np.array(pole if pole is not None else -(chest@X)+chest@Y*sg*.5,float);pl=n(pl-dv*(dv@pl))
                a=(l1*l1-l2*l2+L*L)/(2*L);h=np.sqrt(max(l1*l1-a*a,0))
                el=sh+dv*a+pl*h;d1=n(el-sh);d2=n(sh+dv*L-el);bd=-pl
            else:
                f=(lambda v:chest@np.array(v,float)) if get('aloc') else (lambda v:np.array(v,float))
                d1,d2=n(f(get('ua'+s,(0,.2*sg,-1)))),n(f(get('fa'+s,(.2,.1*sg,-1))));bd=d2-d1*(d1@d2)
                q=np.array(pole if pole is not None else -(chest@X),float)
                if np.linalg.norm(bd)<.06: bd=-(q-d1*(d1@q))
                if np.linalg.norm(bd)<.02: bd=chest@Zv
            c0=chest@n(np.array([0,sg*.75,-.66]))
            Rs=between(c0,d1);pr=get('prot'+s,get('prot',0));el_=get('shrug',0)
            clv=rot(chest@Zv,-sg*pr)@rot(chest@X,sg*el_)
            set_['clavicle.'+s]=clv@frac(Rs,.16)@chest;set_['shoulder01.'+s]=clv@frac(Rs,.36)@chest
            B0=basis(el0-sh0,X);G1=basis(d1,bd)@B0.T
            sw=between(set_['shoulder01.'+s]@n(el0-sh0),d1)@set_['shoulder01.'+s]
            set_['upperarm01.'+s]=frac(G1@sw.T,.45)@sw;set_['upperarm02.'+s]=G1
            hx=np.cross(d1,n(bd-d1*(d1@bd)));B2=basis(wr0-el0,X)
            G2=np.stack([d2,np.cross(hx,d2),hx],1)@B2.T
            set_['lowerarm01.'+s]=G2
            p0,h0=P0[s];pn=get('pn'+s);hd=get('hd'+s)
            hd=np.array(hd,float) if hd is not None else d2
            pn=np.array(pn,float) if pn is not None else G2@p0
            Gh=basis(hd,pn)@basis(h0,p0).T
            Gt=basis(d2,pn if abs(n(pn)@d2)<.9 else hd*(1 if n(pn)@d2<0 else -1))@basis(h0,p0).T
            set_['lowerarm02.'+s]=frac(Gt@G2.T,.55)@G2
            set_['wrist.'+s]=Gh
            g=get('grip'+s,get('grip',.25))                        # 0 = natažené prsty, 1 = pěst
            hin=np.cross(h0,p0)
            for f_ in '2345':
                for k,a in(('1',70),('2',95),('3',55)): 
                    q=set_['wrist.'+s] if k=='1' else set_[f'finger{f_}-{int(k)-1}.{s}']
                    set_[f'finger{f_}-{k}.{s}']=q@rot(hin,a*g)
            tq=set_['wrist.'+s]
            for k,a in(('1',15),('2',35),('3',35)): tq=tq@rot(n(np.cross(TL[BI['finger1-1.'+s]]-J('finger1-1.'+s),p0*.6+n(J('finger2-1.'+s)-J('finger5-1.'+s))*0+ (J('finger4-1.'+s)-J('finger1-1.'+s))*6)),a*g);set_[f'finger1-{k}.{s}']=tq
        fk()
    return G,H
_f=np.clip((V0[:,0]-.0)/.06,0,1)*np.clip(1-wArm*3,0,1)*np.exp(-((V0[:,2]-(J('spine02')[2]))/.13)**2)*np.exp(-(V0[:,1]/.17)**4)
BRF=np.stack([_f*.016,V0[:,1]*_f*.04,_f*.004],1)
def skin(G,H,mask=None,br=0):
    # LBS: v' = Σ w (G v + (H - G HD))
    T=H-np.einsum('nij,nj->ni',G,HD)
    A=np.concatenate([G.reshape(-1,9),T],1)
    V1=V0+BRF*br if br else V0;w=WS if mask is None else WS[mask];v=V1 if mask is None else V1[mask]
    M=w@A
    return np.einsum('nij,nj->ni',M[:,:9].reshape(-1,3,3),v)+M[:,9:]
# interpolace parametrů póz
_cache={}
def _fill(p,q):
    """doplní do p řízení paží, které má jen sousední póza q (z vyřešené polohy), aby nic neskočilo"""
    p=dict(p);S=None
    for s in 'LR':
        need=[k for k in('wr','hd','pn') if q.get(k+s) is not None and p.get(k+s) is None and not(k=='wr' and p.get('wc'+s) is not None)]
        if not need: continue
        if S is None: S=solve(p)
        G,H=S;w=BI['wrist.'+s];p0,h0=P0[s]
        if 'wr' in need:
            p['wr'+s]=tuple(H[w]);e=H[BI['lowerarm01.'+s]];a=H[BI['upperarm01.'+s]];d=n(H[w]-a);o=(e-a)-d*((e-a)@d)
            p['ep'+s]=tuple(n(o)) if np.linalg.norm(o)>.01 else q.get('ep'+s)
        if 'hd' in need: p['hd'+s]=tuple(G[w]@h0)
        if 'pn' in need: p['pn'+s]=tuple(G[w]@p0)
    return p
DEFN=dict(t=90,grip=.25)
def lerp(a,b,u):
    k=(id(a),id(b))
    if k not in _cache: _cache[k]=(_fill(a,b),_fill(b,a),a,b)
    a,b=_cache[k][:2]
    r={}
    for k in set(a)|set(b):
        x,y=a.get(k),b.get(k)
        if x is None and isinstance(y,(int,float)) and not isinstance(y,bool): x=DEFN.get(k,DEFN['grip'] if k[:4]=='grip' else 0)
        if y is None and isinstance(x,(int,float)) and not isinstance(x,bool): y=DEFN.get(k,DEFN['grip'] if k[:4]=='grip' else 0)
        if x is None or y is None or isinstance(x,(str,bool)) or k in('pin','ground','aloc') : r[k]=(x if x is not None else y) if k in('pin','ground','aloc') or x is None or y is None else x
        elif isinstance(x,tuple) and isinstance(x[0],(tuple,list)): r[k]=tuple(tuple(np.array(i,float)*(1-u)+np.array(j,float)*u) for i,j in zip(x,y))
        elif isinstance(x,(int,float)) and isinstance(y,(int,float)): r[k]=x*(1-u)+y*u
        elif isinstance(x,(int,float)) or isinstance(y,(int,float)): r[k]=x if u<.5 else y
        elif k[:2] in('ua','fa','th','sh','hd','pn') and len(x)==3:
            x_,y_=n(x),n(y);R=between(x_,y_);r[k]=tuple(frac(R,u)@x_)
        else: r[k]=tuple(np.array(x,float)*(1-u)+np.array(y,float)*u)
    if a.get('pin') and b.get('pin'): r['pin']=(a['pin'][0],tuple(np.array(a['pin'][1],float)*(1-u)+np.array(b['pin'][1],float)*u))
    return r
