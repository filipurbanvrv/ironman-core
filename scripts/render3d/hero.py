from render import *
from poses import *
o=build((1200,760),24)
x=dict(X['band_pull_apart']);x['cam']=(-30,4);x['mus']=['delt','lat']
p=E(STAND,ua=(.55,.85,.0),fa=(.80,.55,.0),pn=(.1,0,-1),grip=.95,nt=-6)
sol,VS,off,b=prepare(o,x,[p])
o.cam.data.shift_x=-.17;o.cam.data.shift_y=.12
import mathutils
c=o.cam.location;tg=mathutils.Vector((0,0,1.2));o.cam.location=tg+(c-tg)*.62
frame(o,x,p,sol[0],VS[0],off,'/home/claude/r3d/hero.jpg')
# ikona
o.sc.render.resolution_x=o.sc.render.resolution_y=512;o.cam.data.shift_x=0;o.cam.data.shift_y=0;look(o.cam,(.05,0,1.45));o.cam.data.lens=100
frame(o,x,p,sol[0],VS[0],off,'/home/claude/r3d/icon.jpg')
