"""Prints the command that seats her on the bench by the water, drawing. First: ./pv.sh Still pose "Sitting and drawing" .9 8 > build/bench_pose.json"""
import json, os, sys, uuid
HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE); from place_bridge import ints
X,Y,Z,YAW=1140-2.6/16,63.0,-2060+9.28/16,-90.0       # the two stairs are x 1139..1140, z -2060..-2058, open to the east; she sits on the northern one, near the front edge
ID=uuid.uuid5(uuid.NAMESPACE_URL,'ours/bench/her'); SKIN='her - black cardigan.png'
def command():
    pose=json.load(open(HERE+'/../build/bench_pose.json')); things=json.load(open(HERE+'/bench_things.json'))
    d=dict(name='Her, drawing',head=SKIN,top=SKIN,legs=SKIN,solo='draw',scale=.9,hair=1,skirt=True,things=things,pose=pose,frames=[],play=False,back=False,start=0)
    return "summon ours:avatar %.4f %.4f %.4f {UUID:[I;%s],Rotation:[%.2ff,0f],avatar:'%s'}"%(X,Y,Z,ints(ID),YAW,json.dumps(d,separators=(',',':')))
if __name__=='__main__': print(command())
