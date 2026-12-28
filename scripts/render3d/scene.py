# Blender scéna: cvičenec, oblečení, osvětlení, pomůcky, render snímků
import bpy, numpy as np, sys, os, math
import rig
from rig import *
F=[list(f) for f in Z['F']];FG=Z['FG']
def lin(h): c=[int(h[i:i+2],16)/255 for i in(1,3,5)];return [x/12.92 if x<=.04045 else((x+.055)/1.055)**2.4 for x in c]+[1]
def region(sel,off=0.):
    fs=[f for f,g in zip(F,FG) if sel(f,g)]
    ids=np.unique([i for f in fs for i in f]);mp={v:i for i,v in enumerate(ids)}
    out=[]
    for f in fs:
        q=[mp[i] for i in f]
        if len(set(q))==3: q=[x for i,x in enumerate(q) if x not in q[:i]]
        out.append(q)
    return ids,out
def mesh(name,ids,fs,mat,sub=1,smooth=8,verts=None):
    m=bpy.data.meshes.new(name);m.from_pydata((V0[ids] if verts is None else verts).tolist(),[],fs);m.update()
    m.polygons.foreach_set('use_smooth',[True]*len(m.polygons))
    a=m.attributes.new('rest','FLOAT_VECTOR','POINT');a.data.foreach_set('vector',(V0[ids] if verts is None else verts).astype(np.float32).ravel())
    m.attributes.new('mus','FLOAT','POINT')
    o=bpy.data.objects.new(name,m);bpy.context.scene.collection.objects.link(o)
    for x in(mat if isinstance(mat,list) else [mat]): m.materials.append(x)
    if sub:
        s=o.modifiers.new('s','SUBSURF');s.levels=s.render_levels=sub
    return o
def mat(name,col,rough=.6,**k):
    m=bpy.data.materials.new(name);m.use_nodes=True;b=m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=lin(col) if isinstance(col,str) else col;b.inputs['Roughness'].default_value=rough
    for a,v in k.items(): b.inputs[a.replace('_',' ')].default_value=v
    return m
def N(m,t,**k):
    x=m.node_tree.nodes.new(t)
    for a,v in k.items(): setattr(x,a,v)
    return x
def musmix(m,colsock_from,glow=.75):
    """zvýraznění svalů: přimíchá oranžovou podle atributu mus"""
    nt=m.node_tree;b=nt.nodes['Principled BSDF']
    at=N(m,'ShaderNodeAttribute',attribute_name='mus');mx=N(m,'ShaderNodeMix',data_type='RGBA')
    ml=N(m,'ShaderNodeMath',operation='MULTIPLY');ml.inputs[1].default_value=glow
    nt.links.new(at.outputs['Fac'],ml.inputs[0]);nt.links.new(ml.outputs[0],mx.inputs['Factor'])
    if colsock_from is None: mx.inputs[6].default_value=b.inputs['Base Color'].default_value
    else: nt.links.new(colsock_from,mx.inputs[6])
    mx.inputs[7].default_value=lin('#ff3d12')
    nt.links.new(mx.outputs[2],b.inputs['Base Color'])
    b.inputs['Emission Color'].default_value=lin('#ff3d12')
    m2=N(m,'ShaderNodeMath',operation='MULTIPLY');m2.inputs[1].default_value=.22;nt.links.new(at.outputs['Fac'],m2.inputs[0]);nt.links.new(m2.outputs[0],b.inputs['Emission Strength'])
SSS=0.
class S: pass
def rest(m):return N(m,'ShaderNodeAttribute',attribute_name='rest').outputs['Vector']
def build(res=(640,480),samples=20):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc=bpy.context.scene;sc.render.engine='CYCLES';sc.cycles.device='CPU';sc.cycles.samples=samples;sc.cycles.use_denoising=True
    sc.cycles.denoiser='OPENIMAGEDENOISE';sc.cycles.max_bounces=4;sc.cycles.diffuse_bounces=2;sc.cycles.glossy_bounces=2;sc.cycles.use_adaptive_sampling=True
    sc.cycles.adaptive_threshold=.06;sc.render.use_persistent_data=True;sc.render.threads_mode='AUTO'
    sc.render.resolution_x,sc.render.resolution_y=res;sc.view_settings.view_transform='AgX';sc.view_settings.look='AgX - Medium High Contrast';sc.view_settings.exposure=.35
    sc.render.image_settings.file_format='JPEG';sc.render.image_settings.quality=95
    # --- kůže ---
    sk=mat('skin','#c98d6c',.48);nt=sk.node_tree;b=nt.nodes['Principled BSDF']
    b.inputs['Subsurface Weight'].default_value=SSS;b.inputs['Subsurface Radius'].default_value=(.012,.005,.003);b.inputs['Subsurface Scale'].default_value=1
    b.inputs['Specular IOR Level'].default_value=.4
    r=rest(sk);n1=N(sk,'ShaderNodeTexNoise');n1.inputs['Scale'].default_value=9;n1.inputs['Detail'].default_value=6;nt.links.new(r,n1.inputs['Vector'])
    cr=N(sk,'ShaderNodeValToRGB');cr.color_ramp.elements[0].position=.3;cr.color_ramp.elements[0].color=lin('#b87557');cr.color_ramp.elements[1].position=.72;cr.color_ramp.elements[1].color=lin('#d9a07c');nt.links.new(n1.outputs['Fac'],cr.inputs['Fac'])
    n2=N(sk,'ShaderNodeTexNoise');n2.inputs['Scale'].default_value=420;n2.inputs['Detail'].default_value=3;nt.links.new(r,n2.inputs['Vector'])
    bp=N(sk,'ShaderNodeBump');bp.inputs['Strength'].default_value=.12;bp.inputs['Distance'].default_value=.002;nt.links.new(n2.outputs['Fac'],bp.inputs['Height']);nt.links.new(bp.outputs['Normal'],b.inputs['Normal'])
    # krátké vlasy, vousy, obočí, rty přes barevný atribut 'paint'
    pa=N(sk,'ShaderNodeAttribute',attribute_name='hair');nh=N(sk,'ShaderNodeTexNoise');nh.inputs['Scale'].default_value=260;nh.inputs['Detail'].default_value=4;nt.links.new(r,nh.inputs['Vector'])
    ma=N(sk,'ShaderNodeMath',operation='MULTIPLY_ADD');nt.links.new(nh.outputs['Fac'],ma.inputs[0]);ma.inputs[1].default_value=.7;ma.inputs[2].default_value=-.35
    ad=N(sk,'ShaderNodeMath',operation='ADD');nt.links.new(pa.outputs['Fac'],ad.inputs[0]);nt.links.new(ma.outputs[0],ad.inputs[1])
    ss=N(sk,'ShaderNodeMapRange',interpolation_type='SMOOTHSTEP');ss.inputs['From Min'].default_value=.3;ss.inputs['From Max'].default_value=.75;nt.links.new(ad.outputs[0],ss.inputs['Value'])
    mh=N(sk,'ShaderNodeMix',data_type='RGBA');nt.links.new(ss.outputs['Result'],mh.inputs['Factor']);nt.links.new(cr.outputs['Color'],mh.inputs[6]);mh.inputs[7].default_value=lin('#2a1a12')
    li=N(sk,'ShaderNodeAttribute',attribute_name='lip');ml=N(sk,'ShaderNodeMix',data_type='RGBA');nt.links.new(li.outputs['Fac'],ml.inputs['Factor']);nt.links.new(mh.outputs[2],ml.inputs[6]);ml.inputs[7].default_value=lin('#a8584a')
    musmix(sk,ml.outputs[2],.62)
    # --- látky ---
    def cloth(nm,c,g):
        m=mat(nm,c,.82,Sheen_Weight=.25);t=m.node_tree;x=N(m,'ShaderNodeTexNoise');x.inputs['Scale'].default_value=900;t.links.new(rest(m),x.inputs['Vector'])
        w=N(m,'ShaderNodeTexNoise');w.inputs['Scale'].default_value=14;w.inputs['Detail'].default_value=2;t.links.new(rest(m),w.inputs['Vector'])
        q=N(m,'ShaderNodeBump');q.inputs['Strength'].default_value=.25;q.inputs['Distance'].default_value=.001;t.links.new(x.outputs['Fac'],q.inputs['Height'])
        q2=N(m,'ShaderNodeBump');q2.inputs['Strength'].default_value=.35;q2.inputs['Distance'].default_value=.012;t.links.new(w.outputs['Fac'],q2.inputs['Height']);t.links.new(q.outputs['Normal'],q2.inputs['Normal'])
        t.links.new(q2.outputs['Normal'],m.node_tree.nodes['Principled BSDF'].inputs['Normal']);musmix(m,None,g);return m
    FEM=rig.SEX=='f'
    shirt=cloth('shirt','#cfd3dc' if FEM else '#b4bfc7',.9);shorts=cloth('shorts','#2d2a45' if FEM else '#20262e',.75 if FEM else .6)
    o=S();o.sc=sc
    zc=V0[:,2];yc=np.abs(V0[:,1])
    o.body_ids,bf=region(lambda f,g:g=='body')
    # bod na ose paže pro délku rukávu
    sh,el=J('upperarm01.L'),J('lowerarm01.L');ax=n(el-sh);alen=np.linalg.norm(el-sh)
    M=V0*[1,0,1]+np.stack([0*yc,yc,0*yc],1);ua=((M-sh)@ax)/alen;rad=np.linalg.norm((M-sh)-((M-sh)@ax)[:,None]*ax,axis=1)
    zcro=J('upperleg01.L')[2];zkn=J('lowerleg01.L')[2];zneck=J('neck01')[2];zw=(J('spine05')[2]*.35+zcro*.65)+.05
    xf=V0[:,0];armv=wArm>.35
    dn=zneck+.012-.05*np.clip((xf-.0)/.09,0,1)*np.clip(1-yc/.1,0,1)-zc
    o.zw=zw
    shoulderish=(rad<.125)&(yc>sh[1]+.0)
    f_sleeve=np.where(shoulderish,(.36 if FEM else .60)-ua,1.);f_sleeve[(wArm>.5)&(ua>.75)]=-1.
    zan=J('foot.L')[2];zhem=zan+.05 if FEM else zcro-(zcro-zkn)*.55
    zmin=V0[np.unique([i for f,g in zip(F,FG) if g=='helper-tights' for i in f])][:,2].min();o.zmin=zmin
    tights=[f for f,g in zip(F,FG) if g=='helper-tights']
    def clip(faces,fields):
        """ořízne plochy hladkou hranou podle polí (>0 = uvnitř); vrchol = kombinace dvou původních"""
        vs={};verts=[]
        def vid(k,w):
            if k not in vs: vs[k]=len(verts);verts.append(w)
            return vs[k]
        out=[]
        for f in faces:
            poly=[((i,),{i:1.}) for i in f]
            for fd in fields:
                val=[sum(fd[i]*w for i,w in q[1].items()) for q in poly];new=[]
                for k in range(len(poly)):
                    A,B=poly[k],poly[(k+1)%len(poly)];va,vb=val[k],val[(k+1)%len(poly)]
                    if va>0: new.append(A)
                    if (va>0)!=(vb>0):
                        P_,Q_=(A,B) if A[0]<B[0] else (B,A);vp,vq=(va,vb) if A[0]<B[0] else (vb,va)
                        t=vp/(vp-vq);t=min(max(t,.02),.98)
                        w={i:x*(1-t) for i,x in P_[1].items()}
                        for i,x in Q_[1].items(): w[i]=w.get(i,0)+x*t
                        new.append((P_[0]+Q_[0]+(id(fd),),w))
                poly=new
                if len(poly)<3: break
            if len(poly)>=3:
                ids=[vid(q[0],q[1]) for q in poly];u=[x for i,x in enumerate(ids) if x not in ids[:i]]
                if len(u)>=3: out.append(u)
        import scipy.sparse as sp
        r,c,d=[],[],[]
        for i,w in enumerate(verts):
            for j_,x in w.items(): r.append(i);c.append(j_);d.append(x)
        return sp.csr_matrix((d,(r,c)),(len(verts),len(V0))),out
    o.parts=[]
    # plochy kůže schované pod oblečením se vynechají (jinak při ohybu prosvítají látkou)
    g_=o.body_ids;under=((dn>.03)&(zc-zw+.06>.035)&(f_sleeve>.14))|((zw-zc>-.03)&(zc-zhem>.05)&(wArm<.3))
    bf=[f for f in bf if not under[g_[f]].all()]
    o.body=mesh('body',o.body_ids,bf,sk)
    import scipy.sparse as sp
    def sel(ids): return sp.csr_matrix((np.ones(len(ids)),(np.arange(len(ids)),ids)),(len(ids),len(V0)))
    o.parts.append((o.body,sel(o.body_ids),0))
    def garment(nm,faces,fields,m,off,thick):
        MM,fs=clip(faces,fields);ob=mesh(nm,None,fs,m,verts=MM@V0);o.parts.append((ob,MM,off))
        sd=ob.modifiers.new('t','SOLIDIFY');sd.thickness=thick;sd.offset=1;ob.modifiers.move(len(ob.modifiers)-1,0);return ob
    noarm=[f for f in tights if wArm[f].mean()<.3]
    garment('shirt',tights,[dn,zc-zw+.06,f_sleeve],shirt,.005,.0035)
    garment('shorts',noarm,[zw-zc,zc-zhem],shorts,.0035 if FEM else .009,.0025 if FEM else .004)
    low=[f for f in noarm if zc[f].mean()<zkn]
    garment('sock',low,[zc-zan-.0,zan+.075-zc],mat('sock','#e9ecee',.9),.0025,.002)
    sm=mat('shoe','#e8edf0',.5);t=sm.node_tree;sx=N(sm,'ShaderNodeSeparateXYZ');t.links.new(rest(sm),sx.inputs[0])
    rp=N(sm,'ShaderNodeValToRGB');rp.color_ramp.interpolation='CONSTANT';mr=N(sm,'ShaderNodeMapRange');mr.inputs['From Min'].default_value=zmin;mr.inputs['From Max'].default_value=zmin+.1;t.links.new(sx.outputs['Z'],mr.inputs['Value']);t.links.new(mr.outputs['Result'],rp.inputs['Fac'])
    e=rp.color_ramp.elements;e[0].color=lin('#f4f6f7');e[1].position=.17;e[1].color=lin('#ff5a3c');q=e.new(.24);q.color=lin('#33414d');t.links.new(rp.outputs['Color'],sm.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
    garment('shoe',low,[zan+.018+.02*np.clip((-xf+J('foot.L')[0])/.05,-1,1)-zc],sm,.008,.005)
    # oči
    ey=mat('eye','#f2efe9',.12);t=ey.node_tree;o.eyes=[]
    for s in 'LR':
        g='helper-l-eye' if s=='L' else 'helper-r-eye';ids,fs=region(lambda f,gg:gg==g);c=V0[ids].mean(0)
        m=ey.copy();t=m.node_tree;vm=N(m,'ShaderNodeVectorMath',operation='SUBTRACT');vm.inputs[1].default_value=c;t.links.new(rest(m),vm.inputs[0]);nn=N(m,'ShaderNodeVectorMath',operation='NORMALIZE');t.links.new(vm.outputs[0],nn.inputs[0]);sp_=N(m,'ShaderNodeSeparateXYZ');t.links.new(nn.outputs[0],sp_.inputs[0])
        rp=N(m,'ShaderNodeValToRGB');e=rp.color_ramp.elements;e[0].position=0;e[0].color=lin('#efe9e2');e[1].position=.86;e[1].color=lin('#efe9e2')
        for q,cc in((.88,'#2b1a10'),(.9,'#5d3a22'),(.965,'#4a2c18'),(.972,'#050505')): x=e.new(q);x.color=lin(cc)
        t.links.new(sp_.outputs['X'],rp.inputs['Fac']);t.links.new(rp.outputs['Color'],t.nodes['Principled BSDF'].inputs['Base Color'])
        ob=mesh('eye'+s,ids,fs,m);o.parts.append((ob,sel(ids),0))
    # vlasy/obočí/rty jako vrcholové atributy
    P=V0[o.body_ids];hz=P[:,2]-J('head')[2];top=P[:,2].max();hx=P[:,0]-J('head')[0];ay=np.abs(P[:,1])
    o.headtop=top;hf=P[:,0].max()
    eyc=V0[region(lambda f,g:g=='helper-l-eye')[0]].mean(0);o.eyc=eyc
    lineh=eyc[2]+.060-np.clip((eyc[0]-.012-P[:,0])/.05,0,1)*.055-np.clip((eyc[0]-.075-P[:,0])/.04,0,1)*.062
    hair=np.clip((P[:,2]-lineh)/.012+.35,0,1)*(P[:,2]>J('neck03')[2]-.0)
    ear=(ay>.071)&(P[:,2]<eyc[2]+.03)&(P[:,2]>eyc[2]-.055)&(P[:,0]<eyc[0]-.045);hair[ear]=0
    brow=np.exp(-(((P[:,2]-(eyc[2]+.021-np.abs(ay-eyc[1]-.002)*.12))/.0048)**2)-(np.clip(np.abs(ay-eyc[1])-.015,0,1)/.006)**2)*(P[:,0]>eyc[0]-.012)
    if FEM:                                                        # sčesané vlasy: plocha nad pokožkou, drdol kreslí render.py
        dx=P[:,0]-eyc[0];line=np.interp(dx,[-.24,-.165,-.13,-.105,-.082,-.062,-.04,-.015,.03],[-.085,-.085,-.06,-.022,.012,.022,.040,.060,.066])
        fld=P[:,2]-eyc[2]-line;dear=np.sqrt(((dx+.098)/.030)**2+((P[:,2]-eyc[2]+.012)/.036)**2)-1
        fld=np.where(ay>.055,np.minimum(fld,dear*.03),fld);fld[P[:,2]<J('neck03')[2]]=-1
        full=np.full(len(V0),-1.);full[o.body_ids]=fld;hair=np.clip(fld/.006+.6,0,1)
        hm=mat('hairm','#3b2216',.55);t=hm.node_tree;w=N(hm,'ShaderNodeTexWave');w.inputs['Scale'].default_value=55;w.inputs['Distortion'].default_value=3;w.bands_direction='Y';t.links.new(rest(hm),w.inputs['Vector'])
        q=N(hm,'ShaderNodeBump');q.inputs['Strength'].default_value=.5;q.inputs['Distance'].default_value=.003;t.links.new(w.outputs['Fac'],q.inputs['Height']);t.links.new(q.outputs['Normal'],t.nodes['Principled BSDF'].inputs['Normal'])
        o.hairm=hm;garment('hair',[f for f,g in zip(F,FG) if g=='body'],[full],hm,.006,.004);brow=np.exp(-(((P[:,2]-(eyc[2]+.023-np.abs(ay-eyc[1]-.002)*.10))/.0030)**2)-(np.clip(np.abs(ay-eyc[1])-.013,0,1)/.006)**2)*(P[:,0]>eyc[0]-.012)*.9
    hair=np.maximum(hair,brow*.85)
    stub=np.exp(-((np.clip(P[:,2]-(eyc[2]-.052),0,1)/.012)**2))*np.clip((P[:,0]-(eyc[0]-.065))/.02,0,1)*(P[:,2]>eyc[2]-.125)*(0 if FEM else .22)
    hair=np.maximum(hair,stub)
    a=o.body.data.attributes.new('hair','FLOAT','POINT');a.data.foreach_set('value',hair.astype(np.float32))
    lz=eyc[2]-.069;lip=np.exp(-((P[:,2]-lz)/.0085)**2-(ay/.021)**4)*(P[:,0]>eyc[0]-.0)*(.95 if FEM else .65)
    a=o.body.data.attributes.new('lip','FLOAT','POINT');a.data.foreach_set('value',lip.astype(np.float32))
    # --- prostředí ---
    BG='#3b3658' if FEM else '#1d5268'
    fl=mat('floor','#57517a' if FEM else '#2b6b84',.6);t=fl.node_tree;b=t.nodes['Principled BSDF']
    geo=N(fl,'ShaderNodeNewGeometry');ln=N(fl,'ShaderNodeVectorMath',operation='LENGTH');t.links.new(geo.outputs['Position'],ln.inputs[0])
    mr=N(fl,'ShaderNodeMapRange',interpolation_type='SMOOTHSTEP');mr.inputs['From Min'].default_value=1.3;mr.inputs['From Max'].default_value=4.2;t.links.new(ln.outputs['Value'],mr.inputs['Value'])
    em=N(fl,'ShaderNodeEmission');em.inputs[0].default_value=lin(BG);ms=N(fl,'ShaderNodeMixShader');t.links.new(mr.outputs['Result'],ms.inputs[0]);t.links.new(b.outputs[0],ms.inputs[1]);t.links.new(em.outputs[0],ms.inputs[2]);t.links.new(ms.outputs[0],t.nodes['Material Output'].inputs[0])
    bpy.ops.mesh.primitive_plane_add(size=80);bpy.context.object.data.materials.append(fl);o.floor=bpy.context.object
    o.wmat=mat('wall','#2a5468',.9)
    w=bpy.data.worlds.new('w');sc.world=w;w.use_nodes=True;t=w.node_tree;bgn=t.nodes['Background'];bgn.inputs[0].default_value=lin('#b0a8d4' if FEM else '#8fb9cc');bgn.inputs[1].default_value=.55
    b2=t.nodes.new('ShaderNodeBackground');b2.inputs[0].default_value=lin(BG);lp=t.nodes.new('ShaderNodeLightPath');mx=t.nodes.new('ShaderNodeMixShader')
    t.links.new(lp.outputs['Is Camera Ray'],mx.inputs[0]);t.links.new(bgn.outputs[0],mx.inputs[1]);t.links.new(b2.outputs[0],mx.inputs[2]);t.links.new(mx.outputs[0],t.nodes['World Output'].inputs[0])
    o.lights=[]
    for nm,loc,sz,en,c in(('key',(2.2,-3.0,3.4),1.6,210,'#fff1e0'),('fill',(-3,-2.5,1.8),2.5,55,'#bfe3ff'),('rim',(-1.2,3,2.8),1.6,190,'#dff3ff')):
        l=bpy.data.lights.new(nm,'AREA');l.size=sz;l.energy=en;l.color=lin(c)[:3];ob=bpy.data.objects.new(nm,l);sc.collection.objects.link(ob);ob.location=loc;o.lights.append((ob,np.array(loc)))
    cam=bpy.data.cameras.new('c');cam.lens=50;o.cam=bpy.data.objects.new('c',cam);sc.collection.objects.link(o.cam);sc.camera=o.cam
    o.mats=dict(frame=mat('frame','#c9ccd6',.35,Metallic=.25),pad=mat('pad','#3a3560',.55),plate=mat('plate','#24222f',.5),pin=mat('pin','#ffc145',.4),glass=mat('glass','#10131c',.2),band=mat('band','#ffb31f',.5),iron=mat('iron','#2b3136',.35,Metallic=.6),chrome=mat('chrome','#b9c2c8',.25,Metallic=1.),ball=mat('ball','#d8452e',.45),mat=mat('mat','#2f7f93',.95),towel=mat('towel','#efe8da',1),wood=mat('wood','#a9835c',.6),wall=o.wmat,weight=mat('weight','#ff7a1a',.6))
    o.props=[]
    return o
def setverts(o,Vp):
    for ob,ids,off in o.parts:
        v=ids@Vp
        if off:
            ob.data.vertices.foreach_set('co',v.astype(np.float32).ravel());ob.data.update()
            nr=np.empty(len(v)*3,np.float32);ob.data.vertex_normals.foreach_get('vector',nr) if hasattr(ob.data,'vertex_normals') else ob.data.vertices.foreach_get('normal',nr)
            v=v+nr.reshape(-1,3)*off
        ob.data.vertices.foreach_set('co',v.astype(np.float32).ravel());ob.data.update()
def look(ob,tgt):
    d=np.array(tgt)-np.array(ob.location)
    from mathutils import Vector
    ob.rotation_euler=Vector(d).to_track_quat('-Z','Y').to_euler()

def muscles(names):
    zz=V0[:,2]-rig_zmin;x=V0[:,0];y=np.abs(V0[:,1]);t=np.clip(1-wArm*2.2,0,1)
    st=lambda v,a,w=.018:1/(1+np.exp(-(v-a)/w*2.2));bx=lambda v,a,b,w=.018:st(v,a,w)*st(-v,-b,w)
    sh,el=J('upperarm01.L'),J('lowerarm01.L');ax=n(el-sh);L=np.linalg.norm(el-sh);M=np.stack([x,y,V0[:,2]],1)-sh;u=(M@ax)/L;arm=np.clip(wArm*2+ (u>-.25)*(y>sh[1]-.03)*(np.abs(M[:,2])<.12)*1.,0,1)
    off=M-(M@ax)[:,None]*ax;fr=off[:,0];up=off@n(np.array([0,.66,.75]))
    R=dict(abs=t*st(x,.055)*bx(y,-1,.085)*bx(zz,.95,1.26),obl=t*st(y,.085)*bx(zz,.99,1.2)*st(x,-.05),chest=t*st(x,.045)*bx(zz,1.27,1.44)*bx(y,.015,.2),
     lat=t*st(-x,.0,.03)*st(y,.06)*bx(zz,1.08,1.35),upback=t*st(-x,.02)*bx(y,-1,.13)*bx(zz,1.24,1.5),back=t*st(-x,-.0)*bx(y,-1,.075)*bx(zz,.94,1.3),
     glute=st(-x,.02)*bx(zz,.80,1.01)*st(y,.02),hipflex=st(x,.04)*bx(zz,.80,.98)*bx(y,.04,.2),quad=st(x,.05)*bx(zz,.55,.85)*(y<.4)*t,ham=st(-x,.0)*bx(zz,.57,.82)*t,calf=st(-x,.01)*bx(zz,.25,.46)*t,
     delt=arm*bx(u,-.35,.48,.1)*st(up+.02,.0,.02),fdelt=arm*bx(u,-.35,.48,.1)*st(fr,.005),rdelt=arm*bx(u,-.4,.48,.1)*st(-fr,.005),
     tri=arm*bx(u,.25,.92,.06)*st(-fr,.0,.012),bi=arm*bx(u,.3,.9,.06)*st(fr,.008,.012),rot=t*st(-x,.03)*bx(y,.07,.19)*bx(zz,1.27,1.44),
     serr=t*st(y,.12)*bx(x,-.03,.08)*bx(zz,1.13,1.33))
    return np.clip(np.max([R[k] for k in names],0),0,1) if names else np.zeros(len(V0))
from human_z import rig_zmin
