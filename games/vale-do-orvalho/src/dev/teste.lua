-- Teste de fumaça dos sistemas (M0–M6). Rode: lovec . --teste
-- Exercita mapas, plantio/crescimento/colheita, relógio e sono, inventário, ferramentas,
-- moradores, loja, envio, fabricação e save/load, renderizando alguns quadros no caminho.
local State = require 'src.game.state'
local Inv = require 'src.game.inventory'
local Farm = require 'src.game.farm'
local Res = require 'src.game.resources'
local Clock = require 'src.game.clock'
local NPCs = require 'src.game.npcs'
local Economy = require 'src.game.economy'
local Actions = require 'src.game.actions'
local Save = require 'src.game.save'
local World = require 'src.world.world'
local UI = require 'src.ui.ui'
local Play = require 'src.scenes.play'
local Screen = require 'src.core.screen'
local RECIPES = require 'src.data.recipes'
local MAPS = { 'fazenda', 'vila', 'praia', 'casa', 'loja', 'caverna' }

local T = { ok = 0, falhas = {} }
local function check(cond, msg)
  if cond then T.ok = T.ok + 1 else T.falhas[#T.falhas + 1] = msg print('FALHOU: ' .. msg) end
end

local function frame(n)
  for _ = 1, n or 1 do
    Play.update(1 / 60)
    Screen.begin() Play.draw() Screen.finish()
    require('src.core.input').endFrame()
  end
end

function T.run()
  local g = State.new('Teste')
  Save.slot = 3
  Play.enter(g, true)
  UI.stack = {}
  frame(3)
  -- mapas e portas
  for _, id in ipairs(MAPS) do
    local ok, err = pcall(World.enter, id, nil)
    check(ok, 'entrar em ' .. id .. ': ' .. tostring(err))
    frame(2)
    local m = World.map
    for _, d in ipairs(m.portas) do
      local dest = World.getMap(d.properties.destino)
      check(dest.spawns[d.properties.entrada] ~= nil, id .. ': porta para ' .. tostring(d.properties.destino) .. ' sem spawn ' .. tostring(d.properties.entrada))
    end
  end
  -- pontos das rotinas existem
  for id, def in pairs(require 'src.data.npcs') do
    for nome, rot in pairs(def.rotina) do
      for _, e in ipairs(rot) do
        if e[2] then check(World.getMap(e[2]).pontos[e[3]] ~= nil, id .. ' rotina ' .. nome .. ': ponto ' .. e[2] .. ':' .. tostring(e[3])) end
      end
    end
  end
  -- agricultura
  World.enter('fazenda', 'casa')
  local tx, ty
  for y = 12, 20 do for x = 8, 20 do
    if not tx and Farm.cultivavel(World.map, x, y) and not World.blocked(World.map, x, y) and not Farm.solo('fazenda', x, y) then tx, ty = x, y end
  end end
  check(tx ~= nil, 'achar tile cultivável livre')
  check(Farm.till('fazenda', tx, ty), 'arar')
  check(Farm.plant('fazenda', tx, ty, 'nabo'), 'plantar nabo')
  local ok, why = Farm.plant('fazenda', tx + 1, ty, 'tomate')
  check(not ok, 'não plantar sem arar')
  g.minutos = 7 * 60
  check(Farm.water('fazenda', tx, ty), 'regar')
  check(Farm.solo('fazenda', tx, ty).planta.orvalho == true, 'orvalho antes das 8h')
  -- tomate fora de estação
  Farm.till('fazenda', tx + 1, ty)
  ok, why = Farm.plant('fazenda', tx + 1, ty, 'tomate')
  check(not ok and why == 'estacao', 'tomate fora de estação')
  -- envio + dormir
  Inv.add('madeira', 10)
  local slot
  for i = 1, 36 do local s = Inv.slot(i) if s and s.id == 'madeira' then slot = i end end
  check(Economy.ship(slot, 10), 'enviar madeira')
  local antes = g.dinheiro
  for d = 1, 4 do
    local s = Farm.solo('fazenda', tx, ty)
    if s and s.planta then g.minutos = 7 * 60 Farm.water('fazenda', tx, ty) end
    g.minutos = 22 * 60
    Actions.endDay(false)
    frame(1)
  end
  check(g.dinheiro == antes + 20, 'venda noturna da madeira (' .. g.dinheiro - antes .. ')')
  check(g.dia == 5, 'dia avançou para 5 (' .. g.dia .. ')')
  local s = Farm.solo('fazenda', tx, ty)
  check(s and s.planta and s.planta.estagio >= 4, 'nabo pronto após dias regados (estágio ' .. tostring(s and s.planta and s.planta.estagio) .. ')')
  local item, n = Farm.harvest('fazenda', tx, ty)
  check(item == 'nabo' and n >= 1, 'colher nabo')
  -- ferramentas sobre recursos
  local rk
  for k, r in pairs(State.mapa('fazenda').recursos) do if r.tipo == 'pedra' then rk = k end end
  if rk then
    local rx, ry = Res.parse(rk)
    local r1 = Res.hit('fazenda', rx, ry, 'picareta', 1)
    check(r1 == 'break', 'picareta quebra pedra')
  end
  -- loja
  g.minutos = 10 * 60
  g.dinheiro = 1000
  NPCs.snap(World)
  check(Economy.shopOpen('mercearia'), 'mercearia aberta às 10h com Iara no balcão')
  local stock = Economy.stock('mercearia')
  check(#stock > 0, 'estoque da primavera')
  check(Economy.buy(stock[1].id, stock[1].preco, 2), 'comprar sementes')
  -- fabricação
  Inv.add('madeira', 4)
  local cerca
  for _, r in ipairs(RECIPES) do if r.id == 'cerca' then cerca = r end end
  check(Economy.craft(cerca), 'fabricar cerca')
  check(Inv.has('cerca', 2), 'cerca no inventário')
  -- amizade e conversa
  local c = NPCs.conversa('iara')
  check(c and c.id == 'conhecer', 'primeira conversa com Iara é a apresentação')
  NPCs.iniciouConversa('iara', c)
  check(NPCs.amizade('iara').pontos == 15, 'amizade +15 ao conversar')
  local gosto = NPCs.presentear('iara', 'flor_silvestre')
  check(gosto == 'ama', 'Iara ama flor silvestre')
  -- NPCs andam pela rotina
  World.enter('vila', 'oeste')
  NPCs.onTime(World)
  local t0 = love.timer.getTime()
  for _ = 1, 120 do frame(1) end
  print(string.format('desempenho: %.2f ms por quadro (update+draw, vila com moradores)', (love.timer.getTime() - t0) / 120 * 1000))
  World.enter('fazenda', 'casa')
  t0 = love.timer.getTime()
  for _ = 1, 120 do frame(1) end
  print(string.format('desempenho: %.2f ms por quadro (fazenda com plantações)', (love.timer.getTime() - t0) / 120 * 1000))
  -- save/load
  check(Save.write(3), 'salvar no slot 3')
  local dinheiro = g.dinheiro
  g.dinheiro = 0
  check(Save.load(3), 'carregar slot 3')
  check(State.current.dinheiro == dinheiro, 'dinheiro restaurado')
  check(State.current.amizade.iara.pontos > 0, 'amizade restaurada')
  Save.delete(3)
  -- interface: abre cada menu e desenha
  for _, name in ipairs({ 'inventario', 'envio', 'pausa', 'opcoes' }) do
    UI.stack = {}
    UI.open(name)
    frame(2)
  end
  UI.stack = {}
  UI.open('loja', 'mercearia') frame(2)
  UI.stack = {}
  UI.open('fabricar', 'fogao') frame(2)
  UI.stack = {}
  UI.say('bento', { 'Teste', { pergunta = 'P?', opcoes = { { 'A', amizade = 1 }, { 'B' } } } }) frame(3)
  UI.stack = {}
  print(string.format('TESTE: %d ok, %d falha(s)', T.ok, #T.falhas))
  return #T.falhas == 0
end

return T
