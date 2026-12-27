import json,re,os,subprocess,struct,sys
import numpy as np
from scipy.signal import butter,sosfilt,resample_poly
from fractions import Fraction
from recipe import *
SR=44100; NN={'C':0,'D':2,'E':4,'F':5,'G':7,'A':9,'B':11}
M=json.load(open('work/files.json'))
def dec(p,ch): 
  b=subprocess.run(['ffmpeg','-v','error','-i',p,'-ac',str(ch),'-ar',str(SR),'-f','f32le','-'],capture_output=True).stdout
  return np.frombuffer(b,np.float32).reshape(-1,ch).astype(np.float64)
def pitch(x,lo,hi,pc=None):
  # the period in several windows, by normalized autocorrelation; the median
  out=[];fl,fh=440*2**((lo-70.5)/12),440*2**((hi-67.5)/12)
  W=int(max(.09,4/fl)*SR)
  for s in np.linspace(.12*SR,min(len(x)-W*2-1,1.6*SR),9).astype(int):
    if s<0: continue
    a=x[s:s+W*2]; n=len(a); F=np.fft.rfft(a,4*n); r=np.fft.irfft(abs(F)**2)[:n]
    c=np.concatenate([[0],np.cumsum(a*a)]); k=np.arange(n); e1=c[n-k]; e2=c[n]-c[k]; q=2*r/(e1+e2+1e-12)
    a0,a1=max(2,int(SR/fh)),min(int(SR/fl)+2,n-W//2)
    if a1<=a0+3: continue
    pk=[i for i in range(a0+1,a1-1) if q[i]>q[i-1] and q[i]>=q[i+1]]
    if not pk: continue
    m=max(q[i] for i in pk)
    if pc is not None:
      best=None
      for i in pk:
        md=69+12*np.log2(SR/i/440); d=abs((md-pc+6)%12-6)
        if d<.9 and q[i]>.86*m: best=i;break
      if best is None: continue
      i=best
    else: i=next(i for i in pk if q[i]>.9*m)
    d=(q[i-1]-q[i+1])/(2*(q[i-1]-2*q[i]+q[i+1])+1e-15); out.append((69+12*np.log2(SR/(i+d)/440),q[i]))
  if not out: return None,0,0
  v=np.array([o[0] for o in out]); med=np.median(v); return med,np.median([o[1] for o in out]),np.median(abs(v-med))*100
hp=butter(2,120,'hp',fs=SR,output='sos'); sh=butter(1,1800,'hp',fs=SR,output='sos')
def loud(x,a,b):
  y=x.mean(1)[int(a*SR):int(b*SR)]; y=sosfilt(hp,y)*.8+y*.2; y=y+sosfilt(sh,y)*.6; return np.sqrt(np.mean(y**2)+1e-12)
def env(x,ms=5):
  n=int(ms*SR/1000); y=x.mean(1); m=len(y)//n; return np.sqrt((y[:m*n].reshape(m,n)**2).mean(1)),n
def trim(x,kind):
  e,n=env(x); top=np.percentile(e[:int(2.5*SR/n)],95); on=np.argmax(e>top*(.05 if kind!='sus' else .16)); s=max(0,on*n-int((.003 if kind!='sus' else .02)*SR)); return x[s:]
def fades(x,i,o):
  a=int(i*SR);b=int(o*SR); x=x.copy(); x[:a]*=np.linspace(0,1,a)[:,None]; x[-b:]*=(np.cos(np.linspace(0,np.pi,b))[:,None]+1)/2; return x
def mp3(x,q=5):
  ch=x.shape[1]; return subprocess.run(['ffmpeg','-v','error','-f','f32le','-ar',str(SR),'-ac',str(ch),'-i','-','-c:a','libmp3lame','-q:a',str(q),'-f','mp3','-'],input=x.astype('<f4').tobytes(),capture_output=True).stdout
def pack(name,kind,notes):
  notes.sort(key=lambda n:n[0]); hd=[];off=0
  for m,g,b in notes: hd.append([round(float(m),3),round(float(g),3),off,len(b)]);off+=len(b)
  h=json.dumps(dict(kind=kind,notes=hd),separators=(',',':')).encode(); 
  while len(h)%4:h+=b' '
  open(f'build/{name}.bin','wb').write(struct.pack('<I',len(h))+h+b''.join(n[2] for n in notes)); return off
def note(p,pc,r,verbose=''):
  ch=2 if r.get('st') else 1; x=trim(dec(p,ch),r['kind']); m,q,j=pitch(x.mean(1),r['lo'],r['hi'],pc)
  if m is None: print('  NO PITCH',verbose,p); return None
  mx=r.get('max',3.4); T=len(x)/SR
  if r['kind']=='struck': mx=min(mx,max(.8,mx*2**(-(m-50)/30)))
  x=x[:int(mx*SR)]; e,n=env(x,20); pk=e.max()
  if r['kind']=='struck': # up to where it has died away
    al=np.nonzero(e>pk*.003)[0]; x=x[:min(len(x),(al[-1]+2)*n)]
  else: # a held note: out with what comes after the player let go
    st=np.median(e[int(.3*SR/n):int(1.2*SR/n)] if len(e)>40 else e); al=np.nonzero(e>st*.45)[0]; x=x[:min(len(x),(al[-1])*n)]
  L=loud(x,0,.5) if r['kind']=='struck' else loud(x,.15,1.8)
  P=abs(x).max(); return dict(m=m,q=q,j=j,x=x,L=L,P=P,T=len(x)/SR)
if __name__=='__main__':
  only=sys.argv[1:]; tot=0
  for key,L in M.items():
    if key.startswith('drums'): continue
    n,l=key.rsplit('-',1); r=R.get((n,l)); 
    if only and n not in only: continue
    res=[]
    for f in L:
      p,a,b=f; pc=None
      if a: pc=(NN[a[0]]+(a[1:]=='#')-(a[1:]=='b'))%12
      if n=='epiano' and not re.search(r'_4\d\d-mono',p): continue
      d=note(p,pc,r)
      if d: d['n']=(a+b) or p[-12:-5]; res.append(d)
    res.sort(key=lambda d:d['m'])
    print(key,' '.join(f"{d['n']}={d['m']:.2f}{'!' if d['q']<.9 else ''}{'~' if d['j']>15 else ''}/{20*np.log10(d['L']):.0f}dB/{d['T']:.1f}s" for d in res),flush=True)
