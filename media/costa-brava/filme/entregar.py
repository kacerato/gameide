from roteiro import *
HTML=E/'Costa-Brava.html'
ZIP=E/'Publicacao-Costa-Brava.zip'
def legendas(sc):
    def ts(s):
        h,m,t=re.split(':',s)
        return 3600*int(h)+60*int(m)+float(t.replace(',','.'))
    for item in destino(sc,'pt-BR.srt').read_text(encoding='utf8').strip().split('\n\n'):
        i,t,*frase=item.splitlines()
        yield [*map(ts,t.split(' --> ')),'\n'.join(frase)]
def player():
    (E/'Partidas').mkdir(exist_ok=True)
    data={sc:dict(mp4=destino(sc,'mp4').name,cues=list(legendas(sc))) for sc in OUT}
    seq,_,_,_=eventos('costa')
    partidas=[]
    for i,art,novo,jogar in zip(GAMES,['sol','agua','noite'],['a1','m0','f0'],['a15','m10','f8']):
        mp4='Partidas/'+Path(CARTAZ[art]).stem+'.mp4'
        shutil.copy2(L/i/'gameplay.mp4',E/mp4)
        data[i]={'mp4':mp4,'cues':[]}
        def botao(v,k):
            t=next(s[0]/FPS for s in seq if s[3]==k)
            return f'<button data-tempo="{t:.4f}" aria-label="{v} {label(i)}">{v} <time>{fmt(t)}</time></button>'
        path=zipgame(i).relative_to(E).as_posix()
        partidas.append(f'''<div class="lista"><a href="{CARTAZ[art]}" aria-label="Cartaz de {label(i)}"><img alt="" src="{CARTAZ[art]}"></a>
        <div><div class="framework">{engine(i)}</div><h2>{label(i)}</h2>
        <div class="acoes">{botao('Criar',novo)}{botao('Explorar',jogar)}
        <a href="{path}" download aria-label="Projeto de {label(i)}"><svg aria-hidden="true"><use href="#baixar"/></svg>ZIP</a></div></div></div>''')
    raw=(SRC/'sessao.html').read_text(encoding='utf8')
    HTML.write_text(raw.replace('@CENAS@','\n'.join(partidas)).replace('@DADOS@',json.dumps(data,ensure_ascii=False)),encoding='utf8')
def testar():
    from playwright.sync_api import sync_playwright
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe',headless=True,args=['--autoplay-policy=no-user-gesture-required'])
        p=browser.new_page()
        p.set_default_timeout(7000)
        errors=[]
        p.on('pageerror',lambda error:errors.append(str(error)))
        p.goto(HTML.as_uri(),wait_until='load')
        p.wait_for_function('player.readyState>0 && player.duration>376')
        for w,h in [(1440,900),(390,844),(320,640),(912,690),(1280,800)]:
            p.set_viewport_size(dict(width=w,height=h))
            assert p.evaluate('document.documentElement.scrollWidth<=innerWidth'),w
            if w in [390,1280]:p.screenshot(path=str(L/f'pagina{w}.png'),full_page=True)
        assert p.evaluate('[...document.images].every(i=>i.complete && i.naturalWidth>0)')
        for filename in p.locator("a").evaluate_all('as=>as.map(a=>a.getAttribute("href"))'):
            assert (E/filename).is_file()
        p.locator('#cc').click()
        for i in range(6):
            b=p.locator('[data-tempo]').nth(i)
            tm=float(b.get_attribute('data-tempo'))
            b.click()
            p.wait_for_function('t => !player.seeking && !player.paused && player.currentTime>t+.1 && player.currentTime<t+4',arg=tm)
            assert p.evaluate("legenda.mode=='showing' && legenda.cues.length==126")
            print(i,tm,p.evaluate("player.currentTime"))
        for sc in ['chamada',*GAMES,'costa']:
            p.locator(f'[data-filme="{sc}"]').click()
            p.wait_for_function("id=>atual===id&&!player.paused&&player.currentTime>.26&&player.readyState>=2",arg=sc)
            assert p.evaluate("document.getElementById('videoLink').href===player.currentSrc")
            if sc in OUT:
                p.wait_for_function("legenda.activeCues && legenda.activeCues.length>0")
                if sc=='chamada':
                    p.evaluate("player.pause()")
                    p.screenshot(path=str(L/'legendas.png'))
            print(sc,p.evaluate("[player.duration,legenda.mode,legenda.cues.length]"))
        browser.close()
        assert not errors,errors
def publicar():
    with zipfile.ZipFile(ZIP,'w',allowZip64=True) as z:
        for f in sorted(E.rglob('*')):
            if not f.is_file() or f==ZIP:continue
            mode=8 if f.suffix in ('.srt','.html','.txt','.cs','.lua') else 0
            z.write(f,f.relative_to(E).as_posix(),compress_type=mode)
    with zipfile.ZipFile(ZIP) as z:
        assert z.testzip() is None and len([n for n in z.namelist() if n.endswith('.mp4')])==5
        assert all((E/n).stat().st_size==z.getinfo(n).file_size for n in z.namelist())
        print(ZIP.name,len(z.namelist()),ZIP.stat().st_size)
if __name__=='__main__':
    for fn in sys.argv[1:]:globals()[fn]()
