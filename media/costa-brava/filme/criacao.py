from camera import *
def rootAssets(i):return 'Content' if i=='frequencia' else 'assets'
def mainFile(i):return 'Game1.cs' if i=='frequencia' else 'main.lua'
def front(pg,c,entry):
    c.openDrawer()
    c.click('.drawer .tree-row[title="'+entry+'"]',.5)
    if pg.locator('.drawer .tree-row:visible').count() and pg.locator('.drawer').first.bounding_box()['x']>=0:c.xy(391,430)
def importar(pg,c,i,names,rec=True):
    c.openDrawer()
    if rec:c.record(i+'_importar')
    folder=rootAssets(i)
    if not pg.locator('.tree-row[title="'+folder+'"]').count():
        c.click('.drawer [title="Nova pasta"]')
        c.click('=OK')
    c.click('.drawer .tree-row[title="'+folder+'"]')
    c.pick('.drawer [title="Importar do dispositivo"]',[str(game(i)/folder/n) for n in names],.9)
    if pg.locator('.tree-row[title="'+folder+'"][aria-expanded=false]').count():c.click('.drawer .tree-row[title="'+folder+'"]')
    c.wait(.75)
    if rec:c.stop()
    c.shot(i+'-importar')
    c.xy(391,431)
def replace(pg,c,s,blocks=False):
    pg.locator('.cm-content:visible').first.focus()
    c.key('Control+a',.15)
    if blocks:
        for txt in re.split('(?<=\n\n)',s):
            if txt.strip():c.put(txt)
    else:c.put(s)
    c.key('Control+s',.49)
    c.key('Control+Home',.37)
def codepage(pg,c,s,term):
    n=next(i for i,line in enumerate(s.splitlines()) if term in line)
    pg.locator('.cm-scroller:visible').first.evaluate('(el,n)=>{el.scrollTop=0;el.scrollTop=el.querySelector(".cm-line").getBoundingClientRect().height*n}',n)
    c.wait(.3)
    if not pg.locator('.cm-line').filter(has_text=term).count():
        pg.locator('.cm-content:visible').first.focus()
        c.key('Control+Home',.06)
        for _ in range(n):pg.keyboard.press('ArrowDown')
        c.wait(.3)
def metrics(pg,c):
    c.nav('Jogo')
    if pg.locator('[title="Métricas"].on:visible').count():c.click('@Métricas')
    elif pg.locator('[title="Mais opções do jogo"]:visible').count():
        c.click('@Mais opções do jogo')
        if pg.locator('.pv-overflow:has-text("Métricas") svg').count()>1:c.click('.pv-overflow:has-text("Métricas")')
        else:c.key("Escape")
    c.nav('Código')
def screen(pg,c):
    pg.wait_for_selector('.pv-device iframe',timeout=10000)
    fr=next(f for f in pg.frames if f!=pg.main_frame)
    ca=fr.locator('canvas').first
    ca.wait_for(timeout=12000)
    box=ca.bounding_box()
    print('tela',box)
    return lambda x,y:(box['x']+box['width']*x/540,box['y']+box['height']*y/960)
def etapa(pg,c,i):
    options={'asfalto':('Avenida.lua',['porto.png','frota.png'],'love.draw'),
             'mare':('Sonar.lua',['porto.png','lancha.png'],'function sonar'),
             'frequencia':('Drone.cs',['ceu.png','cidade.png','drone.png'],'O drone')}
    f,names,key=options[i]
    code=(E/'Oficina'/f).read_text(encoding='utf8')
    c.novo(i,False)
    if i=='mare':
        c.record('mare_config')
        front(pg,c,'config.lua')
        replace(pg,c,(game(i)/'config.lua').read_text(encoding='utf8'))
        c.wait(.7)
        c.shot('mare-config')
        c.stop()
        front(pg,c,mainFile(i))
    importar(pg,c,i,names)
    metrics(pg,c)
    c.record(i+'_montar')
    replace(pg,c,code,True)
    c.wait(.6)
    c.stop()
    codepage(pg,c,code,key)
    c.shot(i+'-codigo')
    c.record(i+'_logica')
    c.wait(.9)
    c.record(i+'_previa')
    c.click('.tb-btn.run',1.4)
    c.memo(i+'-tela')
    p=screen(pg,c)
    if i=='frequencia':
        c.drag(*p(269,410),[p(428,201),p(375,549),p(137,654),p(88,363),p(259,192)],1.85)
    if i=='asfalto':c.xy(*p(374,780),.42,3.62)
    if i=='mare':
        for u,v in [(247,369),(386,542),(190,530)]:c.xy(*p(u,v),.95)
    c.wait(.63)
    c.stop()
    c.shot(i+'-teste')
    print('estado',pg.evaluate('gameide.preview.status'))
    assert pg.evaluate('gameide.preview.status')=='running'
if __name__=='__main__':rodar(etapa,sys.argv[1])