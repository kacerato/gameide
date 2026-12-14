-- Carrega os níveis desenhados no editor de tilemap da GameIDE (niveis/<id>.tilemap.json).
-- Camadas: "Terreno" (mar/ilha), "Rochas e recifes", "Encaixes", "Decoração" e a camada de objetos "Peças".
-- O significado de cada tile vem das propriedades por tile do tileset (terreno, encaixe, decoracao).
local json = require 'src.lib.json'
local Luz = require 'src.game.luz'

local N = { cache = {} }

local function ler(path)
  local s = love.filesystem.read(path)
  if not s then error('nível não encontrado: ' .. path) end
  return json.decode(s)
end

N.lista = ler('niveis/lista.json')
N.ILHAS = {
  { nome = 'Ilha do Farol Velho', curto = 'Farol Velho' },
  { nome = 'Recife de Cristal', curto = 'Recife de Cristal' },
  { nome = 'Ilha das Marés', curto = 'Ilha das Marés' },
}

function N.indice(id)
  for i, v in ipairs(N.lista) do if v == id then return i end end
  return nil
end

local DIRS = { E = 0, S = 1, W = 2, N = 3 }

--- propriedades efetivas de um gid (tileset < terreno < tile), como o editor calcula
local function propsDe(ts, gid)
  local local_ = gid - ts.firstGid
  local out = {}
  for k, v in pairs(ts.properties or {}) do out[k] = v end
  for chave, regra in pairs(ts.terrainRules or {}) do
    for _, i in ipairs(regra) do
      if i == local_ and ts.terrainProperties and ts.terrainProperties[chave] then
        for k, v in pairs(ts.terrainProperties[chave]) do out[k] = v end
      end
    end
  end
  local tp = ts.tileProperties and ts.tileProperties[tostring(local_)]
  if tp then for k, v in pairs(tp) do out[k] = v end end
  return out
end

function N.carregar(id)
  if N.cache[id] then return N.cache[id] end
  local m = ler('niveis/' .. id .. '.tilemap.json')
  local ts = m.tilesets[1]
  local cacheProps = {}
  local function props(g)
    if g == 0 then return nil end
    local p = cacheProps[g]
    if not p then p = propsDe(ts, g) cacheProps[g] = p end
    return p
  end
  local w, h = m.width, m.height
  local nivel = {
    id = id, w = w, h = h, ter = {}, encaixe = {}, encaixes = {}, decor = {}, pecas = {},
    camadas = {}, tileset = ts,
    nome = m.properties.nome or id, par = m.properties.par or 0, dica = m.properties.dica or '',
    ensina = m.properties.ensina, ilha = m.properties.ilha or tonumber(id:sub(1, 1)),
    mare0 = m.properties.mare == 'alta' and 1 or 0, ciclo = m.properties.ciclo or 0,
  }
  for k = 1, w * h do nivel.ter[k] = 'mar' end
  local temMare = false
  for _, camada in ipairs(m.layers) do
    if camada.type == 'tile' and camada.visible ~= false then
      nivel.camadas[#nivel.camadas + 1] = { nome = camada.name, data = camada.data }
      for k, g in ipairs(camada.data) do
        local p = props(g)
        if p then
          if p.terreno then nivel.ter[k] = p.terreno end
          if p.terreno == 'recife' then temMare = true end
          if p.encaixe then
            nivel.encaixe[k] = true
            nivel.encaixes[#nivel.encaixes + 1] = { (k - 1) % w + 1, math.floor((k - 1) / w) + 1 }
          end
        end
      end
    elseif camada.type == 'object' then
      for _, o in ipairs(camada.objects) do
        local pr = o.properties or {}
        local x = math.floor((o.x + 8) / 16) + 1
        local y = math.floor((o.y + 8) / 16) + 1
        local p = {
          tipo = o.type ~= '' and o.type or o.name, x = x, y = y,
          gira = pr.gira == true, move = pr.move == true, mare = pr.mare,
        }
        if p.tipo == 'farol' then p.o = DIRS[pr.dir or 'E'] or 0 end
        if p.tipo == 'espelho' or p.tipo == 'divisor' then p.o = pr.orientacao == '\\' and 1 or 0 end
        if p.tipo == 'farol' or p.tipo == 'filtro' then p.cor = Luz.CORES[pr.cor or 'w'] or 7 end
        if p.tipo == 'cristal' then p.cor = Luz.CORES[pr.cor or 'w'] or 7 end
        if p.mare or p.tipo == 'sino' then temMare = true end
        nivel.pecas[#nivel.pecas + 1] = p
      end
    end
  end
  -- peças móveis sempre começam numa argola
  for _, p in ipairs(nivel.pecas) do
    if p.move then
      local k = (p.y - 1) * w + p.x
      if not nivel.encaixe[k] then
        nivel.encaixe[k] = true
        nivel.encaixes[#nivel.encaixes + 1] = { p.x, p.y }
      end
    end
  end
  nivel.temMare = temMare or nivel.ciclo > 0
  -- ordem estável (desenho e chave do solucionador)
  table.sort(nivel.encaixes, function(a, b) return a[2] * 100 + a[1] < b[2] * 100 + b[1] end)
  N.cache[id] = nivel
  return nivel
end

function N.recarregar(id) N.cache[id] = nil return N.carregar(id) end

return N
