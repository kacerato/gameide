from nucleo import *
itens={
'asfalto':('Avenida.lua',['porto.png','frota.png'],'Segure a tela para dirigir até a esquina. Toque de novo para reiniciar.'),
'mare':('Sonar.lua',['porto.png','lancha.png'],'Toque em diferentes pontos da água para criar a onda do sonar.'),
'frequencia':('Drone.cs',['ceu.png','cidade.png','drone.png'],'Arraste no céu e observe como cada camada acompanha o drone.')}
def mini(i):return E/'Oficina'/(itens[i][0].split('.')[0]+'.zip')
def empacotar(i):
    code,names,tip=itens[i]
    src=game(i)
    meta=json.loads((src/'gameide.json').read_text(encoding='utf-8-sig'))
    meta['name']='Oficina • '+mini(i).stem
    meta['settings'].pop('repoGame',None)
    with zipfile.ZipFile(mini(i),'w',compression=8) as z:
        z.write(E/'Oficina'/code,meta['entry'])
        if i=='frequencia':
            meta['settings']['namespace']='MeuJogo'
            z.writestr('Program.cs','#if !WEB\nusing MeuJogo;\nusing var game = new Game1();\ngame.Run();\n#endif\n')
            z.writestr('MeuJogo.csproj',(src/'FrequenciaPirata.csproj').read_text().replace('FrequenciaPirata','MeuJogo'))
        elif i=='asfalto':
            z.writestr('conf.lua',(src/'conf.lua').read_text(encoding='utf8').replace('costa-brava-asfalto','oficina-avenida').replace('Costa Brava • Asfalto Quente',meta['name']))
        else:
            for f in ['config.lua','build.settings']:z.write(src/f,f)
        for f in names:
            path=('Content/' if i=='frequencia' else 'assets/')+f
            z.write(src/path,path)
        z.writestr('gameide.json',json.dumps(meta,ensure_ascii=False,indent=2)+'\n')
        z.writestr('ASSETS_LICENSES.md','# '+meta['name']+'\n\n'+tip+'\n\nArte de Costa Brava • '+label(i)+', disponibilizada sob [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/deed.pt-br).\n')
    with zipfile.ZipFile(mini(i)) as z:
        assert z.testzip() is None and z.read(meta['entry'])==(E/'Oficina'/code).read_bytes()
def importar(i):
    from projetos import rodar,screen,metrics
    def testar(pg,c,i):
        c.pick('=Importar',str(mini(i)),1.4)
        if not pg.locator('.cm-content:visible').count():c.click('=Oficina • '+mini(i).stem,1.25)
        pg.wait_for_selector('.cm-content')
        metrics(pg,c)
        c.click('.tb-btn.run',1.9)
        p=screen(pg,c)
        c.wait(1)
        c.shot('base-'+i)
        pg.mouse.move(*p(295,461))
        pg.mouse.down()
        if i=='frequencia':pg.mouse.move(*p(407,215),steps=5)
        c.wait({'asfalto':1.45,'mare':.04,'frequencia':.5}[i])
        pg.mouse.up()
        c.shot('mini-'+i)
        assert pg.evaluate('gameide.preview.status')=='running'
        from PIL import ImageChops
        a,b=[Image.open(L/(s+i+'.png')).convert('RGB').crop((*p(4,4),*p(535,950))) for s in ['base-','mini-']]
        diff=ImageChops.difference(a,b).convert('L')
        pixels=sum(diff.histogram()[12:])
        print(i,pixels,'pixels mudaram após o gesto')
        assert pixels>740
    rodar(testar,i)
def materiais():
    love=L/'asfalto/asfalto-quente.love'
    with zipfile.ZipFile(love) as z:
        assert z.testzip()==None and 'main.lua' in z.namelist()
        assert all((game('asfalto')/p).read_bytes()==z.read(p) for p in z.namelist())
    shutil.copy2(love,E/'Projetos'/'Asfalto-Quente.love')
    txt="""COSTA BRAVA    /    GameIDE
Porto Coral, Brasil

Extraia este pacote. Abra a GameIDE e use Importar na tela inicial.
Escolha um dos ZIPs de Projetos e toque em Executar. Segure o celular em pé.
As três versões são independentes e começam com a dupla tentando salvar o Cine Coral.

01    Asfalto Quente    /    LÖVE
Entre no conversível com o botão de ação e arraste o direcional.
Iara tem turbo. Toque no retrato para mudar para Davi, abrir o arquivo e despistar a perseguição.
Se você já usa LÖVE no computador, também pode abrir Asfalto-Quente.love.

02    Maré Oculta    /    Solar2D
Vá até o píer. Davi pilota e usa o sonar. No naufrágio, troque para Iara.
Mergulhe, recupere o filme e volte antes de o ar acabar.

03    Frequência Pirata    /    MonoGame
Toque duas vezes em Pulo para alcançar o telhado. Nas estações, Davi controla o drone.
Enquadre os documentos. Iara usa os cabos até a torre da rádio.

OFICINA
Para acompanhar a criação, importe também os ZIPs da pasta Oficina, um por vez.
Os arquivos soltos são o mesmo código principal, para consulta ou colagem no editor.
"""
    for i in GAMES:txt+='\n'+mini(i).name+'    /    '+engine(i)+'\n'+itens[i][2]+'\n'
    txt+='\nOs desenhos e sons dos jogos têm licença CC0. Os ZIPs de Projetos incluem o código, os geradores e as licenças dos respectivos arquivos.\n'
    (E/'Comece aqui.txt').write_text(txt,encoding='utf8')
    with zipfile.ZipFile(E/'Materiais-Costa-Brava.zip','w',compression=8) as z:
        for f in [E/'Comece aqui.txt',*sorted((E/'Projetos').iterdir()),*sorted((E/'Oficina').iterdir())]:
            z.write(f,f.relative_to(E).as_posix())
    with zipfile.ZipFile(E/'Materiais-Costa-Brava.zip') as z:assert z.testzip() is None
if __name__=='__main__':
    if 'montar' in sys.argv:
        for i in GAMES:empacotar(i)
        materiais()
    if 'testar' in sys.argv:
        for i in sys.argv[sys.argv.index('testar')+1:] or GAMES:importar(i)
