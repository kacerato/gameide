from captura import *
from pacotes import T,M,O
def inicio(pg,c,game=T,rec=False):
    if rec:c.record('abrir'+game[0])
    c.load(game)
    if rec:c.stop()
    if pg.locator('[title="Dividir a tela"].on:visible, [title="Dividir a tela"][aria-pressed="true"]:visible').count():c.click('@Dividir a tela')
    if pg.locator('.drawer:visible').count():c.click('@Arquivos')
def asset(pg,c,name):
    c.nav('Assets')
    c.click('.ak-card:has-text("'+name+'")',.75)
def novo(pg,c,name):
    c.nav('Assets')
    c.click('@Novo asset')
    c.click('.pick-item:has-text("'+name+'")')
def info(pg,name):
    pg.wait_for_timeout(220)
    pg.screenshot(path=str(L/(name+'.png')),scale='css')
    print(name,pg.locator('body').inner_text()[-220:].replace('\n',' | '))
    print(' '.join(pg.locator('button:visible').evaluate_all('es=>es.map(e=>e.title||e.getAttribute("aria-label")||"").filter(Boolean)')[5:38]))
def scout(pg,c):
    inicio(pg,c)
    info(pg,'proj')
    c.nav('Assets')
    info(pg,'gal')
    for f in ('batuque.anim.json','batuque.atlas.json','ladeira.tilemap.json','nota.wav','batuque.png'):
        if pg.locator('.ak-card:visible').count()==0:c.nav('Assets')
        if not pg.locator('.ak-card:has-text("'+f+'")').count():print('sem',f);continue
        c.click('.ak-card:has-text("'+f+'")')
        info(pg,f.split('.')[-2])
        c.key('Escape',.08)
    novo(pg,c,'Pixel art')
    info(pg,'novo')
if __name__=='__main__':take('tour',globals()[sys.argv[1]],1 if 'check' in sys.argv else 5/3)
