from nucleo import *
import hashlib
FALAS=L/'voz'
FALAS.mkdir(exist_ok=True)
def normal(s):
    for a,b in [('GameIDE','Guêime idê'),('GTA','gê tê á'),('LÖVE','Lâve'),('Solar2D','Solár dois dê'),('MonoGame','Mônogueime'),('C#','cê sharp'),('config.lua','confígue ponto lua'),('main.lua','mêin ponto lua'),('Game1.cs','guêime um ponto cê ésse'),('Rota.cs','rota ponto cê ésse'),('PNG','pê ene gê'),('pixel art','píxel arte'),('pixels','píxels'),('Assets','ásséts'),('Davi','Daví'),('drone','drône'),('parkour','parcúr'),('online','on láine'),('sonar','sonár'),('cineminha','cineminha'),('ZIP','zíp'),('966','novecentos e sessenta e seis')]:
        s=s.replace(a,b)
    return s
def roteiro(file):
    chapter=""
    cap=0
    for line in (SRC/(file+'.txt')).read_text(encoding='utf8').splitlines():
        if not line.strip() or line.startswith('//'):continue
        if line.startswith('#'):
            cap+=1
            chapter=line[1:].strip()
            continue
        k,shots,word=line.split('|')
        yield k,shots,word,cap,chapter
        chapter=''
def voice(t):
    if t.startswith('D>'):return 'pm_alex',1.065
    if t.startswith('I>'):return 'pf_dora',1.08
    return 'pf_dora',1.055
def titulo(t):return t.split('>',1)[-1]
def file(t):
    s=normal(titulo(t))
    return FALAS/(hashlib.sha1((s+str(voice(t))).encode()).hexdigest()[:16]+'.wav')
def tempo(t):
    if t.startswith('~'):return float(t[1:])
    with wave.open(str(file(t))) as w:return w.getnframes()/w.getframerate()
def produzir(script):
    from voz import tts
    import numpy as np
    duration=0
    for k,_,t,*rest in roteiro(script):
        out=file(t)
        if not out.exists() and not t.startswith('~'):
            who,speed=voice(t)
            a,rate=tts.create(normal(titulo(t)),voice=who,speed=speed,lang='pt-br',sentence_pause=.20,clause_pause=.08)
            with wave.open(str(out),'wb') as w:
                w.setparams((1,2,rate,0,'NONE','no compression'))
                w.writeframes(np.clip(28500*a/(np.abs(a).max()+1e-4),-30000,30000).astype('<i2').tobytes())
        d=tempo(t)
        print(k,round(d,3),t[:24],flush=True)
        duration+=d+.47
    print(script,round(duration,1))
if __name__=='__main__':
    for script in sys.argv[1:]:produzir(script)