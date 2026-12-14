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
local Res = require 'src.game.resources'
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
  local antesVara = Inv.count('vara')
  local dado = NPCs.iniciouConversa('bento', NPCs.conversa('bento'))
  check(dado and dado.item == 'vara' and Inv.count('vara') == antesVara + 1, 'Bento entrega a vara de pesca')
  check(NPCs.iniciouConversa('bento', NPCs.conversa('bento')) == nil, 'a vara é entregue só uma vez')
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
  g = State.current -- o save/load acima trocou a tabela do estado
  -- caminhos ficam livres de mato/tocos/pedras
  World.enter('fazenda', 'casa')
  local noCaminho = 0
  for k in pairs(State.mapa('fazenda').recursos) do local x, y = Res.parse(k) if Res.isPath(World.map, x, y) then noCaminho = noCaminho + 1 end end
  check(noCaminho == 0, 'nenhum recurso em caminho (' .. noCaminho .. ')')
  -- toque: ímã de porta (empurrar para baixo perto da porta da casa alinha e sai)
  World.enter('casa', 'porta')
  local porta = World.map.portas[1]
  local px0 = porta.x + porta.width / 2
  World.player.x, World.player.y = px0 + 18, 8 * 16 + 12
  for _ = 1, 90 do World.player:moveAxis(World, 0, 1) end
  check(World.player.y >= porta.y + 4, 'ímã de porta leva a Lia até a porta (desvio ' .. math.floor(World.player.x - px0) .. ')')
  -- escada da gruta: chegando por baixo, aparece "Descer"
  World.enter('caverna', nil, 11 * 16 + 8, 5 * 16 + 14, 'norte')
  for _ = 1, 60 do World.player:moveAxis(World, 0, -1) end
  World.player.dir = 'norte'
  local lbl = Actions.contextLabel()
  local f = World.facing()
  check(lbl == 'Descer', 'botão Descer na escada da gruta (' .. tostring(lbl) .. ', y=' .. math.floor(World.player.y) .. ', alvo ' .. f.tx .. ',' .. f.ty .. ')')
  -- M7: mina
  local Mine = require 'src.game.mine'
  local ok2, err2 = pcall(World.enter, 'mina_1', 'entrada')
  check(ok2, 'entrar na mina: ' .. tostring(err2))
  frame(3)
  local stm = State.mapa('mina_1')
  local nr = 0 for _ in pairs(stm.recursos) do nr = nr + 1 end
  check(nr > 10, 'mina com rochas (' .. nr .. ')')
  check(stm.escada ~= nil, 'escada escondida sob uma rocha')
  check(World.enemies and #World.enemies > 0, 'inimigos no andar 1')
  local ex, ey = Res.parse(stm.escada)
  stm.recursos[stm.escada].hp = 1
  Res.hit('mina_1', ex, ey, 'picareta', 5)
  check(Mine.onRockBroken(World.map, ex, ey), 'quebrar a rocha certa abre a escada')
  local temDesce = false
  for _, o in ipairs(World.map.objects) do if o.type == 'mina_desce' then temDesce = true end end
  check(temDesce, 'objeto da escada para baixo')
  local e = World.enemies[1]
  local morreu = false
  for _ = 1, 10 do if e:hit(2, e.x - 10, e.y) then morreu = true break end end
  check(morreu, 'inimigo morre com golpes')
  local vida0 = g.vida
  World.invul = 0
  World.hurtPlayer(1, World.player.x + 5, World.player.y)
  check(g.vida == vida0 - 1, 'dano na jogadora')
  for _ = 1, 30 do frame(1) end
  World.enter('mina_10', 'entrada')
  local tesouro = false
  for _, o in ipairs(World.map.objects) do if o.type == 'mina_tesouro' then tesouro = true end end
  check(tesouro, 'baú do tesouro no andar 10')
  check(g.mina.maisFundo == 10, 'progresso da mina registrado')
  for n = 2, 9 do local okn, en = pcall(World.getMap, 'mina_' .. n) check(okn, 'gerar andar ' .. n .. ': ' .. tostring(en)) end
  -- M7: pesca
  local Fishing = require 'src.game.fishing'
  g.minutos = 10 * 60
  check(#Fishing.candidatos('mar') > 0, 'peixes no mar na primavera')
  check(#Fishing.candidatos('lago') > 0, 'peixes no lago')
  World.enter('praia', 'vila')
  World.player.x, World.player.y, World.player.dir = 20 * 16 + 8, 13 * 16 + 14, 'sul'
  check(Fishing.alvo(World) ~= nil, 'água à frente na praia')
  UI.stack = {}
  check(Fishing.start(World, UI), 'lançar a linha')
  local L = UI.top()
  L.fase, L.peixe = 'mini', require('src.data.fish')[1]
  L.tensao, L.progresso, L.zona, L.zonaV, L.largura, L.forca, L.picos, L.t = 0.5, 0.995, 0.5, 0, 0.9, 0, 0, 0
  local antesP = Inv.count('sardinha')
  L:update(1 / 60)
  check(Inv.count('sardinha') == antesP + 1, 'pescar uma sardinha no minigame')
  UI.stack = {}
  -- M8: festival
  local Festival = require 'src.game.festival'
  g.estacao, g.dia, g.minutos = 2, 24, 18 * 60
  check(Festival.active(), 'festival ativo no dia 24 do verão às 18h')
  World.enter('vila', 'oeste')
  NPCs.snap(World)
  local naPraca = 0
  for _, n in ipairs(NPCs.list) do if n.mapa == 'vila' and n.ponto and n.ponto:match('^festival') then naPraca = naPraca + 1 end end
  check(naPraca == 6, 'os 6 moradores na praça (' .. naPraca .. ')')
  check(NPCs.conversa('bento').id:match('^festival'), 'fala especial do festival')
  local FXm = require 'src.fx.fx'
  -- ícone que voa até a barra: destino em números (antes virava a tabela da câmera e travava no aparelho)
  require('src.game.actions')._give({ { 'pedra', 1 } }, World.player.x, World.player.y)
  local fl = FXm.flyers[#FXm.flyers]
  check(fl and type(fl.sx) == 'number' and type(fl.sy) == 'number', 'item coletado voa até a barra sem travar')
  if fl then FXm.drawScreen(require('src.world.camera')) end
  FXm.particles('lanternas', World.player.x, World.player.y - 16, 14)
  frame(30)
  check(#FXm.systems == 1 and FXm.systems[1].sys.ps:getCount() > 0, 'lanternas sobem (' .. #FXm.systems .. ')')
  for _ = 1, 20 do frame(1) end
  g.estacao, g.dia = 1, 5
  -- partículas e clima
  local Particles = require 'src.fx.particles'
  for _, nome in ipairs({ 'chuva', 'tempestade', 'neve', 'folhas', 'vaga_lumes', 'lanternas', 'poeira' }) do
    local okp, ep = pcall(Particles.new, require('src.core.manifest').particulas(nome))
    check(okp, 'partículas ' .. nome .. ': ' .. tostring(ep))
  end
  for _, clima in ipairs({ 'chuva', 'tempestade', 'neve' }) do g.clima = clima World.enter('fazenda', 'casa') for _ = 1, 20 do frame(1) end end
  g.clima = 'sol'
  -- paginação de falas longas
  local pages = UI.paginate('iara', { string.rep('palavra comprida ', 40) })
  check(#pages > 1, 'fala longa é dividida em páginas (' .. #pages .. ')')
  -- interface: abre cada menu e desenha
  local mi = UI.open('inventario') frame(2) mi.tab = 'mapa' frame(2) mi.tab = 'amigos' mi.detalhe = 'iara' frame(2)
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
