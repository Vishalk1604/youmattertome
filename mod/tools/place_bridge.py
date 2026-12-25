"""Prints the two commands that put the couple on the lakeside bridge, leaning on the railing and looking east to the castle."""
import json, math, uuid
X,Y,Z,YAW=1108.5-7.2/16,65.0,-2135.0,-90.0        # the railing's middle is x 1108.5; the deck is at 65; between the posts at z -2135.5 and -2134.5
IDS=[uuid.uuid5(uuid.NAMESPACE_URL,'ours/bridge/'+n) for n in ('me','her')]; SCALE=[1.0,.9]; w=sum(SCALE)/2
def ints(u): return ','.join(str(v-(1<<32) if v>>31 else v) for v in ((u.int>>s)&0xffffffff for s in (96,64,32,0)))
def commands():
    out=[]
    for i,(name,skin,off,turn,extra) in enumerate((('Me','me - pink henley.png',(-8*w,-1.2),.2,dict(hair=2)),('Her','her - black cardigan.png',(7.6*w,-.9),-.04,dict(hair=1,flowers=2,bag=1,skirt=True)))):
        d=dict(name=name,head=skin,top=skin,legs=skin,solo='breathe',scale=SCALE[i],**extra,pose=dict(j={},off=[0,0,0],turn=0,sec=1),frames=[],play=False,back=False,start=0,scene=dict(name='rail',partner=str(IDS[1-i]),role=i,x=X,y=Y,z=Z,yaw=YAW,speed=1,other=SCALE[1-i]))
        a=-math.radians(YAW); x=X+(off[0]*math.cos(a)+off[1]*math.sin(a))/16; z=Z+(-off[0]*math.sin(a)+off[1]*math.cos(a))/16
        out.append("summon ours:avatar %.4f %.4f %.4f {UUID:[I;%s],Rotation:[%.2ff,0f],avatar:'%s'}"%(x,Y,z,ints(IDS[i]),(math.degrees(-(a+turn))+180)%360-180,json.dumps(d,separators=(',',':'))))
    return out
if __name__=='__main__': print('\n'.join(commands()))
