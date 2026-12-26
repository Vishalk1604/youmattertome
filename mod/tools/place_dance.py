"""Prints the two commands that put the couple in the middle of the garden's round floor, dancing to the disc in the jukebox next to it."""
import json, os, sys, uuid
HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE); from place_bridge import ints
X,Y,Z=1168.5,65.97,-2124.5       # the middle of the middle block; the floor is packed mud (66) mixed with path (65.94)
IDS=[uuid.uuid5(uuid.NAMESPACE_URL,'ours/dance/'+n) for n in ('me','her')]
def commands():
    out=[]
    for i,(name,skin,extra) in enumerate((('Me, dancing','me - pink henley.png',dict(scale=1.0,hair=2)),('Her, dancing','her - black cardigan.png',dict(scale=.9,hair=1,skirt=True)))):
        s=dict(name='song',partner=str(IDS[1-i]),role=i,x=X,y=Y,z=Z,yaw=0,speed=1,other=(.9,1.0)[i])
        d=dict(name=name,head=skin,top=skin,legs=skin,solo='breathe',**extra,flowers=0,bag=0,things=[],frames=[],play=False,back=False,start=0,scene=s)
        out.append("summon ours:avatar %.4f %.4f %.4f {UUID:[I;%s],Rotation:[%.2ff,0f],avatar:'%s'}"%(X,Y,Z+(-.28,.28)[i],ints(IDS[i]),(0,180)[i],json.dumps(d,separators=(',',':'))))
    return out
if __name__=='__main__': print('\n'.join(commands())); print('\n'.join(map(str,IDS)),file=sys.stderr)
