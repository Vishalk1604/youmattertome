"""Makes the small objects (model .json + picture .png) that can lie beside an avatar or be held. One unit is one pixel, 16 to a block; y is up, +z is the front."""
import json, math, os, random
from PIL import Image
OUT=os.path.dirname(os.path.abspath(__file__))+'/../res/assets/ours/things/'; R=random.Random(5)
def sh(c,k): return tuple(max(0,min(255,int(round(v*k)))) for v in c)
class Pic:
    def __init__(s,w,h): s.im=Image.new('RGBA',(w,h),(0,0,0,0)); s.w,s.h=w,h; s.x=s.y=s.row=0
    def area(s,w,h,fn):
        if s.x+w>s.w: s.x=0; s.y+=s.row; s.row=0
        a=[s.x,s.y,w,h]; assert s.y+h<=s.h; s.x+=w; s.row=max(s.row,h)
        for y in range(h):
            for x in range(w):
                c=fn(x,y)
                if c: s.im.putpixel((a[0]+x,a[1]+y),tuple(c)+(255,))
        return a
def box(a,b,faces,rot=None,pivot=None):
    d=dict(**{'from':a,'to':b},faces=faces)
    if rot: d['rot']=rot; d['pivot']=pivot
    return d
def bar(a,b,w,t,tex,z=0):      # a strip in the x-y plane
    dx,dy=b[0]-a[0],b[1]-a[1]; n=math.hypot(dx,dy); cx,cy=(a[0]+b[0])/2,(a[1]+b[1])/2; ang=math.degrees(math.atan2(dy,dx))-90; r=lambda v: round(v,3)
    return box([r(cx-t/2),r(cy-n/2-t*.35),r(z-w/2)],[r(cx+t/2),r(cy+n/2+t*.35),r(z+w/2)],{'all':tex},[0,0,r(ang)],[r(cx),r(cy),z])
def save(name,pic,parts,at,off,rot,size=1): pic.im.save(OUT+name+'.png'); json.dump(dict(picture=[pic.w,pic.h],at=at,off=off,rot=rot,size=size,parts=parts),open(OUT+name+'.json','w'),separators=(',',':'))
noise=lambda c,k=.05: (lambda x,y: sh(c,1+(R.random()-.5)*2*k))

def notebook():
    p=Pic(64,64); paper=(244,238,222); ink=(92,88,96); cover=(226,206,122)
    flower={(9+round(4.2*math.cos(a)),8+round(3.6*math.sin(a))) for a in [i*math.pi/8 for i in range(16)]}|{(9,8),(10,8),(9,7),(8,8)}|{(9,12),(9,13),(10,14),(10,15),(10,16),(11,17),(7,14),(8,15),(12,15),(13,14)}
    def left(x,y): return ink if (x,y) in flower else sh(paper,1-.10*(x>13)-.02*(R.random()))
    def right(x,y): return sh(ink,1.15) if y in(4,7,10,13) and 2<x<14-(y==13)*6 and R.random()<.86 else sh(paper,1-.10*(x<2)-.02*(R.random()))
    L=p.area(16,22,left); Rr=p.area(16,22,right); edge=p.area(16,4,lambda x,y: sh(paper,.93 if y%2 else .82)); cv=p.area(16,16,noise(cover))
    parts=[box([-4.3,0,-3],[4.3,.28,3],{'all':cv}),
        box([-4.05,.2,-2.8],[-.05,.72,2.8],{'all':edge,'up':L},[0,0,-4],[-.05,.3,0]),box([.05,.2,-2.8],[4.05,.72,2.8],{'all':edge,'up':Rr},[0,0,4],[.05,.3,0])]
    save('notebook',p,parts,'lap',[0,2.7,.4],[0,0,0])
def pen():
    p=Pic(16,16); b=p.area(4,8,lambda x,y:(38,38,48) if x else (86,86,104)); g=p.area(4,4,noise((214,176,96))); t=p.area(4,4,noise((60,58,62)))
    save('pen',p,[box([-.24,-2.2,-.24],[.24,3.2,.24],{'all':b}),box([-.27,1.9,-.27],[.27,2.15,.27],{'all':g}),box([-.13,-2.8,-.13],[.13,-2.2,.13],{'all':t})],'right hand',[0,1.25,.9],[0,-42,8],1.15)
def shoulder():
    p=Pic(64,32); c=(34,33,38)
    body=p.area(20,14,lambda x,y: sh(c,1.9 if 2<=y-x*.35<=3.6 and x>1 else 1.35 if y<2 else .8 if y>12 else 1)); flap=p.area(20,8,lambda x,y: sh(c,2.1 if 1<=y-x*.2<=2 else 1.2 if y<1 else .7 if y==7 else 1.08)); st=p.area(4,8,lambda x,y: sh((32,31,36),1.7 if x==1 else 1)); si=p.area(4,4,lambda x,y:(206,204,210) if x<2 else (150,148,156))
    parts=[box([-3.35,0,-.95],[3.35,4,.95],{'all':body}),box([-3.85,.6,-.8],[3.85,3.4,.8],{'all':body}),box([-3.45,2.2,-1.12],[3.45,4.2,1.12],{'all':flap}),box([-3,4.1,-.42],[-2.4,4.9,.42],{'all':si}),box([2.4,4.1,-.42],[3,4.9,.42],{'all':si})]
    q=[(-2.7,4.7),(-3.0,6.6),(-2.5,8.4),(-1.3,9.5),(.3,9.8),(1.8,9.1),(2.7,7.5),(2.9,6),(2.7,4.7)]; parts+=[bar(a,b,.85,.26,st) for a,b in zip(q,q[1:])]
    save('shoulder bag',p,parts,'seat',[-12,0,-1.2],[0,0,0])
def handbag():
    p=Pic(64,64); c=(30,30,34); g=(74,76,82)
    def front(x,y):
        if y in(13,14) and x in(5,6): return ((226,120,60),(196,70,60),(236,196,120),(90,120,170))[(x-5)+(y-13)*2]
        if y==14 and 8<=x<=14 and x%2==0 or y==13 and 9<=x<=14 and x%3: return (150,150,156)
        return sh(c,(1.25 if y==0 or x in(0,20) else .82 if y>14 else 1)*(1+(R.random()-.5)*.08))
    fr=p.area(21,16,front); cl=p.area(16,16,noise(c,.06)); top=p.area(20,10,lambda x,y:(112,112,120) if y==5 and x%2 else sh(c,1.18)); gr=p.area(4,8,lambda x,y: sh(g,1.15 if x==1 else .95)); wh=p.area(8,8,lambda x,y: sh((246,246,248),1-.12*((x+y)%3==0)))
    parts=[box([-5.2,0,-2.2],[5.2,7.4,2.2],{'all':cl,'front':fr,'back':cl,'up':top}),box([-4.8,7.3,-1.9],[4.8,7.9,1.9],{'all':cl,'up':top}),box([-1.1,7.7,-.9],[1.0,9.0,.7],{'all':wh},[0,18,8],[0,8,0]),box([.2,7.7,-.4],[1.7,8.7,1.1],{'all':wh},[0,-24,-9],[1,8,0])]
    q=[(-2.9,7.2),(-2.7,4.6),(-1.9,2.7),(-.4,1.7),(1.1,2.1),(2.2,3.6),(2.7,5.4),(2.9,7.2)]; parts+=[bar(a,b,.3,.75,gr,2.42) for a,b in zip(q,q[1:])]+[box([-3.45,6,2.2],[-2.3,7.5,2.62],{'all':gr}),box([2.3,6,2.2],[3.45,7.5,2.62],{'all':gr})]
    q=[(5.2,6.4),(6.3,5.2),(7.2,3.2),(7.4,1.3),(6.6,.45),(5.6,1.2),(5.25,2.6)]; parts+=[bar(a,b,1.1,.3,gr,.2) for a,b in zip(q,q[1:])]
    q=[(-5.2,6.4),(-5.9,4.6),(-6.1,2.2),(-5.4,.5)]; parts+=[bar(a,b,1.1,.3,gr,-.2) for a,b in zip(q,q[1:])]
    save('handbag',p,parts,'ground',[-9,0,11],[-24,0,0])
notebook(); pen(); shoulder(); handbag(); print({f:os.path.getsize(OUT+f) for f in sorted(os.listdir(OUT))})
