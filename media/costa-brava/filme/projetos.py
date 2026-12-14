from criacao import *
def arquivos(i):
    return [p for p in sorted(game(i).rglob('*')) if p.is_file() and not (set(p.relative_to(game(i)).parts) & {'obj','bin','__pycache__','builds','.git','target','out','.vs','logs'}) and p.suffix.lower() not in ('.bak','.log','.tmp','.pyc','.user','.pdb')]
def empacotar(i):
    m=json.loads((game(i)/'gameide.json').read_text(encoding='utf-8-sig'))
    assert m['resolution']==dict(width=540,height=960) and m['orientation']=='portrait'
    m['settings'].pop('repoGame',None)
    with zipfile.ZipFile(zipgame(i),'w',compression=8) as z:
        for f in arquivos(i):
            k=f.relative_to(game(i)).as_posix()
            if k=='gameide.json':z.writestr(k,json.dumps(m,ensure_ascii=False,indent=2)+'\n')
            else:z.write(f,k)
    with zipfile.ZipFile(zipgame(i)) as z:
        assert z.testzip()==None and m['entry'] in z.namelist()
        for file in z.namelist():
            if file.endswith('.anim.json'):
                anim=json.loads(z.read(file))
                atlas=json.loads(z.read(anim['atlas']))
                assert atlas['image'] in z.namelist()
                frames={f['name'] for f in atlas['frames']}
                assert all(v in frames for clip in anim['clips'] for v in clip['frames'])
        print(i,len(z.namelist()),zipgame(i).stat().st_size)
def jogo(pg,c,i):
    c.novo(i,False)
    main=mainFile(i)
    root=[f for f in game(i).iterdir() if f.is_file() and f.name!=main and f.suffix in ('.lua','.settings','.cs','.wav')]
    # Start from the built-in empty project. Import source modules first, then assets.
    c.openDrawer()
    c.record(i+'_modulos')
    c.pick('.drawer [title="Importar do dispositivo"]',list(map(str,sorted(root))),1.25)
    c.shot(i+'-modulos')
    c.stop()
    art=[f.name for f in sorted((game(i)/rootAssets(i)).iterdir()) if f.is_file()]
    c.record(i+'_arquivos')
    importar(pg,c,i,art,False)
    c.wait(.27)
    c.stop()
    metrics(pg,c)
    front(pg,c,main)
    s=(game(i)/main).read_text(encoding='utf-8-sig')
    c.record(i+'_final')
    replace(pg,c,s)
    c.wait(.9)
    c.shot(i+'-entrada')
    c.stop()
    c.record(i+'_rodar')
    c.click('.tb-btn.run',1.45)
    p=screen(pg,c)
    c.wait(.8)
    c.shot(i+'-capa')
    c.stop()
    print('status',pg.evaluate('gameide.preview.status'))
    assert pg.evaluate('gameide.preview.status')=='running'
    if i=='asfalto':
        c.record('asfalto_rua')
        c.key('Enter',.75)
        c.key('e',.53)
        pg.keyboard.down('ArrowRight')
        c.wait(1.4)
        pg.keyboard.up('ArrowRight')
        c.key('m',1.35)
        c.shot('asfalto_mapa')
        c.stop()
    else:
        c.key('Enter',1)
        c.shot(i+'-aberto')
    c.click('.tb-btn.run')
    c.nav('Código')
    c.record(i+'_exportar')
    c.openDrawer()
    c.click('.explorer-foot button',.78)
    c.click('[aria-label="Opções de '+label(i)+'"]')
    with pg.expect_download(timeout=15000) as dl:
        c.click('=Exportar .zip',.75)
    path=L/(i+'-filmagem.zip')
    dl.value.save_as(str(path))
    c.stop()
    with zipfile.ZipFile(path) as z:
        assert z.testzip()==None
        same=lambda b:b.replace(b'\r\n',b'\n').strip()
        assert same(z.read(main))==same(s.encode())
        assert all(z.read(rootAssets(i)+'/'+f)==(game(i)/rootAssets(i)/f).read_bytes() for f in art)
        print('Gravação conferida',len(art),'assets',len(root),'módulos')
def instalar(pg,c,i):
    c.pick('=Importar',str(zipgame(i)),1.2)
    nome=json.loads(zipfile.ZipFile(zipgame(i)).read('gameide.json'))['name']
    if not pg.locator('.cm-content:visible').count():c.click('='+nome,1.25)
    pg.wait_for_selector('.cm-content')
    metrics(pg,c)
    c.click('.tb-btn.run',1.76)
    target=screen(pg,c)
    c.shot('zip-'+i)
    if i=='frequencia':c.xy(*target(270,842),1.6)
    else:c.key('Enter',1.6)
    c.shot('zip-jogo-'+i)
    print(i,'estado',pg.evaluate('gameide.preview.status'))
    assert pg.evaluate('gameide.preview.status')=='running'
if __name__=='__main__':
    for i in sys.argv[2:] or GAMES:
        if sys.argv[1]=='zip':empacotar(i)
        else:rodar(globals()[sys.argv[1]],i)