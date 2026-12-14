-- Moradores em tempo de execução: rotina por horário, caminhada com busca de caminho (BFS na grade),
-- troca de mapa pelas portas, amizade (corações), presentes e escolha de conversa.
local State = require 'src.game.state'
local DATA = require 'src.data.npcs'
local DIALOGS = require 'src.data.dialogues'
local ITEMS = require 'src.data.items'
local Clock = require 'src.game.clock'
local U = require 'src.lib.util'
local Festival = require 'src.game.festival'

local N = { list = {}, byId = {}, PONTOS_CORACAO = 100, MAX_CORACOES = 10, VEL = 38 }

local function routineFor(def)
  local g = State.current
  local r = def.rotina
  local base = r.padrao
  if Clock.chovendo() and r.chuva then base = r.chuva
  elseif (g.dia % 7) == 0 and r.domingo then base = r.domingo end
  if Festival.isDay(g) then return Festival.routine(def.id, base) end
  return base
end

--- entrada atual da rotina { hora, mapa, ponto }
function N.scheduled(id)
  local def = DATA[id]
  local list = routineFor(def)
  local m = State.current.minutos
  local cur = { 0, nil }
  for _, e in ipairs(list) do if m >= e[1] then cur = e end end
  return cur
end

function N.init()
  N.list, N.byId = {}, {}
  for _, id in ipairs(U.keys(DATA)) do
    local n = { id = id, def = DATA[id], mapa = nil, x = 0, y = 0, dir = 'sul', path = nil, anim = 0, falando = 0, alvo = nil }
    N.list[#N.list + 1] = n
    N.byId[id] = n
  end
end

--- posiciona todos conforme a rotina, sem caminhar (início do dia / carregar jogo)
function N.snap(World)
  for _, n in ipairs(N.list) do
    local e = N.scheduled(n.id)
    n.mapa, n.ponto, n.path, n.saindo = e[2], e[3], nil, nil
    if n.mapa then
      local map = World.getMap(n.mapa)
      local p = map.pontos[n.ponto]
      if p then n.x, n.y, n.dir = p.x + 8, p.y + 14, p.properties.dir or 'sul'
      else print('[npc] ponto inexistente: ' .. n.mapa .. ':' .. tostring(n.ponto)) n.mapa = nil end
    end
  end
end

-- busca em largura na grade de tiles
local function bfs(World, map, sx, sy, gx, gy)
  if sx == gx and sy == gy then return {} end
  local w = map.w
  local function id(x, y) return y * w + x end
  local prev = { [id(sx, sy)] = -1 }
  local q, head = { { sx, sy } }, 1
  local dirs = { { 1, 0 }, { -1, 0 }, { 0, 1 }, { 0, -1 } }
  while head <= #q do
    local c = q[head]; head = head + 1
    if c[1] == gx and c[2] == gy then
      local path, k = {}, id(gx, gy)
      while k ~= id(sx, sy) do
        local x, y = k % w, math.floor(k / w)
        table.insert(path, 1, { x, y })
        k = prev[k]
      end
      return path
    end
    for _, d in ipairs(dirs) do
      local nx, ny = c[1] + d[1], c[2] + d[2]
      local k = id(nx, ny)
      if map:inBounds(nx, ny) and not prev[k] and (not World.blocked(map, nx, ny, true) or (nx == gx and ny == gy)) then
        prev[k] = id(c[1], c[2])
        q[#q + 1] = { nx, ny }
      end
    end
    if #q > 4000 then break end
  end
  return nil
end

local function goTo(World, n, map, tx, ty)
  local path = bfs(World, map, math.floor(n.x / 16), math.floor((n.y - 4) / 16), tx, ty)
  n.path = path or {}
  if not path then n.x, n.y = tx * 16 + 8, ty * 16 + 14 end -- sem caminho: teletransporta
end

local function nearestDoor(map, x, y)
  local best, bd
  for _, d in ipairs(map.portas) do
    local cx, cy = d.x + d.width / 2, d.y + d.height / 2
    local dd = U.dist(x, y, cx, cy)
    if not best or dd < bd then best, bd = d, dd end
  end
  return best
end

--- chamado a cada passo do relógio: começa caminhadas quando a rotina muda
function N.onTime(World)
  local here = World.map and World.map.id
  for _, n in ipairs(N.list) do
    local e = N.scheduled(n.id)
    local mapa, ponto = e[2], e[3]
    if mapa ~= n.mapa or ponto ~= n.ponto then
      if n.mapa == here and here and n.falando <= 0 then
        -- está na cena: se vai para outro mapa, caminha até a porta mais próxima
        local map = World.map
        if mapa == here then
          local p = map.pontos[ponto]
          if p then goTo(World, n, map, math.floor(p.x / 16), math.floor(p.y / 16)) n.ponto = ponto n.alvoDir = p.properties.dir end
        else
          local d = nearestDoor(map, n.x, n.y)
          if d then goTo(World, n, map, math.floor((d.x + d.width / 2) / 16), math.floor((d.y + d.height / 2) / 16)) end
          n.saindo = { mapa = mapa, ponto = ponto }
        end
      elseif n.falando <= 0 then
        -- fora de cena: troca direto
        n.mapa, n.ponto, n.path, n.saindo = mapa, ponto, nil, nil
        if mapa then
          local map = World.getMap(mapa)
          local p = map.pontos[ponto]
          if p then
            if mapa == here then
              -- entra pela porta mais próxima do ponto e caminha
              local d = nearestDoor(map, p.x, p.y)
              if d then n.x, n.y = d.x + d.width / 2, d.y + d.height / 2 + 4 else n.x, n.y = p.x + 8, p.y + 14 end
              goTo(World, n, map, math.floor(p.x / 16), math.floor(p.y / 16))
              n.alvoDir = p.properties.dir
            else
              n.x, n.y, n.dir = p.x + 8, p.y + 14, p.properties.dir or 'sul'
            end
          else n.mapa = nil end
        end
      end
    end
  end
end

function N.update(World, dt)
  local here = World.map and World.map.id
  for _, n in ipairs(N.list) do
    n.falando = math.max(0, n.falando - dt)
    n.moving = false
    if n.mapa == here and n.path and n.falando <= 0 then
      local nxt = n.path[1]
      if nxt then
        local tx, ty = nxt[1] * 16 + 8, nxt[2] * 16 + 14
        local dx, dy = tx - n.x, ty - n.y
        local d = math.sqrt(dx * dx + dy * dy)
        local step = N.VEL * dt
        if d <= step then
          n.x, n.y = tx, ty
          table.remove(n.path, 1)
        else
          n.x, n.y = n.x + dx / d * step, n.y + dy / d * step
        end
        if math.abs(dx) > math.abs(dy) then n.dir = dx > 0 and 'leste' or 'oeste' else n.dir = dy > 0 and 'sul' or 'norte' end
        n.moving = true
      else
        n.path = nil
        if n.saindo then
          n.mapa, n.ponto = n.saindo.mapa, n.saindo.ponto
          n.saindo = nil
          if n.mapa then
            local map = World.getMap(n.mapa)
            local p = map.pontos[n.ponto]
            if p then n.x, n.y, n.dir = p.x + 8, p.y + 14, p.properties.dir or 'sul' else n.mapa = nil end
          end
        elseif n.alvoDir then n.dir = n.alvoDir n.alvoDir = nil end
      end
    end
    n.anim = n.anim + dt
  end
end

function N.inMap(mapId)
  local r = {}
  for _, n in ipairs(N.list) do if n.mapa == mapId then r[#r + 1] = n end end
  return r
end

-- amizade --------------------------------------------------------------------
function N.amizade(id) return State.current.amizade[id] end
function N.coracoes(id) return math.min(N.MAX_CORACOES, math.floor((N.amizade(id).pontos or 0) / N.PONTOS_CORACAO)) end
function N.addPontos(id, v)
  local a = N.amizade(id)
  local antes = N.coracoes(id)
  a.pontos = U.clamp((a.pontos or 0) + v, 0, N.PONTOS_CORACAO * N.MAX_CORACOES)
  return N.coracoes(id) ~= antes, N.coracoes(id) > antes
end

function N.aniversario(id)
  local b = DATA[id].aniversario
  return b and b[1] == State.estacao() and b[2] == State.current.dia
end

--- reação a presente: 'ama','gosta','neutro','odeia' ou nil se já ganhou hoje
function N.gostoDe(id, itemId)
  local def = DATA[id]
  if U.contains(def.ama, itemId) then return 'ama' end
  if U.contains(def.gosta, itemId) then return 'gosta' end
  if U.contains(def.odeia, itemId) then return 'odeia' end
  local it = ITEMS[itemId]
  if it and it.tipo == 'comida' then return 'gosta' end
  return 'neutro'
end

function N.podePresentear(itemId)
  local it = ITEMS[itemId]
  return it and it.tipo ~= 'ferramenta'
end

function N.presentear(id, itemId)
  local a = N.amizade(id)
  if a.presenteHoje then return nil end
  local gosto = N.gostoDe(id, itemId)
  local pts = ({ ama = 80, gosta = 45, neutro = 20, odeia = -30 })[gosto]
  if N.aniversario(id) and pts > 0 then pts = pts * 3 end
  a.presenteHoje = true
  local mudou, subiu = N.addPontos(id, pts)
  local pc = State.current.presentesConhecidos
  pc[id] = pc[id] or {}
  pc[id][itemId] = gosto
  local txt = DIALOGS[id].presentes[gosto]
  if N.aniversario(id) and gosto ~= 'odeia' then txt = DIALOGS[id].presentes.aniversario end
  return gosto, txt, subiu
end

-- conversas -------------------------------------------------------------------
local function matches(id, c)
  local q = c.quando or {}
  local g = State.current
  local a = N.amizade(id)
  if c.uma_vez and g.flags['visto_' .. id .. '_' .. c.id] then return false end
  if a.conversasHoje[c.id] then return false end
  if q.coracoes and N.coracoes(id) < q.coracoes then return false end
  if q.estacao and q.estacao ~= State.estacao() then return false end
  if q.clima == 'chuva' and not Clock.chovendo() then return false end
  if q.clima and q.clima ~= 'chuva' and q.clima ~= g.clima then return false end
  if q.hora and (g.minutos < q.hora[1] or g.minutos > q.hora[2]) then return false end
  if q.mapa and q.mapa ~= N.byId[id].mapa then return false end
  if q.dia and q.dia ~= g.dia then return false end
  if q.flag and not g.flags[q.flag] then return false end
  if c.semflag and g.flags[c.semflag] then return false end
  return true
end

--- escolhe a conversa de hoje; retorna a tabela da conversa (falas etc.)
function N.conversa(id)
  local fest = Festival.conversa(id, N.byId[id])
  if fest and not N.amizade(id).conversasHoje[fest.id] then return fest end
  local d = DIALOGS[id]
  local best, bp
  local pool = {}
  for _, c in ipairs(d.conversas) do
    if matches(id, c) then
      local p = c.prioridade or (c.quando and 10 or 0)
      if not best or p > bp then best, bp, pool = c, p, { c } elseif p == bp then pool[#pool + 1] = c end
    end
  end
  if #pool > 1 then best = pool[love.math.random(#pool)] end
  if not best then
    -- todas já ditas hoje: repete uma genérica
    return { id = '_repete', falas = { 'Já conversamos bastante hoje, {lia}. Até amanhã!' } }
  end
  return best
end

--- marca efeitos de uma conversa iniciada
function N.iniciouConversa(id, c)
  local g = State.current
  local a = N.amizade(id)
  if c.id ~= '_repete' then a.conversasHoje[c.id] = true end
  if c.uma_vez then g.flags['visto_' .. id .. '_' .. c.id] = true end
  if c.define then g.flags[c.define] = true end
  if c.receita then g.receitas[c.receita] = true end
  g.flags['conheceu_' .. id] = true
  if not a.falouHoje then a.falouHoje = true N.addPontos(id, 15) end
  N.byId[id].falando = 0.5
  -- item que o morador entrega uma vez (ex.: Bento dá a vara de pesca)
  local dar = DIALOGS[id].daItem
  if dar and not g.flags[dar.flag] then
    g.flags[dar.flag] = true
    require('src.game.inventory').add(dar.item, 1)
    return dar
  end
end

function N.novoDia()
  for id, a in pairs(State.current.amizade) do
    -- quem ficou mais de um dia sem conversar perde um pouco (só acima de 2 corações)
    if not a.falouHoje and (a.pontos or 0) > 200 then a.pontos = a.pontos - 2 end
    a.falouHoje, a.presenteHoje, a.conversasHoje = false, false, {}
  end
end

return N
