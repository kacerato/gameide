"""Instrumentos sintéticos e partitura original em lá menor. CC0."""
from pathlib import Path
from math import pi
import wave
import numpy as np

OUT=Path(__file__).resolve().parents[1]/'Content'
SR=24000
R=np.random.default_rng(436)
def store(k,a):
    with wave.open(str(OUT/(k+'.wav')),'wb') as f:
        f.setparams((1,2,SR,0,'NONE','not compressed'))
        f.writeframes(np.round(np.clip(a,-.96,.96)*30500).astype('<i2').tobytes())
def clock(l):return np.arange(round(l*SR))/SR
def osc(k,b,d,t,fall=0):
    v=2*pi*(b*t+(d-b)*t*t/(2*t[-1]))
    if k=='noise':x=R.normal(0,.4,len(t))
    elif k=='bass':x=np.sin(v)+.34*np.sin(2*v+.6*np.sin(4*v))+.12*np.cos(v*3)
    elif k=='keys': x=np.sin(v+.75*np.sin(2*v)*np.exp(-13*t))+.28*np.sin(1.996*v)
    elif k=='pluck':x=np.sin(v+.6*np.sin(v*3))+.2*np.cos(v*4.01)
    else:x=np.sin(v)
    return x*np.exp(-fall*t)*np.clip(t*320,0,1)*np.clip((t[-1]-t)*70,0,1)

def fx(name,l,voices):
    arr=clock(l)*0
    for typ,s,d,start,end,amp,fade in voices:
        u=int(s*SR)
        t=clock(d)
        arr[u:u+len(t)]+=osc(typ,start,end,t,fade)*amp
    store(name,arr)
def note(n):return 440*2**((n-69)/12)
def tune():
    beat=.6
    arr=clock(32*beat)*0
    def play(s,length,k,b,d,amp,fade):
        t=clock(length)
        idx=(np.arange(len(t))+round(s*beat*SR))%len(arr)
        arr[idx]+=osc(k,b,d,t,fade)*amp
    def piano(s,n,amp,l=.61,k='keys',fade=4.2):
        play(s,l,k,note(n),note(n),amp,fade)
    cadence=[(33,[57,60,64,71]),(29,[57,60,64,69]),(31,[55,59,62,69]),(28,[56,59,62,65])]
    lead=[64,69,71,72,71,69,64,62,64,69,72,76,69,67,64,60,62,67,69,71,74,71,67,62,59,64,68,71,68,64,62,56]
    for bar in range(8):
        s=bar*4;b,chord=cadence[bar%4]
        for r in [0,1.5,2.5,3.5]:piano(s+r,b+(12 if r==2.5 else 0),.26,.46,'bass',4.6)
        for r in [0,.75,2.25,3]:
            for j,n in enumerate(chord):piano(s+r+j*.025,n,.088,.63)
        for r in [0,1.75,2,3.5]:play(s+r,.23,'tone',120,25,.39,18)
        for r in [1,3]:
            play(s+r,.138,'noise',0,0,.21,17)
            play(s+r,.136,'tone',230,150,.16,24)
        for j in range(8):
            play(s+j*.5,.066,'noise',0,0,.093 if j%2 else .05,43)
            if j in [0,3,5,7,1 if bar>3 else -1]:
                n=lead[(bar%4)*8+j]+(12 if bar in [4,6] else 0)
                piano(s+j*.5,n,.116,.38,'pluck',6)
                piano(s+j*.5+.75,n,.047,.37,'keys',7)
    store('sintonia',np.tanh(arr*1.06))
if __name__=='__main__':
    tune()
    fx('salto',.24,[('tone',0,.2,169,510,.38,15),('noise',0,.14,0,0,.1,15)])
    fx('duplo',.32,[('pluck',0,.3,480,1100,.25,10),('noise',0,.16,0,0,.11,9)])
    fx('troca',.36,[('keys',0,.2,380,380,.37,13),('keys',.075,.27,570,570,.34,14)])
    fx('drone',.66,[('bass',0,.56,70,250,.3,3),('noise',0,.6,0,0,.19,3)])
    fx('foto',.36,[('noise',s,.18,0,0,.45,23) for s in [0,.08]]+[('tone',.12,.15,1500,1500,.23,19)])
    fx('cabo',2.25,[('noise',.07,2.1,0,0,.088,.6),('bass',0,1.8,84,300,.15,.86),('pluck',.15,2.08,250,900,.076,.8)])
    fx('queda',.47,[('bass',0,.45,164,49,.48,9)])
    for k,notes in [('disco',[76,81,88]),('final',[64,69,72,76,79,81,84,88])]:
        fx(k,len(notes)*.1+.55,[('keys',i*.1,.54,note(n),note(n),.31,9) for i,n in enumerate(notes)])