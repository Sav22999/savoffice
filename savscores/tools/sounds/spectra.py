# the spectra of the recorded notes, for the modelled sound (assets/timbres.js)
import json,struct,subprocess,numpy as np
SR=44100
def rd(n):
  b=open(f'build/{n}-f.bin','rb').read(); k=struct.unpack('<I',b[:4])[0]; h=json.loads(b[4:4+k]); out=[]
  for m,g,o,l in h['notes']:
    r=subprocess.run(['ffmpeg','-v','error','-f','mp3','-i','-','-ac','1','-ar',str(SR),'-f','f32le','-'],input=b[4+k+o:4+k+o+l],capture_output=True).stdout; out.append((m,np.frombuffer(r,np.float32).astype(float)))
  return h['kind'],out
def spec(x,t,w): 
  a=x[int(t*SR):int((t+w)*SR)]; a=a*np.hanning(len(a)); N=1<<17; return abs(np.fft.rfft(a,N))*2/a.size*2
def harm(S,f0,B,N):
  o=[]; bw=SR/(1<<17)
  for n in range(1,N+1):
    f=n*f0*np.sqrt(1+B*n*n); 
    if f>13000: break
    d=max(3,int(f0*.22/bw)); i=int(f/bw); seg=S[max(0,i-d):i+d+1]; o.append(seg.max())
  return np.array(o)
def fitB(S,f0):
  best=(0,0)
  for B in [0]+list(np.geomspace(2e-5,2e-2,70)):
    bw=SR/(1<<17); s=0
    for n in range(2,14):
      f=n*f0*np.sqrt(1+B*n*n)
      if f>9000: break
      i=int(round(f/bw)); s+=np.log10(S[max(0,i-3):i+4].max()+1e-9)
    if B==0 or s>best[0]+.15: best=(s,B)
  return best[1]
T={}
for n in 'piano epiano harpsichord harp guitar ukulele mandolin eguitar bassguitar'.split():
  _,L=rd(n); L=[x for i,x in enumerate(L) if i%max(1,round(len(L)/8))==0]; R=[]
  for m,x in L:
    f0=440*2**((m-69)/12); w=max(.12,8/f0); S=spec(x,.03,w); B=fitB(spec(x,.05,max(.4,w)),f0); a=harm(S,f0,B,32); t2=min(.9,len(x)/SR*.35); b=harm(spec(x,.03+t2,w),f0,B,32)
    q=np.maximum(.05,np.minimum(12,t2/np.log(np.maximum(1.02,a/np.maximum(b,1e-7))))); db=np.maximum(-70,20*np.log10(a/a.max()+1e-9)); keep=np.nonzero(db>-62)[0]; k=keep[-1]+1
    R.append([round(m),round(B*1e6),[int(round(-v)) for v in db[:k]],[int(round(v*100)) for v in q[:k]]])
  T[n]=R; print(n,[(r[0],r[1],len(r[2])) for r in R], R[len(R)//2][2][:10],R[len(R)//2][3][:10])
for n in 'organ accordion choir violin viola cello contrabass piccolo flute recorder oboe clarinet bassoon sopsax altosax tenorsax barisax trumpet horn trombone tuba'.split():
  _,L=rd(n); L=[x for i,x in enumerate(L) if i%max(1,round(len(L)/7))==0]; R=[]
  for m,x in L:
    f0=440*2**((m-69)/12); w=max(.25,10/f0); n0=np.arange(.35,max(.4,len(x)/SR-w-.1),.22); H=[harm(spec(x,t,w),f0,0,40) for t in n0]; a=np.sqrt(np.mean(np.array(H)**2,0)); db=20*np.log10(a/a.max()+1e-9); k=np.nonzero(db>-60)[0][-1]+1
    R.append([round(m),0,[int(round(-max(v,-70))) for v in db[:k]]])
  T[n]=R; print(n,[(r[0],len(r[2])) for r in R],R[len(R)//2][2][:12])
json.dump(T,open('work/timbres.json','w'),separators=(',',':')); print(len(json.dumps(T,separators=(',',':'))))
