from aula import *
def abrir(pg,c):
    c.record('reabrir')
    c.pick('=Importar',str(OUT/'Primeiro-Compasso.zip'),1)
    c.click('=Primeiro Compasso')
    pg.wait_for_selector('.cm-content')
    c.wait(.7)
    c.stop()
    if pg.locator('[title="Dividir a tela"].on:visible').count(): c.click('@Dividir a tela')
    if pg.locator('.drawer:visible').count(): c.click('@Arquivos')
    c.nav('Jogo')
    if pg.locator('[title="Métricas"].on:visible').count():c.click('@Métricas')
    c.nav('Código')
    c.wait(.4)
def jogar(pg,c):
    abrir(pg,c)
    c.record('partida')
    c.click('.tb-btn.run',.1)
    pg.wait_for_selector('iframe')
    fr=next(f for f in pg.frames if f!=pg.main_frame)
    ca=fr.locator('canvas').first
    ca.wait_for()
    print('canvas',ca.bounding_box(),ca.evaluate("e=>[e.width,e.height,!!e.getContext('2d')]"))
    x,y=c.center('.pv-stage')
    c.wait(.75)
    for i in range(8):
        ca.evaluate("""e=>new Promise((resolve,reject)=>{
          let t0=performance.now(),ctx=e.getContext("2d")
          function step(){
            const {data}=ctx.getImageData(Math.round(e.width*.337),Math.round(e.height*.443),Math.round(e.width*.022),Math.round(e.height*.103))
            let good=0
            for(let i=0;i<data.length;i+=4)if(data[i]>236&&data[i+1]>173&&data[i+2]<108)good++;
            if(good>10)resolve(true);
            else if(performance.now()-t0>3800)reject('Tempo');
            else requestAnimationFrame(step)
          }
          step()
        })""")
        c.point(x+220,y+102)
        pg.mouse.click(x+220,y+102)
        print(i,c.now())
        c.wait(.66)
    c.wait(1.55)
    pg.screenshot(path=str(L/'resultado.png'),scale='css')
    c.xy(x,y,.88)
    c.stop()
def detalhes(pg,c):
    preparar(pg,c,False)
    for i,targets in enumerate([('load','love.load','rua','local function rua','chao','for i = -1','draw','love.draw'),('poses','local function prepararGato','correr','local function desenharGato'),('pulo','local function saltar','teclas','function love.keypressed','fisica','local function gravidade','dt','function love.update'),('regras','local function atualizarNotas','contador','if pegou or','placar','local function desenharNotas','repetir','local function saltar','efeito','if brilho','sons','local function prepararNotas','tudo','function love.update')]):
        fonte(pg,c,i,False)
        for nome,alvo in zip(targets[::2],targets[1::2]):
            line=next(j for j,s in enumerate(ETAPAS[i].splitlines()) if alvo in s)
            pg.locator('.cm-scroller:visible').first.evaluate('(e,n)=>{e.scrollTop=Math.max(0,(n-2)*e.querySelector(".cm-line").getBoundingClientRect().height)}',line)
            c.wait(.35)
            rows=pg.locator('.cm-line:visible').evaluate_all("els=>els.map(e=>[e.textContent,e.getBoundingClientRect().y]).filter(([t,y])=>y>80&&y<490)")
            print(nome,line,[(t[:22],round(y)) for t,y in rows if alvo in t],rows[0][0][:36])
            c.record('lua'+nome)
            c.stop()
if __name__=='__main__':take('oficina',globals()[sys.argv[1]])
