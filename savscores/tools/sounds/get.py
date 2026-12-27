import json,re,os,urllib.parse
from recipe import *
f=open('work/get.txt','w');n=0;tot=0
def files(repo): return {x['path']:x['size'] for x in json.load(open('t_'+repo.split('/')[1]+'.json'))['tree'] if x['type']=='blob'}
br={VS:'master',VC:'master'}
def add(repo,p,s):
  global n,tot
  o='src2/'+repo.split('/')[1]+'/'+p.replace('/','__'); os.makedirs(os.path.dirname(o),exist_ok=True)
  b='master' if repo.startswith(('sgossner','sfzinst')) and 'ganjo' not in repo else 'main'
  if repo==D: b='master'
  if not os.path.exists(o): f.write(f'url="https://raw.githubusercontent.com/{repo}/{b}/{urllib.parse.quote(p)}"\noutput="{o}"\n');n+=1;tot+=s
  return o
M={}
for (k,l),r in R.items():
  L=[(p,s,m) for p,s in files(r['repo']).items() if (m:=re.search(r['rx'],p))]
  if k.endswith('sax'): L=[x for i,x in enumerate(sorted(L)) if i%3==0 or i==len(L)-1]
  M[k+'-'+l]=[[add(r['repo'],p,s),m[1],m[2]] for p,s,m in L]; print(k,l,len(L),end='; ')
F=files(D)
for key,(d,nm,mics) in DR.items():
  for l in 'pf':
    got=[]
    for mic in mics.split():
      c=[p for p in F if p.startswith(f'Samples/{mic}/{d}/{mic}_{nm}_vl')]
      vl=lambda p:int(re.search(r'_vl(\d+)',p)[1])
      top=max(map(vl,c)); want=max(1,round(top*(.75 if l=='f' else .4))); c=sorted(p for p in c if vl(p)==want); got.append(add(D,c[0],F[c[0]]))
    M[f'drums-{l}:{key}']=got
F=files(VC)
for l,cl,cb in (('f','Claps/Clap_rr1.wav','Cowbells/Cowbell1_Normal_v3_rr1_Mid.wav'),('p','Claps/Clap_rr2.wav','Cowbells/Cowbell1_Normal_v2_rr1_Mid.wav')):
  for key,e in ((39,cl),(56,cb)): p=[x for x in F if x.endswith(e)][0]; M[f'drums-{l}:{key}']=[add(VC,p,F[p])]
json.dump(M,open('work/files.json','w'));print('\n',n,tot/1e6,'MB')
