from locucao import *
import json,subprocess,functools,io,math,textwrap
import numpy as np
from scipy import signal
L=P/'lab'
ROOT=P.parents[1]
AS=ROOT/'games'
T=AS/'telhas-e-tambores/assets'
M=AS/'mare-de-cores/assets'
O=AS/'orbita-de-mel/Content'
PS=P/'entrega/YouTube'
PS.mkdir(parents=True,exist_ok=True)
NOMES={'curto':'01-Trailer','tour':'02-Por-dentro-da-GameIDE','aula':'03-Primeiro-Compasso','short':'04-Shorts'}
F=30
R=48000
def nome(id,ext):return PS/(NOMES[id]+'.'+ext)
def voiceid(id):return 'curto' if id=='short' else id
def video(name):return L/{'t':'telhas','m':'mare','o':'orbita'}[name]/'gameplay.mp4'
@functools.lru_cache(None)
def meta(n):return json.loads((L/'tomadas'/n/'take.json').read_text())
def item(s):
    name,a,b,mode=(s.split(':')+['','',''])[:4]
    if name in ('capa','fim','vinheta'):return (name,0,1,'')
    dur=35 if name in ['t','m','o'] else meta(name)['length']
    return name,float(a or 0),min(dur,float(b or dur)),mode
def faixas(id):
    base=voiceid(id)
    fast=base=='curto'
    start=0
    cap=0
    shots=[];lines=[];chap=[];scripts=list(cenas(base))
    for i,(takes,label,t,section) in enumerate(scripts):
        words=t.split()
        if section:
            cap+=1
            chap.append((start,section))
            if cap>1 and not fast:
                shots.append((start,51,('vinheta',0,1,''),section,cap,i))
                start+=51
        path=voz(t,1.04 if fast else 1.)
        with wave.open(str(path)) as f: dur=f.getnframes()/f.getframerate()
        pre=.24 if fast else .34
        post=.34 if fast else .45
        if i==0:pre=.62
        if i==len(scripts)-1:post=2.4
        frames=round((pre+dur+post)*F)
        if takes.startswith('partida:') and base=='aula':
            _,a,b,_=item(takes);frames=max(frames,int((b-a)*F))
        lines.append((round(start+pre*F),round(dur*F),path,t,cap))
        sh=takes.split()
        for j,k in enumerate(sh):
            a,b=round(frames*j/len(sh)),round(frames*(j+1)/len(sh))
            shots.append((start+a,b-a,item(k),label if not j or id=='short' else '',cap,i))
        start+=frames
    return shots,lines,chap,start
def ts(t):
    t=max(0,round(t*1000))
    return f'{t//3600000:02}:{t//60000%60:02}:{t//1000%60:02},{t%1000:03}'
def formatar(t):
    chunks=[]
    while t:
        if len(textwrap.wrap(t,40))<=2:chunks.append(t);break
        target=min(71,round(len(t)/math.ceil(len(t)/68)))
        opts=[m.start() for m in re.finditer(r'\s+',t) if 15<m.start()<=73 and len(t)-m.start()>13]
        k=min(opts,key=lambda i:abs(target-i)-(15 if t[i-1] in '.,?!' else 0))
        chunks.append(t[:k]);t=t[k+1:]
    return ['\n'.join(textwrap.wrap(t,40)) for t in chunks]
def srt(id,lines):
    out=[]
    for start,dur,path,t,cap in lines:
        chunks=formatar(t)
        total=sum(map(len,chunks));a=0
        for s in chunks:
            b=a+len(s)
            out.append(f'{len(out)+1}\n{ts((start+dur*a/total)/F)} --> {ts((start+dur*b/total)/F-.012)}\n{s}\n')
            a=b
    nome(id,'pt-BR.srt').write_text('\n'.join(out),encoding='utf-8')
def desc(id,chap):
    title={'curto':'Um gato, um cardume e uma abelha | 3 jogos na GameIDE','tour':'Por dentro da GameIDE | Como fazer jogos 2D com LÖVE, Solar2D e MonoGame','aula':'Crie um jogo de ritmo do zero na GameIDE | Lua e LÖVE passo a passo','short':'O que esses 3 jogos têm em comum? #Shorts'}[id]
    intro={'curto':'Um salto no tambor, quatro caminhos debaixo d’água e uma órbita perfeita. Veja os três jogos em movimento e conheça os editores por trás deles.','short':'Telhas e Tambores, Maré de Cores e Órbita de Mel em menos de um minuto.','tour':'Acompanhe três projetos jogáveis, dos primeiros pixels ao arquivo .love. Veja o mesmo editor de animação com Lua e C#, explore o mapa por camadas e acompanhe o teste das mecânicas.','aula':'Faça o Batuque acertar oito notas no telhado. Comece pelo modelo vazio de LÖVE e experimente o jogo usando o toque, o clique ou a barra de espaço. A oficina inclui arte, som e quatro versões progressivas do código.'}[id]
    body=title+'\n\n'+intro+'\n'
    if len(chap)>1:
        body+='\n'+'\n'.join(f'{s//F//60:02}:{s//F%60:02} {label}' for s,label in chap)+'\n'
    body+='\nArte, jogos e trilhas originais do Estúdio Aurora. Narração sintética em português do Brasil com Kokoro.\n\n#GameIDE #GameDev #PixelArt\n'
    nome(id,'txt').write_text(body,encoding='utf-8')
def norm(a,db=-20):
    return a*(10**(db/20)/(np.sqrt(np.mean(a*a))+.000001))
@functools.lru_cache(30)
def read(path):
    return np.frombuffer(subprocess.check_output(['ffmpeg','-v','error','-i',str(path),'-vn','-ar',str(R),'-ac','2','-f','f32le','-']),dtype='<f4').reshape(-1,2)
def audio(id,shots,lines,chap,num):
    mix=np.zeros((num*(R//F),2),np.float32)
    dry=np.zeros(len(mix),np.float32)
    def add(s,a,ramp=.008,tail=.05):
        k=round(s*R)
        if k>=len(mix):return
        a=a[:len(mix)-k].copy()
        w=min(len(a),round(ramp*R))
        if w:a[:w]*=np.linspace(0,1,w)[:,None]
        w=min(len(a),round(tail*R))
        if w:a[-w:]*=np.linspace(1,0,w)[:,None]
        mix[k:k+len(a)]+=a
    for st,dur,f,t,c in lines:
        with wave.open(str(f)) as w:
            a=np.frombuffer(w.readframes(w.getnframes()),dtype='<i2').astype('f4')/32768
        a=signal.resample_poly(a,2,1)
        a=signal.sosfilt(signal.butter(2,82,fs=R,btype='highpass',output='sos'),a)
        a=norm(a,-17)
        a=np.tanh(a*1.23)*.93
        k=st*R//F
        dry[k:k+len(a)]=a
    fast=voiceid(id)=='curto'
    # Alternate the games' instrumental themes at chapter boundaries.
    if fast:sections=[(0,'t'),(shots[9][0],'m'),(next(st for st,_,it,*_ in shots if it[0]=='abelha'),'o'),(next(st for st,_,it,*_ in shots if it[0]=='etapa2'),'t')]
    else:sections=[(t,k) for (t,label),k in zip(chap,'tmttomtmt' if id=='aula' else 'ttttmomtt')]
    songs={'t':T/'cortejo.wav','o':O/'jardim.wav','m':M/'sons/correnteza.wav'}
    for j,(start,song) in enumerate(sections):
        end=sections[j+1][0] if j+1<len(sections) else num
        a=read(songs[song]);n=(end-start)*R//F
        a=norm(np.tile(a,(math.ceil(n/len(a)),1))[:n],-23 if fast else -26)
        add(start/F,a,.1,.52 if j<len(sections)-1 else 2)
    def fx(path,t,db=-27):
        a=read(path)
        add(t,norm(a,db),.0005,.018)
    for st,n,(name,a,b,mode),label,cap,i in shots:
        s=st/F
        if name in ('capa','vinheta','fim'):
            fx(O/'pouso.wav',s+.03,-25)
            fx(T/'nota.wav',s+.17,-29)
        elif name=='partida':
            for x in (3.08,4.58,6.08,7.58,9.08,10.58,12.08,13.58):
                if a<x<b:fx(T/'nota.wav',s+(x-a)/(b-a)*n/F,-26)
        elif name in ('o','m','t'):
            if name=='t':
                for hit in [2.77,5.67,11.6,15.38,16.83,20.15,22.48,24.8,27.13]:
                    if a<hit<b:fx(T/'tambor.wav',s+(hit-a)/(b-a)*n/F,-23.5)
            else:
                path=L/('orbita/frames/efeitos.wav' if name=='o' else 'mare/efeitos.wav')
                snd=read(path)[int(a*R):int(b*R)]
                if len(snd)>0:
                    out=signal.resample(snd,round(n*R/F),axis=0)
                    add(s,np.clip(norm(out,-31),-.15,.15),.002,.05)
        elif not name.startswith('lua'):
            last=-5
            for t,x,y,ev in meta(name)['events']:
                if ev not in ['click','down'] or not a<t<b:continue
                z=(t-a)/(b-a)*n/F
                if z-last<.62:continue
                last=z
                if name=='onda' and t>1:fx(T/'nota.wav',s+z,-32)
                elif name=='bolha' and t>2:fx(M/'sons/bolha.wav',s+z,-32)
                elif name=='arrastar':fx(M/'sons/par.wav',s+z,-34)
                else:
                    d=np.linspace(0,.055,int(.055*R));sig=np.sin(2*np.pi*(905*d-3640*d*d))*np.exp(-d*97)*.045
                    add(s+z,np.stack([sig,sig],1),.001,.01)
    # Duck music and game sound while the narrator is speaking.
    from scipy.ndimage import maximum_filter1d,gaussian_filter1d
    env=maximum_filter1d(abs(dry).reshape(-1,400).max(axis=1)>0.02,size=22)
    gain=1-.45*gaussian_filter1d(env.astype(float),sigma=8)
    mix*=np.repeat(gain,400)[:,None]
    mix+=dry[:,None]
    mix[-R:]*=np.linspace(1,0,R)[:,None]
    output=L/(id+'mix.wav')
    with wave.open(str(output),'wb') as f:
        f.setparams((2,2,R,0,'NONE','uncompressed'))
        f.writeframes(np.clip(mix*30800,-32767,32767).astype('<i2').tobytes())
    print('som',id,num/F,'pico',np.max(np.abs(mix)))
    subprocess.run(['ffmpeg','-v','error','-y','-i',str(output),'-af','loudnorm=I=-15:TP=-1.7:LRA=8','-ar',str(R),'-c:a','aac','-b:a','256k',str(L/(id+'.m4a'))],check=True)
if __name__=='__main__':
    for id in sys.argv[1:]:
        seq,lines,ch,n=faixas(id)
        srt(id,lines)
        desc(id,ch)
        audio(id,seq,lines,ch,n)
        if id=='curto':
            srt('short',lines)
            desc('short',ch)
            (L/'short.m4a').write_bytes((L/'curto.m4a').read_bytes())