from roteiro import *
import numpy as np
from scipy import signal,ndimage
SR=48000
rng=np.random.default_rng(114)
def hz(m):return 440*2**((m-69)/12)
def env(t,attack=.003,release=6):return (1-np.exp(-t/attack))*np.exp(-t*release)
def filtro(a,f,mode='lowpass'):
    return signal.sosfilt(signal.butter(2,f,fs=SR,output='sos',btype=mode),a).astype('f4')
def normal(a,db):
    level=np.mean(a*a)**.5
    return np.zeros_like(a) if level<.00004 else a*(10**(db/20)/level)
def instante(seg):return np.arange(round(SR*seg),dtype='f4')/SR
def pulso(f,t):return np.sin(np.pi*2*f*t)
def inserir(mix,clip,s,v=1,pan=0,fade=.008,out=.035):
    idx=int(s*SR+.5)
    if idx>=len(mix):return
    a=clip[:len(mix)-idx].astype('f4',copy=True)*v
    if len(a.shape)==1:a=np.column_stack((a*(1-pan)**.5,a*(1+pan)**.5))
    for src,t in [(a,fade),(a[::-1],out)]:
        n=min(len(a),int(t*SR))
        if n:src[:n]*=np.linspace(0,1,n)[:,None]
    mix[idx:idx+len(a)]+=a
def escrever(path,a):
    with wave.open(str(path),'wb') as f:
        f.setparams((2,2,SR,0,'NONE','n'))
        f.writeframes((np.clip(a,-1,1)*32761).astype('<i2').tobytes())
@lru_cache(20)
def ler(path):
    if path.suffix=='.wav':
        with wave.open(str(path)) as f:
            if f.getsampwidth()==2:
                y=np.frombuffer(f.readframes(f.getnframes()),dtype='<i2').reshape(-1,f.getnchannels())/32768.0
                sr=f.getframerate()
                if sr!=SR:
                    m=math.gcd(sr,SR)
                    y=signal.resample_poly(y,SR//m,sr//m,axis=0)
                return np.repeat(y,2,axis=1).astype('f4') if y.shape[1]==1 else y.astype('f4')
    return np.frombuffer(subprocess.check_output(['ffmpeg','-v','error','-i',str(path),'-vn','-ac','2','-ar','48000','-f','f32le','-']),dtype='<f4').reshape(-1,2)
def trilha():
    # Original 16-bar instrumental, Latin percussion, picked bass and electric keys.
    beat=60/108
    bus=np.zeros((round(beat*64*SR),2),'f4')
    chords=[(38,[57,60,64,65]),(43,[58,62,65,69]),(36,[55,59,62,64]),(41,[57,60,64,67]),
            (34,[53,57,60,62]),(33,[55,58,61,64]),(38,[53,57,60,64]),(40,[55,59,62,65])]
    t=instante(.48)
    k=(pulso(51,t+0.279*(1-np.exp(-30*t))/10)+.09*pulso(490,t)*np.exp(-118*t))*env(t,.00064,10)
    clap=(filtro(rng.normal(size=len(t)),1600,'highpass')*.32+.35*pulso(213,t))*env(t,.0007,19)
    shaker=filtro(rng.normal(size=len(t)),8000,'highpass')*env(t,.002,39)
    rim=(pulso(738,t)+.8*pulso(1253,t)+.3*pulso(1630,t))*env(t,.00058,70)
    for m in range(16):
        base,notes=chords[m%8]
        def play(part,a,vol,pan=0):inserir(bus,a,beat*(m*4+part),vol,pan,.0002,.015)
        for j in [0,1.75,2.5]:play(j,k,.54)
        for j in [.75,2.75,3.5]:play(j,clap,.31 if j!=3.5 else .13,.13)
        for j in [0,.75,1.5,2.5,3.25]:play(j,rim,.071,-.45)
        for j in range(16):
            play(j/4+(.018 if j%2 else 0),shaker,.098 if j%4==2 else .049,.42 if j%2 else -.26)
        for j,q,d in [(0,base,.87),(.99,base+7,.46),(1.74,base+12,.54),(2.5,base,.75),(3.51,base+7,.36)]:
            t=instante(d*beat)
            f=hz(q)
            a=(pulso(f,t)+.31*pulso(f*2,t)+.11*pulso(f*3,t))*env(t,.004,4.2)
            play(j,np.tanh(a*1.27),.52)
        for j in [.0,1.51,2.26,3.51]:
            t=instante(.76 if j==0 else .36)
            for idx,n in enumerate(notes):
                f=hz(n)
                a=np.sin(2*np.pi*f*t+.73*pulso(f*2,t)*np.exp(-8*t))*env(t,.004,5 if j==0 else 9)
                play(j+.009*idx,a,.105,.62*(idx-1.5)/2)
        if m%4 in [0,1,3]:
            for j,add in zip([.45,.8,1.28,2.03,2.5,3.0],[0,1,3,2,1,0] if m%4==0 else [1,3,2,1,2,3]):
                f=hz(notes[add]+12)
                t=instante(.64)
                a=(pulso(f,t)+.39*pulso(2*f,t)+.14*pulso(3*f,t))*env(t,.008,6.8)
                play(j,a,.135,-.29)
                play(j+.38,a,.038,.66)
    escrever(L/'orla.wav',np.tanh(bus*.8))
def fx_transicao():
    t=instante(.43);a=filtro(rng.normal(size=len(t)),2100)*env(t,.075,10)
    for j in (.08,.118,.158,.191,.227,.256):
        a+=.14*np.where(t>j,pulso(803,t-j)*np.exp(-118*np.maximum(t-j,0)),0)
    return a
def mixar(sc):
    seq,vozes,ch,n=eventos(sc)
    size=n*(SR//FPS)
    mix=np.zeros((size,2),dtype='f4')
    voz=np.zeros(size,dtype='f4')
    for idx,dur,t,k in vozes:
        sound=ler(file(t))[:,0]
        sound=filtro(sound,90,'highpass')
        # Gentle de-essing, then a soft peak limiter.
        high=filtro(sound,6350,'highpass')
        sound-=.27*high
        sound=normal(sound,-17.5)
        sound=np.tanh(1.21*sound)*.945
        if k=='m6':
            split=round(1.44*SR)
            sound=np.concatenate((sound[:split],np.zeros(PAUSA_SONAR*SR//FPS,'f4'),sound[split:]))
        start=idx*(SR//FPS)
        voz[start:start+len(sound)]+=sound
    if not (L/'orla.wav').is_file():trilha()
    songs=[L/'orla.wav',game('asfalto')/'assets/verao.wav',game('mare')/'assets/radio.wav',game('frequencia')/'Content/sintonia.wav',L/'orla.wav']
    for ii,(st,label) in enumerate(ch):
        end=ch[ii+1][0] if ii<len(ch)-1 else n
        source=ler(songs[ii]);nfx=(end-st)*1600
        layer=normal(np.tile(source,(math.ceil(nfx/len(source)),1))[:nfx],-22.5 if sc=='chamada' or ii in [0,4] else -24.4)
        inserir(mix,layer,st/FPS,fade=.095,out=(.41 if ii<len(ch)-1 else 2.15))
    pulse=fx_transicao()
    t=instante(.1)
    tap=(pulso(1190-3500*t,t)*env(t,.0007,80)+pulso(417,t)*env(t,.0004,70))
    for st,count,(name,a,b),k,idx in seq:
        pos=st/FPS;dur=count/FPS
        if name in CARTAZ:
            inserir(mix,pulse,max(0,pos-.18),.38)
        elif name in G:
            src=L/G[name]/'efeitos.wav'
            if not src.exists():src=VIDEO[name]
            fx=ler(src)
            snd=fx[round(a*SR):round(b*SR)]
            if len(snd)<8:continue
            xx=np.linspace(0,len(snd)-1,round(count*1600)).astype('int32')
            snd=snd[xx]
            volume=.245 if src.suffix=='.wav' else .105
            v=volume/(.005+np.abs(snd).max())
            inserir(mix,snd,pos,min(2.15,v))
        elif name=='drone':
            hum=ler(game('frequencia')/'Content/drone.wav')
            inserir(mix,hum,pos+.31,.21)
        elif name!='triplo':
            current=-1
            for ti,x,y,act in tomada(name)['events']:
                if act not in ('click','down') or ti<a or ti>b:continue
                tick=pos+((count-1)/FPS)*(ti-a)/(b-a-.018)/fator(name)
                if tick-current<.37:continue
                current=tick
                inserir(mix,tap,tick,.081,pan=(x/432-.5)*.6,fade=.0002)
                if (name=='mare_som' and ti>2.25) or (name=='mare_previa' and ti>2.7 and act=='click'):
                    inserir(mix,normal(ler(game('mare')/'assets/sonar.wav'),-19 if name=='mare_som' else -31),tick+.05)
    duck=ndimage.maximum_filter1d((np.abs(voz).reshape(-1,400).max(axis=1)>.02).astype('f4'),size=25)
    curve=1-.43*ndimage.gaussian_filter1d(duck,9)
    mix*=np.repeat(curve,400)[:,None]
    mix+=voz[:,None]
    mix[-SR:]*=np.linspace(1,0,SR)[:,None]
    escrever(L/(sc+'-mix.wav'),mix*.81)
    print('mix',sc,size/SR,'pico',np.max(abs(mix))*.81)
    run(['ffmpeg','-y','-v','error','-i',str(L/(sc+'-mix.wav')),'-af','loudnorm=I=-15:TP=-1.8:LRA=8','-ar','48000','-b:a','256k','-c:a','aac','-t',str(n/FPS),str(L/(sc+'.m4a'))])
if __name__=='__main__':
    for i in sys.argv[1:]:
        if i=='trilha':trilha()
        else:material(i);mixar(i)
