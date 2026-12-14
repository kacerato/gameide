"""Samba funk instrumental, 112 BPM. Osciladores, sem samples."""
from tinta import DEST
import numpy as np,wave
SR=22050
def onda(f,d=.2,tipo='sin',para=None,eco=0):
    t=np.arange(round(d*SR))/SR
    p=np.cumsum(np.linspace(f,para or f,len(t)))/SR
    z=2*np.pi*p
    if tipo=='tecla':a=(np.sin(z)+.33*np.sin(2*z)+.2*np.sin(3*z)+.12*np.sin(4.01*z))*np.exp(-t*7)
    elif tipo=='grave':a=(np.sin(z)+.36*np.sin(2*z)+.07*np.sin(6*z))*np.exp(-t*4.4)
    elif tipo=='vento':a=np.random.default_rng(320).standard_normal(len(t))*.45*np.exp(-12*t)
    elif tipo=='sino':a=(np.sin(z)+np.sin(z*2.42)*.18)*np.exp(-t*4)
    elif tipo=='motor':a=np.sin(z+.6*np.sin(.4*z))*.54+np.sin(2*z)*.27
    else:a=np.sin(z)
    a*=np.minimum(1,t/.006)*np.minimum(1,(d-t)/.033)
    if eco:a[int(SR*eco):]+=.24*a[:-int(SR*eco)]
    return a
def faixa(nome,q,vol=.82):
    out=np.clip(q/np.max(abs(q))*vol,-1,1)
    with wave.open(str(DEST/(nome+'.wav')),'wb') as f:
        f.setparams((1,2,SR,0,'NONE','uncompressed'));f.writeframes((out*32766).astype('<i2').tobytes())
def combinar(d,partes):
    out=np.zeros(round(SR*d))
    for ini,a,vol in partes:
        i=round(ini*SR)%len(out)
        if len(a)>len(out)-i:out[:len(a)-len(out)+i]+=a[len(out)-i:]*vol
        n=min(len(a),len(out)-i);out[i:i+n]+=a[:n]*vol
    return out
def trilha():
    beat=60/112;seq=[]
    def hz(n):return 440*2**((n-69)/12)
    def som(x,a,v):seq.append((x*beat,a,v))
    harm=[(38,[53,57,60,64]),(43,[53,59,62,65]),(36,[52,55,59,62]),(41,[52,55,57,60])]
    for compasso in range(8):
        ini=compasso*4;b,ch=harm[compasso%4]
        for j in range(8):
            som(ini+j*.5,onda(0,.045 if j%2==0 else .094,'vento'),.11 if j%2==0 else .16)
        for k in (0,1.75,2.5,3.75):
            som(ini+k,onda(139,.156,'grave',38),.6)
        for k in (1,3):
            som(ini+k,onda(0,.17,'vento'),.34);som(ini+k,onda(222,.1,'grave',118),.21)
        for k,off in [(0,0),(.75,12),(1.5,7),(2.25,0),(3,7),(3.5,12)]:som(ini+k,onda(hz(b+off),.35,'grave'),.49)
        for k in (.5,1.25,2,3.5):
            for j,f in enumerate(ch):som(ini+k+.012*j,onda(hz(f),.25,'tecla'),.10)
        melodia=[[76,74,72,69],[71,74,79,76],[76,74,72,67],[69,72,67,64]][compasso%4]
        for j,k in enumerate([.2,1.5,1.84,2.75]):
            if compasso>3 or j!=2:som(ini+k,onda(hz(melodia[j]),.47,'sino'),.15)
    faixa('verao',combinar(8*4*beat,seq),.85)
    for k,ch in dict(troca=[392,523],alerta=[440,330,440,330,440],passo=[523],coleta=[784,988,1318],inicio=[330,392,493,659],isca=[740,1109,740,1109],vitoria=[587,740,880,1174,988,880,1174,1480]).items():
        faixa(k,combinar(.42+len(ch)*.104,[(j*.104,onda(x,.36,'sino'),1) for j,x in enumerate(ch)]),.55)
    faixa('porta',combinar(.41,[(0,onda(125,.08,'grave',40),.8),(.133,onda(90,.22,'grave',50),1),(.1,onda(0,.23,'vento'),.7)]))
    faixa('batida',combinar(.24,[(0,onda(101,.23,'grave',49),1),(0,onda(0,.21,'vento'),.8)]))
    faixa('turbo',combinar(1.2,[(0,onda(91,1.15,'motor',244),.6),(.23,onda(0,.87,'vento'),.74),(.96,onda(330,.23,'motor',200),.55)]),.55)