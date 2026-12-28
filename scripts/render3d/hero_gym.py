# úvodní obrázek programu Síla pro ženy (HUMAN=f)
from render import *
o=build((1200,760),16)
x=dict(X['back_squat']);x['mus']=['delt'];x['cam']=(-32,4)
p=(x['fn'](0) if x['fn'] else x['k'][0][0])
sol,VS,off,b=prepare(o,x,[p])
import mathutils
o.cam.data.shift_x=-.2;o.cam.data.shift_y=.1
c=o.cam.location;tg=mathutils.Vector((0,0,1.15));o.cam.location=tg+(c-tg)*.78
frame(o,x,p,sol[0],VS[0],off,R3D+'/hero_gym.jpg')
