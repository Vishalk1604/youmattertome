"""Paints the two photo outfits as 128x128 Minecraft skins, and the picture for the extras (flowers, bag)."""
import random, math, os
from PIL import Image
HERE=os.path.dirname(os.path.abspath(__file__)); OUT=HERE+'/../res/assets/ours/skins/'
def mix(a,b,k): return tuple(int(round(a[i]+(b[i]-a[i])*k)) for i in range(3))
def shade(c,k): return tuple(max(0,min(255,int(round(v*k)))) for v in c[:3])
class Skin:
    def __init__(s,seed): s.im=Image.new('RGBA',(128,128),(0,0,0,0)); s.p=s.im.load(); s.r=random.Random(seed)
    def put(s,f,x,y,c,a=255):
        X,Y,W,H=f
        if 0<=x<W and 0<=y<H and c is not None: s.p[X+x,Y+y]=tuple(c[:3])+(a,)
    def get(s,f,x,y): return s.p[f[0]+x,f[1]+y][:3]
    def fill(s,f,fn):
        for y in range(f[3]):
            for x in range(f[2]):
                c=fn(x,y)
                if c is not None: s.put(f,x,y,c)
# faces: (x, y, width, height); r = the avatar's right side, l = left
def box(u,v,w,h,d): return dict(top=(u+d,v,w,d),bottom=(u+d+w,v,w,d),r=(u,v+d,d,h),front=(u+d,v+d,w,h),l=(u+d+w,v+d,d,h),back=(u+2*d+w,v+d,w,h))
HEAD=box(0,0,16,16,16); HAT=box(64,0,16,16,16); BODY=box(32,32,16,24,8); JACKET=box(32,64,16,24,8); RLEG=box(0,32,8,24,8); RPANT=box(0,64,8,24,8); LLEG=box(32,96,8,24,8); LPANT=box(0,96,8,24,8)
def arms(w): return box(80,32,w,24,8),box(80,64,w,24,8),box(64,96,w,24,8),box(96,96,w,24,8)
SIDES=('r','front','l','back')

def hair(s,base,seed,curl):
    r=random.Random(seed); ph=[r.random()*6.28 for _ in range(8)]
    def c(x,y,face):
        o={'r':0,'front':16,'l':32,'back':48,'top':90,'bottom':140}[face]; X=x+o
        if curl:   # small round curls, light on their upper left
            gx,gy=X/3.6+.5*math.sin(y*.9+ph[0]),y/3.4+.45*math.sin(X*.8+ph[1]); dx,dy=gx-math.floor(gx)-.5,gy-math.floor(gy)-.5; d=math.hypot(dx,dy); k=.9+(.55 if d<.42 and dx+dy<-.18 else -.32 if d>.5 else 0)
        else:      # long soft waves
            w=X+1.3*math.sin(y*.42+ph[2]+X*.12); k=.86+.34*math.sin(w*1.55+ph[3])+.16*math.sin(w*.5+y*.16+ph[4])
        return shade(base,k+(r.random()-.5)*.12)
    return c

def cloth(s,seed,base,rib=0,slub=0):
    r=random.Random(seed); rows=[r.random()-.5 for _ in range(200)]; n={}
    def c(x,y,o=0):
        k=1+(r.random()-.5)*.035
        if rib: k+=(-.2 if (x+o)%3==0 else .1 if (x+o)%3==1 else 0)
        if slub:
            q=(x+o)//4*31+y; k+=n.setdefault(q,(r.random()-.5))*.06*slub+rows[(y*7+o)%200]*.035*slub
        return shade(base,k)
    return c

# ---------------------------------------------------------------- her
def her():
    s=Skin(3); SK=(203,142,110); LI=(219,160,127); SH=(176,117,89); BL=(212,132,108); H=(44,35,39); hc=hair(s,H,5,False); GOLD=(222,176,84); GD=(160,116,48); BLK=(38,37,45); kn=cloth(s,8,BLK,rib=1); CR=(236,227,213); RA,RS,LA,LS=arms(6)
    for f in SIDES+('top','bottom'): s.fill(HEAD[f],lambda x,y,f=f: hc(x,y,f))
    F=HEAD['front']
    def face(x,y):       # hair parted in the middle, falling to both sides of the face
        edge=[7,6,5,4,3,3,2,2,2,2,2,2,2,3,3,4][y]
        if y==0 or x<edge or x>15-edge: return hc(x,y,'front')
        k=SK; 
        if y>=13: k=mix(SK,SH,.35)
        if y<=edge+1 and y<5: k=mix(SK,SH,.45)
        if x in(edge,15-edge): k=mix(k,SH,.55)
        if 5<=x<=10 and 4<=y<=6: k=mix(k,LI,.6)
        return k
    s.fill(F,face)
    for m in (0,1):
        X=lambda x: 15-x if m else x
        for x in (4,5,6): s.put(F,X(x),6,(62,42,38))
        s.put(F,X(3),7,mix(SK,(62,42,38),.6))
        for x in (3,4,5,6): s.put(F,X(x),8,(30,20,22))
        s.put(F,X(2),8,mix(SK,(30,20,22),.6))
        s.put(F,X(3),9,(238,230,224)); s.put(F,X(4),9,(74,42,28)); s.put(F,X(5),9,(38,22,18)); s.put(F,X(6),9,(238,230,224)); s.put(F,X(4),10,(92,54,36)); s.put(F,X(5),10,(56,32,24)); s.put(F,X(3),10,mix(SK,SH,.6)); s.put(F,X(6),10,mix(SK,SH,.5))
        s.put(F,X(3),11,BL); s.put(F,X(4),11,mix(SK,BL,.7)); s.put(F,X(3),12,mix(SK,BL,.6))
    s.put(F,7,9,LI); s.put(F,7,10,LI); s.put(F,8,10,mix(SK,SH,.25)); s.put(F,7,11,mix(SK,SH,.5)); s.put(F,8,11,mix(SK,SH,.7))
    LP=(186,88,84); 
    for x,c in ((5,mix(SK,LP,.45)),(6,LP),(7,shade(LP,.86)),(8,shade(LP,.86)),(9,LP),(10,mix(SK,LP,.45))): s.put(F,x,13,c)
    for x in (6,7,8,9): s.put(F,x,14,mix((206,112,104),SK,.15 if x in(7,8) else .5))
    s.fill(HEAD['bottom'],lambda x,y: mix(SK,SH,.7) if 2<x<13 and y>4 else hc(x,y,'bottom'))
    s.fill(HEAD['top'],lambda x,y: mix(SK,H,.45) if x in(7,8) and y>8 and (x+y)%2==0 else hc(x,y,'top'))
    # second layer: loose strands and volume
    J=HAT['front']
    for y in range(16):
        w=[7,6,5,4,3,2,2,2,2,2,2,3,3,3,3,3][y]
        for x in range(w-(1 if s.r.random()<.35 else 0)): s.put(J,x,y,shade(hc(x,y,'front'),1.1)); s.put(J,15-x,y,shade(hc(15-x,y,'front'),1.1))
    for f in ('r','l'): s.fill(HAT[f],lambda x,y,f=f: shade(hc(x,y,f),1.08) if s.r.random()<.96 else None)
    s.fill(HAT['back'],lambda x,y: shade(hc(x,y,'back'),1.08)); s.fill(HAT['top'],lambda x,y: None if x in(7,8) and y>7 else shade(hc(x,y,'top'),1.08))
    for (x,y,c) in ((13,11,GOLD),(14,11,GD),(14,12,GOLD),(13,13,GOLD),(12,12,GOLD)): s.put(J,x,y,c)          # hoop earring, her left ear
    for (x,y,c) in ((0,11,GOLD),(1,12,GD),(0,13,GOLD)): s.put(HAT['l'],x,y,c)
    # cardigan: black rib knit, scalloped V neck, cropped with a wavy hem
    BF=BODY['front']; hem=17
    def skirtband(x,y,o): return shade(CR,.95+.05*((x+o)%2)-.05*(y==20)-(.06 if (x+o)%5==0 else 0))
    for f,o in (('r',0),('front',8),('l',24),('back',32)):
        s.fill(BODY[f],lambda x,y,f=f,o=o: kn(x,y,o) if y<hem or y==hem and (x+o)%4<3 else (mix(SK,SH,.45) if y==hem else mix(SK,SH,.15) if y<20 else skirtband(x,y,o)))
    s.fill(BODY['top'],lambda x,y: SK if 4<x<11 else kn(x,y)); s.fill(BODY['bottom'],lambda x,y: shade(CR,.8))
    V=[(4,11),(4,11),(4,11),(5,10),(5,10),(6,9),(7,8)]
    for y,(a,b) in enumerate(V):
        for x in range(a,b+1): s.put(BF,x,y,mix(SK,SH,.5 if y==0 else .12 if x in(a,b) else 0) if y else mix(SK,SH,.5))
        s.put(BF,a-1,y,shade(BLK,1.5)); s.put(BF,b+1,y,shade(BLK,1.5))
    s.put(BF,6,2,LI); s.put(BF,9,2,LI)
    for x,y in ((4,1),(5,2),(6,3),(7,4),(9,3),(10,2),(11,1)): s.put(BF,x,y,mix(GOLD,SK,.25))
    s.put(BF,8,4,GOLD); s.put(BF,8,5,GOLD); s.put(BF,7,5,GD)
    for y in range(7,hem): s.put(BF,8,y,shade(BLK,.62))
    for y in (8,12,15): s.put(BF,7,y,(122,118,130)); s.put(BF,7,y+1,(18,17,21))
    s.put(BF,8,18,mix(SK,SH,.6))
    JF=JACKET['front']      # brooch: a white flower; hair in front of the shoulders; hem and belt stand out a little
    for x,y,c in ((3,3,(250,244,236)),(4,3,(238,228,220)),(2,4,(244,236,228)),(3,4,GOLD),(4,4,(250,244,236)),(5,4,(232,220,212)),(3,5,(246,238,230)),(4,5,(236,226,218)),(2,5,(230,220,212)),(4,6,(120,140,96))): s.put(JF,x,y,c)
    for y in range(10):
        for x in range(2 if y<6 else 1 if y<9 else 1): s.put(JF,x,y,shade(hc(x,y+16,'front'),1.12)) if not(x>1 and y in(3,4,5)) else None
        for x in range(3 if y<4 else 2 if y<8 else 1): s.put(JF,15-x,y,shade(hc(15-x,y+16,'front'),1.12))
    for f,o in (('r',0),('front',8),('l',24),('back',32)):
        for x in range(JACKET[f][2]): s.put(JACKET[f],x,hem-1,shade(BLK,1.12 if (x+o)%3 else .8)); s.put(JACKET[f],x,hem,shade(BLK,1.25) if (x+o)%4<2 else None)
    chain=[GOLD,GD]
    for i in range(16): s.put(JF,i,20+round(1.6*math.sin(i/15*3.14)),chain[i%2])
    for f in ('r','l'):
        for x in range(8): s.put(JACKET[f],x,20+(x%3==1),chain[x%2])
    JB=JACKET['back']
    for y in range(17):     # hair down the back, ending in uneven tips
        for x in range(16):
            end=[0,7,10,12,14,15,16,16,17,16,15,14,13,10,8,0][x]
            if y<end and 0<x<15: s.put(JB,x,y,shade(hc(x,y+16,'back'),1.05))
    for cx in (3,7,11):     # three gold rings on the belt
        for x,y in ((cx,19),(cx+1,19),(cx-1,20),(cx+2,20),(cx-1,21),(cx+2,21),(cx,22),(cx+1,22)): s.put(JB,x,y,GOLD if y<21 else GD)
    for x in (0,1,14,15): s.put(JB,x,20,chain[x%2])
    for A,S in ((RA,RS),(LA,LS)):
        for f,o in zip(SIDES,(0,8,14,22)):
            s.fill(A[f],lambda x,y,f=f,o=o: kn(x,y,o) if y<20 else mix(SK,SH,.5 if y==20 else .1*(x%2)+.1*(y==23)))
            for x in range(A[f][2]):
                for y in (18,19): s.put(S[f],x,y,shade(BLK,(1.2 if (x+o)%3 else .85)))
        s.fill(A['top'],lambda x,y: kn(x,y)); s.fill(A['bottom'],lambda x,y: mix(SK,SH,.45))
        for x in (1,3,5): s.put(A['front'],x,23,mix(SK,SH,.45))
    # long cream skirt in tiers, bare feet in sandals
    def skirt(x,y,o):
        if y>=22: return mix(SK,SH,.2) if y==22 and (x+o)%8 not in(3,) else (120,82,58)
        t=y in(8,16); g=.5*math.sin((x+o)*1.9)+.5*math.sin((x+o)*.83+(y//8)*2.1); k=.97+.05*g*(1+(y%8)/8)-(.13 if t else 0)-(.05 if y%8==1 else 0)+(.03 if y%8==7 else 0)+(s.r.random()-.5)*.02; return shade(CR,min(1.05,k))
    for L,os_ in ((RLEG,dict(r=0,front=8,l=40,back=32)),(LLEG,dict(r=44,front=16,l=24,back=40))):
        for f in SIDES: s.fill(L[f],lambda x,y,f=f: skirt(x,y,os_[f]))
        s.fill(L['top'],lambda x,y: shade(CR,.9)); s.fill(L['bottom'],lambda x,y: (104,70,48))
    s.im.save(OUT+'her - black cardigan.png'); return s.im

# ---------------------------------------------------------------- him
def him():
    s=Skin(11); SK=(158,104,78); LI=(178,123,95); SH=(128,81,60); H=(30,30,37); hc=hair(s,H,9,True); PK=(211,163,156); cl=cloth(s,4,PK,slub=1); D=shade(PK,.8); L=shade(PK,1.1); TR=(33,33,40); RA,RS,LA,LS=arms(8)
    for f in SIDES+('top','bottom'): s.fill(HEAD[f],lambda x,y,f=f: hc(x,y,f))
    F=HEAD['front']; fringe=[16,16,16,16,5,2,1,1,1,1,1,0,0,0,0,0]
    def face(x,y):
        if y<4 or x<fringe[y] or x>15-fringe[y]: return hc(x,y,'front')
        k=SK
        if y<=5: k=mix(SK,SH,.5)
        if x in(fringe[y],15-fringe[y]) : k=mix(k,SH,.5)
        if y>=14: k=mix(SK,SH,.45 if y==15 else .25)
        if y in(11,12) and x in(3,4,11,12): k=mix(SK,LI,.7)
        return k
    s.fill(F,face); FR=(34,31,38)
    for m in (0,1):
        X=lambda x: 15-x if m else x
        for x in (3,4,5,6): s.put(F,X(x),6,(38,28,28))
        s.put(F,X(2),7,mix(SK,(38,28,28),.5)); LENS=(96,72,112)
        for y in (8,9,10):
            for x in range(3,7): s.put(F,X(x),y,mix(SK,LENS,.3))
        for x in (3,4,5,6): s.put(F,X(x),8,mix((52,32,28),LENS,.15))
        s.put(F,X(3),9,(214,198,198)); s.put(F,X(4),9,(66,38,28)); s.put(F,X(5),9,(30,18,18)); s.put(F,X(6),9,mix(SK,(214,198,198),.75)); s.put(F,X(3),10,mix(SK,SH,.5)); s.put(F,X(4),10,mix(SK,(62,36,28),.45)); s.put(F,X(5),10,mix(SK,(62,36,28),.45)); s.put(F,X(6),10,mix(SK,SH,.35))
        for x in range(2,8): s.put(HAT['front'],X(x),7,FR)
        soft=mix(SK,FR,.5)
        for y in (8,9,10): s.put(HAT['front'],X(2),y,FR if y==8 else soft); s.put(HAT['front'],X(7),y,soft) if y<10 else None
        for x in (3,4,5,6): s.put(HAT['front'],X(x),11,soft)
        s.put(HAT['front'],X(1),7,FR)
    s.put(HAT['front'],5,8,(116,88,128)); s.put(HAT['front'],10,8,(116,88,128))       # the violet shine on the lenses
    s.put(F,7,10,LI); s.put(F,8,10,LI); s.put(F,7,11,LI); s.put(F,8,11,mix(SK,SH,.4)); s.put(F,6,12,mix(SK,SH,.55)); s.put(F,9,12,mix(SK,SH,.55)); s.put(F,7,12,mix(SK,SH,.3)); s.put(F,8,12,mix(SK,SH,.45))
    LP=(112,62,52)       # a closed smile
    for x,y,k in ((3,12,.35),(12,12,.35),(4,13,.75),(11,13,.75),(5,14,.9),(6,14,.95),(7,14,.95),(8,14,.95),(9,14,.95),(10,14,.9)): s.put(F,x,y,mix(SK,LP,k))
    for x in range(5,11): s.put(F,x,13,mix(SK,(168,96,84),.6 if 5<x<10 else .3))
    for x in (6,7,8,9): s.put(F,x,15,mix(SK,(170,98,86),.5))
    for f,e in (('r',lambda x:15-x),('l',lambda x:x)):   # ears, sideburns, temples of the glasses
        def side(x,y,f=f,e=e):
            q=e(x)
            if q<=2 and y>=6: return hc(x,y,f) if q==2 and y<11 else mix(SK,SH,.35)
            if 4<=q<=6 and 8<=y<=11: return mix(SK,LI,.4) if q!=5 or y in(8,11) else SH
            if y>=13 and q<9: return mix(SK,SH,.4)
            return hc(x,y,f)
        s.fill(HEAD[f],side)
        for q in range(0,6): s.put(HAT[f],15-q if f=='r' else q,7,FR)
    s.fill(HEAD['back'],lambda x,y: mix(SK,SH,.5) if y>13 and 1<x<14 else hc(x,y,'back')); s.fill(HEAD['bottom'],lambda x,y: mix(SK,SH,.7))
    # curls that stand out: heavy on top, loose over the forehead
    tips=[5,6,5,4,6,6,4,5,6,5,4,6,5,4,6,6]
    for x in range(16):
        for y in range(tips[x]):
            if s.r.random()<(.98 if y<3 else .82): s.put(HAT['front'],x,y,shade(hc(x+1,y,'front'),1.18))
        for y in range(16):
            for f,e in (('r',15-x),('l',x)):
                lim=5 if e<3 else 8 if e<8 else 13
                if y<lim and y!=7 and s.r.random()<.93: s.put(HAT[f],x,y,shade(hc(x+1,y,f),1.12))
            if y<13+(x%3==1) and s.r.random()<.95: s.put(HAT['back'],x,y,shade(hc(x+1,y,'back'),1.12))
            s.put(HAT['top'],x,y,shade(hc(x+1,y,'top'),1.2)) if s.r.random()<.96 else None
    # henley: collar band, placket with buttons, yoke seam on the back
    for f,o in (('r',0),('front',8),('l',24),('back',32)): s.fill(BODY[f],lambda x,y,f=f,o=o: shade(cl(x,y,o),1-.05*(f in('r','l'))-.035*max(0,math.sin((x+o)*.7+y*.22))))
    s.fill(BODY['top'],lambda x,y: mix(SK,SH,.3) if 4<x<11 and y>1 else cl(x,y)); s.fill(BODY['bottom'],lambda x,y: TR); BF=BODY['front']
    for x in range(5,11): s.put(BF,x,0,mix(SK,SH,.3))
    for x in (6,7,8,9): s.put(BF,x,1,SK)
    for x,y in ((4,0),(11,0),(5,1),(10,1),(6,2),(7,2),(8,2),(9,2)): s.put(BF,x,y,D)
    for x,y in ((3,0),(12,0),(4,1),(11,1),(5,2),(10,2)): s.put(BF,x,y,L)
    for y in range(2,12):
        s.put(BF,6,y,D); s.put(BF,9,y,D)
        for x in (7,8): s.put(BF,x,y,shade(PK,1.04 if x==7 else .98))
    for x in (6,7,8,9): s.put(BF,x,12,D)
    for y in (3,6,9): s.put(BF,7,y,(240,216,206)); s.put(BF,8,y,(168,118,112)); s.put(BF,7,y+1,(168,118,112))
    for x in range(16): s.put(BODY['back'],x,4+(1 if 3<x<12 else 0),D); s.put(BODY['back'],x,0,L if 3<x<12 else D)
    for A,S in ((RA,RS),(LA,LS)):
        for f,o in zip(SIDES,(0,8,16,24)):
            s.fill(A[f],lambda x,y,o=o: shade(cl(x,y,o),1-.05*max(0,math.sin(y*.75+x*.35+o))-(.06 if 9<y<13 and (x+y)%4==0 else 0)-(.14 if y==18 else 0)) if y<20 else mix(SK,SH,.5 if y==20 else .15*(x%2)))
            for x in range(8): s.put(S[f],x,18,D); s.put(S[f],x,19,L)
        s.fill(A['top'],lambda x,y: cl(x,y)); s.fill(A['bottom'],lambda x,y: mix(SK,SH,.5))
        for x in (1,3,5): s.put(A['front'],x,23,mix(SK,SH,.6))
    # dark trousers, the long shirt hangs over them, white sneakers
    def leg(x,y,o):
        if y>=21: return (236,234,230) if y==21 else (214,212,210) if y==22 and x%3 else (168,166,168) if y==22 else (120,118,122)
        k=1+.12*math.sin(y*.9+x*.4+o)+(.25 if x==4 and o%2 else 0)-(.2 if y in(11,20) else 0)+(s.r.random()-.5)*.08; return shade(TR,k)
    for Q,P,o in ((RLEG,RPANT,1),(LLEG,LPANT,3)):
        for i,f in enumerate(SIDES):
            s.fill(Q[f],lambda x,y,i=i: leg(x,y,o+i*2) if y>2 else cl(x,y,i*8))
            for x in range(8):
                for y in range(4): s.put(P[f],x,y,shade(cl(x,y,i*8),.97) if y<3 else D)
        s.fill(Q['top'],lambda x,y: shade(PK,.9)); s.fill(Q['bottom'],lambda x,y: (110,108,112))
    s.im.save(OUT+'me - pink henley.png'); return s.im

# ---------------------------------------------------------------- flowers and bag
def extra():
    im=Image.new('RGBA',(64,64),(0,0,0,0)); p=im.load(); r=random.Random(2)
    def sun(ox,oy,n,turn):
        for y in range(16):
            for x in range(16):
                dx,dy=x-7.5,y-7.5; d=math.hypot(dx,dy); a=math.atan2(dy,dx)+turn; e=6.1+1.7*abs(math.sin(a*n/2)); e2=5.0+1.6*abs(math.cos(a*n/2))
                if d<2.3: c=(44,26,18) if (x+y)%2 else (62,38,24)
                elif d<3.5: c=(98,58,26) if (x*3+y)%3 else (70,40,20)
                elif d<e2: c=mix((250,186,34),(222,132,16),max(0,min(1,(4.9-d)/1.6)))
                elif d<e: c=mix((255,208,62),(240,160,26),r.random()*.5)
                else: continue
                p[ox+x,oy+y]=c+(255,)
    sun(0,0,13,0); sun(16,0,11,.5)
    for i in range(26):        # small white filler flowers on thin green stems
        x,y=r.randrange(1,15),r.randrange(0,11)
        for k in range(y,16): q=x+round((7.5-x)*(k-y)/(16-y+1)*.8); p[32+q,k]=(74+r.randrange(30),118+r.randrange(30),52,255)
    for i in range(16):
        x,y=r.randrange(1,14),r.randrange(0,9)
        for a,b,c in ((0,0,(252,250,244)),(1,0,(238,238,228)),(0,1,(232,232,222))): p[32+x+a,y+b]=c+(255,)
    for y in range(16):        # leaf
        w=round(5.6*math.sin(math.pi*min(1,(y+1)/16)**.8)); 
        for x in range(8-w,8+w): p[48+x,y]=((104,150,60) if x in(7,8) else mix((58,104,42),(86,138,58),((x*5+y*3)%7)/7))+(255,)
    for y in range(16):        # wrapping paper, black with a golden edge
        for x in range(32):
            top=2+round(2*abs(((x*1.0)%8)-4)/4*1.4)
            if y<top-1: continue
            p[x,16+y]=((214,176,96) if y<=top else (58,55,62) if (x+y//3)%8==0 else (30,28,34) if x%8<5 else (22,20,25))+(255,)
    for y in range(16):        # patent leather for the bag, with a shine
        for x in range(20): k=1.9 if 2<=y-x*.35<=3.6 and x>1 else 1.35 if y<2 else .8 if y>12 else 1; p[x,32+y]=shade((34,33,38),k)+(255,)
    for y in range(8):
        for x in range(8): p[24+x,32+y]=shade((30,29,34),1.5 if x==2 else 1)+(255,); p[32+x,32+y]=((206,204,210) if x<4 else (150,148,156))+(255,); p[40+x,32+y]=((70,112,48) if x%3 else (92,136,60))+(255,); p[48+x,32+y]=((226,190,104) if y%3 else (184,142,66))+(255,)
    hc=hair(None,(44,35,39),5,False)       # long hair with uneven tips
    for x in range(16):
        end=16-[5,3,2,1,2,0,1,0,1,0,2,1,1,2,4,5][x]
        for y in range(end): p[x,48+y]=shade(hc(x,y*1.7,'back'),1.08)+(255,)
    cc=hair(None,(30,30,37),9,True)        # curls
    for x in range(16):
        for y in range(16): p[16+x,48+y]=shade(cc(x,y,'top'),1.18)+(255,)
    im.save(HERE+'/../res/assets/ours/textures/extra.png'); return im
a,b,c=him(),her(),extra()
if __name__=='__main__':
    s=Image.new('RGB',(1600,560),(120,130,140))
    for i,m in enumerate((a,b,c)): q=m.resize((512,512) if i<2 else (448,448),Image.NEAREST); s.paste(q,(10+i*530,20),q)
    s.save(HERE+'/../build/skins-flat.png')
