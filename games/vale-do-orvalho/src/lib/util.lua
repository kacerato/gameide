-- Utilidades gerais
local U = {}

U.unpack = table.unpack or unpack

function U.clamp(v, a, b) if v < a then return a elseif v > b then return b end return v end
function U.lerp(a, b, t) return a + (b - a) * t end
function U.sign(v) if v > 0 then return 1 elseif v < 0 then return -1 end return 0 end
function U.round(v) return math.floor(v + 0.5) end
function U.dist(ax, ay, bx, by) local dx, dy = bx - ax, by - ay return math.sqrt(dx * dx + dy * dy) end
-- aproxima "atual" de "alvo" de forma independente do frame rate
function U.damp(a, b, k, dt) return U.lerp(a, b, 1 - math.exp(-k * dt)) end

function U.copy(t)
  if type(t) ~= 'table' then return t end
  local r = {}
  for k, v in pairs(t) do r[k] = U.copy(v) end
  return r
end

function U.merge(dst, src) for k, v in pairs(src or {}) do dst[k] = v end return dst end

function U.contains(list, v) for _, x in ipairs(list or {}) do if x == v then return true end end return false end

function U.keys(t) local r = {} for k in pairs(t) do r[#r + 1] = k end table.sort(r, function(a, b) return tostring(a) < tostring(b) end) return r end

function U.count(t) local n = 0 for _ in pairs(t) do n = n + 1 end return n end

-- classe simples com herança
function U.class(parent)
  local c = {}
  c.__index = c
  if parent then setmetatable(c, { __index = parent }) end
  c.new = function(...)
    local o = setmetatable({}, c)
    if o.init then o:init(...) end
    return o
  end
  return c
end

-- formata número com separador de milhar (pt-BR)
function U.money(n)
  local s = tostring(math.floor(n))
  local r = s:reverse():gsub('(%d%d%d)', '%1.'):reverse()
  if r:sub(1, 1) == '.' then r = r:sub(2) end
  return r
end

-- "HH:MM" a partir de minutos desde 0:00 (aceita > 24h)
function U.hhmm(min)
  local h = math.floor(min / 60) % 24
  local m = math.floor(min % 60)
  return string.format('%02d:%02d', h, m)
end

-- itera caracteres UTF-8
function U.utf8chars(s)
  local t = {}
  for ch in s:gmatch('[%z\1-\127\194-\244][\128-\191]*') do t[#t + 1] = ch end
  return t
end
function U.utf8len(s) return #U.utf8chars(s) end
function U.utf8sub(s, n)
  local t = U.utf8chars(s)
  return table.concat(t, '', 1, math.min(n, #t))
end

-- aleatório com semente própria (determinístico por dia/mapa)
function U.rng(seed)
  local state = (seed or 1) % 2147483647
  if state <= 0 then state = state + 2147483646 end
  return function(a, b)
    state = (state * 16807) % 2147483647
    local r = (state - 1) / 2147483646
    if a == nil then return r end
    if b == nil then return math.floor(r * a) + 1 end
    return a + math.floor(r * (b - a + 1))
  end
end

function U.shuffle(t, rnd)
  rnd = rnd or love.math.random
  for i = #t, 2, -1 do local j = rnd(i) t[i], t[j] = t[j], t[i] end
  return t
end

function U.pick(t, rnd) if #t == 0 then return nil end return t[(rnd or love.math.random)(#t)] end

-- escolhe chave por peso { a = 3, b = 1 }
function U.weighted(t, r)
  local total = 0
  for _, w in pairs(t) do total = total + w end
  local x = (r or love.math.random()) * total
  for _, k in ipairs(U.keys(t)) do
    x = x - t[k]
    if x <= 0 then return k end
  end
  return U.keys(t)[1]
end

return U
