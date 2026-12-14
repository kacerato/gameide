from tour import *
from aula import ETAPAS,ITENS,OUT
def conferir(pg,c,game):
    inicio(pg,c,game)
    c.nav('Jogo')
    if pg.locator('[title="Métricas"].on:visible').count():c.click('@Métricas')
    c.click('.tb-btn.run',2.4)
    pg.wait_for_selector('iframe')
    fr=next(f for f in pg.frames if f!=pg.main_frame)
    ca=fr.locator('canvas').first
    ca.wait_for(timeout=10000)
    info(pg,'aberto-'+game)
    x,y=c.center('.pv-stage')
    if game==T:
        c.key('Enter')
        pg.keyboard.down("ArrowRight")
        c.wait(1.75)
        pg.keyboard.up("ArrowRight")
    elif game==M:
        b=ca.bounding_box()
        def pt(x,y):return b['x']+x*b['width']/960,b['y']+y*b['height']/540
        c.xy(*pt(480,366),.9)
        c.drag(*pt(504,120),[pt(704,120),pt(704,220)],.64)
    else:
        c.key('Space',.75)
        c.key('Space',.56)
    info(pg,'teste-'+game)
    print(game,pg.evaluate("gameide.preview.status"),flush=True)
    assert pg.evaluate("gameide.preview.status")=='running'
def kit():
    with zipfile.ZipFile(OUT/'Primeiro-Compasso.zip') as z:
        assert z.testzip()==None
        assert z.read('main.lua').decode().strip()==ETAPAS[-1].strip()
        assert all(z.read(k)==zipfile.ZipFile(OUT/'Arte-e-som.zip').read(k) for k in ITENS)
        print('Oficina confere')
    with zipfile.ZipFile(P/'entrega/Projetos/Telhas-e-Tambores.love') as z:
        games=ROOT/'games/telhas-e-tambores'
        print('love',[(k,z.read(k)==(games/k).read_bytes()) for k in z.namelist() if k.endswith('.lua')])
if __name__=='__main__':
    kit()
    for name in [T,M,O]:
        take(name,lambda pg,c:conferir(pg,c,name),1)