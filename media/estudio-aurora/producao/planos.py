from tour import *
def painels(pg,c):
    inicio(pg,c)
    for i,name in enumerate(['Docs','Configurações','Extensões','Tutoriais','Assistente','Preview remoto','Mapa de controles','Build','Problemas','Profiler','Git','Comunidade']):
        try:
            c.menu(name)
            print('painel',name)
            info(pg,'painel'+str(i))
            c.key('Escape',.06)
        except Exception as e:
            print(str(e)[:100])
            inspect(pg,'more')
            c.key("Escape")
    c.nav('Cena')
    info(pg,'cene')
    c.nav('Depurar')
    info(pg,'dep')
def bancada(pg,c):
    inicio(pg,c,M)
    for i,file in enumerate(['espuma.particles.json','bolha.sfx.json','cardume.anim.json']):
        asset(pg,c,file)
        info(pg,'banc'+str(i))
    novo(pg,c,'Shader Solar2D')
    c.key('Enter',1)
    info(pg,'sombra')
def palco(pg,c):
    inicio(pg,c,T)
    asset(pg,c,'ladeira.tilemap.json')
    c.click('@Camadas')
    info(pg,'camadas')
    c.click('@Objeto')
    info(pg,'objetos')
    c.nav('Cena')
    c.click('=Nova cena')
    info(pg,'cena1')
    c.key('Enter',.75)
    info(pg,'cena2')
if __name__=='__main__':take('planos',globals()[sys.argv[1]],1)
