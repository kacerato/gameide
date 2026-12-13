-- Carrega mapas .tilemap.json (formato do editor de tilemap do GameIDE).
-- Camadas de tile são desenhadas com SpriteBatch; a camada marcada como colisão vira grade sólida;
-- a camada de objetos traz portas, spawns, pontos de NPC, construções e áreas.
local Assets = require 'src.core.assets'
local U = require 'src.lib.util'
local Manifest = require 'src.core.manifest'

local Map = U.class()

function Map.load(id)
  return Map.fromData(id, Assets.readJson('maps/' .. id .. '.tilemap.json'))
end

--- cria o mapa a partir de uma tabela no formato .tilemap.json (arquivo ou gerada, como a mina)
function Map.fromData(id, data)
  local self = Map.new()
  self.id = id
  self.w, self.h = data.width, data.height
  self.tw, self.th = data.tileWidth, data.tileHeight
  self.pw, self.ph = self.w * self.tw, self.h * self.th
  self.props = data.properties or {}
  self.nome = self.props.nome or id
  self.background = data.background or '#000000'
  self.tilesets = {}
  self.waterGids = {}
  for _, ts in ipairs(data.tilesets or {}) do
    local img = Assets.image(ts.image)
    local t = { imagePath = ts.image, props = ts.properties or {}, blob = ts.blob, id = ts.id, first = ts.firstGid, count = ts.tileCount, columns = ts.columns, image = img, tw = ts.tileWidth, th = ts.tileHeight, margin = ts.margin or 0, spacing = ts.spacing or 0, quads = {} }
    self.tilesets[#self.tilesets + 1] = t
    local water = ts.terrainRules and ts.terrainRules.water
    if water then for _, li in ipairs(water) do self.waterGids[li + ts.firstGid] = true end end
  end
  table.sort(self.tilesets, function(a, b) return a.first < b.first end)

  self.layers, self.above = {}, {}
  self.solid = {}
  self.objects = {}
  self.layerByName = {}
  for _, l in ipairs(data.layers or {}) do
    if l.type == 'tile' then
      if l.collision then
        for i, v in ipairs(l.data) do if v ~= 0 then self.solid[i] = true end end
      else
        local entry = { name = l.name, data = l.data, visible = l.visible ~= false, opacity = l.opacity or 1 }
        self.layerByName[l.name] = entry
        if l.above or l.name == 'Acima' then self.above[#self.above + 1] = entry else self.layers[#self.layers + 1] = entry end
      end
    elseif l.type == 'object' then
      for _, o in ipairs(l.objects or {}) do
        o.properties = o.properties or {}
        self.objects[#self.objects + 1] = o
      end
    end
  end
  -- pisos de "água" marcados na camada Terreno/Chão
  self.water = {}
  for _, entry in ipairs(self.layers) do
    for i, g in ipairs(entry.data) do if self.waterGids[g] then self.water[i] = true end end
  end
  self:buildBatches()
  -- índices de objetos
  self.spawns, self.pontos, self.portas = {}, {}, {}
  for _, o in ipairs(self.objects) do
    if o.type == 'spawn' then self.spawns[o.name] = o
    elseif o.type == 'ponto' then self.pontos[o.name] = o
    elseif o.type == 'porta' then self.portas[#self.portas + 1] = o end
  end
  return self
end

function Map:tileset(gid)
  local best
  for _, ts in ipairs(self.tilesets) do if gid >= ts.first then best = ts end end
  if best and gid < best.first + best.count then return best end
end

function Map:quad(ts, gid)
  local li = gid - ts.first
  local q = ts.quads[li]
  if not q then
    local col, row = li % ts.columns, math.floor(li / ts.columns)
    local iw, ih = ts.image:getDimensions()
    q = love.graphics.newQuad(ts.margin + col * (ts.tw + ts.spacing), ts.margin + row * (ts.th + ts.spacing), ts.tw, ts.th, iw, ih)
    ts.quads[li] = q
  end
  return q
end

-- hash determinístico 0..1 por célula (variantes de preenchimento)
local function cellRand(x, y, salt)
  local h = (x * 73856093 + y * 19349663 + (salt or 0) * 83492791) % 1000003
  return (h % 1000) / 1000
end

--- Monta os SpriteBatches. Tiles do tileset provisório que o manifesto liga a um terreno
--- (assets/manifest.lua -> terrenos) são redesenhados com a arte final blob de 8 vizinhos.
function Map:buildBatches()
  local function batchFor(set, img)
    local bt = set[img]
    if not bt then bt = love.graphics.newSpriteBatch(img, self.w * self.h) set[img] = bt end
    return bt
  end
  local function build(entry)
    entry.batches, entry.frames, entry.fps = {}, nil, 5
    local terr, native = {}, {}
    for i, g in ipairs(entry.data) do
      if g and g > 0 then
        local ts = self:tileset(g)
        if ts then
          if ts.blob or ts.props.agua then
            -- tileset final (blob 47): desenha como está; o manifesto só diz qual terreno é
            native[i] = true
            terr[i] = Manifest.terrainOfImage(ts.imagePath)
            if ts.props.agua then self.water[i] = true end
          else
            terr[i] = Manifest.terrainForTile(ts.imagePath, g - ts.first)
          end
        end
      end
    end
    entry.terr = terr
    local function sameAt(x, y, key)
      if x < 0 or y < 0 or x >= self.w or y >= self.h then return true end -- borda conecta
      return terr[y * self.w + x + 1] == key
    end
    for i, g in ipairs(entry.data) do
      if g and g > 0 then
        local x, y = (i - 1) % self.w, math.floor((i - 1) / self.w)
        local key = terr[i]
        local drawn = false
        local tsn = native[i] and self:tileset(g)
        if tsn then
          local li = g - tsn.first
          local fr = tsn.blob and tsn.blob.frames or 1
          if fr > 1 then
            -- água animada: quadros consecutivos a partir do índice base
            local base = li - li % fr
            entry.frames = entry.frames or {}
            entry.fps = tsn.blob.fps or 5
            for k = 0, fr - 1 do
              entry.frames[k + 1] = entry.frames[k + 1] or {}
              batchFor(entry.frames[k + 1], tsn.image):add(self:quad(tsn, tsn.first + base + k), x * self.tw, y * self.th)
            end
          else
            batchFor(entry.batches, tsn.image):add(self:quad(tsn, g), x * self.tw, y * self.th)
          end
          drawn = true
          key = nil
        end
        if key and key:sub(1, 4) == 'agua' and entry.name ~= 'Acima' then self.water[i] = true end
        if key then
          local t = Manifest.terrain(key)
          local mask = Manifest.blobMask(function(dx, dy) return sameAt(x + dx, y + dy, key) end)
          local r = cellRand(x, y, #key)
          local q = t.def.quadros or 1
          if q > 1 then
            entry.frames = entry.frames or {}
            entry.fps = t.def.fps or 5
            for k = 0, q - 1 do
              local at, fr = Manifest.terrainFrame(key, mask, r, k)
              if at then
                local A, F = Assets.frame(at, fr)
                if F then
                  entry.frames[k + 1] = entry.frames[k + 1] or {}
                  batchFor(entry.frames[k + 1], A.image):add(F.quad, x * self.tw, y * self.th)
                  drawn = true
                end
              end
            end
          else
            local at, fr = Manifest.terrainFrame(key, mask, r, 0)
            if at then
              local A, F = Assets.frame(at, fr)
              if F then batchFor(entry.batches, A.image):add(F.quad, x * self.tw, y * self.th) drawn = true end
            end
          end
        end
        if not drawn then
          local ts = self:tileset(g)
          if ts then batchFor(entry.batches, ts.image):add(self:quad(ts, g), x * self.tw, y * self.th) end
        end
      end
    end
  end
  for _, e in ipairs(self.layers) do build(e) end
  for _, e in ipairs(self.above) do build(e) end
end

local function drawEntries(list)
  local t = love.timer.getTime()
  for _, e in ipairs(list) do
    if e.visible then
      love.graphics.setColor(1, 1, 1, e.opacity)
      for _, bt in pairs(e.batches) do love.graphics.draw(bt) end
      if e.frames and #e.frames > 0 then
        local set = e.frames[math.floor(t * e.fps) % #e.frames + 1]
        for _, bt in pairs(set or {}) do love.graphics.draw(bt) end
      end
    end
  end
  love.graphics.setColor(1, 1, 1, 1)
end

function Map:drawGround() drawEntries(self.layers) end
function Map:drawAbove() drawEntries(self.above) end

--- terreno lógico (manifesto) no tile, da camada mais de cima para a de baixo
function Map:terrainAt(tx, ty)
  if not self:inBounds(tx, ty) then return nil end
  local i = self:index(tx, ty)
  for k = #self.layers, 1, -1 do
    local t = self.layers[k].terr
    if t and t[i] then return t[i] end
  end
end

function Map:inBounds(tx, ty) return tx >= 0 and ty >= 0 and tx < self.w and ty < self.h end
function Map:index(tx, ty) return ty * self.w + tx + 1 end
function Map:isSolid(tx, ty)
  if not self:inBounds(tx, ty) then return true end
  return self.solid[self:index(tx, ty)] == true
end
function Map:isWater(tx, ty)
  if not self:inBounds(tx, ty) then return false end
  return self.water[self:index(tx, ty)] == true
end
function Map:setSolid(tx, ty, v) if self:inBounds(tx, ty) then self.solid[self:index(tx, ty)] = v or nil end end

--- objetos de um tipo
function Map:ofType(t)
  local r = {}
  for _, o in ipairs(self.objects) do if o.type == t then r[#r + 1] = o end end
  return r
end

return Map
