from pathlib import Path
import re,hashlib,wave,sys,os
P=Path(__file__).resolve().parents[1]
D=P/'lab'/'fala'
D.mkdir(exist_ok=True)
def fala(t):
    for a,b in [('GameIDE','Guêime idê'),('LÖVE','Lâve'),('Solar2D','Solár dois dê'),('MonoGame','Mônogueime'),('C#','cê sharp'),('main.lua','mêin ponto lua'),('pixel art','píxel arte'),('pixels','píxels'),('PNG','pê ene gê'),('ZIP','zíp'),('Play','plêi'),('assets','ássets'),('Assets','Ássets'),('shader','shêider'),('atlas','átlas'),('Git','guít'),('Profiler','profáiler'),('preview','príviu'),('Build','bíld'),('Batuque','Batúque'),('sprite','espráite'),('2D','dois dê'),('HUD','rádi'),('love.load','lâve lôud'),('love.update','lâve âp dêit'),('love.draw','lâve dró'),('newQuad','niú quádi'),('dt','dê tê'),('.love','ponto lâve'),('QR','quê érre')]:
        t=t.replace(a,b)
    return t
def voz(t,v):
    return D/(hashlib.sha1((fala(t)+str(v)).encode()).hexdigest()[:13]+'.wav')
def cenas(id):
    chapter=''
    for row in (P/'producao'/(id+'.txt')).read_text(encoding='utf8').splitlines():
        if not row.strip():continue
        if row.startswith('#'):
            chapter=row[1:].strip()
            continue
        shots,label,t=row.split('|')
        yield shots.strip(),label.strip(),t.strip(),chapter
        chapter=''
if __name__=='__main__':
    from voz import say
    for id in sys.argv[1:]:
        speed=1.04 if id=='curto' else 1.0
        length=0
        for shots,label,t,ch in cenas(id):
            path=voz(t,speed)
            if not path.exists():say(fala(t),path,speed=speed)
            with wave.open(str(path)) as f:length+=f.getnframes()/f.getframerate()+.45
        print(id,length)
