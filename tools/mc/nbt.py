"""Read-only access to a Minecraft 26.x save: chunks, block states, biomes, block entities and entities."""
import zlib, struct, os
import numpy as np
F={1:('>b',1),2:('>h',2),3:('>i',4),4:('>q',8),5:('>f',4),6:('>d',8)}
def parse(b):
    p=0
    def s():
        nonlocal p
        n=struct.unpack_from('>H',b,p)[0];p+=2;r=b[p:p+n].decode('utf8','replace');p+=n;return r
    def v(t):
        nonlocal p
        if t in F:
            f,n=F[t];r=struct.unpack_from(f,b,p)[0];p+=n;return r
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
class World:
    def __init__(self,save): self.d=save+'/dimensions/minecraft/overworld/'; self.f={}
    def region(self,kind,rx,rz):
        k=(kind,rx,rz)
        if k not in self.f:
            if len(self.f)>3: self.f.pop(next(iter(self.f)))        # keep memory low
            p=f'{self.d}{kind}/r.{rx}.{rz}.mca'; self.f[k]=open(p,'rb').read() if os.path.exists(p) else b''
        return self.f[k]
    def chunk(self,cx,cz,kind='region'):
        b=self.region(kind,cx>>5,cz>>5)
        if len(b)<8192:return None
        i=((cx&31)+(cz&31)*32)*4;o=int.from_bytes(b[i:i+3],'big')*4096
        if not o:return None
        n=int.from_bytes(b[o:o+4],'big');c=b[o+4];d=b[o+5:o+4+n]
        return parse(zlib.decompress(d) if c==2 else zlib.decompress(d,31) if c==1 else d)
def state(e):
    if isinstance(e,dict): n=e.get('') or e.get('id') or e.get('Name');pr=e.get('properties') or e.get('Properties') or {}
    else:n,pr=str(e),{}
    n=n.replace('minecraft:','');return n+('['+','.join(f'{k}={pr[k]}' for k in sorted(pr))+']' if pr else '')
def unpack(d,n,count,least):
    bits=max(least,(n-1).bit_length());per=64//bits;u=d.astype(np.int64).view(np.uint64)
    return ((u[:,None]>>(np.arange(per,dtype=np.uint64)*np.uint64(bits)))&np.uint64((1<<bits)-1)).astype(np.int32).reshape(-1)[:count]
def blocks(s):
    bs=s.get('block_states')
    if not bs:return None
    p=[state(e) for e in bs['palette']];d=bs.get('data')
    return p,(np.zeros((16,16,16),np.int32) if d is None else unpack(d,len(p),4096,4).reshape(16,16,16))
def biomes(s):
    b=s.get('biomes')
    if not b:return None
    p=[str(q).replace('minecraft:','') for q in b['palette']];d=b.get('data')
    return p,(np.zeros((4,4,4),np.int32) if d is None else unpack(d,len(p),64,1).reshape(4,4,4))
