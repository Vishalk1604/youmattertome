"""Read a Minecraft 26.x save (read-only) and dump one area plus a coarse far-terrain map.
usage: python -I extract.py <world> <outdir>"""
import sys, zlib, json, struct, collections, os
import numpy as np
X0,Z0,X1,Z1,Y0,Y1 = 1024,-2176,1312,-1952,48,112
FAR=(576,-2656,1760,-1472); STEP=4

def parse(b):
    p=0
    F={1:('b',1),2:('h',2),3:('i',4),4:('q',8),5:('f',4),6:('d',8)}
    def s():
        nonlocal p
        n=struct.unpack_from('>H',b,p)[0];p+=2;r=b[p:p+n].decode('utf8','replace');p+=n;return r
    def v(t):
        nonlocal p
        if t in F:
            f,n=F[t];r=struct.unpack_from('>'+f,b,p)[0];p+=n;return r
        if t==8:return s()
        if t in(7,11,12):
            n=struct.unpack_from('>i',b,p)[0];p+=4;f,w={7:('i1',1),11:('>i4',4),12:('>i8',8)}[t]
            r=np.frombuffer(b,dtype=f,count=n,offset=p);p+=n*w;return r
        if t==9:
            e=b[p];n=struct.unpack_from('>i',b,p+1)[0];p+=5;return [v(e) for _ in range(n)]
        d={}
        while True:
            e=b[p];p+=1
            if e==0:return d
            k=s();d[k]=v(e)
    t=b[p];p+=1;s();return v(t)

REG={}
def chunk(w,cx,cz):
    k=(cx>>5,cz>>5)
    if k not in REG:
        f=f'{w}/dimensions/minecraft/overworld/region/r.{k[0]}.{k[1]}.mca'
        REG[k]=open(f,'rb').read() if os.path.exists(f) else b''
    b=REG[k]
    if len(b)<8192:return None
    i=((cx&31)+(cz&31)*32)*4;o=int.from_bytes(b[i:i+3],'big')*4096
    if not o:return None
    n=int.from_bytes(b[o:o+4],'big');return parse(zlib.decompress(b[o+5:o+4+n]))
def name(e):
    if isinstance(e,dict):
        n=e.get('') or e.get('id') or e.get('Name');pr=e.get('properties') or e.get('Properties') or {}
    else:n,pr=str(e),{}
    n=n.replace('minecraft:','')
    return n+('['+','.join(f'{k}={pr[k]}' for k in sorted(pr))+']' if pr else '')
def section(s):
    bs=s.get('block_states')
    if not bs:return None
    p=[name(e) for e in bs['palette']];d=bs.get('data')
    if d is None:return p,np.zeros((16,16,16),int)
    bits=max(4,(len(p)-1).bit_length());per=64//bits;u=d.astype(np.int64).view(np.uint64)
    a=((u[:,None]>>(np.arange(per,dtype=np.uint64)*np.uint64(bits)))&np.uint64((1<<bits)-1)).astype(int)
    return p,a.reshape(-1)[:4096].reshape(16,16,16)
def main(w,out):
    pal={'air':0};G=np.zeros((Y1-Y0,Z1-Z0,X1-X0),'<u2');BE=[]
    for cx in range(X0>>4,X1>>4):
        for cz in range(Z0>>4,Z1>>4):
            c=chunk(w,cx,cz)
            if not c:print('missing',cx,cz);continue
            for b in c.get('block_entities',[]):
                if Y0<=b['y']<Y1:BE.append({k:(v if isinstance(v,(int,str)) else str(v)[:200]) for k,v in b.items() if k in('id','x','y','z')})
            for s in c['sections']:
                y=s['Y']*16
                if y<Y0 or y>=Y1:continue
                r=section(s)
                if not r:continue
                m=np.array([pal.setdefault(q,len(pal)) for q in r[0]])
                x,z=cx*16-X0,cz*16-Z0;G[y-Y0:y-Y0+16,z:z+16,x:x+16]=m[r[1]]
    G.tofile(out+'/area.u16');names=[None]*len(pal)
    for k,v in pal.items():names[v]=k
    fx0,fz0,fx1,fz1=FAR;H=[];skip=('air','cave_air','leaves','log','grass','flower','fern','torch')
    for z in range(fz0,fz1,STEP):
        for x in range(fx0,fx1,STEP):H.append([0,'void'])
    W=(fx1-fx0)//STEP
    for cx in range(fx0>>4,fx1>>4):
        for cz in range(fz0>>4,fz1>>4):
            c=chunk(w,cx,cz)
            if not c:continue
            S=[(s['Y']*16,)+r for s in sorted(c['sections'],key=lambda s:-s['Y']) if s['Y']>=2 and (r:=section(s))]
            for lx in range(0,16,STEP):
                for lz in range(0,16,STEP):
                    for y,p,a in S:
                        hit=None
                        for yy in range(15,-1,-1):
                            q=p[a[yy,lz,lx]]
                            if 'leaves' in q:hit=(y+yy,'leaves');break
                            if q.split('[')[0] in('grass_block','stone','sand','snow_block','snow','water','dirt','gravel','andesite','diorite','granite','coarse_dirt','podzol','ice','packed_ice','powder_snow'):
                                hit=(y+yy,q.split('[')[0]);break
                        if hit:H[((cz*16+lz-fz0)//STEP)*W+(cx*16+lx-fx0)//STEP]=list(hit);break
    json.dump({'size':[X1-X0,Y1-Y0,Z1-Z0],'origin':[X0,Y0,Z0],'palette':names,'be':BE,'far':{'box':FAR,'step':STEP,'w':W,'cells':H}},open(out+'/area.json','w'))
    cnt=collections.Counter()
    ids,n=np.unique(G,return_counts=True)
    for i,k in zip(ids,n):cnt[names[i].split('[')[0]]+=int(k)
    print(len(names),'states;',', '.join(f'{a}:{b}' for a,b in cnt.most_common()))
    print(collections.Counter(b['id'] for b in BE));print([ (b['id'],b['x'],b['y'],b['z']) for b in BE if 1080<b['x']<1150 and -2090<b['z']<-2020][:60])
main(*sys.argv[1:3])
