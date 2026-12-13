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
  love.graphics.captureScreenshot('prints/' .. name .. '.png')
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
  UI.opcoes.toque = 'auto'
  require('src.game.save').delete(3)
  print('prints concluídos em ' .. love.filesystem.getSaveDirectory() .. '/prints')
  love.event.quit(0)
end

function P.start(App)
  local co = coroutine.create(function() P.script(App) end)
  App.coroutine = co
end

return P
