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
local Mine = require 'src.game.mine'
local Fishing = require 'src.game.fishing'
local Festival = require 'src.game.festival'
local MINEDATA = require 'src.data.mine'

local A = {}
local W -- mundo (injetado)
local UI -- interface (injetada)

function A.setup(world, ui) W, UI = world, ui end

A.CUSTO = { enxada = 2, regador = 1, machado = 2, picareta = 2, foice = 1, vara = 0, espada = 1 }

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
    if left < n then
      -- hotbarPoint devolve x, y: guardar antes, senão Lua corta para um valor só
      local sx, sy = UI.hotbarPoint(id)
      FX.fly(ITEMS[id].icone, wx, wy, sx, sy, Cam)
    end
    if left > 0 then UI.toast('Mochila cheia! ' .. left .. ' ' .. ITEMS[id].nome .. ' ficaram para trás.') end
  end
end
A._give = give -- usado pelo --teste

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
    Farm.pop(tx, ty)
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
  if r == 'hit' then Cam.shake(0.5, 0.05) end
  if r == 'break' then
    Cam.shake(1, 0.1)
    if W.map.props.mina and Mine.onRockBroken(W.map, tx, ty) then
      W.buildStatic()
      UI.toast('Uma escada para baixo!', 'icones:menu_confirmar')
      Events.emit('som', 'escada')
    end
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

TOOLS.espada = function(tx, ty, f)
  FX.burst(cx(tx), cy(ty), 'pedra', 2)
end

--- golpe em inimigos à frente (mina); retorna true se acertou algum
local function hitEnemies(tool)
  if not W.enemies then return false end
  local p = W.player
  local v = p.DIRV[p.dir]
  local hx, hy = p.x + v[1] * 12, p.y - 4 + v[2] * 12
  local dano = tool == 'espada' and 2 + ((State.current.ferramentas.espada or 1) - 1) or 1
  local acertou = false
  for _, e in ipairs(W.enemies) do
    if e.estado ~= 'morto' and math.abs(e.x - hx) < 14 and math.abs(e.y - 4 - hy) < 14 then
      acertou = true
      local morreu = e:hit(dano, p.x, p.y)
      FX.float(e.x, e.y - 16, '-' .. dano, { 1, 0.95, 0.6 })
      FX.burst(e.x, e.y - 6, 'brilho', 5)
      Cam.shake(1, 0.08)
      Events.emit('som', morreu and 'inimigo_morre' or 'golpe')
      if morreu then
        State.current.stats.inimigos = (State.current.stats.inimigos or 0) + 1
        give(e:drops(), e.x, e.y)
      end
    end
  end
  return acertou
end
A.hitEnemies = hitEnemies

function A.harvest(tx, ty)
  local id, n, q = Farm.harvest(mapId(), tx, ty)
  if not id then return false end
  Farm.pop(tx, ty)
  Cam.shake(0.4, 0.05)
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
    --- vida zerou na mina: Lia acorda em casa, duas horas depois, um pouco mais pobre
function A.mineFaint()
  local g = State.current
  local perda = math.min(300, math.floor(g.dinheiro * 0.1))
  g.dinheiro = g.dinheiro - perda
  g.vida = math.floor((g.vidaMax or 10) / 2)
  g.minutos = math.min(Clock.FIM - 30, g.minutos + 120)
  W.enemiesByMap = {}
  W.go('casa', 'cama')
  UI.say(nil, { 'Tudo ficou escuro... Lia acordou em casa. Alguém a trouxe da mina.' .. (perda > 0 and (' Ela perdeu ' .. perda .. ' moedas no caminho.') or '') })
end

return A.interact(true)
  end
  if it.tipo == 'ferramenta' then
    local custo = A.CUSTO[it.id] or 1
    if it.id == 'regador' and f.agua then custo = 0 end
    if not energia(custo) then return end
    if it.id == 'vara' then
      if Fishing.start(W, UI) then return end
      UI.toast('Mire na água (até 3 passos à frente) para lançar a linha.', it.icone)
      return
    end
    p:startAction(it.id == 'espada' and 'machado' or it.id, function()
      if hitEnemies(it.id) then return end
      TOOLS[it.id](tx, ty, f)
    end, it.id == 'regador' and 14 or (it.id == 'espada' and 22 or 18))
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
  if it.energia then --- vida zerou na mina: Lia acorda em casa, duas horas depois, um pouco mais pobre
function A.mineFaint()
  local g = State.current
  local perda = math.min(300, math.floor(g.dinheiro * 0.1))
  g.dinheiro = g.dinheiro - perda
  g.vida = math.floor((g.vidaMax or 10) / 2)
  g.minutos = math.min(Clock.FIM - 30, g.minutos + 120)
  W.enemiesByMap = {}
  W.go('casa', 'cama')
  UI.say(nil, { 'Tudo ficou escuro... Lia acordou em casa. Alguém a trouxe da mina.' .. (perda > 0 and (' Ela perdeu ' .. perda .. ' moedas no caminho.') or '') })
end

return A.eat(slot, it) end
  -- outros: interação normal (ex.: presente)
  --- vida zerou na mina: Lia acorda em casa, duas horas depois, um pouco mais pobre
function A.mineFaint()
  local g = State.current
  local perda = math.min(300, math.floor(g.dinheiro * 0.1))
  g.dinheiro = g.dinheiro - perda
  g.vida = math.floor((g.vidaMax or 10) / 2)
  g.minutos = math.min(Clock.FIM - 30, g.minutos + 120)
  W.enemiesByMap = {}
  W.go('casa', 'cama')
  UI.say(nil, { 'Tudo ficou escuro... Lia acordou em casa. Alguém a trouxe da mina.' .. (perda > 0 and (' Ela perdeu ' .. perda .. ' moedas no caminho.') or '') })
end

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

--- descer para um andar da mina
function A.goFloor(n)
  W.go(Mine.mapId(n), 'entrada')
end

OBJ.mina = function()
  local g = State.current
  local function escolher()
    local fundo = (g.mina and g.mina.maisFundo) or 0
    local opcoes = { { 'Andar 1', acao = function() A.goFloor(1) end } }
    if fundo >= 5 then opcoes[#opcoes + 1] = { 'Andar 5', acao = function() A.goFloor(5) end } end
    if fundo >= 10 then opcoes[#opcoes + 1] = { 'Andar 10', acao = function() A.goFloor(10) end } end
    opcoes[#opcoes + 1] = { 'Agora não' }
    if #opcoes == 2 then UI.confirm('Descer para a mina?', function() A.goFloor(1) end) return end
    UI.say(nil, { { pergunta = 'Até onde descer? (mais fundo: andar ' .. fundo .. ')', opcoes = opcoes } })
  end
  if not State.flag('espada_tome') then
    State.setFlag('espada_tome')
    Inv.add('espada', 1)
    UI.say(nil, { 'Encostada na escada há uma espada velha com um bilhete: "Para as gosmas. Volte antes das 2h! — Tomé"', 'A rocha esconde a escada de cada andar. Quebre as pedras para achar o caminho.' }, escolher)
    return
  end
  escolher()
end
OBJ.mina_sobe = function()
  local n = W.map.props.andar or 1
  if n <= 1 then W.go('caverna', 'entrada') else UI.confirm('Subir para o andar ' .. (n - 1) .. '?', function() A.goFloor(n - 1) end) end
end
OBJ.mina_desce = function()
  local n = (W.map.props.andar or 0) + 1
  A.goFloor(n)
  Events.emit('som', 'escada')
end
OBJ.mina_tesouro = function()
  if State.flag('tesouro_mina') then UI.toast('O baú está vazio.') return end
  State.setFlag('tesouro_mina')
  local drops = {}
  for _, t in ipairs(MINEDATA.tesouro) do drops[#drops + 1] = { t[1], t[2] } end
  give(drops, W.player.x, W.player.y - 10)
  UI.say(nil, { 'No fundo da mina, um baú antigo com o brasão da família de Lia. Dentro, cristais e barras de metal... e um mapa desenhado pela vovó Rosa.' })
  State.setFlag('mapa_rosa')
  Events.emit('som', 'tesouro')
end
OBJ.festival = function()
  local D = Festival.DATA
  if not Festival.active() then UI.toast('A barraca de lanternas abre às ' .. math.floor(D.inicio / 60) .. 'h.') return end
  if Festival.soltouHoje() then UI.toast('Sua lanterna já está lá no céu.') return end
  UI.confirm('Soltar uma lanterna de papel?', function()
    State.setFlag('festival_' .. D.id .. '_' .. State.current.ano)
    FX.particles('lanternas', W.player.x, W.player.y - 16, 9)
    for _, n in ipairs(NPCs.inMap(D.mapa)) do NPCs.addPontos(n.id, D.amizade) end
    Inv.add(D.brinde, 1)
    Events.emit('som', 'festival')
    UI.say(nil, { 'A lanterna sobe devagar e se junta às outras, rumo ao farol. Todos na praça aplaudem.', 'Você ganhou uma lanterna de papel de lembrança.' })
  end)
end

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
        if subiu then UI.toast(def.nome .. ': ' .. NPCs.coracoes(n.id) .. ' coração(ões)!', 'icones:status_coracao') Events.emit('som', 'coracao') end
      end)
      Events.emit('som', gosto == 'odeia' and 'erro' or 'presente')
    end, function() n.falando = 0.5 end)
    return
  end
  local c = NPCs.conversa(n.id)
  local antes = NPCs.coracoes(n.id)
  local dado = NPCs.iniciouConversa(n.id, c)
  local falas = c.falas
  if dado then
    falas = {}
    for _, f in ipairs(c.falas) do falas[#falas + 1] = f end
    falas[#falas + 1] = dado.fala
  end
  UI.say(n.id, falas, function()
    n.falando = 0.5
    if dado then UI.toast('Você ganhou: ' .. ITEMS[dado.item].nome .. '!', ITEMS[dado.item].icone) Events.emit('som', 'presente') end
    if c.receita then UI.toast('Nova receita: ' .. ITEMS[c.receita].nome .. '!', ITEMS[c.receita].icone) end
    if NPCs.coracoes(n.id) > antes then UI.toast(def.nome .. ': ' .. NPCs.coracoes(n.id) .. ' coração(ões)!', 'icones:status_coracao') Events.emit('som', 'coracao') end
  end)
end

--- botão INTERAGIR (ou usar de mão vazia)
function A.interact(fromUse)
  local p = W.player
  if p.acao then return end
  local f = W.facing()
  local tx, ty = f.tx, f.ty
  if f.npc then --- vida zerou na mina: Lia acorda em casa, duas horas depois, um pouco mais pobre
function A.mineFaint()
  local g = State.current
  local perda = math.min(300, math.floor(g.dinheiro * 0.1))
  g.dinheiro = g.dinheiro - perda
  g.vida = math.floor((g.vidaMax or 10) / 2)
  g.minutos = math.min(Clock.FIM - 30, g.minutos + 120)
  W.enemiesByMap = {}
  W.go('casa', 'cama')
  UI.say(nil, { 'Tudo ficou escuro... Lia acordou em casa. Alguém a trouxe da mina.' .. (perda > 0 and (' Ela perdeu ' .. perda .. ' moedas no caminho.') or '') })
end

return A.talk(f.npc) end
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
    return ({ cama = 'Dormir', caixa_envio = 'Enviar', bancada = 'Criar', fogao = 'Cozinhar', balcao = 'Loja', mina = 'Descer', mina_sobe = 'Subir', mina_desce = 'Descer', mina_tesouro = 'Abrir', festival = 'Lanterna' })[t] or 'Ler'
  end
  if Farm.ready(f.solo) then return 'Colher' end
  if f.recurso and Res.tipo(f.recurso).coleta and not f.recurso.colhido then return 'Pegar' end
  if f.colocado and f.colocado.tipo == 'bau' then return 'Abrir' end
  return nil
end

-- dormir / novo dia ------------------------------------------------------------------
function A.sleep(desmaio)
  UI.sleep(desmaio, function() --- vida zerou na mina: Lia acorda em casa, duas horas depois, um pouco mais pobre
function A.mineFaint()
  local g = State.current
  local perda = math.min(300, math.floor(g.dinheiro * 0.1))
  g.dinheiro = g.dinheiro - perda
  g.vida = math.floor((g.vidaMax or 10) / 2)
  g.minutos = math.min(Clock.FIM - 30, g.minutos + 120)
  W.enemiesByMap = {}
  W.go('casa', 'cama')
  UI.say(nil, { 'Tudo ficou escuro... Lia acordou em casa. Alguém a trouxe da mina.' .. (perda > 0 and (' Ela perdeu ' .. perda .. ' moedas no caminho.') or '') })
end

return A.endDay(desmaio) end)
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
    Mine.reset(W)
    W.enemiesByMap = {}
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
    g.vida = g.vidaMax or 10
    g.ultimoResumo = { vendas = vendas, lista = lista, perda = perda, energia = g.energia, dia = g.dia, estacao = est, clima = g.clima, climaAmanha = g.climaAmanha }
    W.enter('casa', 'cama')
    NPCs.snap(W)
    Events.emit('novodia', g.ultimoResumo)
    return g.ultimoResumo
  end
end

--- vida zerou na mina: Lia acorda em casa, duas horas depois, um pouco mais pobre
function A.mineFaint()
  local g = State.current
  local perda = math.min(300, math.floor(g.dinheiro * 0.1))
  g.dinheiro = g.dinheiro - perda
  g.vida = math.floor((g.vidaMax or 10) / 2)
  g.minutos = math.min(Clock.FIM - 30, g.minutos + 120)
  W.enemiesByMap = {}
  W.go('casa', 'cama')
  UI.say(nil, { 'Tudo ficou escuro... Lia acordou em casa. Alguém a trouxe da mina.' .. (perda > 0 and (' Ela perdeu ' .. perda .. ' moedas no caminho.') or '') })
end

return A
