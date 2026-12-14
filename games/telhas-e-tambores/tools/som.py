"""Pequena partitura de frevo com surdo, caixa, cavaquinho e sopros. Original CC0."""
from oficina import OUT
import wave, math
import numpy as np

RATE=24000
BAR=2.0
rng=np.random.default_rng(8189)
def tom(midi):return 440*2**((midi-69)/12)
def instrumento(voz,midi,d):
    t=np.arange(round(RATE*d))/RATE
    f=tom(midi)
    p=t*f*2*math.pi
    a=lambda ataque,queda:np.minimum(1,t/ataque)*np.exp(-t*queda)
    if voz=="sopro":
        u=p+.042*np.sin(t*38)
        s=(np.sin(u)+.32*np.sin(2*u)+.15*np.sin(3*u)) * a(.016,4)
    elif voz=="corda":
        s=(np.sin(p)+.35*np.sin(p*2.002)+.21*np.sin(p*3))*a(.003,12)
    elif voz=="surdo":
        s=(np.sin(p+(1-np.exp(-t*30))*11)+.12*np.sin(p*2.15))*a(.002,8)
    elif voz=="baixo":
        s=(np.sin(p)+.5*np.sin(2*p)+.22*np.sin(p*3))*a(.005,6)
    elif voz=="caixa":
        s=(rng.standard_normal(len(t))*.35+np.sin(p)*.37+np.sin(p*1.73)*.21)*a(.001,25)
    elif voz=="chocalho":
        s=np.diff(rng.standard_normal(len(t)+1))*.34*a(.004,58)
    elif voz=="sino":
        s=(np.sin(p)+.4*np.sin(2*p)+.21*np.sin(3.87*p))*a(.002,9)
    elif voz=="pulo":
        s=np.sin(p*(.8+t*3))*a(.002,13)
    elif voz=="queda":
        s=np.sin(p*(1-t))*a(.003,8)
    return s*np.clip((d-t)/.027,0,1)

def wav(nome,pcm):
    with wave.open(str(OUT/(nome+".wav")),"wb") as f:
        f.setnchannels(1);f.setsampwidth(2);f.setframerate(RATE)
        f.writeframes((np.clip(pcm,-.982,.982)*32767).astype("<i2").tobytes())

def make():
    # Notas em semicolcheias. A última volta responde à frase dos sopros.
    melodia=[
        [(0,76,2),(3,79,1),(4,81,2),(7,79,1),(8,76,2),(11,72,3)],
        [(2,69,1),(3,72,1),(4,76,2),(7,74,2),(10,72,1),(12,69,3)],
        [(0,74,3),(4,77,2),(6,76,1),(8,74,2),(10,72,1),(11,69,1),(12,65,3)],
        [(2,67,2),(4,71,2),(7,74,2),(10,79,2),(13,77,1),(14,76,1),(15,74,1)],
        [(0,76,2),(3,79,1),(4,84,2),(7,83,2),(10,81,2),(13,79,1),(14,76,2)],
        [(0,77,3),(4,81,2),(7,84,2),(10,81,1),(12,77,3)],
        [(0,74,2),(3,76,1),(4,77,2),(7,79,1),(8,77,2),(11,74,1),(12,71,3)],
        [(0,72,4),(5,67,1),(7,69,1),(8,72,4),(14,72,1),(15,74,1)]
    ]
    acordes=[(36,[64,67,71,74]),(33,[60,64,67,71]),(38,[62,65,69,72]),(31,[62,65,67,71]),(36,[64,67,69,72]),(29,[60,64,65,69]),(31,[59,62,65,69]),(36,[60,64,67,69])]
    som=np.zeros(round(RATE*BAR*16))
    def tocar(bar,batida,voz,midi,vol,d=.28):
        i=round((bar*BAR+batida*BAR/16+(0.012 if batida%2 else 0))*RATE)
        s=instrumento(voz,midi,d)
        som[(i+np.arange(len(s)))%len(som)]+=s*vol
    for barra in range(16):
        n=barra%8
        baixo,notas=acordes[n]
        for j in [0,4,8,12]:
            tocar(barra,j,"surdo",37 if j%8==4 else 39,.29 if j%8==4 else .21,.45)
            tocar(barra,j,"baixo",baixo+(7 if j in (4,12) else 0),.17,.4)
        for j in [3,6,7,11,14,15]:tocar(barra,j,"caixa",55,.092 if j in (3,11) else .046)
        for j in range(16):tocar(barra,j,"chocalho",56,.095 if j%4==2 else .049,.072)
        for j in [0,3,6,10,12,15]:
            for k,nota in enumerate(notas):tocar(barra,j+k*.026,"corda",nota,.049)
        for j,nota,d in melodia[n]:
            tocar(barra,j,"sopro",nota,.132,d*BAR/16)
            if barra>=8:tocar(barra,j,"sopro",nota-12,.073,d*BAR/16)
            if j%2==0:tocar(barra,j+.2,"sino",nota-12,.043,.24)
    # Pequena sala, com caudas circulares para o loop.
    som+=.14*np.roll(som,2051)+.11*np.roll(som,3571)
    wav("cortejo",np.tanh(som*1.2))
    for nome,voz,nota,vol,d in [("nota","sino",79,.56,.39),("tambor","surdo",42,.85,.55),("salto","pulo",65,.4,.21),("queda","queda",67,.44,.4)]:
        wav(nome,instrumento(voz,nota,d)*vol)
    fanfarra=np.zeros(RATE*2)
    for i,n in enumerate([72,76,79,84,81,84]):
        u=instrumento("sopro",n,.5)
        ini=int(RATE*i*.115)
        fanfarra[ini:ini+len(u)]+=.37*u
    wav("chegada",fanfarra)
if __name__=="__main__":make()
