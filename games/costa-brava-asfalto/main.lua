-- Costa Brava • Asfalto Quente
-- Q troca a dupla. E interage com veículos, arquivo e cinema.
local bairro = require "bairro"
local tela = require "tela"
local ajuste = require "ajuste"
local j
local b={modo="inicio",tempo=0,mx=0,my=0,sons=true}
local sons={}
local diretor
local function som(id)
  if not b.sons then return end
  local s=sons[id]
  if diretor then diretor.som(id) end
  if s then s:stop();s:play() end
end
local function telaAtual(m)
  b.modo=m;b.sel=1;b.botoes={};b.teclas={};b.toques={};b.mx=0;b.my=0;b.agir=false
  local function botao(op,nome,x,y,w,h)
    table.insert(b.botoes,{op=op,nome=nome,x=x,y=y,w=w,h=h})
  end
  if m=="inicio" then
    botao("novo","JOGAR",22,364,226,43)
    botao("ajuda","COMO JOGAR",22,414,129,41)
    botao("som",b.sons and "SOM ON" or "SOM OFF",157,414,91,41)
  elseif m=="pausa" then
    botao("jogo","CONTINUAR",33,181,204,39)
    botao("ajuda","COMO JOGAR",33,229,204,39)
    botao("som",b.sons and "SOM ON" or "SOM OFF",33,277,204,39)
    botao("inicio","VOLTAR AO TÍTULO",33,325,204,39)
  elseif m=="mapa" or m=="ajuda" then
    botao("voltar","VOLTAR",28,412,214,43)
  elseif m=="fim" then
    botao("livre","EXPLORAR A CIDADE",22,364,226,43)
    botao("inicio","TÍTULO",22,414,226,41)
  end
  if b.sons then
    if not sons.verao:isPlaying() then sons.verao:play() end
    sons.verao:setVolume(m=="pausa" and .1 or ajuste.VOLUME)
  else sons.verao:pause() end
end
local function agir(op)
  if op=="novo" then j=bairro.novo(som);telaAtual("jogo");som("inicio")
  elseif op=="livre" then j.terminou=false;j.livre=true;telaAtual("jogo")
  elseif op=="som" then
    local sel=b.sel;b.sons=not b.sons;telaAtual(b.modo);b.sel=sel
    som("passo")
  elseif op=="voltar" then
    telaAtual(b.modo=="mapa" and "jogo" or b.anterior or "inicio")
  elseif op=="agir" or op=="poder" or op=="trocar" then
    local destino=bairro.acao(j,op)
    if destino then telaAtual(destino) end
    if j.terminou then telaAtual("fim") end
  else
    if op=="ajuda" then b.anterior=b.modo end
    telaAtual(op)
    som("passo")
  end
end
function love.load(args)
  tela.carregar()
  for _,id in ipairs({"verao","porta","inicio","troca","isca","turbo","passo","alerta","coleta","batida","vitoria"}) do
    sons[id]=love.audio.newSource("assets/"..id..".wav","static")
    sons[id]:setVolume(.57)
  end
  sons.verao:setLooping(true)
  telaAtual("inicio")
  for _,v in ipairs(args or {}) do
    if v=="--gravar" or v=="--teste" then
      diretor=require("tools.rota").novo(b,function()return j end,v=="--gravar")
    end
  end
end
local teclas={w="up",s="down",a="left",d="right",up="up",down="down",left="left",right="right"}
function love.keypressed(k,scan,repetido)
  if repetido then return end
  if b.modo=="jogo" then
    if teclas[k] then b.teclas[teclas[k]]=true
    elseif k=="p" or k=="escape" then agir("pausa")
    elseif k=="q" or k=="tab" then agir("trocar")
    elseif k=="e" or k=="return" then agir("agir")
    elseif k=="m" then agir("mapa")
    elseif k=="space" then agir("poder") end
  elseif k=="up" or k=="left" or k=="down" or k=="right" then
    local n=k=="up" or k=="left"
    b.sel=(b.sel-1+(n and -1 or 1))%#b.botoes+1;som("passo")
  elseif k=="return" or k=="kpenter" or k=="space" then agir(b.botoes[b.sel].op)
  elseif k=="escape" or k=="p" or k=="m" then
    if b.modo=="pausa" then agir("jogo")
    elseif b.modo=="mapa" or b.modo=="ajuda" then agir("voltar")
    elseif b.modo=="fim" then agir("livre") end
  end
end
function love.keyreleased(k)
  if teclas[k] then b.teclas[teclas[k]]=nil end
end
local function ponto(x,y)
  local w,h=love.graphics.getDimensions()
  local z=math.min(w/270,h/480)
  return (x-math.floor((w-270*z)/2))/z,(y-math.floor((h-480*z)/2))/z
end
local function controle(id,x,y)
  local t=b.toques[id]
  if not t or not t.joy then return end
  local dx,dy=x-t.x,y-t.y
  local d=math.max(28,math.sqrt(dx*dx+dy*dy))
  t.ax,t.ay=dx/d,dy/d
end
local function inicio(id,X,Y)
  local x,y=ponto(X,Y)
  if b.modo=="jogo" then
    if y<94 and x>190 then agir("mapa")
    elseif y<53 and x>144 then agir("pausa")
    elseif y<53 then agir("trocar")
    elseif y>380 and x>=183 then agir("agir");b.agir=true;b.toques[id]={op="agir"}
    elseif y>382 and x>110 then agir("poder")
    else
      local fixo=math.abs(x-51)<52 and math.abs(y-418)<52
      b.toques[id]={joy=true,x=fixo and 51 or x,y=fixo and 418 or y}
      controle(id,x,y)
    end
  else
    for i,v in ipairs(b.botoes) do
      if x>=v.x and x<v.x+v.w and y>=v.y and y<v.y+v.h then
        b.sel=i;b.toques[id]={botao=v}
        return
      end
    end
  end
end
local function fim(id,X,Y)
  local t=b.toques[id];b.toques[id]=nil
  if not t then return end
  if t.op=="agir" then b.agir=false end
  if t.botao then
    local x,y=ponto(X,Y);local v=t.botao
    if x>=v.x and x<v.x+v.w and y>=v.y and y<v.y+v.h then agir(v.op) end
  end
end
love.touchpressed=inicio
love.touchreleased=fim
function love.touchmoved(id,x,y) controle(id,ponto(x,y)) end
function love.mousepressed(x,y,button,istouch) if not istouch and button==1 then inicio("mouse",x,y) end end
function love.mousereleased(x,y,button,istouch) if not istouch and button==1 then fim("mouse",x,y) end end
function love.mousemoved(x,y,dx,dy,istouch) if not istouch then controle("mouse",ponto(x,y)) end end
function love.focus(f)
  if not f and b.modo=="jogo" and not diretor then telaAtual("pausa") end
end
function love.update(dt)
  if diretor then dt=diretor.passo() end
  dt=math.min(.06,dt);b.tempo=b.tempo+dt
  if b.modo=="jogo" then
    local k=b.teclas
    local dx=(k.right and 1 or 0)-(k.left and 1 or 0)
    local dy=(k.down and 1 or 0)-(k.up and 1 or 0)
    for _,v in pairs(b.toques) do if v.joy then dx,dy=v.ax,v.ay end end
    b.mx,b.my=dx,dy
    bairro.atualizar(j,dt,dx,dy)
  end
end
function love.draw()
  tela.desenhar(j,b)
end