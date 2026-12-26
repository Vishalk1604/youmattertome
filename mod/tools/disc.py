"""Makes the sound of the music disc: python tools/disc.py song start [preview.wav]. The piece begins at that second of the song, swells up slowly and fades away at the end of the dance.
It is laid down once per round, so that sound and dance stay together; the numbers come from Dance.java."""
import sys, os, re, json, wave, subprocess, tempfile, numpy as np
HERE=os.path.dirname(os.path.abspath(__file__))+'/../'; src=open(HERE+'src/ours/avatars/rig/Dance.java',encoding='utf8').read(); IN,OUT=5.7,5.2      # seconds of the two fades
num=lambda p: float(re.search(p,src).group(1)); bar=num(r'BAR = ([\d.]+)'); rnd=num(r'ROUND = ([\d.]+) \* BAR')*bar; rounds=int(num(r'ROUNDS = (\d+)')); length=num(r'LENGTH = ([\d.]+)'); sr=44100
raw=subprocess.run(['ffmpeg','-v','error','-ss',sys.argv[2],'-t',str(length),'-i',sys.argv[1],'-ac','2','-ar',str(sr),'-f','f32le','-'],check=True,capture_output=True).stdout; x=np.frombuffer(raw,np.float32).reshape(-1,2).astype(float)
t=np.arange(len(x))/sr; x=x*(np.sin(np.clip(t/IN,0,1)*np.pi/2)**2*np.cos(np.clip((t-(length-OUT))/OUT,0,1)*np.pi/2)**2)[:,None]; m=x.mean(1); k=min(2,.95/np.abs(m).max()); m=m*k; print('loudness raised by %.2f, mono keeps %.0f %% of the sound'%(k,100*np.sqrt((m**2).mean()/k**2/(x**2).mean())))
def save(p,a):
    o=wave.open(p,'w'); o.setnchannels(a.shape[1] if a.ndim>1 else 1); o.setsampwidth(2); o.setframerate(sr); o.writeframes((np.clip(a,-1,1)*32767).astype(np.int16).tobytes()); o.close()
if len(sys.argv)>3: save(sys.argv[3],m)
n=int(round(rnd*sr)); out=np.zeros(n*rounds)       # one channel, so that it comes from the jukebox
for i in range(rounds): out[i*n:i*n+len(m)]=m
w=os.path.join(tempfile.gettempdir(),'ours_disc.wav'); save(w,out); ogg=HERE+'res/assets/ours/sounds/our_dance.ogg'; subprocess.run(['ffmpeg','-v','error','-y','-i',w,'-map_metadata','-1','-c:a','libvorbis','-q:a','5',ogg],check=True); os.remove(w)
p=HERE+'res/data/ours/jukebox_song/our_dance.json'; j=json.load(open(p,encoding='utf8')); j['length_in_seconds']=round(rnd*rounds,2); open(p,'w',encoding='utf8',newline='\n').write(json.dumps(j,indent=2)+'\n'); print('%d rounds of %.3f s = %.2f s, %d bytes'%(rounds,rnd,rnd*rounds,os.path.getsize(ogg)))
