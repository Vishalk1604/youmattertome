"""Starts a small test game on its own hidden desktop and stops it when memory gets tight or time is up."""
import ctypes as C, ctypes.wintypes as W, json, os, sys, time, shutil, uuid
here=os.path.dirname(os.path.abspath(__file__)); TAG=os.environ.get('TAG','game'); game=os.path.join(here,TAG); mc=os.path.join(os.environ['APPDATA'],'.minecraft'); mod=r'D:\PROJECT\MANISHABABY\mod'; limit=int(sys.argv[1]) if len(sys.argv)>1 else 170
mods=os.path.join(game,'mods'); [os.remove(os.path.join(mods,f)) for f in os.listdir(mods)]
for f in [x for k,x in dict(a=os.path.join(mc,'mods','fabric-api-0.166.2+26.3.jar'),m=mod+r'\build\ours-avatars-1.3.0.jar',d=mod+r'\build\drive.jar').items() if k in os.environ.get('SET','amd')]+sys.argv[2:]: shutil.copy(f,mods)
if os.environ.get('FULL'):
    for f in os.listdir(os.path.join(mc,'mods')):
        if f.endswith('.jar') and not f.startswith(('fabric-api','ours-')): shutil.copy(os.path.join(mc,'mods',f),mods)
open(os.path.join(game,'options.txt'),'w').write('renderDistance:6\nsimulationDistance:5\nmaxFps:60\nguiScale:2\npauseOnLostFocus:false\nfullscreen:false\nskipMultiplayerWarning:true\nonboardAccessibility:false\ntutorialStep:none\nmipmapLevels:0\nsoundCategory_master:'+os.environ.get('VOL','0.0')+'\nnarrator:0\njoinedFirstServer:true\nenableVsync:false\ninactivityFpsLimit:"minimized"\n')
os.environ['SHIM_MCCOMPAT']='0x800000001'
cp=';'.join(json.load(open(mod+r'\build\cp.json'))['game']); nat=os.path.join(here,TAG+'_'+'natives'); os.makedirs(nat,exist_ok=True)
args=['-Xms512M','-XX:+UnlockExperimentalVMOptions','-XX:+UnlockDiagnosticVMOptions','-XX:-UseBASE64Intrinsics','-XX:StackShadowPages=32','-XX:+UseCompactObjectHeaders','-Xmx'+os.environ.get('MEM','2G'),'-XX:+UseG1GC','-XX:ErrorFile='+os.path.join(here,TAG+'_'+'crash.log'),'-Xss1M','-Dorg.lwjgl.system.SharedLibraryExtractPath='+nat,'-Dio.netty.native.workdir='+nat,'-Djna.tmpdir='+nat,'-cp',cp,'net.fabricmc.loader.impl.launch.knot.KnotClient','--username','Tester','--uuid',uuid.uuid4().hex,'--accessToken','0','--version','Fabric 26.3','--versionType','release','--gameDir',game,'--assetsDir',os.path.join(mc,'assets'),'--assetIndex','34','--width','1280','--height','720','--quickPlaySingleplayer','Test']
af=os.path.join(here,TAG+'_'+'args.txt'); open(af,'w',encoding='utf8').write('\n'.join('"'+a.replace('\\','\\\\')+'"' for a in args)); exe=os.path.join(mc,'runtime','java-runtime-epsilon','windows','java-runtime-epsilon','bin','javaw.exe')
class SI(C.Structure): _fields_=[('cb',W.DWORD),('r',W.LPWSTR),('desk',W.LPWSTR),('title',W.LPWSTR)]+[(n,W.DWORD) for n in ('x','y','xs','ys','xc','yc','fill','flags')]+[('show',W.WORD),('cb2',W.WORD),('r2',C.c_void_p),('i',W.HANDLE),('o',W.HANDLE),('e',W.HANDLE)]
class PI(C.Structure): _fields_=[('p',W.HANDLE),('t',W.HANDLE),('pid',W.DWORD),('tid',W.DWORD)]
class SA(C.Structure): _fields_=[('n',W.DWORD),('d',C.c_void_p),('inh',W.BOOL)]
class MS(C.Structure): _fields_=[('n',W.DWORD),('load',W.DWORD)]+[(k,C.c_ulonglong) for k in ('tp','ap','tc','ac','tv','av','ax')]
u=C.WinDLL('user32',use_last_error=True); q=C.WinDLL('kernel32',use_last_error=True); u.CreateDesktopW.restype=W.HANDLE; u.CreateDesktopW.argtypes=[W.LPCWSTR,W.LPCWSTR,C.c_void_p,W.DWORD,W.DWORD,C.c_void_p]; q.CreateFileW.restype=W.HANDLE; q.CreateFileW.argtypes=[W.LPCWSTR,W.DWORD,W.DWORD,C.c_void_p,W.DWORD,W.DWORD,W.HANDLE]
q.WaitForSingleObject.argtypes=[W.HANDLE,W.DWORD]; q.TerminateProcess.argtypes=[W.HANDLE,W.UINT]
m=MS(); m.n=C.sizeof(MS); q.GlobalMemoryStatusEx(C.byref(m)); print('free before',m.ap>>20)
if m.ap>>20<950: sys.exit('not started: too little free memory')
desk=u.CreateDesktopW('ourstest',None,None,0,0x10000000,None); assert desk,C.get_last_error()
sa=SA(C.sizeof(SA),None,True); log=q.CreateFileW(os.path.join(here,TAG+'_'+'out.log'),0x40000000,3,C.byref(sa),2,0x80,None); nul=q.CreateFileW('NUL',0x80000000,3,C.byref(sa),3,0,None)
si=SI(); si.cb=C.sizeof(SI); si.desk='winsta0\\ourstest'; si.flags=0x100; si.i=nul; si.o=si.e=log; pi=PI(); line=C.create_unicode_buffer('"%s" "@%s"'%(exe,af))
ok=q.CreateProcessW(exe,line,None,None,True,0x4000|0x08000000,None,game,C.byref(si),C.byref(pi)); assert ok,C.get_last_error()   # below-normal priority, no console
t0=time.time(); low=[1e9,1e9]; why='ended by itself'
while q.WaitForSingleObject(pi.p,500)==0x102:
    m=MS(); m.n=C.sizeof(MS); q.GlobalMemoryStatusEx(C.byref(m)); ph,co=m.ap>>20,m.ac>>20; low=[min(low[0],ph),min(low[1],co)]
    if ph<160 or co<1300 or time.time()-t0>limit: why='stopped: free memory %d MB, commit left %d MB, %d s'%(ph,co,time.time()-t0); q.TerminateProcess(pi.p,1); q.WaitForSingleObject(pi.p,5000); break
code=W.DWORD(); q.GetExitCodeProcess(pi.p,C.byref(code)); print(why,'exit',code.value,'after %d s, lowest free %d MB, lowest commit left %d MB'%(time.time()-t0,*low))
