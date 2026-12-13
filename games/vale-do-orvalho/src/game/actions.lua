-- Regras das ações da jogadora: usar ferramenta/item no tile à frente, interagir, dormir.
local State = require 'src.game.state'
local Inv = require 'src.game.inventory'
local Farm = require 'src.game.farm'
local Res = require 'src.game.resources'
local Placed = require 'src.game.placed'
local NPCs = require 'src.game.npcs'
local Clock = require 'src.game.clock'
local Economy = require 'src.game.economy'
local ITEMS = require 'src.data.items'
local CROPS = require 'src.data.crops'
local DIALOGS = require 'src.data.dialogues'
local FX = require 'src.fx.fx'
local Cam = require 'src.world.camera'
local Events = require 'src.core.events'

local A = {}
local W -- mundo (injetado)
local UI -- interface (injetada)

function A.setup(world, ui) W, UI = world, ui end

A.CUSTO = { enxada = 2, regador = 1, machado = 2, picareta = 2, foice = 1, vara = 2 }

local function energia(n)
  local g = State.current
  if g.energia < n then
    UI.toast('Lia está cansada demais. Coma algo ou vá dormir.', 'icones:status_energia')
    return false
  end
  g.energia = math.max(0, g.energia - n)
  if g.energia <= 15 and not A.avisouCansaco then A.avisouCansaco = true UI.toast('Lia está ficando exausta...', 'icones:status_energia') end
  return true
end

local function give(drops, wx, wy)
  for _, d in ipairs(drops or {}) do
    local id, n = d[1], d[2]
    local left = Inv.add(id, n, d[3])
    if left < n then FX.fly(ITEMS[id].icone, wx, wy, UI.hotbarPoint(id), Cam) end
    if left > 0 then UI.toast('Mochila cheia! ' .. left .. ' ' .. ITEMS[id].nome .. ' ficaram para trás.') end
  end
end

local function cx(tx) return tx * 16 + 8 end
local function cy(ty) return ty * 16 + 8 end

local function mapId() return W.map.id end
local function farmMap() return W.map.props.fazenda end

-- ferramentas ---------------------------------------------------------------------
local TOOLS = {}

TOOLS.enxada = function(tx, ty, f)
  if f.recurso then
    local r, drops = Res.hit(mapId(), tx, ty, 'enxada', 1)
    if r then FX.burst(cx(tx), cy(ty), 'folha', 6) Events.emit('som', 'mato') if r == 'break' then give(drops, cx(tx), cy(ty)) end return end
  end
  if f.solo or f.colocado or f.agua then return end
  if Farm.cultivavel(W.map, tx, ty) and not W.map:isSolid(tx, ty) then
    if Farm.till(mapId(), tx, ty) then
      FX.anim('terra', cx(tx), cy(ty)); FX.burst(cx(tx), cy(ty) + 4, 'terra', 5)
      Events.emit('som', 'enxada')
    end
  else
    FX.burst(cx(tx), cy(ty) + 4, 'terra', 3)
    if not A.avisouEnxada then A.avisouEnxada = true UI.toast('Só dá para arar no campo da fazenda.') end
  end
end

TOOLS.regador = function(tx, ty, f)
  local g = State.current
  if f.agua then
    g.agua = g.aguaMax
    FX.burst(cx(tx), cy(ty), 'agua', 10)
    UI.toast('Regador cheio!', 'icones:kit_regador')
    Events.emit('som', 'encher')
    return
  end
  if g.agua <= 0 then UI.toast('O regador está vazio. Encha no lago.', 'icones:kit_regador') return end
  g.agua = g.agua - 1
  FX.anim('gotas', cx(tx), cy(ty))
  FX.burst(cx(tx), cy(ty) + 2, 'agua', 4, 12)
  Events.emit('som', 'regar')
  if f.solo then
    Farm.water(mapId(), tx, ty)
    if f.solo.planta and g.minutos < Farm.ORVALHO_ATE then FX.anim('orvalho', cx(tx), cy(ty) - 6) end
  end
end

local function hitResource(tool, tx, ty, f)
  local level = State.current.ferramentas[tool] or 1
  local r, drops, T = Res.hit(mapId(), tx, ty, tool, level)
  if not r then return false end
  local kind = (T and T.som == 'pedra' or tool == 'picareta') and 'pedra' or (tool == 'machado' and 'madeira' or 'folha')
  FX.burst(cx(tx), cy(ty), kind, r == 'break' and 10 or 4)
  Events.emit('som', kind)
  if r == 'break' then
    Cam.shake(1, 0.1)
    if kind == 'folha' then FX.anim('folhas', cx(tx), cy(ty)) end
    give(drops, cx(tx), cy(ty))
  end
  return true
end

TOOLS.machado = function(tx, ty, f)
  if f.recurso and hitResource('machado', tx, ty, f) then return end
  if f.colocado and (f.colocado.tipo == 'cerca' or f.colocado.tipo == 'espantalho' or f.colocado.tipo == 'bau' or f.colocado.tipo == 'tocha') then
    local item, why = Placed.remove(mapId(), tx, ty)
    if item then give({ { item, 1 } }, cx(tx), cy(ty)) FX.burst(cx(tx), cy(ty), 'madeira', 6)
    elseif why == 'cheio' then UI.toast('Esvazie o baú antes de recolher.') end
    return
  end
  FX.burst(cx(tx), cy(ty) + 4, 'terra', 2)
end

TOOLS.picareta = function(tx, ty, f)
  if f.recurso and hitResource('picareta', tx, ty, f) then return end
  if f.colocado and (f.colocado.tipo == 'caminho_pedra' or f.colocado.tipo == 'aspersor') then
    local item = Placed.remove(mapId(), tx, ty)
    if item then give({ { item, 1 } }, cx(tx), cy(ty)) FX.burst(cx(tx), cy(ty), 'pedra', 6) end
    return
  end
  if f.solo and not f.solo.planta then Farm.untill(mapId(), tx, ty) FX.burst(cx(tx), cy(ty), 'terra', 5) return end
  FX.burst(cx(tx), cy(ty) + 4, 'pedra', 2)
end

TOOLS.foice = function(tx, ty, f)
  if f.solo and f.solo.planta then
    if f.solo.planta.morta then Farm.removePlant(mapId(), tx, ty) FX.burst(cx(tx), cy(ty), 'folha', 5) return end
    if Farm.ready(f.solo) then A.harvest(tx, ty) return end
  end
  if f.recurso and hitResource('foice', tx, ty, f) then return end
  FX.burst(cx(tx), cy(ty) + 4, 'folha', 2)
end

TOOLS.vara = function(tx, ty, f)
  if f.agua then UI.toast('Nada mordeu... O Bento ainda vai te ensinar a pescar.', 'icones:kit_vara')
  else UI.toast('Mire na água para lançar a linha.', 'icones:kit_vara') end
end

function A.harvest(tx, ty)
  local id, n, q = Farm.harvest(mapId(), tx, ty)
  if not id then return false end
  FX.anim('colheita', cx(tx), cy(ty) - 4)
  FX.burst(cx(tx), cy(ty), 'brilho', 6)
  FX.float(cx(tx), cy(ty) - 6, '+' .. n .. (q == 2 and ' ouro' or q == 1 and ' prata' or ''), q == 2 and { 1, 0.85, 0.3 } or q == 1 and { 0.8, 0.85, 0.95 } or { 1, 1, 1 })
  give({ { id, n, q } }, cx(tx), cy(ty))
  Events.emit('som', 'colher')
  return true
end

--- botão USAR: ferramenta ou item selecionado
function A.use()
  local p = W.player
  if p.acao then return end
  local slot, it = Inv.selected()
  local tx, ty = p:facingTile()
  local f = W.facing()
  if not it then
    -- mão vazia: colhe/coleta/interage
    return A.interact(true)
  end
  if it.tipo == 'ferramenta' then
    local custo = A.CUSTO[it.id] or 1
    if it.id == 'regador' and f.agua then custo = 0 end
    if not energia(custo) then return end
    p:startAction(it.id, function() TOOLS[it.id](tx, ty, f) end, it.id == 'regador' and 14 or 18)
    return
  end
  if it.tipo == 'semente' then
    if f.solo and not f.solo.planta then
      local ok, why = Farm.plant(mapId(), tx, ty, it.planta)
      if ok then
        Inv.remove(it.id, 1)
        p:startAction('semente', function() FX.burst(cx(tx), cy(ty) + 3, 'terra', 3) Events.emit('som', 'plantar') end, 22)
      elseif why == 'estacao' then
        UI.toast(CROPS[it.planta].nome .. ' não cresce em ' .. State.NOME_ESTACAO[State.estacao()]:lower() .. '.')
      end
    elseif Farm.ready(f.solo) then A.harvest(tx, ty)
    elseif not f.solo then UI.toast('Plante em terra arada (use a enxada).') end
    return
  end
  if it.adubo then
    if f.solo and Farm.fertilize(mapId(), tx, ty, it.adubo) then Inv.remove(it.id, 1) FX.burst(cx(tx), cy(ty), 'terra', 4)
    else UI.toast('Use o adubo em terra arada, antes de plantar.') end
    return
  end
  if it.coloca then
    if not farmMap() then UI.toast('Isso só pode ser colocado na fazenda.') return end
    if W.blocked(W.map, tx, ty) or f.npc or (f.solo and f.solo.planta) then UI.toast('Não há espaço aqui.') return end
    if Placed.place(mapId(), tx, ty, it.coloca) then
      Inv.remove(it.id, 1)
      FX.burst(cx(tx), cy(ty) + 4, 'madeira', 4)
      Events.emit('som', 'colocar')
    else UI.toast('Não há espaço aqui.') end
    return
  end
  if it.energia then return A.eat(slot, it) end
  -- outros: interação normal (ex.: presente)
  return A.interact()
end

function A.eat(slot, it)
  UI.confirm('Comer ' .. it.nome .. '? (+' .. it.energia .. ' energia)', function()
    local g = State.current
    Inv.remove(it.id, 1)
    g.energia = math.min(g.energiaMax, g.energia + it.energia)
    A.avisouCansaco = false
    FX.float(W.player.x, W.player.y - 18, '+' .. it.energia, { 0.52, 0.78, 0.41 })
    Events.emit('som', 'comer')
  end)
end

-- interação -----------------------------------------------------------------------
local OBJ = {}
OBJ.cama = function()
  local g = State.current
  local txt = g.minutos < 18 * 60 and DIALOGS.sistema.cama_cedo or DIALOGS.sistema.cama
  UI.confirm(txt, function() A.sleep(false) end)
end
OBJ.caixa_envio = function() UI.open('envio') end
OBJ.bancada = function() UI.open('fabricar', 'bancada') end
OBJ.fogao = function() UI.open('fabricar', 'fogao') end
OBJ.balcao = function(o)
  local id = o.properties.loja
  if Economy.shopOpen(id) then
    local npc = NPCs.byId[o.properties.atendente]
    if npc then npc.dir = 'sul' end
    UI.open('loja', id)
  else
    local s = Economy.shop(id)
    UI.toast(string.format('%s: aberta das %dh às %dh.', s.nome, s.abre / 60, s.fecha / 60))
  end
end
OBJ.placa = function(o) UI.say(nil, { o.properties.texto or '...' }) end
OBJ.quadro_avisos = OBJ.placa
OBJ.mina = OBJ.placa

function A.talk(n)
  local _, it = Inv.selected()
  local def = n.def
  -- vira para a jogadora
  local p = W.player
  if math.abs(p.x - n.x) > math.abs(p.y - n.y) then n.dir = p.x > n.x and 'leste' or 'oeste' else n.dir = p.y > n.y and 'sul' or 'norte' end
  n.falando = 99
  if it and it.tipo ~= 'ferramenta' and it.tipo ~= 'semente' and NPCs.podePresentear(it.id) and State.flag('conheceu_' .. n.id) then
    local a = NPCs.amizade(n.id)
    if a.presenteHoje then
      UI.say(n.id, { 'Você já me deu um presente hoje. Obrigada!' }, function() n.falando = 0.5 end)
      return
    end
    UI.confirm('Dar ' .. it.nome .. ' para ' .. def.nome .. '?', function()
      Inv.remove(it.id, 1)
      local gosto, txt, subiu = NPCs.presentear(n.id, it.id)
      if not NPCs.amizade(n.id).falouHoje then NPCs.amizade(n.id).falouHoje = true NPCs.addPontos(n.id, 15) end
      UI.say(n.id, { txt }, function()
        n.falando = 0.5
        if subiu then UI.toast(def.nome .. ': ' .. NPCs.coracoes(n.id) .. ' coração(ões)!', 'icones:status_coracao') end
      end)
      Events.emit('som', gosto == 'odeia' and 'erro' or 'presente')
    end, function() n.falando = 0.5 end)
    return
  end
  local c = NPCs.conversa(n.id)
  local antes = NPCs.coracoes(n.id)
  NPCs.iniciouConversa(n.id, c)
  UI.say(n.id, c.falas, function()
    n.falando = 0.5
    if c.receita then UI.toast('Nova receita: ' .. ITEMS[c.receita].nome .. '!', ITEMS[c.receita].icone) end
    if NPCs.coracoes(n.id) > antes then UI.toast(def.nome .. ': ' .. NPCs.coracoes(n.id) .. ' coração(ões)!', 'icones:status_coracao') end
  end)
end

--- botão INTERAGIR (ou usar de mão vazia)
function A.interact(fromUse)
  local p = W.player
  if p.acao then return end
  local f = W.facing()
  local tx, ty = f.tx, f.ty
  if f.npc then return A.talk(f.npc) end
  if f.obj then return OBJ[f.obj.type](f.obj) end
  if Farm.ready(f.solo) then
    p:startAction('mao', function() A.harvest(tx, ty) end, 20)
    return
  end
  if f.recurso then
    local drops = Res.pick(mapId(), tx, ty)
    if drops then
      p:startAction('mao', function() FX.burst(cx(tx), cy(ty), 'folha', 4) give(drops, cx(tx), cy(ty)) Events.emit('som', 'colher') end, 20)
      return
    end
  end
  if f.colocado and f.colocado.tipo == 'bau' then UI.open('bau', f.colocado) return end
  if not fromUse then return end
end

--- algo interagível à frente? (para o botão contextual do toque)
function A.contextLabel()
  local f = W.facing()
  if f.npc then
    local _, it = Inv.selected()
    if it and it.tipo ~= 'ferramenta' and it.tipo ~= 'semente' and State.flag('conheceu_' .. f.npc.id) then return 'Dar' end
    return 'Falar'
  end
  if f.obj then
    local t = f.obj.type
    return ({ cama = 'Dormir', caixa_envio = 'Enviar', bancada = 'Criar', fogao = 'Cozinhar', balcao = 'Loja' })[t] or 'Ler'
  end
  if Farm.ready(f.solo) then return 'Colher' end
  if f.recurso and Res.tipo(f.recurso).coleta and not f.recurso.colhido then return 'Pegar' end
  if f.colocado and f.colocado.tipo == 'bau' then return 'Abrir' end
  return nil
end

-- dormir / novo dia ------------------------------------------------------------------
function A.sleep(desmaio)
  UI.sleep(desmaio, function() return A.endDay(desmaio) end)
end

--- processamento da noite (separado para testes automáticos)
function A.endDay(desmaio)
  local g = State.current
  do
    local vendas, lista = Economy.sellShipped()
    local energiaAntes = g.energia
    local tarde = g.minutos >= 24 * 60
    Clock.proximoDia()
    local est = State.estacao()
    local chuva = Clock.chovendo()
    for id, _ in pairs(g.mapas) do
      local map = W.getMap(id)
      if map.props.fazenda or next(State.mapa(id).solo) then Farm.newDay(id, est, chuva and not map.props.interior, State.mapa(id).colocados) end
      if State.mapa(id).gerado then Res.newDay(map, W.ocupadoPorObjeto(map)) end
    end
    NPCs.novoDia()
    -- energia: dormir tarde recupera menos; desmaio custa dinheiro
    local perda = 0
    if desmaio then
      perda = math.min(500, math.floor(g.dinheiro * 0.1))
      g.dinheiro = g.dinheiro - perda
      g.energia = math.floor(g.energiaMax * 0.5)
    elseif tarde then g.energia = math.floor(g.energiaMax * 0.75)
    else g.energia = g.energiaMax end
    A.avisouCansaco = false
    g.ultimoResumo = { vendas = vendas, lista = lista, perda = perda, energia = g.energia, dia = g.dia, estacao = est, clima = g.clima, climaAmanha = g.climaAmanha }
    W.enter('casa', 'cama')
    NPCs.snap(W)
    Events.emit('novodia', g.ultimoResumo)
    return g.ultimoResumo
  end
end

return A
