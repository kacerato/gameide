-- gameide_scene.lua — gerado pela GameIDE (editor de cenas). Pode copiar e editar.
-- Lê .scene.json (e a camada de objetos de .tilemap.json) em tempo de execução.
-- Funciona no LÖVE, no Solar2D e em Lua puro. Sem dependências.
--
--   local Cena = require("lib.gameide_scene")
--   local sala = Cena.load("rooms/sala01.scene.json")
--   for _, e in ipairs(sala.entities) do print(e.name, e.type, e.x, e.y, e.props.tipo) end
--   sala:find("Jogador")  sala:byId(id)  sala:withTag("inimigo")  sala:ofType("sprite")  sala:withProp("tipo", "porta")
--   local mapa = Cena.fromTilemap("maps/bosque.tilemap.json", "Entidades")   -- mesma forma
--
-- Entidade (coordenadas do MUNDO, filhos já compostos com o pai):
--   id, name, type, x, y (pivô), left, top (canto da caixa sem rotação), w, h (tamanho já escalado),
--   rotation (graus), scaleX, scaleY, originX, originY, opacity, visible, color = {r,g,b,a} (0..1),
--   tags, props, sprite, text, tilemap, emitter, collider, script, layer (nome), parent, children,
--   localX, localY (relativos ao pai), raw (objeto original do JSON)

local M = {}

-------------------------------------------------------------------------- JSON
local function decodeJSON(s)
  local i = 1
  local function err(msg) error("JSON inválido (" .. msg .. ") na posição " .. i, 0) end
  local function ws() i = s:find("[^ \t\r\n]", i) or #s + 1 end
  local value
  local function str()
    i = i + 1
    local out, start = {}, i
    while true do
      local c = s:sub(i, i)
      if c == "" then err("texto sem fim") end
      if c == '"' then out[#out + 1] = s:sub(start, i - 1); i = i + 1; break end
      if c == "\\" then
        out[#out + 1] = s:sub(start, i - 1)
        local e = s:sub(i + 1, i + 1)
        local map = { b = "\b", f = "\f", n = "\n", r = "\r", t = "\t", ['"'] = '"', ["\\"] = "\\", ["/"] = "/" }
        if e == "u" then
          local cp = tonumber(s:sub(i + 2, i + 5), 16) or 63
          i = i + 6
          if cp >= 0xD800 and cp <= 0xDBFF and s:sub(i, i + 1) == "\\u" then
            local lo = tonumber(s:sub(i + 2, i + 5), 16) or 0
            cp = 0x10000 + (cp - 0xD800) * 0x400 + (lo - 0xDC00); i = i + 6
          end
          if cp < 0x80 then out[#out + 1] = string.char(cp)
          elseif cp < 0x800 then out[#out + 1] = string.char(0xC0 + math.floor(cp / 64), 0x80 + cp % 64)
          elseif cp < 0x10000 then out[#out + 1] = string.char(0xE0 + math.floor(cp / 4096), 0x80 + math.floor(cp / 64) % 64, 0x80 + cp % 64)
          else out[#out + 1] = string.char(0xF0 + math.floor(cp / 262144), 0x80 + math.floor(cp / 4096) % 64, 0x80 + math.floor(cp / 64) % 64, 0x80 + cp % 64) end
        else
          out[#out + 1] = map[e] or e; i = i + 2
        end
        start = i
      else
        i = i + 1
      end
    end
    return table.concat(out)
  end
  function value()
    ws()
    local c = s:sub(i, i)
    if c == "{" then
      local t = {}; i = i + 1; ws()
      if s:sub(i, i) == "}" then i = i + 1; return t end
      while true do
        ws(); if s:sub(i, i) ~= '"' then err("esperava chave") end
        local k = str(); ws()
        if s:sub(i, i) ~= ":" then err("esperava ':'") end
        i = i + 1
        t[k] = value(); ws()
        local d = s:sub(i, i); i = i + 1
        if d == "}" then return t elseif d ~= "," then err("esperava ',' ou '}'") end
      end
    elseif c == "[" then
      local t = {}; i = i + 1; ws()
      if s:sub(i, i) == "]" then i = i + 1; return t end
      while true do
        t[#t + 1] = value(); ws()
        local d = s:sub(i, i); i = i + 1
        if d == "]" then return t elseif d ~= "," then err("esperava ',' ou ']'") end
      end
    elseif c == '"' then return str()
    elseif s:sub(i, i + 3) == "true" then i = i + 4; return true
    elseif s:sub(i, i + 4) == "false" then i = i + 5; return false
    elseif s:sub(i, i + 3) == "null" then i = i + 4; return nil
    else
      local num = s:match("^-?%d+%.?%d*[eE]?[-+]?%d*", i)
      if not num or num == "" then err("valor inesperado '" .. c .. "'") end
      i = i + #num
      return tonumber(num)
    end
  end
  local v = value()
  return v
end
M.decodeJSON = decodeJSON

-------------------------------------------------------------------- arquivos
local function readFile(path)
  if love and love.filesystem and love.filesystem.read then
    local data = love.filesystem.read(path)
    if data then return data end
  end
  local full = path
  if system and system.pathForFile then full = system.pathForFile(path, system.ResourceDirectory) or path end
  local f = io.open(full, "r")
  if not f then return nil, "arquivo não encontrado: " .. tostring(path) end
  local data = f:read("*a"); f:close()
  return data
end
M.readFile = readFile

----------------------------------------------------------------------- cores
local function color(hex)
  if type(hex) ~= "string" then return { 1, 1, 1, 1 } end
  local h = hex:gsub("#", "")
  local function c(a) local v = tonumber(h:sub(a, a + 1), 16); return v and v / 255 or 1 end
  return { c(1), c(3), c(5), #h >= 8 and c(7) or 1 }
end
M.color = color

----------------------------------------------------------------- consultas
local Scene = {}
Scene.__index = Scene
function Scene:find(name) for _, e in ipairs(self.entities) do if e.name == name then return e end end end
function Scene:byId(id) return self.ids[id] end
function Scene:withTag(tag)
  local out = {}
  for _, e in ipairs(self.entities) do for _, t in ipairs(e.tags) do if t == tag then out[#out + 1] = e; break end end end
  return out
end
function Scene:ofType(kind)
  local out = {}
  for _, e in ipairs(self.entities) do if e.type == kind then out[#out + 1] = e end end
  return out
end
function Scene:withProp(key, value)
  local out = {}
  for _, e in ipairs(self.entities) do
    local v = e.props[key]
    if v ~= nil and (value == nil or v == value) then out[#out + 1] = e end
  end
  return out
end
function Scene:layer(name) for _, l in ipairs(self.layers) do if l.name == name then return l end end end

------------------------------------------------------------------- .scene.json
local function entity(o, parent, layer, scene)
  local lx, ly = o.x or 0, o.y or 0
  local rot, sx, sy = o.rotation or 0, o.scaleX or 1, o.scaleY or 1
  local x, y = lx, ly
  if parent then
    local r = math.rad(parent.rotation)
    local px, py = lx * parent.scaleX, ly * parent.scaleY
    x = parent.x + px * math.cos(r) - py * math.sin(r)
    y = parent.y + px * math.sin(r) + py * math.cos(r)
    rot, sx, sy = parent.rotation + rot, parent.scaleX * sx, parent.scaleY * sy
  end
  local w, h = (o.width or 0) * math.abs(sx), (o.height or 0) * math.abs(sy)
  local e = {
    id = o.id, name = o.name or "", type = o.type or "empty",
    x = x, y = y, localX = lx, localY = ly, rotation = rot, scaleX = sx, scaleY = sy,
    originX = o.originX or 0.5, originY = o.originY or 0.5, w = w, h = h,
    left = x - (o.originX or 0.5) * w, top = y - (o.originY or 0.5) * h,
    opacity = (o.opacity or 1) * (parent and parent.opacity or layer.opacity or 1),
    visible = o.visible ~= false and (parent == nil or parent.visible),
    color = color(o.color), tags = o.tags or {}, props = o.props or {},
    sprite = o.sprite, text = o.text, tilemap = o.tilemap and o.tilemap.asset, emitter = o.emitter and o.emitter.asset,
    collider = o.collider, script = o.script, layer = layer.name, parent = parent, children = {}, raw = o,
  }
  scene.entities[#scene.entities + 1] = e
  layer.entities[#layer.entities + 1] = e
  if e.id then scene.ids[e.id] = e end
  if parent then parent.children[#parent.children + 1] = e end
  for _, c in ipairs(o.children or {}) do entity(c, e, layer, scene) end
  return e
end

--- monta a cena a partir de uma tabela já decodificada
function M.fromData(d)
  local scene = setmetatable({
    name = d.name, width = d.width or 0, height = d.height or 0, background = color(d.background),
    gravity = d.gravity or { x = 0, y = 980 }, camera = d.camera or {}, layers = {}, entities = {}, ids = {}, raw = d,
  }, Scene)
  for _, l in ipairs(d.layers or {}) do
    local layer = { id = l.id, name = l.name, visible = l.visible ~= false, locked = l.locked, opacity = l.opacity or 1,
      parallaxX = l.parallaxX or 1, parallaxY = l.parallaxY or 1, entities = {} }
    scene.layers[#scene.layers + 1] = layer
    for _, o in ipairs(l.objects or {}) do entity(o, nil, layer, scene) end
  end
  return scene
end

function M.load(path)
  local text, e = readFile(path)
  if not text then error(e, 2) end
  return M.fromData(decodeJSON(text))
end

-------------------------------------------------------- .tilemap.json (objetos)
--- layerName: nome da camada de objetos (nil = todas as camadas de objetos)
function M.fromTilemap(path, layerName)
  local text, e = readFile(path)
  if not text then error(e, 2) end
  local m = decodeJSON(text)
  local tw, th = m.tileWidth or m.tilewidth or 16, m.tileHeight or m.tileheight or 16
  local scene = setmetatable({ name = path, width = (m.width or 0) * tw, height = (m.height or 0) * th,
    tileWidth = tw, tileHeight = th, layers = {}, entities = {}, ids = {}, raw = m }, Scene)
  for _, l in ipairs(m.layers or {}) do
    if (l.type == "object" or l.type == "objectgroup") and (layerName == nil or l.name == layerName) then
      local layer = { id = l.id, name = l.name, visible = l.visible ~= false, opacity = l.opacity or 1, entities = {} }
      scene.layers[#scene.layers + 1] = layer
      for _, o in ipairs(l.objects or {}) do
        local props = {}
        if type(o.properties) == "table" then
          if o.properties[1] and o.properties[1].name then for _, p in ipairs(o.properties) do props[p.name] = p.value end -- Tiled .tmj
          else props = o.properties end
        end
        local w, h = o.width or 0, o.height or 0
        local ent = { id = o.id, name = o.name or "", type = o.type or o.class or "", x = o.x or 0, y = o.y or 0,
          left = o.x or 0, top = o.y or 0, w = w, h = h, cx = (o.x or 0) + w / 2, cy = (o.y or 0) + h / 2,
          rotation = o.rotation or 0, scaleX = 1, scaleY = 1, originX = 0, originY = 0, opacity = 1, visible = o.visible ~= false,
          tags = { o.type or o.class }, props = props, layer = l.name, children = {}, raw = o }
        scene.entities[#scene.entities + 1] = ent
        layer.entities[#layer.entities + 1] = ent
        if ent.id then scene.ids[ent.id] = ent end
      end
    end
  end
  return scene
end

return M
