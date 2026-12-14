-- Telhas e Tambores · Estúdio Aurora
-- A cada travessia, mais um músico se junta ao cortejo do Batuque.
local Dados = require "dados"
local Palco = require "palco"
local Percurso = require "percurso"
local rotas = {"ladeira", "janelas", "bloco"}
local jogo = {modo="inicio", fase=1, total=0, t=0, som=true, teclas={}, toques={}, faixas={}}
local sons = {}
local ensaio, registrar

local function tocar(nome, tom)
  if not jogo.som or not sons[nome] then return end
  local s = sons[nome]
  if registrar then registrar(nome,tom or 1) end
  s:stop()
  s:setPitch(tom or 1)
  s:play()
end

local function trilha()
  if not jogo.som then sons.cortejo:pause(); return end
  sons.cortejo:setVolume(jogo.modo=="pausa" and .11 or .47)
  if not sons.cortejo:isPlaying() then sons.cortejo:play() end
end

local function ir(modo)
  jogo.modo, jogo.selecao = modo, 1
  jogo.toques, jogo.teclas, jogo.botoes = {}, {}, {}
  jogo.pressionado = nil
  local function botao(tipo,x,y,w,h,rotulo,destaque)
    jogo.botoes[#jogo.botoes+1]={tipo=tipo,x=x,y=y,w=w,h=h,rotulo=rotulo,destaque=destaque}
  end
  local som = jogo.som and "COM SOM" or "SEM SOM"
  if modo=="inicio" then
    botao("iniciar",145,99,132,28,"JOGAR",true)
    botao("ajuda",117,131,98,25,"COMO JOGAR")
    botao("som",219,131,86,25,som)
  elseif modo=="ajuda" then
    botao("inicio",102,135,116,25,"VOLTAR",true)
  elseif modo=="jogo" then
    botao("pausa",287,6,25,25)
    if jogo.toque then
      botao("esquerda",12,139,33,33)
      botao("direita",52,139,33,33)
      botao("pular",270,135,37,37)
    end
  elseif modo=="pausa" then
    botao("jogo",91,46,138,26,"CONTINUAR",true)
    botao("reiniciar",91,75,138,26,"REINICIAR")
    botao("som",91,104,138,26,som)
    botao("inicio",91,133,138,26,"VOLTAR AO TÍTULO")
  elseif modo=="encontro" then
    botao("proxima",85,139,150,28,jogo.fase==#rotas and "IR AO DESFILE" or "PRÓXIMA RUA",true)
  elseif modo=="fim" then
    botao("iniciar",31,136,126,28,"JOGAR DE NOVO",true)
    botao("inicio",164,136,126,28,"TÍTULO")
  end
  trilha()
end

local function evento(tipo,x,y,n)
  if tipo=="faltam" then
    jogo.aviso = n==1 and "FALTA UMA NOTA!" or "FALTAM "..n.." NOTAS!"
    jogo.ate = jogo.t+1.9
    return
  end
  if tipo=="chegada" then
    jogo.total=jogo.total+jogo.p.pontos
    ir("encontro")
  end
  local escala={0,2,5,7,9,12,14,17}
  tocar(tipo,tipo=="nota" and 2^(escala[(n-1)%#escala+1]/12) or 1)
  local c=Palco.cores
  local cores = (tipo=="nota" and {c.ouro,c.creme}) or (tipo=="poeira" and {c.creme}) or {c.rosa,c.agua,c.ouro}
  local qtd = tipo=="poeira" and 5 or tipo=="tambor" and 17 or 9
  for i=1,qtd do
    local a=i*2.4
    jogo.faixas[#jogo.faixas+1]={x=x,y=y,vx=math.sin(a)*(19+i*4),vy=-30-math.abs(math.cos(a))*42,
      tipo=i,vida=.17+(i%5)*.042,cor=cores[1+i%#cores]}
  end
end

local function iniciar(numero)
  jogo.fase, jogo.aviso, jogo.faixas = numero,nil,{}
  local mapa=Dados.fase(rotas[numero])
  jogo.p = Percurso.novo(mapa,evento)
  Palco.preparar(mapa)
  ir("jogo")
end

local function acionar(tipo)
  if tipo=="som" then
    jogo.som=not jogo.som
    local sel=jogo.selecao
    ir(jogo.modo)
    jogo.selecao=sel
  elseif tipo=="iniciar" then
    jogo.total=0
    iniciar(1)
  elseif tipo=="reiniciar" then iniciar(jogo.fase)
  elseif tipo=="proxima" then
    if jogo.fase==#rotas then ir("fim") else iniciar(jogo.fase+1) end
  elseif tipo=="pular" then jogo.p:pular()
  elseif tipo~="esquerda" and tipo~="direita" then ir(tipo) end
  if tipo~="pular" and tipo~="esquerda" and tipo~="direita" then tocar("nota",.8) end
end

function love.load(args)
  Palco.iniciar()
  for _,n in ipairs({"cortejo","salto","nota","tambor","chegada","queda"}) do
    sons[n]=love.audio.newSource("assets/"..n..".wav","static")
  end
  sons.cortejo:setLooping(true)
  local os=love.system.getOS()
  jogo.toque=os=="Android" or os=="iOS"
  ir("inicio")
  for _,arg in ipairs(args or {}) do
    if arg=="--ensaio" then ensaio=require("tools.ensaio").criar(jogo,acionar) end
    if arg=="--clipe" then ensaio,registrar=require("tools.ensaio").gravar(jogo) end
  end
end

function love.update(dt)
  dt=math.min(.06,dt)
  if ensaio then dt=ensaio() end
  jogo.t=jogo.t+dt
  if jogo.modo=="jogo" then
    local d=(jogo.teclas.direita and 1 or 0)-(jogo.teclas.esquerda and 1 or 0)
    jogo.p:atualizar(dt,d)
    if jogo.aviso and jogo.t>jogo.ate then jogo.aviso=nil end
  end
  if jogo.modo~="pausa" then
    for i=#jogo.faixas,1,-1 do
      local f=jogo.faixas[i]
      f.x,f.y=f.x+f.vx*dt,f.y+f.vy*dt
      f.vy=f.vy+220*dt
      f.vida=f.vida-dt
      if f.vida<=0 then table.remove(jogo.faixas,i) end
    end
  end
end

function love.draw()
  Palco.desenhar(jogo)
end

local direcoes={left="esquerda",a="esquerda",right="direita",d="direita"}
function love.keypressed(k,_,repetida)
  if repetida then return end
  if jogo.toque then jogo.toque=false; ir(jogo.modo) end
  local modo=jogo.modo
  if modo=="jogo" then
    if direcoes[k] then jogo.teclas[direcoes[k]]=true
    elseif k=="space" or k=="up" or k=="w" then jogo.p:pular()
    elseif k=="p" or k=="escape" then ir("pausa")
    elseif k=="r" then iniciar(jogo.fase) end
  elseif k=="return" or k=="space" or k=="kpenter" then
    acionar(jogo.botoes[jogo.selecao].tipo)
  elseif k=="escape" or (k=="p" and modo=="pausa") then
    if modo=="pausa" then ir("jogo") else ir("inicio") end
  elseif k=="left" or k=="up" or k=="right" or k=="down" then
    local passo=(k=="left" or k=="up") and -1 or 1
    jogo.selecao=1+(jogo.selecao-1+passo)%#jogo.botoes
    tocar("nota",.65)
  end
end

function love.keyreleased(k)
  if direcoes[k] then jogo.teclas[direcoes[k]]=nil end
end

local function alvo(x,y)
  local w,h=love.graphics.getDimensions()
  local k=math.min(w/320,h/180)
  x=(x-math.floor((w-320*k)/2))/k
  y=(y-math.floor((h-180*k)/2))/k
  for i,b in ipairs(jogo.botoes) do
    if x>=b.x and x<b.x+b.w and y>=b.y and y<b.y+b.h then return i,b.tipo end
  end
end

local function apertar(id,x,y)
  local i,tipo=alvo(x,y)
  if i then
    jogo.toques[id]=tipo
    if tipo=="esquerda" or tipo=="direita" or tipo=="pular" then
      jogo.teclas[tipo]=true
      if tipo=="pular" then acionar(tipo) end
    else jogo.pressionado=i end
  end
end
local function soltar(id,x,y)
  local tipo=jogo.toques[id]
  jogo.toques[id]=nil
  if not tipo then return end
  jogo.teclas[tipo]=nil
  if jogo.pressionado and alvo(x,y)==jogo.pressionado and jogo.botoes[jogo.pressionado].tipo==tipo then acionar(tipo) end
  jogo.pressionado=nil
end
function love.touchpressed(id,x,y)
  if not jogo.toque then jogo.toque=true; ir(jogo.modo) end
  apertar(id,x,y)
end
function love.touchmoved(id,x,y)
  local ultimo=jogo.toques[id]
  if ultimo=="esquerda" or ultimo=="direita" then
    local _,tipo=alvo(x,y)
    if tipo=="esquerda" or tipo=="direita" then
      jogo.teclas[ultimo]=nil
      jogo.teclas[tipo]=true
      jogo.toques[id]=tipo
    end
  end
end
function love.touchreleased(id,x,y) soltar(id,x,y) end
function love.mousepressed(x,y,b,toque)
  if b==1 and not toque then apertar("mouse",x,y) end
end
function love.mousereleased(x,y,b,toque)
  if b==1 and not toque then soltar("mouse",x,y) end
end
function love.focus(f)
  if not f and jogo.modo=="jogo" and not ensaio then ir("pausa") end
end
