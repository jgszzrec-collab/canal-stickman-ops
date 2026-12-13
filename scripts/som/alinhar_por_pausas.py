# Alinhamento texto-áudio sem transcrição: casa orações do roteiro com os trechos de fala entre pausas (ffmpeg silencedetect)
# e distribui as palavras por sílabas. Uso: python3 alinhar_por_pausas.py voz.mp3 texto.txt palavras.json
import re, subprocess, json, sys
TEXTO = open(sys.argv[2]).read()
out = subprocess.run(['ffmpeg','-hide_banner','-i',sys.argv[1],'-af','silencedetect=noise=-38dB:d=0.2','-f','null','-'],capture_output=True,text=True).stderr
ev = re.findall(r'silence_(start|end): ([0-9.]+)', out)
dur = float(subprocess.run(["ffprobe","-v","error","-show_entries","format=duration","-of","csv=p=0",sys.argv[1]],capture_output=True,text=True).stdout)
segs=[]; cur=0.0
for k,v in ev:
    v=float(v)
    if k=='start':
        if v-cur>0.05: segs.append((cur,v))
    else: cur=v
if dur-cur>0.05: segs.append((cur,dur))
V='aeiouáéíóúâêôãõày'
def syl(w):
    w=w.lower(); w=re.sub(r'[^a-záéíóúâêôãõàçü]','',w)
    n=len(re.findall(r'[aeiouáéíóúâêôãõà]+',w))
    # hiatos comuns
    n+=len(re.findall(r'(ia|ua|ea|eo|io)(?![aeiou])',w))*0  
    return max(1,n)
# clauses
cl=[c.strip() for c in re.split(r'(?<=[.,:!?"])\s+',TEXTO.replace('\n',' ')) if c.strip()]
cs=[sum(syl(w) for w in c.split()) for c in cl]
N,M=len(cl),len(segs)
sd=[b-a for a,b in segs]
best=None
for rate in [x/100 for x in range(380,700,5)]:
    INF=1e18; D=[[INF]*(M+1) for _ in range(N+1)]; P={}
    D[0][0]=0
    for i in range(N+1):
        for j in range(M+1):
            if D[i][j]>=INF: continue
            for a in range(1,6):
                for b in range(1,5):
                    if a>1 and b>1: continue
                    if i+a>N or j+b>M: continue
                    s=sum(cs[i:i+a]); d=sum(sd[j:j+b])
                    c=(d-s/rate)**2 + 0.15*(b-1)+0.05*(a-1)
                    if D[i][j]+c<D[i+a][j+b]: D[i+a][j+b]=D[i][j]+c; P[(i+a,j+b)]=(i,j)
    if best is None or D[N][M]<best[0]: best=(D[N][M],rate,P)
cost,rate,P=best
blocks=[]; ij=(N,M)
while ij!=(0,0):
    pi,pj=P[ij]; blocks.append((pi,ij[0],pj,ij[1])); ij=(pi,pj)
blocks.reverse()
words=[]
for i0,i1,j0,j1 in blocks:
    ws=[w for c in cl[i0:i1] for w in c.split()]
    ss=[syl(w) for w in ws]; tot=sum(ss)
    # map syllable positions across speech time of segments j0..j1
    sp=segs[j0:j1]; L=sum(b-a for a,b in sp)
    def at(x):
        x*=L
        for a,b in sp:
            if x<=b-a+1e-9: return a+x
            x-=b-a
        return sp[-1][1]
    acc=0
    for w,s in zip(ws,ss):
        words.append({'w':w,'t':round(at(acc/tot),3),'ate':round(at((acc+s)/tot),3)}); acc+=s
    print(f"{segs[j0][0]:6.2f}-{segs[j1-1][1]:6.2f} | {' '.join(cl[i0:i1])}")
print('rate',rate,'cost',cost,file=sys.stderr)
json.dump(words,open(sys.argv[3],'w'),ensure_ascii=False,indent=0)
