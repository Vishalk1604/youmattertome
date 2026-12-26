"""The song for the website, one round of the dance long: python tools/mc/song.py song start  ->  public/world/dance.mp3
Cut and fades are those of the music disc (mod/tools/disc.py); the numbers come from src/engine/dance.js. Two channels, because here it does not have to come from one block."""
import sys, os, re, subprocess, numpy as np
ROOT=os.path.dirname(os.path.abspath(__file__))+'/../../'; src=open(ROOT+'src/engine/dance.js',encoding='utf8').read(); num=lambda p: float(re.search(p,src).group(1)); length=num(r'LENGTH = ([\d.]+)'); rnd=num(r'ROUND = ([\d.]+) \* BAR')*num(r'BAR = ([\d.]+)'); IN,OUT,sr=5.7,5.2,44100
raw=subprocess.run(['ffmpeg','-v','error','-ss',sys.argv[2],'-t',str(length),'-i',sys.argv[1],'-ac','2','-ar',str(sr),'-f','f32le','-'],check=True,capture_output=True).stdout; x=np.frombuffer(raw,np.float32).reshape(-1,2).astype(float); t=np.arange(len(x))/sr
x=x*(np.sin(np.clip(t/IN,0,1)*np.pi/2)**2*np.cos(np.clip((t-(length-OUT))/OUT,0,1)*np.pi/2)**2)[:,None]; k=min(2,.92/np.abs(x).max()); out=np.zeros((int(round(rnd*sr)),2),np.float32); out[:len(x)]=x*k; to=ROOT+'public/world/dance.mp3'
subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ac','2','-ar',str(sr),'-i','-','-map_metadata','-1','-c:a','libmp3lame','-b:a','128k',to],input=out.tobytes(),check=True); print('%.3f s, louder by %.2f, %d KB'%(len(out)/sr,k,os.path.getsize(to)/1024))
