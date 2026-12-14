from criacao import *
def trocar(pg,c,txt,antes,depois):
    # Use the physical arrow keys to make the replacement visible in CodeMirror.
    coord=pg.locator('.cm-line').filter(has_text=antes).first.evaluate("""(line,target)=>{
        const nodes=document.createTreeWalker(line,NodeFilter.SHOW_TEXT);
        let i=line.textContent.indexOf(target);
        while(nodes.nextNode()){
            const n=nodes.currentNode;
            if(n.length>i){
                const r=new Range();
                r.setStart(n,i);r.setEnd(n,i+1);
                const b=r.getBoundingClientRect();
                return [b.left+1,b.top+b.height/2];
            }
            i-=n.length;
        }
    }""",antes)
    c.xy(*coord,.23)
    for _ in range(len(antes)):pg.keyboard.press('Shift+ArrowRight')
    c.wait(.4)
    pg.keyboard.press('Control+c')
    c.wait(.12)
    actual=pg.evaluate('navigator.clipboard.readText()')
    assert actual==antes, (actual,antes)
    pg.keyboard.type(depois,delay=158)
    c.wait(.5)
    c.key('Control+s',.77)
    if c.name:c.stop()
    pg.keyboard.press('Control+a')
    pg.keyboard.press('Control+c')
    c.wait(.2)
    s=pg.evaluate('navigator.clipboard.readText()').replace('\r','')
    pg.keyboard.press('Control+Home')
    assert s.strip()==txt.replace(antes,depois,1).strip(),s[:100]
def ajuste(pg,c):
    i='asfalto'
    c.novo(i,False)
    importar(pg,c,i,['porto.png','frota.png'],False)
    metrics(pg,c)
    codigo=(E/'Oficina/Avenida.lua').read_text(encoding='utf8').replace('984','1110')
    c.record('rua_base')
    replace(pg,c,codigo,True)
    c.wait(.8)
    c.stop()
    c.record('rua_curva')
    trocar(pg,c,codigo,'1110','984')
    c.wait(.7)
    c.shot('ajuste')
    c.record('rua_certa')
    c.click('.tb-btn.run',1.16)
    p=screen(pg,c)
    c.xy(*p(340,819),.64,3.38)
    c.stop()
    c.memo('esquina')
def telaCheia(pg,c):
    i='frequencia'
    c.novo(i,False)
    importar(pg,c,i,['ceu.png','cidade.png','drone.png'],False)
    metrics(pg,c)
    replace(pg,c,(E/'Oficina/Drone.cs').read_text(encoding='utf8'))
    c.click('.tb-btn.run',1.4)
    c.click('@Mais opções do jogo')
    c.click('=Tela cheia',1.2)
    p=screen(pg,c)
    c.record('drone_voo')
    c.drag(*p(270,410),[p(399,240),p(426,516),p(256,625),p(99,472),p(142,295),p(333,237)],1.85)
    c.wait(.9)
    c.stop()
    c.shot('dronevoo')
if __name__=='__main__':rodar(globals()[sys.argv[1]])
