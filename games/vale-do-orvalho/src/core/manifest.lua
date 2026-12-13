-- Resolve nomes lógicos usando assets/manifest.lua (a tabela de dados). O resto do jogo só fala
-- com este módulo: sprites de mapa, terrenos com autotile blob, plantas, moradores e ícones.
local Assets = require 'src.core.assets'
local DATA = require 'assets.manifest'

local R = { data = DATA, cache = {}, tileNames = {}, tmpIndex = nil }

local function fill(tpl, vars)
  return (tpl:gsub('{(%w+)}', function(k) local v = vars[k] if v == nil then return '{' .. k .. '}' end return tostring(v) end))
end

local function has(atlas, frame)
  if not Assets.hasAtlas(atlas) then return false end
  return frame == nil or Assets.atlas(atlas).frames[frame] ~= nil
end
R.has = has

local function seasonVars()
  local ok, State = pcall(require, 'src.game.state')
  local est = ok and State.current and State.estacao() or 'primavera'
  return { estacao = est }
end

-- sprites --------------------------------------------------------------------------
--- opção resolvida para um sprite lógico (cache por estação)
function R.sprite(name)
  local vars = seasonVars()
  local key = name .. '|' .. vars.estacao
  local c = R.cache[key]
  if c ~= nil then return c or nil end
  local opts = DATA.sprites[name]
  if not opts then
    -- nome sem entrada: tenta o atlas provisório "objetos"
    opts = { { atlas = 'tmp/objetos', frame = name } }
  end
  for _, o in ipairs(opts) do
    local frame = fill(o.frame, vars)
    if has(o.atlas, frame) then
      c = { atlas = o.atlas, frame = frame }
      if o.telhado and has(o.telhado[1], fill(o.telhado[2], vars)) then c.telhado = { o.telhado[1], fill(o.telhado[2], vars) } end
      if o.anim then
        local ok, an = pcall(Assets.anim, o.anim[1])
        if ok and an.clips[o.anim[2]] then c.clip = an.clips[o.anim[2]] end
      end
      break
    end
  end
  if not c then print('[manifesto] sprite sem arte: ' .. name) end
  R.cache[key] = c or false
  return c
end

function R.spriteSize(name)
  local s = R.sprite(name)
  if not s then return 16, 16 end
  local _, f = Assets.frame(s.atlas, s.frame)
  return f.w, f.h
end

--- desenha um sprite lógico com a base centralizada em (cx, bottom)
function R.drawSprite(name, cx, bottom, opts)
  local s = R.sprite(name)
  if not s then love.graphics.rectangle('line', cx - 6, bottom - 12, 12, 12) return end
  local frame = s.frame
  if s.clip and opts and opts.time then
    local i = math.floor(opts.time * (s.clip.fps or 6)) % #s.clip.frames + 1
    frame = s.clip.frames[i]
  end
  Assets.draw(s.atlas, frame, cx, bottom, 0.5, 1)
  if s.telhado then
    local a = opts and opts.roofAlpha or 1
    love.graphics.setColor(1, 1, 1, a)
    Assets.draw(s.telhado[1], s.telhado[2], cx, bottom, 0.5, 1)
    love.graphics.setColor(1, 1, 1, 1)
  end
end

-- terrenos -------------------------------------------------------------------------
function R.terrain(key)
  local c = R.cache['T|' .. key]
  if c ~= nil then return c or nil end
  local t = DATA.terrenos[key]
  if t then
    c = { key = key, def = t }
    if Assets.hasAtlas(t.atlas) then c.atlas = t.atlas end
    if not c.atlas and not t.reserva then c = nil end
  end
  R.cache['T|' .. key] = c or false
  return c
end

--- máscara blob de 8 vizinhos; same(dx, dy) diz se o vizinho é do mesmo terreno
function R.blobMask(same)
  local n, e, s, w = same(0, -1), same(1, 0), same(0, 1), same(-1, 0)
  local m = 0
  if n then m = m + 1 end
  if e then m = m + 2 end
  if s then m = m + 4 end
  if w then m = m + 8 end
  if n and e and same(1, -1) then m = m + 16 end
  if e and s and same(1, 1) then m = m + 32 end
  if s and w and same(-1, 1) then m = m + 64 end
  if w and n and same(-1, -1) then m = m + 128 end
  return m
end

--- atlas e frame para um terreno; mask8 = máscara blob; seed decide variantes; q = quadro animado
function R.terrainFrame(key, mask8, seed, q)
  local t = R.terrain(key)
  if not t then return nil end
  if t.atlas then
    local d = t.def
    local frame
    if mask8 == 255 and d.variantes and (seed or 1) < (d.chanceVariante or 0.25) then
      frame = 'variante_' .. (math.floor((seed or 0) * 1000) % d.variantes + 1) .. '_' .. (q or 0)
    else
      frame = 'mascara_' .. mask8 .. '_' .. (q or 0)
    end
    if Assets.atlas(t.atlas).frames[frame] then return t.atlas, frame end
    frame = 'mascara_' .. mask8 .. '_0'
    if Assets.atlas(t.atlas).frames[frame] then return t.atlas, frame end
  end
  local r = t.def.reserva
  if r then
    local m4 = mask8 % 16
    return r[1], fill(r[2], { mascara4 = m4, mascara = mask8 })
  end
end

--- nome lógico de terreno para um tile do tileset provisório (pelo nome do tile)
function R.terrainForTile(image, localIndex)
  local names = R.tileNames[image]
  if names == nil then
    names = false
    local path = DATA.nomesDeTiles[image]
    if path and love.filesystem.getInfo(path) then
      names = {}
      for n, i in pairs(Assets.readJson(path)) do names[i] = n end
    end
    R.tileNames[image] = names
  end
  if not names then return nil end
  local n = names[localIndex]
  if not n then return nil end
  if not R.tmpIndex then
    R.tmpIndex = { exact = {}, prefix = {} }
    for key, t in pairs(DATA.terrenos) do
      for _, p in ipairs(t.tmp or {}) do
        if p:sub(-1) == '*' then R.tmpIndex.prefix[#R.tmpIndex.prefix + 1] = { p:sub(1, -2), key }
        else R.tmpIndex.exact[p] = key end
      end
    end
  end
  local key = R.tmpIndex.exact[n]
  if not key then for _, pk in ipairs(R.tmpIndex.prefix) do if n:sub(1, #pk[1]) == pk[1] then key = pk[2] break end end end
  if key and R.terrain(key) and R.terrain(key).atlas then return key end
  return nil
end

--- terreno lógico de um tileset final pela imagem (para passos e água)
function R.terrainOfImage(image)
  local c = R.cache['I|' .. image]
  if c ~= nil then return c or nil end
  for key, t in pairs(DATA.terrenos) do
    if 'assets/' .. t.atlas .. '.png' == image then R.cache['I|' .. image] = key return key end
  end
  R.cache['I|' .. image] = false
end

-- plantas --------------------------------------------------------------------------
--- estagio 0..N-1; estado 'murcha' | 'morta' | nil
function R.planta(id, estagio, estado)
  local key = 'P|' .. id .. '|' .. estagio .. '|' .. tostring(estado)
  local c = R.cache[key]
  if c then return c[1], c[2] end
  local P = DATA.plantas
  for _, o in ipairs(P.opcoes) do
    local tpl = estado and o[estado] or o.frame
    local frame = fill(tpl, { id = id, estagio = P.estagios[estagio + 1], n = estagio })
    if has(o.atlas, frame) then R.cache[key] = { o.atlas, frame } return o.atlas, frame end
  end
  R.cache[key] = { 'plantas', id .. '_' .. estagio }
  return 'plantas', id .. '_' .. estagio
end

-- moradores ------------------------------------------------------------------------
--- nome da animação e tradução de clipes para um morador (id do elenco)
function R.morador(id)
  local c = R.cache['N|' .. id]
  if c then return c[1], c[2] end
  for _, o in ipairs(DATA.moradores.opcoes) do
    local anim = fill(o.anim, { id = id })
    local ok = pcall(Assets.anim, anim)
    if ok then R.cache['N|' .. id] = { anim, o.clipes or {} } return anim, o.clipes or {} end
  end
  error('morador sem animação: ' .. id)
end

-- itens -------------------------------------------------------------------------------
function R.item(id, tipo, nivel)
  local I = DATA.itens
  if I.especiais[id] then return I.especiais[id] end
  if tipo == 'ferramenta' then
    for _, tpl in ipairs(I.ferramenta) do
      local ref = fill(tpl, { id = id, nivel = nivel or 1 })
      local at, fr = ref:match('^([^:]+):(.+)$')
      if has(at, fr) then return ref end
    end
  end
  for _, tpl in ipairs(I.padrao) do
    local ref = fill(tpl, { id = id })
    local at, fr = ref:match('^([^:]+):(.+)$')
    if has(at, fr) then return ref end
  end
  return fill(I.padrao[1], { id = id })
end

--- clipe de efeito (frames + fps) e atlas
function R.efeito(name)
  local e = DATA.efeitosMundo[name]
  if not e then return nil end
  local ok, an = pcall(Assets.anim, e[1])
  if ok and an.clips[e[2]] then return an.atlas, an.clips[e[2]] end
end

function R.inimigo(tipo)
  local e = DATA.inimigos[tipo]
  if not e then return nil end
  local ok = pcall(Assets.anim, e.anim)
  if ok then return e.anim, e end
end

function R.particulas(name) return DATA.particulas[name] end

function R.fontImage()
  for _, p in ipairs(DATA.fonte.imagem) do if love.filesystem.getInfo(p) then return p end end
end

function R.reset() R.cache = {} end

return R
