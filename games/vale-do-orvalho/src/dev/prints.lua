-- Tour automático que salva capturas de tela (lovec . --prints). As imagens vão para o
-- diretório de save do LÖVE (prints/), de onde tools/copia-prints.sh as copia para docs/.
local State = require 'src.game.state'
local Farm = require 'src.game.farm'
local Inv = require 'src.game.inventory'
local NPCs = require 'src.game.npcs'
local Actions = require 'src.game.actions'
local World = require 'src.world.world'
local UI = require 'src.ui.ui'
local Play = require 'src.scenes.play'
local Title = require 'src.scenes.title'
local Input = require 'src.core.input'

local P = {}

local function wait(n)
  local t = 0
  repeat coroutine.yield() t = t + love.timer.getDelta() until t >= n / 60
end
local function shot(name)
  wait(2)
  love.filesystem.createDirectory('prints')
  -- salva a partir do canvas virtual (não depende de a janela estar visível)
  local Screen = require 'src.core.screen'
  local big = love.graphics.newCanvas(Screen.w * 4, Screen.h * 4)
  love.graphics.push('all')
  love.graphics.setCanvas(big)
  love.graphics.clear(0, 0, 0, 1)
  love.graphics.origin()
  love.graphics.setColor(1, 1, 1, 1)
  love.graphics.setBlendMode('alpha', 'premultiplied')
  love.graphics.draw(Screen.canvas, 0, 0, 0, 4, 4)
  love.graphics.setCanvas()
  love.graphics.pop()
  big:newImageData():encode('png', 'prints/' .. name .. '.png')
  print('print: ' .. name)
  wait(2)
end

local function farmPlot(g)
  -- um canteiro com várias culturas em estágios diferentes
  local crops = { 'nabo', 'cenoura', 'batata', 'morango' }
  for y = 12, 15 do
    for x = 12, 19 do
      local st = State.mapa('fazenda')
      st.recursos[x .. ',' .. y] = nil
      Farm.till('fazenda', x, y)
      local s = Farm.solo('fazenda', x, y)
      s.molhado = (x + y) % 3 ~= 0
      s.planta = { id = crops[(y - 12) % 4 + 1], estagio = math.min(4, (x - 12) % 5), prog = 0 }
    end
  end
end

function P.script(App)
  Title.enter()
  App.scene = Title
  wait(20)
  shot('01-titulo')
  Title.menu = true
  wait(5)
  shot('02-titulo-menu')
  local g = State.new('Lia')
  require('src.game.save').slot = 3
  App.scene = Play
  Play.enter(g, false)
  UI.stack = {}
  -- fazenda pela manhã
  World.enter('fazenda', 'casa')
  farmPlot(g)
  g.minutos = 7 * 60 + 20
  NPCs.snap(World)
  World.player.x, World.player.y, World.player.dir = 15 * 16 + 8, 11 * 16 + 12, 'sul'
  Inv.select(2)
  wait(30)
  shot('03-fazenda-manha')
  -- regando com o efeito de orvalho
  World.player:startAction('regador', function() Actions.use() end)
  Actions.use()
  wait(8)
  shot('04-regando')
  wait(30)
  -- diálogo com o Nilo
  local n = NPCs.byId.nilo
  n.mapa, n.x, n.y = 'fazenda', 13 * 16 + 8, 8 * 16 + 14
  World.player.x, World.player.y, World.player.dir = n.x, n.y + 16, 'norte'
  wait(5)
  Actions.talk(n)
  wait(80)
  shot('05-dialogo-nilo')
  UI.stack = {}
  -- vila à tarde
  g.minutos = 17 * 60 + 30
  World.enter('vila', 'oeste')
  NPCs.snap(World)
  World.player.x, World.player.y = 19 * 16, 19 * 16
  wait(40)
  shot('06-vila-tarde')
  -- vila à noite (luzes)
  g.minutos = 21 * 60
  wait(10)
  shot('07-vila-noite')
  -- praia com chuva
  g.minutos = 10 * 60
  g.clima = 'chuva'
  World.enter('praia', 'vila')
  NPCs.snap(World)
  World.player.x, World.player.y = 12 * 16, 10 * 16
  wait(30)
  shot('08-praia-chuva')
  g.clima = 'sol'
  -- loja
  World.enter('loja', 'porta')
  NPCs.snap(World)
  wait(10)
  UI.open('loja', 'mercearia')
  wait(10)
  shot('09-loja')
  UI.stack = {}
  -- mochila, fabricar e amigos
  Inv.add('madeira', 30) Inv.add('pedra', 12) Inv.add('fibra', 9) Inv.add('nabo', 6, 1) Inv.add('morango', 3, 2)
  NPCs.addPontos('iara', 240) NPCs.addPontos('nilo', 130) NPCs.addPontos('bento', 60)
  for _, id in ipairs({ 'iara', 'nilo', 'bento', 'tome', 'bia', 'lume' }) do State.setFlag('conheceu_' .. id) end
  local m = UI.open('inventario', 'mochila') wait(8) shot('10-mochila')
  m.tab = 'fabricar' wait(8) shot('11-fabricar')
  m.tab = 'amigos' wait(8) shot('12-amigos')
  UI.stack = {}
  -- caverna
  g.minutos = 13 * 60
  World.enter('caverna', 'entrada')
  wait(30)
  shot('13-caverna')
  -- resumo do dia
  World.enter('fazenda', 'casa')
  Inv.add('cenoura', 8)
  local slot
  for i = 1, 36 do local s = Inv.slot(i) if s and s.id == 'cenoura' then slot = i end end
  require('src.game.economy').ship(slot, 8)
  g.minutos = 22 * 60
  Actions.sleep(false)
  wait(90)
  shot('14-fim-do-dia')
  UI.stack = {}
  -- toque
  UI.opcoes.toque = 'sempre'
  World.enter('fazenda', 'casa')
  World.player.x, World.player.y = 14 * 16, 11 * 16
  wait(20)
  shot('15-controles-toque')
  -- botão de contexto em pílula (rótulo inteiro)
  World.enter('casa', 'cama')
  World.player.x, World.player.y, World.player.dir = 8 * 16 + 8, 4 * 16 + 14, 'leste'
  wait(15)
  shot('15b-botao-contexto')
  UI.opcoes.toque = 'auto'
  UI.stack = {}
  -- M7: mina
  World.enter('mina_4', 'entrada')
  g.vida = 7
  local Mine = require 'src.game.mine'
  wait(40)
  shot('16-mina-andar-4')
  -- briga com inimigo
  local e = World.enemies and World.enemies[1]
  if e then
    e.x, e.y, e.estado = World.player.x + 14, World.player.y - 2, 'perseguir'
    World.player.dir = 'leste'
    Inv.add('espada', 1)
    wait(10)
    shot('17-mina-inimigo')
  end
  World.enter('mina_10', 'entrada')
  wait(30)
  shot('18-mina-fundo')
  g.vida = 10
  -- M7: pesca (minigame)
  g.minutos = 9 * 60
  World.enter('praia', 'vila')
  NPCs.snap(World)
  World.player.x, World.player.y, World.player.dir = 20 * 16 + 8, 13 * 16 + 14, 'sul'
  wait(20)
  local Fishing = require 'src.game.fishing'
  Fishing.start(World, UI)
  local L = UI.top()
  wait(50)
  L.fase, L.peixe, L.t = 'fisgou', require('src.data.fish')[2], 0
  wait(10)
  shot('19-pesca-fisgou')
  L.fase, L.tensao, L.progresso, L.zona, L.zonaV, L.largura, L.forca, L.picos, L.t, L.dentro = 'mini', 0.52, 0.6, 0.48, 0, 0.26, 0, 0, 0, true
  L.update = function() end
  wait(6)
  shot('20-pesca-tensao')
  UI.stack = {}
  -- M8: estações e clima
  g.estacao, g.dia, g.minutos, g.clima = 4, 8, 11 * 60, 'neve'
  World.enter('fazenda', 'casa')
  World.player.x, World.player.y = 20 * 16, 12 * 16
  wait(90)
  shot('21-inverno-neve')
  g.estacao, g.clima, g.minutos = 3, 'vento', 15 * 60
  World.enter('vila', 'oeste')
  wait(90)
  shot('22-outono-vento')
  g.estacao, g.clima, g.minutos = 2, 'tempestade', 16 * 60
  World.enter('praia', 'vila')
  World.player.x, World.player.y = 16 * 16, 9 * 16
  wait(80)
  shot('23-tempestade')
  -- festival
  g.estacao, g.dia, g.minutos, g.clima = 2, 24, 20 * 60, 'sol'
  World.enter('vila', 'oeste')
  NPCs.snap(World)
  World.player.x, World.player.y, World.player.dir = 15 * 16, 13 * 16 + 12, 'norte'
  wait(100)
  require('src.fx.fx').particles('lanternas', 17 * 16, 13 * 16, 9)
  wait(70)
  shot('24-festival-lanternas')
  g.estacao, g.dia, g.minutos = 1, 6, 10 * 60
  -- menus novos
  local m2 = UI.open('inventario', 'mapa')
  World.enter('vila', 'oeste') NPCs.snap(World)
  wait(10) shot('25-menu-mapa')
  State.current.presentesConhecidos.iara = { flor_silvestre = 'ama', cenoura = 'gosta', carvao = 'odeia', pedra = 'neutro' }
  m2.tab = 'amigos' m2.detalhe = 'iara'
  wait(10) shot('26-amigo-detalhe')
  UI.stack = {}
  UI.open('opcoes') wait(8) shot('27-opcoes')
  UI.stack = {}
  require('src.game.save').delete(3)
  print('prints concluídos em ' .. love.filesystem.getSaveDirectory() .. '/prints')
  love.event.quit(0)
end

function P.start(App)
  local co = coroutine.create(function() P.script(App) end)
  App.coroutine = co
end

return P
