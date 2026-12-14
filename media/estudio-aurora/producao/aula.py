from captura import *
T=ROOT/'games/telhas-e-tambores/assets'
A=P/'producao/aula'
OUT=P/'entrega/Oficina'
OUT.mkdir(parents=True,exist_ok=True)
def ler(n):return (A/(n+'.lua')).read_text(encoding='utf8').strip()
def fontes():
    s=ler('cenario')
    yield s
    s=s.replace('function love.load()',ler('gato')+'\n\nfunction love.load()').replace('  ceu =','  prepararGato()\n  ceu =').replace('  rua()\n','  rua()\n  desenharGato()\n')
    yield s
    s=s.replace('function love.load()',ler('salto')+'\n\nfunction love.load()').replace('  tempo = tempo + dt','  tempo = tempo + dt\n  gravidade(dt)')
    yield s
    s=s.replace('local function saltar()',ler('notas')+'\n\nlocal function saltar()').replace('  prepararGato()\n','  prepararGato()\n  prepararNotas()\n').replace('  gravidade(dt)','  gravidade(dt)\n  atualizarNotas(dt)').replace('  desenharGato()\n','  desenharGato()\n  desenharNotas()\n').replace('  if y == 145 then', '  if tentativas == 8 then\n    pontos, tentativas, x = 0, 0, 328\n    return\n  end\n  if y == 145 then',1).replace('sino.wav','nota.wav')
    yield s
ETAPAS=list(fontes())
ITENS=['ceu1.png','morros1.png','vila1.png','bandeiras.png','batuque.png','festa.png','letreiro.png','nota.wav']
def pack():
    with zipfile.ZipFile(OUT/'Arte-e-som.zip','w',compression=8) as z:
        for n in ITENS:z.write(T/n,n)
    for i,(label,s) in enumerate(zip(['Cenario','Corrida','Salto','Melodia'],ETAPAS)):
        d=OUT/f'{i+1:02}-{label}'
        d.mkdir(exist_ok=True)
        (d/'main.lua').write_text(s+'\n',encoding='utf8')
def fonte(pg,c,n,anim=True):
    code=ETAPAS[n]
    c.click('.cm-content',.12)
    c.key('Control+a',.25)
    pg.context.grant_permissions(['clipboard-read','clipboard-write'])
    for bloco in (re.split('(?<=\n\n)',code) if anim else [code]):
        pg.evaluate("s=>navigator.clipboard.writeText(s)",bloco)
        c.key("Control+v",.28)
    c.key("Control+s",.55)
    c.key('Control+Home',.5)
def show(pg,c,line):
    c.key('Control+Home',.05)
    if line>1:
        pg.keyboard.down('Control')
        pg.keyboard.press('g')
        pg.keyboard.up('Control')
        c.wait(.1)
        if pg.locator('.cm-panel input:visible').count():
            pg.keyboard.insert_text(str(line))
            c.key('Enter',.35)
        else:
            pg.keyboard.press('Escape')
            for _ in range(line-1):pg.keyboard.press('ArrowDown')
    c.wait(.3)
def preparar(pg,c,rec=False):
    c.create("Primeiro Compasso",rec)
    if rec:c.record('importar')
    c.pick('.drawer [title="Importar do dispositivo"]',[str(T/n) for n in ITENS],1.0)
    if rec:
        c.nav("Assets")
        c.wait(1.2)
        c.record('galeria')
        c.click('@Dividir a tela')
        c.wait(.3)
        c.click('.ak-chip:has-text("Imagens")')
        c.wait(.6)
        c.fill('input[placeholder="Buscar assets…"]','batuque')
        c.wait(.4)
        c.stop()
        c.nav('Código')
    else:
        if pg.locator('[title="Dividir a tela"][aria-pressed="true"]').count(): c.click('@Dividir a tela')
    c.click('@Arquivos')
    c.nav('Jogo')
    if pg.locator('[title="Métricas"].on:visible').count():c.click('@Métricas')
    c.nav('Código')
    c.wait(.3)
def teste(pg,c):
    preparar(pg,c,False)
    fonte(pg,c,3,False)
    c.click('.tb-btn.run',1.6)
    inspect(pg,'rodando')
    print('frames',[(f.url[:50],f.locator('canvas').count()) for f in pg.frames])
    print('logs',pg.evaluate('gameide.preview.state'))
    print('editor',pg.locator('.cm-line').count())
    buttons(pg,'.panel-preview')
def executar(pg,c,i):
    c.record('rodar'+str(i))
    c.click('.tb-btn.run',1.4)
    if i>=2:
        x,y=c.center('.pv-stage')
        c.xy(x,y,.85)
        c.xy(x,y,1.05)
    c.wait(.75)
    c.stop()
    pg.screenshot(path=str(L/f'rodou{i}.png'),scale='css')
def exportar(pg,c):
    c.record('exportar')
    c.click('@Todos os projetos',.75)
    c.click('[aria-label="Opções de Primeiro Compasso"]')
    with pg.expect_download() as dl:
        c.click('=Exportar .zip',.8)
    dest=OUT/'Primeiro-Compasso.zip'
    dl.value.save_as(str(dest))
    c.wait(.5)
    c.stop()
    z=zipfile.ZipFile(dest)
    fonte=z.read('main.lua').decode('utf-8')
    print(z.namelist(),len(fonte),fonte.strip()==ETAPAS[-1].strip(),flush=True)
    assert fonte.strip()==ETAPAS[-1].strip()
def gravar(pg,c):
    preparar(pg,c,True)
    for n in range(4):
        if n:
            c.click('.tb-btn.run')
            c.nav('Código')
        c.record('etapa'+str(n))
        fonte(pg,c,n)
        c.wait(.65)
        c.stop()
        executar(pg,c,n)
    c.click('.tb-btn.run')
    c.nav('Código')
    exportar(pg,c)
if __name__=='__main__':
    pack()
    take('aula',gravar if 'gravar' in sys.argv else teste)
