-- lovec . --teste-ui | --capturas-ui. Usa a fonte, os painéis e a cena do jogo.
local Screen = require 'src.core.screen'
local State = require 'src.game.state'
local Input = require 'src.core.input'
local Gui = require 'src.ui.gui'
local Text = require 'src.ui.text'
local Panel = require 'src.ui.panel'
local UI = require 'src.ui.ui'
local Play = require 'src.scenes.play'
local Title = require 'src.scenes.title'
local World = require 'src.world.world'
local Save = require 'src.game.save'
local M = {}

function M.run(capture)
  local g = love.graphics
  local errors, count, name, panels, areas = {}, 0
  local function check(ok, msg)
    if not ok then errors[name .. ': ' .. msg] = true end
  end
  local printText, panel, hit = Text.print, Panel.draw, Gui.hit
  local function target(id,x,y,w,h)
    check(w >= 22 and h >= 22, 'alvo pequeno '..id..' '..w..'x'..h)
    for _,r in ipairs(areas) do
      check(x >= r.x+r.w or x+w <= r.x or y >= r.y+r.h or y+h <= r.y, id..' sobre '..r.id)
    end
    check(x >= Screen.safe.l and y >= Screen.safe.t and x+w <= Screen.w-Screen.safe.r and y+h <= Screen.h-Screen.safe.b, 'alvo na margem '..id)
    areas[#areas+1]={id=id,x=x,y=y,w=w,h=h}
  end
  function Gui.hit(id,x,y,w,h,opts)
    target(id,x+Gui.ox,y+Gui.oy,w,h)
    return hit(id,x,y,w,h,opts)
  end
  function Panel.draw(style,x,y,w,h,a)
    panels[#panels+1] = {x=x+Gui.ox,y=y+Gui.oy,w=w,h=h}
    return panel(style,x,y,w,h,a)
  end
  function Text.print(t,x,y,...)
    local left,top = g.transformPoint(math.floor(x),math.floor(y))
    local right,bottom = left+Text.width(t),top+Text.font():getHeight()
    if name:match('^item%-') and top<UI.oy()+115 and left>=UI.ox()+154 then
      check(bottom<=UI.oy()+115, 'sobre as ações '..t)
    end
    if name:match('^item%-') and t:find('energia') then
      check(bottom<=UI.oy()+115, 'energia sobre as ações')
    end
    check(left>=0 and right<=Screen.w and top>=0 and bottom<=Screen.h,'fora da tela '..t)
    for i=#panels,1,-1 do
      local r=panels[i]
      if left>=r.x and left<r.x+r.w and top>=r.y and top<r.y+r.h then
        check(left>=r.x+2 and top>=r.y+2 and right<=r.x+r.w-2 and bottom<=r.y+r.h-2,
          string.format('%s em %d,%d até %d,%d painel %d,%d %dx%d',t,left,top,right,bottom,r.x,r.y,r.w,r.h))
        break
      end
    end
    return printText(t,x,y,...)
  end
  local function shot(id, draw)
    name, panels, areas = id, {}, {}
    count=count+1
    Gui.items,Gui.prev,Gui.focus={},{},nil
    if draw~=Title.draw then UI.layoutTouch(Play.ctx,UI.blocking()) end
    Screen.begin()
    if not UI.blocking() and draw~=Title.draw then
      for key,b in pairs(Input.buttons) do
        if b.visible then
          local w,h=b.w or b.r*2,b.h or b.r*2
          target(key,b.x-w/2,b.y-h/2,w,h)
        end
      end
      for i=1,State.HOTBAR do target('barra'..i,UI.hotbarRect(i)) end
    end
    (draw or Play.draw)()
    g.setCanvas()
    if capture and not name:match('^item%-') then
      local dir='ui/'..Screen.w..(Screen.h>180 and 'x'..Screen.h or '')
      love.filesystem.createDirectory(dir)
      Screen.canvas:newImageData():encode('png',dir..'/'..id..'.png')
    end
  end
  Input.touchMode,UI.opcoes.toque=true,'sempre'
  local function open(k,arg) UI.stack={} return UI.open(k,arg) end
  Save.info=function(i)
    if i==1 then return {nome=string.rep('João ',10),dia=28,estacao='Primavera',dinheiro=123456789} end
    if i==2 then return {erro=true} end
  end
  for _,res in ipairs({{1920,1080},{2772,1280},{2520,1080},{1600,1200}}) do
    Screen.resize(res[1],res[2])
    Screen.safe={l=Screen.w>320 and 18 or 4,r=4,t=0,b=6}
    Title.enter()
    Title.latest=nil
    shot('titulo',Title.draw)
    Title.menu=true
    shot('novo',Title.draw)
    Title.latest=1
    shot('continuar',Title.draw)
    local s=State.new('Lia')
    Play.enter(s,true)
    UI.stack,UI.toasts={},{}
    s.dinheiro=123456789
    for id in pairs(require 'src.data.npcs') do State.setFlag('conheceu_'..id) end
    s.inventario[13]={id='semente_morango',qtd=999}
    s.inventario[14]={id='pao_milho',qtd=12}
    Play.ctx='Dormir'
    shot('dormir')
    Play.ctx='Conversar com a moradora'
    UI.toast('Toque em um item para mover.', 'icones:status_moeda')
    shot('aviso')
    Play.ctx=nil
    UI.toasts={}
    local bag=open('inventario','mochila')
    shot('mochila')
    Input.taps={{x=UI.ox()+297,y=UI.oy()+20}}
    shot('fechar')
    assert(not UI.blocking(),'X não fechou a mochila')
    bag=open('inventario','mochila')
    bag.sel,bag.held,bag.heldPrefix=13,13,'g'
    shot('semente')
    bag.held,bag.sel=nil,14
    shot('comer')
    local lista=require 'src.data.items'
    for id,it in pairs(lista) do
      if type(it)=='table' and it.id then
        s.inventario[14]={id=id,qtd=it.pilha}
        shot('item-'..id)
      end
    end
    s.inventario[14]={id='pao_milho',qtd=12}
    for _,id in ipairs({'fabricar','amigos','mapa'}) do open('inventario',id) shot(id) end
    open('inventario','amigos').detalhe='iara'
    shot('detalhe')
    open('fabricar','fogao') shot('cozinha')
    for _,estacao in ipairs({'bancada','fogao'}) do
      local craft=open('fabricar',estacao)
      for i in ipairs(require('src.game.economy').recipes(estacao)) do
        craft.sel,craft.page=i,math.ceil(i/4)
        shot(estacao..i)
      end
    end
    local shop=open('loja','mercearia')
    shot('comprar')
    s.dinheiro=0
    shot('sem-dinheiro')
    s.dinheiro=123456789
    shop.page,shop.sel=2,5
    shot('loja2')
    shop.tab,shop.vsel='vender',1
    shot('ferramenta')
    shop.vsel=36
    shot('sem-item')
    shop.vsel=13
    shot('vender')
    s.inventario[13].qtd=1
    shot('vender-ultimo')
    for _,r in ipairs(areas) do assert(r.id~='vt','ação de venda duplicada') end
    s.inventario[13].qtd=999
    open('bau',{itens={s.inventario[13]}}) shot('bau')
    open('envio').sel=13 shot('envio')
    require('src.game.economy').ship(13,1)
    shot('desfazer')
    open('pausa') shot('pausa')
    open('opcoes') shot('opcoes')
    open('teste') shot('teste')
    for _,id in ipairs({'salvar','carregar'}) do open('slots',id) shot(id) end
    UI.stack={}
    UI.confirm('Voltar à tela inicial? O progresso desde o último save será perdido.')
    shot('confirmar')
    UI.stack={}
    local d=UI.say('nilo',{'Olá, {lia}!',string.rep('O vale guarda segredos na margem do rio. ',5),string.rep('ção',24)})
    for i=1,#d.falas do d.chars,d.i=999,i shot('dialogo'..i) end
    UI.stack={}
    UI.say(nil,{{pergunta='Voltar para casa?',opcoes={{'Sim'},{'Não'}}}})
    shot('escolha')
    UI.stack={}
    UI.say(nil,{{pergunta='Até onde descer?',opcoes={{'Andar 1'},{'Andar 5'},{'Andar 10'},{'Agora não'}}}})
    shot('elevador')
    UI.stack={}
    local fim=UI.sleep(false)
    fim.fase,fim.salvo='resumo',true
    fim.resumo={lista={{id='semente_morango',qtd=999,valor=123456789}},vendas=123456789,dia=4,estacao='primavera'}
    shot('fim')
    UI.stack={}
    World.enter('mina_4','entrada')
    UI.showHearts=true
    shot('mina')
    UI.showHearts=false
    World.enter('praia','vila')
    World.player.x,World.player.y,World.player.dir=328,222,'sul'
    require('src.world.camera').snap(328,222)
    assert(require('src.game.fishing').start(World,UI))
    local f=UI.top()
    f.fase='esperar' shot('espera')
    f.fase='fisgou' shot('fisgou')
    f.fase,f.tensao,f.progresso,f.zona,f.largura='mini',0.52,0.6,0.48,0.26
    shot('pesca')
    UI.stack={}
  end
  local n=0
  for msg in pairs(errors) do print(msg) n=n+1 end
  print(('UI: %d cenas, %d falhas. %s'):format(count,n,love.filesystem.getSaveDirectory()))
  return n==0
end
return M
