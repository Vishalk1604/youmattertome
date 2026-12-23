"""Copy one area of a save (read-only) into data/: block states, biomes, block entities, entities and a coarse map of the land around it.
usage: python -I tools/mc/extract.py "<save folder>" [data folder]"""
import sys,os,json,time,collections
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from nbt import *
BOX=(944,36,-2240,1424,224,-1920)                 # x0,y0,z0,x1,y1,z1 of the part kept in full detail
FAR=(304,-2880,2064,-1280); STEP=4                 # the land beyond it, one sample every 4 blocks
def plain(v):
    if isinstance(v,dict): return {k:plain(q) for k,q in v.items()}
    if isinstance(v,list): return [plain(q) for q in v]
    if isinstance(v,np.ndarray): return v.tolist()
    if isinstance(v,np.generic): return v.item()
    return v
def main(save,out):
    t=time.time(); W=World(save); x0,y0,z0,x1,y1,z1=BOX; G=np.zeros((y1-y0,z1-z0,x1-x0),'<u2'); pal={'air':0}
    by0=y0>>2; BG=np.zeros(((y1-y0)//4,(z1-z0)//4,(x1-x0)//4),np.uint8); bp={}; BE=[]; EN=[]; miss=0
    for cz in range(z0>>4,z1>>4):
        for cx in range(x0>>4,x1>>4):
            c=W.chunk(cx,cz)
            if not c or 'sections' not in c: miss+=1; continue
            BE+=[plain(b) for b in c.get('block_entities',[]) if y0<=b['y']<y1]
            for s in c['sections']:
                y=s['Y']*16; a=max(y,y0); b=min(y+16,y1)
                if a>=b: continue
                x,z=cx*16-x0,cz*16-z0; r=blocks(s)
                if r: m=np.array([pal.setdefault(q,len(pal)) for q in r[0]],'<u2'); G[a-y0:b-y0,z:z+16,x:x+16]=m[r[1][a-y:b-y]]
                r=biomes(s)
                if r: m=np.array([bp.setdefault(q,len(bp)) for q in r[0]],np.uint8); BG[(a-y0)//4:(b-y0+3)//4,z//4:z//4+4,x//4:x//4+4]=m[r[1][(a-y)//4:(b-y+3)//4]]
            e=W.chunk(cx,cz,'entities')
            for q in (e or {}).get('Entities',[]):
                p=q['Pos']
                if y0<=p[1]<y1 and q['id']!='minecraft:item': EN.append(plain(q))
    fx0,fz0,fx1,fz1=FAR; w=(fx1-fx0)//STEP; H=[None]*(w*((fz1-fz0)//STEP)); solid={}
    skip=('air','cave_air','void_air','short_grass','tall_grass','fern','large_fern','leaf_litter','vine','snow','glow_lichen','lily_pad','bush','firefly_bush','sugar_cane','torch','wall_torch','moss_carpet','pale_hanging_moss','lantern','iron_chain','tripwire')
    def see(n):
        b=n.split('[')[0]; return b not in skip and not b.endswith(('_tulip','_bluet','daisy','poppy','dandelion','candle','lantern','_button','_rail','cornflower','allium','orchid','_mushroom','petals','wildflowers','lilac','peony','rose_bush','sunflower','_door','_pane','_bars','_chain'))
    for cz in range(fz0>>4,fz1>>4):
        for cx in range(fx0>>4,fx1>>4):
            c=W.chunk(cx,cz)
            if not c or 'sections' not in c: continue
            S=[]
            for s in sorted(c['sections'],key=lambda s:-s['Y']):
                if s['Y']<2: break
                r=blocks(s)
                if not r: continue
                k=np.array([see(q) for q in r[0]])
                if k.any(): S.append((s['Y']*16,r[0],r[1],k[r[1]]))
            for lz in range(2,16,STEP):
                for lx in range(2,16,STEP):
                    o=[]                                        # first thing from above, then the ground under any leaves
                    for y,p,a,k in S:
                        col=np.where(k[:,lz,lx])[0][::-1]
                        for yy in col:
                            n=p[a[yy,lz,lx]].split('[')[0]
                            if not o: o=[y+int(yy),n]
                            if not n.endswith(('_leaves','_log','_wood')): o+=[y+int(yy),n]; break
                        if len(o)>2: break
                    H[((cz*16+lz-fz0)//STEP)*w+(cx*16+lx-fx0)//STEP]=o or None
    os.makedirs(out,exist_ok=True); G.tofile(out+'/world.u16'); BG.tofile(out+'/biome.u8'); N=[None]*len(pal)
    for k,v in pal.items(): N[v]=k
    fn=sorted({q for h in H if h for q in h[1::2]}); fi={n:i for i,n in enumerate(fn)}
    json.dump({'origin':[x0,y0,z0],'size':[x1-x0,y1-y0,z1-z0],'palette':N,'biomes':list(bp),'blockEntities':BE,'entities':EN,'far':{'box':FAR,'step':STEP,'w':w,'names':fn,'cells':[[h[0],fi[h[1]]]+([h[2],fi[h[3]]] if len(h)>2 else []) if h else 0 for h in H]}},open(out+'/world.json','w'),separators=(',',':'))
    print(len(N),'states, missing chunks',miss,'|',bp,'|',round(time.time()-t,1),'s'); return G,N,BE,EN
if __name__=='__main__':
    G,N,BE,EN=main(sys.argv[1],sys.argv[2] if len(sys.argv)>2 else 'data')
    print('block entities',collections.Counter(b['id'].replace('minecraft:','') for b in BE).most_common()); print('entities',collections.Counter(e['id'].replace('minecraft:','') for e in EN).most_common())
    c=np.bincount(G.reshape(-1),minlength=len(N)); k=collections.Counter()
    for i,n in enumerate(c): k[N[i].split('[')[0]]+=int(n)
    print(len(k),'kinds of block:',', '.join(f'{a} {b}' for a,b in k.most_common()))
