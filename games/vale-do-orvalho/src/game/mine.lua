-- Mina procedural: 10 andares gerados a cada dia (autômato celular + maior região conectada).
-- A escada para baixo fica escondida sob uma das rochas; o andar 10 guarda um tesouro.
-- O mapa gerado usa o mesmo formato .tilemap.json e o tileset provisório (o manifesto redesenha
-- chão e paredes com os terrenos finais).
local Assets = require 'src.core.assets'
local Map = require 'src.world.map'
local State = require 'src.game.state'
local Res = require 'src.game.resources'
local DATA = require 'src.data.mine'
local U = require 'src.lib.util'

local M = { DATA = DATA }

--- tilesets finais usados pela mina, com firstGid próprios (1, 57, 113...)
function M.tilesets()
  if M._ts then return M._ts end
  local all = Assets.readJson('assets/tileset.json').tilesets
  local r, next = {}, 1
  for _, id in ipairs({ 'chao_de_caverna', 'parede_de_mina', 'agua_funda' }) do
    for _, t in ipairs(all) do
      if t.id == id then
        local c = {}
        for k, v in pairs(t) do c[k] = v end
        c.firstGid = next
        next = next + c.tileCount
        if id == 'agua_funda' then c.properties = { agua = true, solid = true } end
        r[id] = c
      end
    end
  end
  M._ts = r
  return r
end

function M.isMine(id) return type(id) == 'string' and id:match('^mina_%d+$') ~= nil end
function M.floorOf(id) return tonumber(id:match('^mina_(%d+)$')) end
function M.mapId(n) return 'mina_' .. n end

function M.faixa(n)
  for _, f in ipairs(DATA.faixas) do if n >= f.de and n <= f.ate then return f end end
  return DATA.faixas[#DATA.faixas]
end

local function cave(w, h, rnd)
  local g = {}
  for y = 0, h - 1 do
    g[y] = {}
    for x = 0, w - 1 do
      local border = x < 2 or y < 2 or x >= w - 2 or y >= h - 2
      g[y][x] = border or rnd() < 0.44
    end
  end
  for _ = 1, 4 do
    local n = {}
    for y = 0, h - 1 do
      n[y] = {}
      for x = 0, w - 1 do
        local c = 0
        for dy = -1, 1 do for dx = -1, 1 do
          local yy, xx = y + dy, x + dx
          if yy < 0 or xx < 0 or yy >= h or xx >= w or g[yy][xx] then c = c + 1 end
        end end
        local border = x < 2 or y < 2 or x >= w - 2 or y >= h - 2
        n[y][x] = border or c >= 5
      end
    end
    g = n
  end
  -- mantém só a maior região de chão
  local seen, best = {}, nil
  for y = 0, h - 1 do for x = 0, w - 1 do
    local k = y * w + x
    if not g[y][x] and not seen[k] then
      local region, q, head = {}, { { x, y } }, 1
      seen[k] = true
      while head <= #q do
        local c = q[head] head = head + 1
        region[#region + 1] = c
        for _, d in ipairs({ { 1, 0 }, { -1, 0 }, { 0, 1 }, { 0, -1 } }) do
          local nx, ny = c[1] + d[1], c[2] + d[2]
          local nk = ny * w + nx
          if nx >= 0 and ny >= 0 and nx < w and ny < h and not g[ny][nx] and not seen[nk] then seen[nk] = true q[#q + 1] = { nx, ny } end
        end
      end
      if not best or #region > #best then best = region end
    end
  end end
  local keep = {}
  for _, c in ipairs(best or {}) do keep[c[2] * w + c[1]] = true end
  for y = 0, h - 1 do for x = 0, w - 1 do if not keep[y * w + x] then g[y][x] = true end end end
  return g, best or {}
end

--- gera o mapa do andar n (determinístico por dia + andar)
function M.build(n)
  local g = State.current
  local seed = (g.ano * 1000 + g.estacao * 100 + g.dia) * 37 + n * 101
  local w, h = DATA.LARGURA, DATA.ALTURA
  local rnd = U.rng(seed)
  local grid, floor
  for _ = 1, 8 do
    grid, floor = cave(w, h, rnd)
    if #floor > w * h * 0.32 then break end
  end
  -- entrada: célula de chão mais ao sul do meio
  table.sort(floor, function(a, b) return (a[2] * 3 - math.abs(a[1] - w / 2)) > (b[2] * 3 - math.abs(b[1] - w / 2)) end)
  local sx, sy = floor[1][1], floor[1][2]
  -- garante chão acima da entrada para a escada
  if grid[sy - 1] and grid[sy - 1][sx] then grid[sy - 1][sx] = false end
  -- terrenos finais (assets/tileset.json): chão de caverna, parede de mina e água funda
  local TS = M.tilesets()
  local cave, wall, water = TS.chao_de_caverna, TS.parede_de_mina, TS.agua_funda
  local kind = {}
  for y = 0, h - 1 do for x = 0, w - 1 do kind[y * w + x + 1] = grid[y][x] and 'parede' or 'chao' end end
  local pesca = nil
  if DATA.pocas[n] then
    local c = floor[math.floor(#floor * 0.5)]
    for dy = -1, 1 do for dx = -2, 1 do
      local x, y = c[1] + dx, c[2] + dy
      if x > 1 and y > 1 and x < w - 2 and y < h - 2 and not grid[y][x] and (math.abs(x - sx) + math.abs(y - sy)) > 4 then
        kind[y * w + x + 1] = 'agua'
      end
    end end
    pesca = 'mina'
  end
  local function blob(ts, k, x, y)
    local Manifest = require 'src.core.manifest'
    local m = Manifest.blobMask(function(dx, dy)
      local xx, yy = x + dx, y + dy
      if xx < 0 or yy < 0 or xx >= w or yy >= h then return k == 'parede' end
      return kind[yy * w + xx + 1] == k
    end)
    local local_ = ts.blob.indices[tostring(m)] or ts.blob.indices[m] or 0
    if m == 255 and ts.blob.fills and #ts.blob.fills > 0 and rnd() < 0.2 then local_ = ts.blob.fills[rnd(#ts.blob.fills)] end
    return ts.firstGid + local_
  end
  local chao, terreno, col = {}, {}, {}
  for y = 0, h - 1 do for x = 0, w - 1 do
    local i = y * w + x + 1
    local k = kind[i]
    chao[i], terreno[i], col[i] = 0, 0, 0
    if k == 'parede' then chao[i] = blob(cave, 'chao', x, y) terreno[i] = blob(wall, 'parede', x, y) col[i] = 1
    else
      chao[i] = blob(cave, 'chao', x, y)
      if k == 'agua' then terreno[i] = blob(water, 'agua', x, y) col[i] = 1 end
    end
  end end
  -- o chão fica inteiro por baixo das paredes (máscara do próprio chão = cheio)
  for i = 1, w * h do chao[i] = cave.firstGid + (cave.blob.indices['255'] or cave.blob.indices[255] or 0) end
  local deco = {}
  for i = 1, w * h do deco[i] = 0 end
  local objects = {}
  local function obj(type, name, tx, ty, props) objects[#objects + 1] = { id = #objects + 1, name = name, type = type, x = tx * 16, y = ty * 16, width = 16, height = 16, properties = props or {} } end
  obj('spawn', 'entrada', sx, sy, { dir = 'norte' })
  obj('mina_sobe', 'escada_sobe', sx, sy - 1, { sprite = 'escada_sobe' })
  -- recursos: tipos ponderados viram uma lista repetida
  local f = M.faixa(n)
  local tipos = {}
  for t, p in pairs(f.rochas) do for _ = 1, p do tipos[#tipos + 1] = t end end
  table.sort(tipos)
  objects[#objects + 1] = { id = #objects + 1, name = 'rochas', type = 'recursos', x = 32, y = 32, width = (w - 4) * 16, height = (h - 4) * 16,
    properties = { tipos = table.concat(tipos, ','), densidade = 0.16 + n * 0.005, inicial = 1 } }
  -- tesouro no fundo
  if n == DATA.ANDARES then
    local c = floor[#floor]
    obj('mina_tesouro', 'tesouro', c[1], c[2], { sprite = 'bau_tesouro' })
  end
  local tilesets = { cave, wall, water }
  local data = {
    format = 'gameide-tilemap', version = 1, width = w, height = h, tileWidth = 16, tileHeight = 16, background = '#1d1a26',
    tilesets = tilesets,
    layers = {
      { id = 1, name = 'Chão', type = 'tile', visible = true, opacity = 1, collision = false, data = chao },
      { id = 2, name = 'Terreno', type = 'tile', visible = true, opacity = 1, collision = false, data = terreno },
      { id = 3, name = 'Decoração', type = 'tile', visible = true, opacity = 1, collision = false, data = deco },
      { id = 4, name = 'Colisão', type = 'tile', visible = true, opacity = 0.5, collision = true, data = col },
      { id = 5, name = 'Objetos', type = 'object', visible = true, opacity = 1, color = '#4fa3ff', objects = objects },
    },
    properties = { nome = 'Mina — andar ' .. n, mina = true, andar = n, musica = 'mina', pesca = pesca },
  }
  local map = Map.fromData(M.mapId(n), data)
  map.seed = seed
  return map, rnd
end

--- depois de popular as rochas: escolhe qual esconde a escada (longe da entrada)
function M.hideLadder(map)
  local st = State.mapa(map.id)
  if st.escada or map.props.andar >= DATA.ANDARES then return end
  local sp = map.spawns.entrada
  local sx, sy = math.floor(sp.x / 16), math.floor(sp.y / 16)
  local cands = {}
  for k in pairs(st.recursos) do
    local x, y = Res.parse(k)
    if math.abs(x - sx) + math.abs(y - sy) > 8 then cands[#cands + 1] = k end
  end
  table.sort(cands)
  if #cands == 0 then for k in pairs(st.recursos) do cands[#cands + 1] = k end table.sort(cands) end
  local rnd = U.rng(map.seed + 7)
  st.escada = cands[rnd(math.max(1, #cands))]
end

--- rocha quebrada: se era a da escada, abre a passagem. Retorna true se abriu.
function M.onRockBroken(map, tx, ty)
  local st = State.mapa(map.id)
  if st.escada == Res.key(tx, ty) and not st.escadaAberta then
    st.escadaAberta = st.escada
    M.addLadder(map)
    return true
  end
  return false
end

function M.addLadder(map)
  local st = State.mapa(map.id)
  if not st.escadaAberta then return end
  for _, o in ipairs(map.objects) do if o.type == 'mina_desce' then return end end
  local x, y = Res.parse(st.escadaAberta)
  map.objects[#map.objects + 1] = { id = #map.objects + 1, name = 'escada_desce', type = 'mina_desce', x = x * 16, y = y * 16, width = 16, height = 16, properties = { sprite = 'escada_desce' } }
end

--- descarta os andares de ontem (chamado ao virar o dia)
function M.reset(World)
  local g = State.current
  for id in pairs(g.mapas) do if M.isMine(id) then g.mapas[id] = nil end end
  for id in pairs(World.maps) do if M.isMine(id) then World.maps[id] = nil end end
end

return M
