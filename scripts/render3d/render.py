import sys,time,os
from scene import *
from poses import X,E
if os.environ.get('HUMAN')=='f':
    from gym_poses import X
from mathutils import Vector
FPS=15
ease=lambda u:u*u*(3-2*u)
def timeline(x,fps=FPS):
    """vrací (seznam unikátních póz, pořadí snímků ve videu)"""
    if x['fn']:
        k=int(round(x['sec']*fps));return [x['fn'](i/k) for i in range(k)],list(range(k))
    K=x['k'];P=[K[0][0]];seq=[];n_=len(K)
    def seg(a,b,d):
        f=max(2,int(round(d*fps)));r=[];st=2 if a.get('br')!=b.get('br') else 1
        for i in range(1,f):
            if (i-1)%st==0: P.append(rig.lerp(a,b,ease(min(1,(i+(st-1)/2)/f))))
            r.append(len(P)-1)
        return r
    kid=[0];segs=[]
    for i in range(1,n_):
        segs.append(seg(K[i-1][0],K[i][0],K[i-1][1]));P.append(K[i][0]);kid.append(len(P)-1)
    H=lambda i:[kid[i]]*max(1,int(round(K[i][2]*fps)))
    for i in range(n_):
        seq+=H(i)
        if i<n_-1: seq+=segs[i]
    if x['mode']=='pp':
        for i in range(n_-2,-1,-1):
            seq+=segs[i][::-1]
            if i>0: seq+=H(i)
    else: seq+=seg(K[-1][0],K[0][0],K[-1][1])
    return P,seq
def palm(H,s): 
    g=H[BI['finger3-1.'+s]];w=H[BI['wrist.'+s]];return w*.25+g*.75
def palmpt(G,H,s): return palm(H,s)+G[BI['wrist.'+s]]@P0[s][0]*.032
def clear(o):
    for ob in o.props:
        d=ob.data;bpy.data.objects.remove(ob,do_unlink=True)
        (bpy.data.curves if isinstance(d,bpy.types.Curve) else bpy.data.meshes).remove(d)
    o.props=[]
def tube(o,pts,r,mat,c=None):
    cu=bpy.data.curves.new('t','CURVE');cu.dimensions='3D';cu.bevel_depth=r;cu.bevel_resolution=12 if r>.08 else 4;cu.use_fill_caps=True
    sp_=cu.splines.new('POLY');sp_.points.add(len(pts)-1)
    for q,p in zip(sp_.points,pts): q.co=(*p,1)
    ob=bpy.data.objects.new('t',cu);cu.materials.append(mat);o.sc.collection.objects.link(ob);o.props.append(ob);return ob
def box(o,c,sz,mat,bev=0):
    v=[(c[0]+a*sz[0]/2,c[1]+b*sz[1]/2,c[2]+d*sz[2]/2) for a in(-1,1) for b in(-1,1) for d in(-1,1)]
    f=[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)]
    m=bpy.data.meshes.new('b');m.from_pydata(v,[],f);m.materials.append(mat);ob=bpy.data.objects.new('b',m);o.sc.collection.objects.link(ob);o.props.append(ob)
    if bev: q=ob.modifiers.new('b','BEVEL');q.width=bev;q.segments=3
    return ob
def ball(o,c,r,mat):
    import bmesh
    m=bpy.data.meshes.new('s');bm=bmesh.new();bmesh.ops.create_uvsphere(bm,u_segments=40,v_segments=24,radius=r);bm.to_mesh(m);bm.free()
    m.polygons.foreach_set('use_smooth',[True]*len(m.polygons));m.materials.append(mat);ob=bpy.data.objects.new('s',m);ob.location=c;o.sc.collection.objects.link(ob);o.props.append(ob)
def dumb(o,c,ax):
    ax=n(ax);tube(o,[c-ax*.07,c+ax*.07],.012,o.mats['chrome'])
    for s in(-1,1): tube(o,[c+ax*s*.05,c+ax*s*.095],.03,o.mats['iron'])
def props(o,x,p,G,H,off):
    clear(o);M=o.mats
    if SEX=='f':
        h=BI['head'];k=V0[:,2][o.body_ids].max();ball(o,H[h]+G[h]@(np.array([-.088,0,k-.070])-HD[h]),.042,o.hairm)
    if x.get('gym'): x['gym'](Kit(o,p,G,H,off))
    pts=lambda e:(palmpt(G,H,e[4]) if str(e).startswith('hand') else H[BI['foot.'+e[4]]]*np.array([1,1,0])+[.07,0,.012]) if isinstance(e,str) else np.array(e,float)+off
    for b in x.get('band',[]):
        if b=='hands':
            a,c=pts('handL'),pts('handR');tube(o,[a,c],.007,M['band'])
        else:
            a,c=pts(b[0]),pts(b[1]);tube(o,[a,a*.98+c*.02,c],.007,M['band'])
            if not isinstance(b[1],str) and abs(b[1][1])<1.5+9: box(o,c,(.05,.05,.05),M['iron'],.008)
    for d in x.get('db',[]):
        ss='LR' if d=='mid' else d
        ax=lambda s:H[BI['finger2-1.'+s]]-H[BI['finger5-1.'+s]]
        if d=='mid': dumb(o,(palmpt(G,H,'L')+palmpt(G,H,'R'))/2,np.array([0,0,1.])+0*ax('L'))
        else: dumb(o,palmpt(G,H,d),ax(d))
    if x.get('ball'): ball(o,np.array([p['ballx'],0,x['ball']])+off,x['ball'],M['ball'])
    if x.get('towel'): t=(H[BI['foot.L']]+H[BI['foot.R']])/2;box(o,(t[0]+.03,t[1],.006),(.22,.42,.012),M['towel'],.005)
    if x.get('bar'): bx,bz=x['bar'];tube(o,[np.array([bx,-.75,bz])+off,np.array([bx,.75,bz])+off],.016,M['chrome'])
    if x.get('bar') and x['bar'][1]<1.5:
        for s in(-1,1): box(o,np.array([x['bar'][0],s*.75,x['bar'][1]/2])+off,(.05,.05,x['bar'][1]+.04),M['iron'],.01)
    if x.get('wall'): ax_,w=x['wall'];box(o,np.array([w+(.05 if w>0 else -.05),(.45 if w>0 else 0),.6 if w>0 else 1.1])+off,(.1,1.3 if w>0 else 2.2,1.2 if w>0 else 2.2),M['wall'],.01)
    if x.get('door'):
        d=x['door']
        for s in(-1,1): box(o,np.array([d+.0,s*.45,1.05])+off,(.12,.10,2.1),M['wood'],.012)
        box(o,np.array([d,0,2.14])+off,(.12,1.0,.1),M['wood'],.012)
    if x.get('post'): q=x['post'];box(o,np.array([q[0]+.06,q[1],1.05])+off,(.12,.12,2.1),M['wood'],.012)
class Kit:
    """stavebnice strojů: souřadnice jsou v prostoru pózy, posun off se přičte sám"""
    def __init__(s,o,p,G,H,off): s.o,s.p,s.G,s.H,s.off,s.M=o,p,G,H-off,off,o.mats
    def j(s,b): return s.H[BI[b]]                                 # poloha kosti
    def hand(s,q): return palmpt(s.G,s.H,q)
    def tube(s,pts,r=.025,mat='frame'): return tube(s.o,[np.array(q,float)+s.off for q in pts],r,s.M[mat])
    def box(s,c,sz,mat='frame',d=None,up=None,bev=.012):           # d = směr osy x kvádru, up = směr osy z
        ob=box(s.o,(0,0,0),sz,s.M[mat],bev);ob.location=(np.array(c,float)+s.off).tolist()
        if d is not None:
            from mathutils import Matrix
            a=n(np.array(d,float));u=np.array(up if up is not None else (0,0,1),float);u=n(u-a*(a@u));ob.rotation_euler=Matrix(np.stack([a,np.cross(u,a),u],1).tolist()).to_euler()
        return ob
    def disc(s,c,ax,r,w,mat='iron'): a=n(np.array(ax,float));c=np.array(c,float);return s.tube([c-a*w/2,c+a*w/2],r,mat)
    def cable(s,*pts): s.tube(pts,.0045,'chrome')
    def pulley(s,c,ax=(0,1,0)): s.disc(c,ax,.045,.03,'iron')
    def post(s,x,y,h=2.1,w=.07): s.box((x,y,h/2),(w,w,h));s.box((x,y,.015),(w+.12,w+.12,.03),'iron')
    def tower(s,x,y,lift=0,h=1.9,yaw=0):                           # věž se závažím; lift = zdvih zvednutých cihel
        c,q=np.cos(yaw),np.sin(yaw);R=lambda a,b:(x+a*c-b*q,y+a*q+b*c)
        d=(c,q,0)
        for b in(-.17,.17): s.box((*R(0,b),h/2),(.07,.05,h),'frame',d)
        s.box((*R(0,0),h),(.09,.40,.07),'frame',d);s.box((*R(0,0),.05),(.34,.40,.08),'frame',d)
        for b in(-.09,.09): s.tube([(*R(0,b),.08),(*R(0,b),h)],.010,'chrome')
        for i in range(12):
            z=.13+i*.052+(lift if i>=7 else 0);s.box((*R(0,0),z),(.13,.27,.045),'iron',d,bev=.005)
        s.box((*R(.075,0),.13+7*.052+lift),(.03,.03,.014),'pin',d,bev=.004)
        s.cable((*R(0,0),.13+11*.052+lift),(*R(0,0),h-.03))
    def bar(s,c,L=1.7,plates=((.62,.17),),ax=(0,1,0),r=.014):        # osa s kotouči
        a=n(np.array(ax,float));c=np.array(c,float);s.tube([c-a*L/2,c+a*L/2],r,'chrome')
        for d,rr in plates:
            for g in(-1,1): s.disc(c+a*g*d,a,rr,.035,'plate');s.disc(c+a*g*(d+.03),a,.04,.03,'chrome')
    def bench(s,c,L=1.15,h=.43,yaw=0,back=None):                     # rovná lavička, back = (úhel, délka) opěrky
        d=(np.cos(yaw),np.sin(yaw),0);x,y=c;s.box((x,y,h-.035),(L,.28,.07),'pad',d,bev=.02)
        s.box((x,y,h-.09),(L*.9,.07,.05),'frame',d)
        for g in(-1,1): q=(x+d[0]*g*L*.38,y+d[1]*g*L*.38);s.box((*q,h/2-.05),(.06,.06,h-.1),'frame',d);s.box((*q,.02),(.07,.46,.04),'frame',d)
    def kb(s,c,r=.10):
        c=np.array(c,float);ball(s.o,c+s.off-np.array([0,0,r+.055]),r,s.M['iron']);t=np.linspace(-.35*pi,1.35*pi,14)
        s.tube([c+np.array([0,.055*np.cos(a),.045*np.sin(a)-.045]) for a in t],.014,'iron')
pi=np.pi
def prepare(o,x,Ps):
    sol=[solve(p) for p in Ps];VS=[skin(G,H,None,p.get('br',0)) for p,(G,H) in zip(Ps,sol)]
    bid=o.body_ids;lo=np.min([v[bid].min(0) for v in VS],0);hi=np.max([v[bid].max(0) for v in VS],0)
    off=-np.array([(lo[0]+hi[0])/2,(lo[1]+hi[1])/2,0.])
    az,el=[rd_ for rd_ in np.radians(x['cam'])]
    fw=-np.array([np.cos(az)*np.cos(el),np.sin(az)*np.cos(el),np.sin(el)]);rt=n(np.cross(fw,Zv));up=np.cross(rt,fw)
    A=np.concatenate([v[bid][::7] for v in VS])+off
    if x.get('fit'): A=np.concatenate([A,np.array(x['fit'],float)+off])      # body stroje, které mají být v záběru
    if x.get('ball'): A=np.concatenate([A]+[np.array([[p['ballx']+a,0,b]])+off for p in Ps for a in(-.29,.29) for b in(0,.58)])
    c=(A.min(0)+A.max(0))/2;asp=o.sc.render.resolution_x/o.sc.render.resolution_y;th=18/50*.90;tv=th/asp
    for _ in range(4):
        q=A-c;a,b,d=q@rt,q@up,q@fw
        D=max((np.abs(a)/th-d).max(),(np.abs(b)/tv-d).max());D=max(D,2.6)
        sx,sy=a/(d+D),b/(d+D);c=c+rt*(sx.max()+sx.min())/2*D+up*(sy.max()+sy.min())/2*D
    o.cam.location=(c-fw*D).tolist();o.cam.data.lens=50;look(o.cam,c)
    for l,L in o.lights:                                          # světla se otáčejí s kamerou
        a=az+np.pi/2;R=np.array([[np.cos(a),-np.sin(a),0],[np.sin(a),np.cos(a),0],[0,0,1]]);l.location=(R@(L*[-1,1,1])).tolist();look(l,(0,0,min(.9,c[2])))
    mu=muscles(x['mus'])
    for ob,MM,_ in o.parts:
        if 'mus' in ob.data.attributes: ob.data.attributes['mus'].data.foreach_set('value',(MM@mu).astype(np.float32))
    # podložka
    if getattr(o,'matob',None): bpy.data.objects.remove(o.matob,do_unlink=True);o.matob=None
    floorish=(hi[2]<1.25) or x['k'] and x['k'][0][0].get('ground')=='torso'
    if x.get('gym') and not x.get('mat'): floorish=False
    if floorish and not x.get('towel') and not x.get('bar'):
        s=(max(hi[0]-lo[0]+.25,1.7),max(.75,min(hi[1]-lo[1]+.1,1.0)) if hi[1]-lo[1]<1.3 else .75,.014)
        cc=np.array([0,-(lo[1]+hi[1])/2*0,-.007]);k=len(o.props);o.matob=box(o,cc,s,o.mats['mat'],.006);o.props.pop();o.floor.location.z=-.0145
    else: o.floor.location.z=-.0
    # kontrola dosahu rukou
    bad=[]
    for p,(G,H) in zip(Ps,sol):
        for s in 'LR':
            if p.get('wr'+s): 
                e=np.linalg.norm(H[BI['wrist.'+s]]-np.array(p['wr'+s]));
                if e>.02: bad.append(round(float(e),3))
    return sol,[v+off for v in VS],off,(max(bad) if bad else 0)
def frame(o,x,p,sol,V,off,path):
    G,H=sol;setverts(o,V);props(o,x,p,G,H+off,off);o.sc.render.filepath=path;bpy.ops.render.render(write_still=True)

if __name__=='__main__':
    import json,subprocess,shutil
    part,tot=int(sys.argv[1]),int(sys.argv[2]);ids=sys.argv[3].split(',') if len(sys.argv)>3 else list(X)
    o=build((560,420),6);o.sc.cycles.denoising_quality='FAST';o.sc.render.threads_mode='FIXED';o.sc.render.threads=1 if tot>1 else 2
    OUT=rig.R3D+'/out'+('_f' if SEX=='f' else '');os.makedirs(OUT,exist_ok=True)
    for i,id in enumerate(ids):
        if i%tot!=part or os.path.exists(f'{OUT}/{id}.mp4'): continue
        t=time.time();x=X[id];Ps,seq=timeline(x);D=f'{rig.R3D}/fr/{SEX}/{id}';os.makedirs(D,exist_ok=True)
        sol,VS,off,bad=prepare(o,x,Ps)
        for k,p in enumerate(Ps):
            f=f'{D}/{k:03d}.jpg'
            if not os.path.exists(f): frame(o,x,p,sol[k],VS[k],off,f+'.tmp.jpg');os.replace(f+'.tmp.jpg',f)
        Q=f'{D}/q';shutil.rmtree(Q,ignore_errors=True);os.makedirs(Q)
        for k,s in enumerate(seq): os.symlink(f'{D}/{s:03d}.jpg',f'{Q}/{k:04d}.jpg')
        subprocess.run(['ffmpeg','-v','error','-y','-framerate',str(FPS),'-i',f'{Q}/%04d.jpg','-c:v','libx264','-preset','veryslow','-crf','24','-pix_fmt','yuv420p','-movflags','+faststart','-an',f'{OUT}/{id}.tmp.mp4'],check=True);os.replace(f'{OUT}/{id}.tmp.mp4',f'{OUT}/{id}.mp4')
        kf=seq[len(seq)//2] if x['mode']=='pp' else len(Ps)//3
        shutil.copy(f'{D}/{min(kf,len(Ps)-1):03d}.jpg',f'{OUT}/{id}.jpg')
        print('DONE',id,len(Ps),len(seq),round(time.time()-t),bad,flush=True)
