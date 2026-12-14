"""Rádio Maré • samba-funk instrumental. Partitura e síntese do zero."""
from pixel import assets
import wave, numpy as np
rate=24000
tau=np.pi*2
rng=np.random.default_rng(9812)
def save(n,y,scale=.87):
    with wave.open(str(assets/(n+'.wav')),'wb') as out:
        out.setparams((1,2,rate,0,'NONE','uncompressed'))
        out.writeframes((y/np.max(np.abs(y))*scale*32767).astype('<i2').tobytes())
def secs(n):return np.arange(round(rate*n))/rate
def ping(f,d,t=.32):
    x=secs(d)
    return np.sin(tau*f*x)*np.exp(-x/t)*np.clip(x*90,0,1)*np.clip((d-x)*28,0,1)
def fx():
    x=secs(1.2);s=ping(870,1.2)+ping(1740,1.2,.12)*.25
    save('sonar',s+np.roll(s,8400)*.24+np.roll(s,16500)*.12)
    save('troca',ping(453,.24,.045)+.83*np.roll(ping(678,.24,.06),1600))
    for name,notes in [('perola',[523,659,784,1047]),('vitoria',[523,659,784,1047,987,1318,1568,2093])]:
        s=secs(1.6)*0
        for j,note in enumerate(notes):
            idx=round(rate*.117*j)
            s[idx:idx+14400]+=ping(note,.6,.19)+ping(note*.5,.6,.24)*.6
        save(name,s)
    x=secs(.75);wind=rng.normal(0,.08,len(x))
    save('motor',(np.sin(tau*(73*x+68*x*x))+.27*np.sin(tau*(227*x+56*x*x))+wind)*np.sin(np.pi*x/.75))
    x=secs(.33)
    s=np.sin(tau*(179*x+1620*x**2))*np.sin(np.pi*x/.33)*np.exp(-x*9)
    save('bolha',s+np.roll(s,2340)*.49)
def partitura():
    beat=.56
    total=64*beat
    a=secs(total)*0
    def add(b,arr,g=1):
        i=int((b*beat%total)*rate)
        cut=min(len(a)-i,len(arr))
        a[i:i+cut]+=g*arr[:cut];a[:len(arr)-cut]+=g*arr[cut:]
    def key(n,d,bass=False):
        x=secs(d)
        f=440*2**((n-69)/12)
        q=f*x*tau
        sig=np.sin(q+.54*np.sin(q*2)*np.exp(-x*9))+.17*np.sin(q*2.002)+.045*np.sin(q*5)
        return sig*np.exp(-x*(4 if bass else 6))*np.clip(x*150,0,1)*np.clip((d-x)*17,0,1)
    p=secs(.36)
    kick=np.sin(tau*(48*p+1.15*(1-np.exp(-p*49))))*np.exp(-p*18)
    drum=(np.sin(tau*(182*p+51*p*p))+.43*rng.normal(0,1,len(p)))*np.exp(-p*30)
    shake=np.diff(rng.normal(0,1,len(p)+1))*np.exp(-p*49)
    for j in range(16):
        b=j*4
        root=[38,36,34,33][j%4]
        chord=[[53,57,60,64],[52,55,59,62],[50,53,57,60],[52,55,58,61]][j%4]
        for u in (0,1.5,2.75):add(b+u,kick,1.03)
        for u in (1,3):add(b+u,drum,.38)
        for u in range(16):add(b+u/4+.015*(u%2),shake,.047 if u%2 else .085)
        for u,k in [(0,0),(.77,7),(1.5,12),(2.25,7),(3.5,12)]:add(b+u,key(root+k,.44,True),.56)
        for u in [.48,1.77,2.5,3.74]:
            for i,n in enumerate(chord):add(b+u+i*.015,key(n+12,.23),.125)
        phrase=[[74,76,77,81,77],[79,76,72,71,69],[70,74,77,81,84],[82,81,79,76,73]][j%4]
        for u,n in zip([.24,.53,1.26,2.18,3.02],phrase):
            if 8<=j<12 and u<2:continue
            arr=key(n,.48)
            add(b+u,arr,.20);add(b+u+.45,arr,.054)
    save('radio',np.tanh(a*.7),.84)
if __name__=='__main__':fx();partitura()
