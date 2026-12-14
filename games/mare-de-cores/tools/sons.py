"""Maré de Cores • partitura, instrumentos e efeitos originais CC0."""
import json
import wave
from pathlib import Path
import numpy as np

DIR=Path(__file__).resolve().parents[1]/'assets'/'sons'
DIR.mkdir(exist_ok=True,parents=True)
PI=np.pi
RATE=22050

def save(name,pcm,sr=RATE):
    with wave.open(str(DIR/(name+'.wav')),'wb') as f:
        f.setparams((1,2,sr,0,'NONE','not compressed'))
        f.writeframes((np.clip(pcm,-1,1)*32767).astype('<i2').tobytes())

def sfx(name,f,slide,hold,decay,vol=.3):
    sr=44100
    p=dict(wave='sine',freq=f,slide=slide,deltaSlide=0,minFreq=20,attack=.005,sustain=hold,
           decay=decay,punch=0,duty=.5,dutySweep=0,vibratoDepth=0,vibratoSpeed=0,
           arpMult=1,arpTime=0,lowpass=1,highpass=0,crush=1,volume=vol)
    j=dict(format='gameide-sfx',version=1,params=p)
    (DIR/(name+'.sfx.json')).write_text(json.dumps(j,indent=2)+'\n',encoding='utf8')
    t=np.arange(0,hold+decay+.005,1/sr)
    tone=np.sin(np.cumsum(np.maximum(20,f+(t+1/sr)*slide))*2*PI/sr)
    env=np.maximum(0,np.minimum(1,np.minimum(t/.005,1-(t-.005-hold)/decay)))
    save(name,tone*env*vol,sr)


def nota(midi,tempo,voz):
    t=np.arange(0,tempo,1/RATE)
    omega=2*PI*(440*2**((midi-69)/12))*t
    if voz=='baixo':
        y=(np.sin(omega)+.12*np.sin(2*omega))*np.exp(-3*t)
    elif voz=='marimba':
        y=(np.sin(omega)+.22*np.sin(3.01*omega)*np.exp(-30*t))*np.exp(-5*t)
    elif voz=='sino':
        y=(np.sin(omega)+.16*np.sin(2.012*omega)+.14*np.sin(3.98*omega))*np.exp(-3*t)
    else:
        y=(np.sin(1.002*omega)+np.sin(.998*omega))*.38*np.sin(PI*t/tempo)**2
    return y*np.minimum(1,t/.008)*np.clip((tempo-t)/.06,0,1)

def add(out,sec,sample,vol):
    pos=round(sec*RATE)
    indices=(pos+np.arange(len(sample)))%len(out)
    out[indices]+=sample*vol

def partitura():
    # Oito compassos, harmonia em fá maior. O eco do último volta no primeiro.
    beat=.625
    pcm=np.zeros(round(32*beat*RATE))
    sons=[[41,57,60,64,67],[45,60,64,67,72],[46,58,62,65,69],[43,58,62,65,69],
          [38,57,60,65,69],[41,57,60,64,67],[46,58,62,65,69],[36,55,60,64,67]]
    tema=[[72,76,79,81],[84,0,79,76],[77,81,79,74],[72,0,0,0],
          [69,72,74,77],[76,0,72,69],[74,77,81,84],[79,0,76,0]]
    rng=np.random.default_rng(762)
    for i,acorde in enumerate(sons):
        pos=i*4*beat
        for n in acorde[1:]:add(pcm,pos,nota(n,2.6,'pad'),.034)
        for pulso in [0,2.5]:add(pcm,pos+beat*pulso,nota(acorde[0],1.15,'baixo'),.13)
        for j,n in enumerate(acorde[1:]):add(pcm,pos+beat*(j+.5),nota(n,.82,'marimba'),.067)
        for j,n in enumerate(tema[i]):
            if n:
                t=pos+beat*(0,.75,1.5,3)[j]
                add(pcm,t,nota(n,1.15,'sino'),.083)
                add(pcm,t+beat*.5,nota(n,.8,'sino'),.023)
        for j in range(8):
            x=np.arange(1200)/RATE
            shaker=rng.normal(size=len(x))*np.exp(-93*x)
            add(pcm,pos+j*beat/2,shaker,.011 if j%2 else .006)
    save('correnteza',pcm)
    for name,seq in [('par',[72,76,79]),('festa',[65,69,72,77,81,79,84])]:
        pcm=np.zeros(round(RATE*(.76+len(seq)*.104)))
        for j,n in enumerate(seq):
            add(pcm,j*.104,nota(n,.74,'sino'),.27)
            add(pcm,j*.104,nota(n-12,.58,'marimba'),.15)
        save(name,pcm)

if __name__=='__main__':
    sfx('bolha',435,3640,.023,.102,.2)
    sfx('gota',610,1200,.009,.055,.12)
    sfx('voltar',411,-1460,.018,.134,.19)
    partitura()
