"""Prints the two commands that put the couple in front of the hut in the garden, looking at it. First: ./pv.sh House > build/house_poses.json (needs C=1 after a change)"""
import json, os, sys, uuid
HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE); from place_bridge import ints
APART,LEAVES=6.6,9.6; X,Y,Z=1170.2,66.0,-2139+LEAVES/16       # the leaves' front is z -2140, the dark stone edge in front of them has its top at 66; they look north; the user wanted them one block back from the leaves
IDS=[uuid.uuid5(uuid.NAMESPACE_URL,'ours/house/'+n) for n in ('me','her')]
def commands():
    p=[json.loads(l) for l in open(HERE+'/../build/house_poses.json') if l.startswith('{')]; out=[]
    for i,(name,skin,x,z,extra) in enumerate((('Me, at the hut','me - pink henley.png',X-APART/16,Z-.6/16,dict(scale=1.0,hair=2,bag=1)),('Her, at the hut','her - black cardigan.png',X+APART/16,Z,dict(scale=.9,hair=1,flowers=1,skirt=True)))):
        d=dict(name=name,head=skin,top=skin,legs=skin,solo='breathe',**extra,things=[],pose=p[i],frames=[],play=False,back=False,start=0)
        out.append("summon ours:avatar %.4f %.4f %.4f {UUID:[I;%s],Rotation:[180.00f,0f],avatar:'%s'}"%(x,Y,z,ints(IDS[i]),json.dumps(d,separators=(',',':'))))
    return out
if __name__=='__main__': print('\n'.join(commands())); print('\n'.join(map(str,IDS)),file=sys.stderr)
