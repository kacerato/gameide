from testes import *
def asset(pg,c,name):
    c.nav('Assets')
    c.click('.ak-card:has-text("'+name+'")')
def animacao(pg,c,i):
    c.novo(i,False)
    opt={
        'asfalto':('dupla',['iara_leste','davi_leste'],['frota.png','iara.png','davi.png','porto.png']),
        'mare':('mergulho',['iara'],['recife.png','sonar.wav','peixe1.png','filme.png','lancha.png']),
        'frequencia':('iara',['correr','cabo','pular'],['davi.png','drone.png','torre.png','cidade.png','ceu.png'])}
    nome,poses,itens=opt[i]
    importar(pg,c,i,[nome+s for s in ['.png','.anim.json','.atlas.json']]+itens,False)
    c.record(i+'_arte')
    c.nav("Assets")
    c.wait(.57)
    c.shot(i+'-galeria')
    c.click('.ak-card:has-text("'+nome+'.atlas.json")')
    c.wait(.33)
    c.click('@Fatiar')
    c.wait(.72)
    c.shot(i+'-atlas')
    c.record(i+'_anim')
    asset(pg,c,nome+'.anim.json')
    c.shot(i+'-anim')
    for pose in poses:
        c.click('='+pose,.83)
    c.click('@Espelhar preview')
    c.wait(1.13)
    c.shot(i+'-pose')
    c.stop()
    if i=='mare':
        c.record('mare_som')
        asset(pg,c,'sonar.wav')
        c.click('@Tocar',1.4)
        c.shot('sonar')
        c.stop()
    if i=='asfalto':
        c.record('asfalto_frota')
        asset(pg,c,'frota.png')
        c.click('@Grade')
        c.wait(.7)
        c.shot('veiculos')
        c.stop()
def scripts(pg,c,i):
    c.novo(i,False)
    file,old,new={'asfalto':('ajuste.lua','1.2','2.6'),'mare':('ajustes.lua','12','26'),'frequencia':('Rota.cs','60','97')}[i]
    s=(game(i)/file).read_text(encoding='utf8')
    if i=='frequencia':
        m=re.search(r'VelocidadeDrone = (\d+)f',s)
        new=m[1]
    txt=s.replace(new,old,1)
    assert txt.replace(old,new,1)==s
    folder=L/'trecho'/i
    folder.mkdir(exist_ok=True,parents=True)
    (folder/file).write_text(txt,encoding='utf8')
    c.openDrawer()
    c.pick('.drawer [title="Importar do dispositivo"]',[str(folder/file)])
    c.record(i+'_ajuste')
    front(pg,c,file)
    c.shot(i+'-adjust')
    trocar(pg,c,txt,old,new)
    c.wait(.7)
    c.shot(i+'-mudou')
    c.stop()
if __name__=='__main__':rodar(globals()[sys.argv[1]],sys.argv[2])
