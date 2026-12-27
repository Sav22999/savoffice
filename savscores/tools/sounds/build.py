from proc import *
TIMP=[37.98,38.97+.6,42,43-.6,45,46-.5,47+.5,49+.3,53-.2,55-.5,57-.2]
def prep(x,kind):
  if kind=='sus': # its beginning: on the beat, whatever the player took to get to the full sound
    e,h=env(x,10); st=np.median(e[30:150]) if len(e)>60 else np.median(e); k=int(np.argmax(e>.7*st))*h; x=x[max(0,k-int(.08*SR)):]
    return fades(x,.022,.03)
  return fades(x,.001,.12)
def hnr(x,m):
  y=x.mean(1)[int(.3*SR):int(1.5*SR)]
  if len(y)<SR//3: return 99
  S=abs(np.fft.rfft(y*np.hanning(len(y))))**2; f=np.fft.rfftfreq(len(y),1/SR); f0=440*2**((m-69)/12); d=abs(f/f0-np.round(f/f0)); w=min(.3,.05+4/f0); b=(f>f0*.6)&(f<9000)
  return 10*np.log10(S[b&(d<=.2)].sum()/(S[b&(d>.2)].sum()+1e-20))
def one(key,L,r,extra=None):
  n,l=key.rsplit('-',1); res=[]
  for i,(p,a,b) in enumerate(L):
    pc=(NN[a[0]]+(a[1:]=='#')-(a[1:]=='b'))%12 if a else None
    ch=2 if r.get('st') else 1
    if extra:
      m,nom=extra[i],None; x=trim(dec(p,ch),r['kind'])
      if key.startswith('choir'): # sung a little flat here and there
        q=pitch(x.mean(1),m-2,m+2,m%12); m=q[0] if q[0] and abs(q[0]-m)<.5 else m
    else:
      x=trim(dec(p,ch),r['kind']); m,q,j=pitch(x.mean(1),r['lo'],r['hi'],pc); nom=12*int(b)+pc if a and b else None
    if n=='bassguitar' and a=='F': m=28.99 # its lowest F: the ear of pitch() hears the octave
    res.append([p,m,nom,x,pc])
  off=[round((m-nom)/12)*12 for _,m,nom,_,_ in res if m is not None and nom is not None]
  off=max(set(off),key=off.count) if off else 0
  if 'off' in r: off=r['off']
  notes=[];rep=[]
  for p,m,nom,x,pc in sorted(res,key=lambda z:(z[1] or 0)):
    if nom is not None:
      N=nom+off
      if m is None or abs(m-N)>.6: rep.append(f'{N}: heard {m and round(m,1)}'); m=N
      if n in('piano',): m=N  # its own stretched tuning stays
    if m is None or m<r['lo']-3 or m>r['hi']+3: rep.append(f'out {m}'); continue
    if r.get('step') and notes and m-notes[-1][0]<r['step']: continue
    mx=r.get('max',3.3); mx=min(mx,max(.8,mx*2**(-(m-50)/30))) if r['kind']=='struck' else mx
    x=prep(x,r['kind'])[:int(mx*SR)] if r['kind']=='struck' else prep(x[:int((mx+.6)*SR)],'sus')[:int(mx*SR)]
    e,h=env(x,20)
    if r['kind']=='struck': al=np.nonzero(e>e.max()*.003)[0]; x=x[:min(len(x),(al[-1]+2)*h)]
    else: st=np.median(e[8:60]); al=np.nonzero(e>st*.5)[0]; x=x[:min(len(x),(al[-1]-1)*h)]
    x=fades(x,.0005,.1 if r['kind']=='struck' else .02)
    H=hnr(x,m)
    nr=r.get('nr')
    if nr:
      y=subprocess.run(['ffmpeg','-v','error','-f','f32le','-ar',str(SR),'-ac',str(x.shape[1]),'-i','-','-af',f'volume={.5/abs(x).max()},afftdn=nr={nr}:nf=-50:tn=1','-f','f32le','-'],input=x.astype('<f4').tobytes(),capture_output=True).stdout
      x=np.frombuffer(y,np.float32).reshape(-1,x.shape[1]).astype(float)
    Lo=loud(x,0,.5) if r['kind']=='struck' else loud(x,.15,1.8); P=abs(x).max(); g=.1/Lo*P/.85
    notes.append((m,g,mp3(x*.85/P,r.get('q',5)))); rep.append(f'{m:.2f}/{len(x)/SR:.1f}s/{H:.0f}/g{g:.2f}')
  s=pack(key,r['kind'],notes); print(f'{key} {s//1024}K:',' '.join(rep),flush=True)
def fluid(key,dirn,lo,hi,kind,**o):
  fs=[[f'dl/{dirn}/{m}.mp3','','',m] for m in range(-(-lo//3)*3,hi+1,3) if os.path.exists(f'dl/{dirn}/{m}.mp3')]
  r=dict(kind=kind,lo=lo,hi=hi,**o); one(key,[f[:3] for f in fs],r,[f[3] for f in fs])
def drums(l):
  notes=[]
  for key,paths in M.items():
    if not key.startswith('drums-'+l): continue
    k=int(key.split(':')[1]); w={'kickmic':1,'mid':.7,'oh':.7}; T=None
    for p in paths:
      x=dec(p,2); mic=re.search(r'Samples__(\w+?)__',p); x=x*w.get(mic[1] if mic else '',1); T=x if T is None else T[:min(len(T),len(x))]+x[:min(len(T),len(x))]
    x=trim(T,'drum')[:int({49:2.8,52:2.6,51:1.8,46:1.1}.get(k,1.1)*SR)]
    e,h=env(x,10); al=np.nonzero(e>e.max()*.004)[0]; x=fades(x[:min(len(x),(al[-1]+2)*h)],.0005,.15 if len(x)>.5*SR else .03); P=abs(x).max(); Lo=loud(x,0,.12); notes.append((k,.1/Lo*P/.85,mp3(x*.85/P))); print(k,f'{len(x)/SR:.2f}s g{notes[-1][1]:.2f}',end=' ')
  print('drums-'+l,pack('drums-'+l,'drum',notes)//1024,'K')
if __name__=='__main__':
  only=sys.argv[1:]
  go=lambda k: not only or k in only
  bs=M.pop('bassoon_-f'); M['bassoon-f']+= [f for f in bs if f[1]+f[2] in('A#0','C#1','F1','D#4')]
  M['epiano-f']+=[f for f in M.pop('epiano_-f') if f[1]+f[2] not in('C4','D4','F4')]
  for key,L in M.items():
    n=key.rsplit('-',1)[0]
    if key.startswith('drums') or not go(n): continue
    r=R[n,key[-1]]
    if n=='timpani': L=sorted(L); one(key,L,r,TIMP)
    else: one(key,L,r)
  if go('viola'): # the viola: the solo violin a third lower, with its body (so larger), over the range of the viola
    import shutil; b=open('build/violin-f.bin','rb').read(); n=struct.unpack('<I',b[:4])[0]; h=json.loads(b[4:4+n])
    notes=[(m-5,g,b[4+n+o:4+n+o+l]) for m,g,o,l in h['notes'] if m-5<90]
    out=[]
    for m,g,d in notes: # played slower by 5 semitones: the sample itself is resampled, so that its name is its pitch
      open('work/v.mp3','wb').write(d); x=dec('work/v.mp3',1); y=resample_poly(x,1335,1000,axis=0)[:int(3.3*SR)]; y=fades(y,.02,.02); P=abs(y).max(); out.append((m,.1/loud(y,.15,1.8)*P/.85,mp3(y*.85/P)))
    print('viola',pack('viola-f','sus',out)//1024,'K')
  if go('choir'): fluid('choir-f','choir_aahs',36,86,'sus',st=1)
  if go('mandolin'): fluid('mandolin-f','acoustic_guitar_steel',52,96,'struck',max=3)
  if go('drums'): drums('f'); drums('p')
