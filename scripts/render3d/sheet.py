import sys,os
from render import *
from PIL import Image,ImageDraw
ids=[i for i in (sys.argv[2].split(',') if len(sys.argv)>2 and sys.argv[2] else X)]
o=build((320,240),6);o.sc.cycles.denoising_quality='FAST'
rows=[]
for id in ids:
    x=X[id]
    try:
        Ps=[k[0] for k in x['k']] if x['k'] else [x['fn'](i/5) for i in range(5)]
        if len(Ps)==4 and x['mode']=='loop' and Ps[0]==Ps[2]: Ps=[Ps[0],Ps[1],Ps[3]]
        sol,VS,off,bad=prepare(o,x,Ps)
        ims=[]
        for i,p in enumerate(Ps): frame(o,x,p,sol[i],VS[i],off,rig.R3D+f'/k{os.getpid()}.jpg');ims.append(Image.open(rig.R3D+f'/k{os.getpid()}.jpg').convert('RGB'))
        rows.append((id,ims));print('OK',id,bad,flush=True)
    except Exception as ex_: import traceback;traceback.print_exc();print('ERR',id,ex_)
cells=[]
for id,ims in rows:
    for i,im in enumerate(ims):
        ImageDraw.Draw(im).text((4,3),f'{id} {i}',fill='white');cells.append(im)
C=6;pages=[cells[i:i+C*5] for i in range(0,len(cells),C*5)]
for k,pg in enumerate(pages):
    W_=Image.new('RGB',(C*320,((len(pg)+C-1)//C)*240))
    for i,im in enumerate(pg): W_.paste(im,((i%C)*320,(i//C)*240))
    W_.save(f'{sys.argv[1]}{k}.jpg',quality=88)
print('PAGES',len(pages))
