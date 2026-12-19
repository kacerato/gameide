-- [solar2d core] display objects, eventos, renderização, toque
local N = __N
local S = {}
__solar = S
S.N = N

local floor, sqrt, abs, min, max = math.floor, math.sqrt, math.abs, math.min, math.max
local sin, cos = math.sin, math.cos
local DEG = math.pi / 180
local tinsert, tremove, unpack = table.insert, table.remove, table.unpack
local type, rawget, rawset, setmetatable, select = type, rawget, rawset, setmetatable, select

local nDrawRect, nDrawCircle, nDrawPath, nDrawImage, nDrawText = N.drawRect, N.drawCircle, N.drawPath, N.drawImage, N.drawText
local nClipPush, nClipPop = N.clipPush, N.clipPop

S.time = 0
S.frameNo = 0
S.warned = {}
function S.warnOnce(key, msg)
  if S.warned[key] then return end
  S.warned[key] = true
  N.log("warn", msg or key)
end

---------------------------------------------------------------- erros
local function traceback(err)
  if type(err) ~= "string" then err = tostring(err) end
  return debug.traceback(err, 2)
end
S.failed = false
function S.fail(tb)
  if S.failed then return end
  S.failed = true
  N.fail(tb)
end
function S.protect(fn, ...)
  local ok, res = xpcall(fn, traceback, ...)
  if not ok then S.fail(res) return nil end
  return res
end

---------------------------------------------------------------- eventos
local Events = {}
S.Events = Events

function Events.addEventListener(self, name, listener)
  if listener == nil then listener = self end  -- obj:addEventListener("collision") usa o próprio objeto como listener
  if type(name) ~= "string" or (type(listener) ~= "function" and type(listener) ~= "table") then
    error("addEventListener: esperado (nome, função ou tabela)", 2)
  end
  local p = rawget(self, "_p")
  local L = p.listeners
  if not L then L = {}; p.listeners = L end
  local list = L[name]
  if not list then list = {}; L[name] = list end
  for i = 1, #list do if list[i] == listener then return true end end
  list[#list + 1] = listener
  if S.onListener then S.onListener(self, name, true) end
  return true
end

function Events.removeEventListener(self, name, listener)
  if listener == nil then listener = self end
  local p = rawget(self, "_p")
  local list = p and p.listeners and p.listeners[name]
  if not list then return false end
  for i = #list, 1, -1 do
    if list[i] == listener then tremove(list, i); return true end
  end
  return false
end

---------------------------------------------------------------- profiler de callbacks
-- tempo por função do usuário (listeners, timers, onComplete) para metrics.functions
local nowMs = N.now
local prof = {}
local profNames = setmetatable({}, { __mode = "k" })
local function profName(f, label)
  local n = profNames[f]
  if not n then
    local i = debug.getinfo(f, "S")
    n = (label or "função") .. " (" .. (i.short_src or "?") .. ":" .. (i.linedefined or 0) .. ")"
    profNames[f] = n
  end
  return n
end
local function account(f, label, t0)
  local n = profName(f, label)
  local e = prof[n]
  if not e then e = { 0, 0 }; prof[n] = e end
  e[1] = e[1] + 1
  e[2] = e[2] + (nowMs() - t0)
end
--- chama f(...) medindo o tempo (até 2 retornos)
function S.call(__callback, label, ...)
  local t0 = nowMs()
  -- chamado via valor temporário: debug.getinfo não atribui nome ao frame, então o
  -- depurador mostra "função em arquivo:linha" (como numa chamada de cauda)
  local a, b = (select(1, __callback))(...)
  account(__callback, label, t0)
  return a, b
end
function S.takeProfile()
  local out = prof
  prof = {}
  return out
end

local function callListener(l, event)
  if type(l) == "function" then return S.call(l, event.name, event) end
  local f = l[event.name]
  if type(f) == "function" then return S.call(f, event.name, l, event) end
end

function Events.dispatchEvent(self, event)
  local p = rawget(self, "_p")
  local list = p and p.listeners and p.listeners[event.name]
  if not list or #list == 0 then return false end
  if event.target == nil or event._retarget then event.target = self end
  local snap = { unpack(list) }
  for i = 1, #snap do
    if callListener(snap[i], event) then return true end
  end
  return false
end

function S.hasListener(o, name)
  local p = rawget(o, "_p")
  local list = p and p.listeners and p.listeners[name]
  return list ~= nil and #list > 0
end

---------------------------------------------------------------- Runtime
Runtime = setmetatable({ _p = { listeners = {} } }, { __index = Events })
function Runtime:hasEventSource(name) return true end
function Runtime:dispatchEvent(event) return Events.dispatchEvent(self, event) end

---------------------------------------------------------------- cores / paints
local function toColor(r, g, b, a)
  if type(r) == "table" then return toColor(r[1], r[2], r[3], r[4]) end
  r = r or 1
  if g == nil then return r, r, r, 1 end
  if b == nil then return r, r, r, g end
  return r, g, b, a or 1
end
S.toColor = toColor

local defaults = {
  anchorX = 0.5, anchorY = 0.5,
  fillColor = { 1, 1, 1, 1 }, strokeColor = { 1, 1, 1, 1 }, lineColor = { 1, 1, 1, 1 },
  textColor = { 1, 1, 1, 1 }, background = { 0, 0, 0, 1 },
  isAnchorClamped = true, magTextureFilter = "linear", minTextureFilter = "linear",
}
S.defaults = defaults

local EffectMT = {}
EffectMT.__newindex = function(t, k, v)
  rawset(t, k, v)
  local paint = rawget(t, "_paint")
  if paint and paint > 0 and type(v) == "number" then N.paintEffectParam(paint, k, v) end
end

local FillMT = {}
FillMT.__newindex = function(t, k, v)
  if k == "effect" then
    local paint = rawget(t, "_paint")
    if v == nil then
      rawset(t, "_effect", nil)
      if paint and paint > 0 then N.paintEffect(paint, "") end
      return
    end
    local eff = setmetatable({ _paint = paint, name = v }, EffectMT)
    rawset(t, "_effect", eff)
    if paint and paint > 0 then
      if not N.paintEffect(paint, v) then S.warnOnce("effect:" .. tostring(v), "Efeito '" .. tostring(v) .. "' não é suportado no preview web (ignorado).") end
    end
    return
  end
  if k == "blendMode" then rawset(t, k, v); return end
  rawset(t, k, v)
end
FillMT.__index = function(t, k) if k == "effect" then return rawget(t, "_effect") end end

-- cria um paint em JS a partir de um valor de fill (cor, gradiente, imagem)
local function makePaint(v, nonTableIsColor)
  if v == nil then return 0, nil end
  if type(v) ~= "table" then
    if nonTableIsColor then local r, g, b, a = toColor(v); return N.paintColor(r, g, b, a), { r, g, b, a } end
    return 0, nil
  end
  local id
  if v.type == "gradient" then
    local r1, g1, b1, a1 = toColor(v.color1 or { 1, 1, 1, 1 })
    local r2, g2, b2, a2 = toColor(v.color2 or { 0, 0, 0, 1 })
    id = N.paintGradient(r1, g1, b1, a1, r2, g2, b2, a2, v.direction or "down")
  elseif v.type == "image" then
    local img = S.imageId(v.filename)
    if not img then S.warnOnce("fillimg:" .. tostring(v.filename), "Fill de imagem: arquivo '" .. tostring(v.filename) .. "' não encontrado."); return 0, nil end
    id = N.paintImage(img)
  elseif v.type == "composite" or v.type == "camera" then
    S.warnOnce("fill:" .. v.type, "Fill do tipo '" .. v.type .. "' não é suportado no preview web.")
    return 0, nil
  else
    local r, g, b, a = toColor(v)
    id = N.paintColor(r, g, b, a)
  end
  local desc = {}
  for k, val in pairs(v) do desc[k] = val end
  desc._paint = id
  return id, setmetatable(desc, FillMT)
end

local function colorFill(r, g, b, a)
  local id = N.paintColor(r, g, b, a)
  return id, setmetatable({ r, g, b, a, _paint = id }, FillMT)
end

local function setFill(o, p, v)
  if p.fillPaint and p.fillPaint > 0 then N.paintFree(p.fillPaint) end
  local id, desc = makePaint(v)
  p.fillPaint, p.fill = id, desc
end
local function setStroke(o, p, v)
  if p.strokePaint and p.strokePaint > 0 then N.paintFree(p.strokePaint) end
  local id, desc = makePaint(v)
  p.strokePaint, p.stroke = id, desc
end
S.setFill = setFill

---------------------------------------------------------------- objetos
local Obj = setmetatable({}, { __index = Events })
S.Obj = Obj
local getters, setters = {}, {}
S.getters, S.setters = getters, setters

local MT = {}
S.ObjMT = MT
MT.__index = function(t, k)
  local p = rawget(t, "_p")
  local g = getters[k]
  if g then
    local v = g(t, p)
    if v ~= nil then return v end
    return p.ext[k]
  end
  if type(k) == "number" then local c = p.children; return c and c[k] end
  local m = p.cls[k]
  if m ~= nil then return m end
  return p.ext[k]
end
MT.__newindex = function(t, k, v)
  local s = setters[k]
  local p = rawget(t, "_p")
  if s and s(t, p, v) ~= false then return end
  if getters[k] then p.ext[k] = v; return end
  rawset(t, k, v)
end
-- pairs(obj): campos do usuário sem o interno _p, mais filhos e tamanho (inspetor de variáveis)
MT.__pairs = function(t)
  local p = rawget(t, "_p")
  local view = {}
  for k, v in next, t do if k ~= "_p" then view[k] = v end end
  if p and not p.removed then
    view.width, view.height = p.w, p.h
    if p.kind == "text" then view.text = p.text end
    if p.children then for i = 1, #p.children do view[i] = p.children[i] end end
  end
  return next, view, nil
end
MT.__tostring = function(t) return "DisplayObject(" .. tostring(rawget(t, "_p").kind) .. ")" end

function S.isDisplayObject(v)
  return type(v) == "table" and getmetatable(v) == MT
end
function S.isGroup(v)
  return type(v) == "table" and getmetatable(v) == MT and rawget(v, "_p").children ~= nil
end

local function detach(o)
  local p = rawget(o, "_p")
  local par = p.parent
  if not par then return end
  local c = rawget(par, "_p").children
  for i = #c, 1, -1 do if c[i] == o then tremove(c, i) break end end
  p.parent = nil
end

local function insertChild(g, child, index)
  if child == g then error("não é possível inserir um grupo nele mesmo", 3) end
  detach(child)
  local c = rawget(g, "_p").children
  if index then
    index = max(1, min(floor(index), #c + 1))
    tinsert(c, index, child)
  else
    c[#c + 1] = child
  end
  rawget(child, "_p").parent = g
end
S.insertChild = insertChild

local nextId = 0
local function newObject(kind, cls, parent, w, h)
  nextId = nextId + 1
  local p = { id = nextId, kind = kind, cls = cls, w = w or 0, h = h or 0, ext = {} }
  local o = setmetatable({
    x = 0, y = 0, rotation = 0, xScale = 1, yScale = 1, alpha = 1, isVisible = true,
    anchorX = defaults.anchorX, anchorY = defaults.anchorY, isHitTestable = false, _p = p,
  }, MT)
  if parent ~= false then insertChild(parent or S.stage, o) end
  return o, p
end
S.newObject = newObject

-- separa um grupo pai opcional do início dos argumentos
local function parentArg(...)
  local a = ...
  if S.isGroup(a) then return a, select(2, ...) end
  return nil, ...
end
S.parentArg = parentArg

---------------------------------------------------------------- métodos base
function Obj.removeSelf(o)
  local p = rawget(o, "_p")
  if not p or p.removed then return end
  if p.children then
    for i = #p.children, 1, -1 do Obj.removeSelf(p.children[i]) end
  end
  if p.onRemove then p.onRemove(o, p) end
  if p.body and S.physicsRemove then S.physicsRemove(o) end
  if p.fillPaint and p.fillPaint > 0 then N.paintFree(p.fillPaint) end
  if p.strokePaint and p.strokePaint > 0 then N.paintFree(p.strokePaint) end
  if p.listeners and p.listeners.finalize then
    pcall(Events.dispatchEvent, o, { name = "finalize" })
  end
  detach(o)
  S.clearFocus(o)
  p.removed = true
  p.listeners = nil
  setmetatable(o, nil)
end

function Obj.translate(o, dx, dy) o.x = o.x + (dx or 0); o.y = o.y + (dy or 0) end
function Obj.rotate(o, d) o.rotation = o.rotation + (d or 0) end
function Obj.scale(o, sx, sy) o.xScale = o.xScale * (sx or 1); o.yScale = o.yScale * (sy or sx or 1) end

function Obj.toFront(o)
  local par = rawget(o, "_p").parent
  if par then insertChild(par, o) end
end
function Obj.toBack(o)
  local par = rawget(o, "_p").parent
  if par then insertChild(par, o, 1) end
end

function Obj.setFillColor(o, r, g, b, a)
  local p = rawget(o, "_p")
  if type(r) == "table" then setFill(o, p, r); return end
  if p.fillPaint and p.fillPaint > 0 then N.paintFree(p.fillPaint) end
  p.fillPaint, p.fill = colorFill(toColor(r, g, b, a))
end
function Obj.setStrokeColor(o, r, g, b, a)
  local p = rawget(o, "_p")
  if type(r) == "table" then setStroke(o, p, r); return end
  if p.strokePaint and p.strokePaint > 0 then N.paintFree(p.strokePaint) end
  p.strokePaint, p.stroke = colorFill(toColor(r, g, b, a))
end
Obj.setTextColor = Obj.setFillColor
function Obj.setReferencePoint(o) S.warnOnce("setReferencePoint", "setReferencePoint() é obsoleto: use anchorX/anchorY.") end
function Obj.setMask(o, mask) if mask ~= nil then S.warnOnce("setMask", "Máscaras (graphics.newMask/setMask) não são suportadas no preview web.") end end

-- transforma ponto local -> conteúdo (percorre os pais)
local function localToContent(o, x, y)
  local cur = o
  while cur and cur ~= S.stage do
    local r = cur.rotation * DEG
    local cs, sn = cos(r), sin(r)
    local sx, sy = x * cur.xScale, y * cur.yScale
    x, y = sx * cs - sy * sn + cur.x, sx * sn + sy * cs + cur.y
    cur = rawget(cur, "_p").parent
  end
  return x, y
end
S.localToContent = localToContent

local function contentToLocal(o, x, y)
  local chain = {}
  local cur = o
  while cur and cur ~= S.stage do chain[#chain + 1] = cur; cur = rawget(cur, "_p").parent end
  for i = #chain, 1, -1 do
    local c = chain[i]
    x, y = x - c.x, y - c.y
    local r = -c.rotation * DEG
    local cs, sn = cos(r), sin(r)
    x, y = x * cs - y * sn, x * sn + y * cs
    x, y = x / (c.xScale ~= 0 and c.xScale or 1), y / (c.yScale ~= 0 and c.yScale or 1)
  end
  return x, y
end
function Obj.localToContent(o, x, y) return localToContent(o, x or 0, y or 0) end
function Obj.contentToLocal(o, x, y) return contentToLocal(o, x or 0, y or 0) end

local function bounds(o, acc)
  local p = rawget(o, "_p")
  if p.children and not p.snap then
    for i = 1, #p.children do bounds(p.children[i], acc) end
    return acc
  end
  local x0, y0 = -o.anchorX * p.w, -o.anchorY * p.h
  if p.kind == "line" then x0, y0 = p.minX or 0, p.minY or 0 end
  local pts = { x0, y0, x0 + p.w, y0, x0, y0 + p.h, x0 + p.w, y0 + p.h }
  for i = 1, 7, 2 do
    local cx, cy = localToContent(o, pts[i], pts[i + 1])
    if not acc.xMin or cx < acc.xMin then acc.xMin = cx end
    if not acc.xMax or cx > acc.xMax then acc.xMax = cx end
    if not acc.yMin or cy < acc.yMin then acc.yMin = cy end
    if not acc.yMax or cy > acc.yMax then acc.yMax = cy end
  end
  return acc
end

---------------------------------------------------------------- getters/setters
getters.width = function(o, p) if p.children and not p.snap then local b = bounds(o, {}); return b.xMin and (b.xMax - b.xMin) / (o.xScale ~= 0 and abs(o.xScale) or 1) or 0 end return p.w end
getters.height = function(o, p) if p.children and not p.snap then local b = bounds(o, {}); return b.yMin and (b.yMax - b.yMin) / (o.yScale ~= 0 and abs(o.yScale) or 1) or 0 end return p.h end
setters.width = function(o, p, v)
  if p.children and not (p.clip or p.snap) then return false end
  if p.snap then p.dirty = true end
  if p.kind == "text" then p.wrapW = v; S.updateText(o, p); return end
  p.w = v
  if p.kind == "circle" then p.radius = v / 2; p.h = v end
end
setters.height = function(o, p, v)
  if p.children and not (p.clip or p.snap) then return false end
  if p.snap then p.dirty = true end
  if p.kind == "text" then p.boxH = v; S.updateText(o, p); return end
  p.h = v
  if p.kind == "circle" then p.radius = v / 2; p.w = v end
end
getters.contentWidth = function(o, p) local b = bounds(o, {}); return b.xMin and (b.xMax - b.xMin) or 0 end
getters.contentHeight = function(o, p) local b = bounds(o, {}); return b.yMin and (b.yMax - b.yMin) or 0 end
getters.contentBounds = function(o, p)
  local b = bounds(o, {})
  if not b.xMin then local x, y = localToContent(o, 0, 0); return { xMin = x, xMax = x, yMin = y, yMax = y } end
  return b
end
getters.numChildren = function(o, p) return p.children and #p.children or nil end
getters.parent = function(o, p) return p.parent end
setters.parent = function() end
getters.fill = function(o, p) return p.fill end
-- grupos não têm fill/stroke no Solar2D: a atribuição vira campo comum da tabela (não some)
setters.fill = function(o, p, v) if p.children and not p.snap then return false end setFill(o, p, v) end
getters.stroke = function(o, p) return p.stroke end
setters.stroke = function(o, p, v) if p.children then return false end setStroke(o, p, v) end
getters.path = function(o, p)
  if p.kind == "circle" then
    return setmetatable({}, { __index = function(_, k) if k == "radius" then return p.radius end end,
      __newindex = function(_, k, v) if k == "radius" then p.radius = v; p.w = v * 2; p.h = v * 2 end end })
  elseif p.kind == "rect" or p.kind == "roundedRect" then
    return setmetatable({}, { __index = function(_, k) if k == "width" then return p.w elseif k == "height" then return p.h elseif k == "radius" then return p.radius end end,
      __newindex = function(_, k, v) if k == "width" then p.w = v elseif k == "height" then p.h = v elseif k == "radius" then p.radius = v end end })
  end
end
getters.anchorChildren = function(o, p) return p.anchorChildren or false end
setters.anchorChildren = function(o, p, v) p.anchorChildren = v and true or false end

---------------------------------------------------------------- desenho
local function drawRect(o, p, a, b, c, d, e, f, al)
  nDrawRect(a, b, c, d, e, f, al, -o.anchorX * p.w, -o.anchorY * p.h, p.w, p.h, p.radius or 0,
    p.fillPaint or 0, o.strokeWidth or 0, p.strokePaint or 0, o.blendMode or "normal")
end
local function drawCircle(o, p, a, b, c, d, e, f, al)
  local r = p.radius
  nDrawCircle(a, b, c, d, e, f, al, (0.5 - o.anchorX) * 2 * r, (0.5 - o.anchorY) * 2 * r, r,
    p.fillPaint or 0, o.strokeWidth or 0, p.strokePaint or 0, o.blendMode or "normal")
end
local function drawPoly(o, p, a, b, c, d, e, f, al)
  nDrawPath(a, b, c, d, e, f, al, p.path, (0.5 - o.anchorX) * p.w, (0.5 - o.anchorY) * p.h,
    p.fillPaint or 0, o.strokeWidth or 0, p.strokePaint or 0, true, o.blendMode or "normal")
end
local function drawLine(o, p, a, b, c, d, e, f, al)
  nDrawPath(a, b, c, d, e, f, al, p.path, 0, 0, 0, o.strokeWidth or 1, p.strokePaint or 0, false, o.blendMode or "normal")
end
local function drawImage(o, p, a, b, c, d, e, f, al)
  local fr = p.frameRect
  if fr then
    nDrawImage(a, b, c, d, e, f, al, p.img, fr.x, fr.y, fr.w, fr.h, -o.anchorX * p.w, -o.anchorY * p.h, p.w, p.h,
      p.fillPaint or 0, o.blendMode or "normal")
  else
    nDrawImage(a, b, c, d, e, f, al, p.img, 0, 0, -1, -1, -o.anchorX * p.w, -o.anchorY * p.h, p.w, p.h,
      p.fillPaint or 0, o.blendMode or "normal")
  end
end
local function drawText(o, p, a, b, c, d, e, f, al)
  nDrawText(a, b, c, d, e, f, al, p.textId, -o.anchorX * p.w, -o.anchorY * p.h, p.fillPaint or 0, o.blendMode or "normal")
end
S.draw = { rect = drawRect, circle = drawCircle, poly = drawPoly, line = drawLine, image = drawImage, text = drawText }

---------------------------------------------------------------- construtores
display = {}
S.display = display

local Group = setmetatable({}, { __index = Obj })
S.Group = Group

function Group.insert(g, a, b, c)
  local index, child, reset
  if type(a) == "number" then index, child, reset = a, b, c else child, reset = a, b end
  if not S.isDisplayObject(child) then error("group:insert(): objeto inválido", 2) end
  insertChild(g, child, index)
  if reset then child.x, child.y, child.rotation, child.xScale, child.yScale = 0, 0, 0, 1, 1 end
end
function Group.remove(g, a)
  local c = rawget(g, "_p").children
  local child = a
  if type(a) == "number" then child = c[a] end
  if S.isDisplayObject(child) then Obj.removeSelf(child) end
  return child
end

local function newGroupObj(kind, parent)
  local o, p = newObject(kind, Group, parent, 0, 0)
  p.children = {}
  o.anchorX, o.anchorY = 0, 0
  return o, p
end
S.newGroupObj = newGroupObj

function display.newGroup(parent)
  local o = newGroupObj("group", parent)
  return o
end

function display.newContainer(...)
  local parent, w, h = parentArg(...)
  local o, p = newGroupObj("container", parent)
  p.clip, p.w, p.h = true, w or 0, h or 0
  o.anchorX, o.anchorY = 0.5, 0.5
  return o
end

-- snapshot: os filhos de snapshot.group são desenhados uma vez numa textura (canvas offscreen) e só
-- voltam a ser desenhados em snapshot:invalidate(), como no Solar2D. invalidate("canvas") desenha os
-- objetos de snapshot.canvas por cima da textura atual (canvasMode "append" os move para group,
-- "discard" os remove).
function display.newSnapshot(...)
  local parent, w, h = parentArg(...)
  local o, p = newGroupObj("snapshot", parent)
  p.w, p.h = w or 0, h or 0
  p.snap, p.dirty, p.canvasDirty, p.hit = true, true, false, "rect"
  p.tex = N.targetNew()
  p.fillPaint, p.fill = colorFill(1, 1, 1, 1)
  o.anchorX, o.anchorY = 0.5, 0.5
  rawset(o, "group", display.newGroup(o))
  rawset(o, "canvas", display.newGroup(o))
  rawset(o, "canvasMode", "append")
  rawset(o, "invalidate", function(self, kind)
    if kind == "canvas" then p.canvasDirty = true else p.dirty = true end
  end)
  p.onRemove = function() N.targetFree(p.tex) end
  return o
end

local function shapeDefaults(o, p)
  local d = defaults.fillColor
  p.fillPaint, p.fill = colorFill(d[1], d[2], d[3], d[4])
  local s = defaults.strokeColor
  p.strokePaint, p.stroke = colorFill(s[1], s[2], s[3], s[4])
  o.strokeWidth = 0
end

function display.newRect(...)
  local parent, x, y, w, h = parentArg(...)
  local o, p = newObject("rect", Obj, parent, w or 0, h or 0)
  o.x, o.y = x or 0, y or 0
  p.draw, p.hit = drawRect, "rect"
  shapeDefaults(o, p)
  return o
end

function display.newRoundedRect(...)
  local parent, x, y, w, h, r = parentArg(...)
  local o, p = newObject("roundedRect", Obj, parent, w or 0, h or 0)
  o.x, o.y = x or 0, y or 0
  p.radius = r or 0
  p.draw, p.hit = drawRect, "rect"
  shapeDefaults(o, p)
  return o
end

function display.newCircle(...)
  local parent, x, y, r = parentArg(...)
  r = r or 0
  local o, p = newObject("circle", Obj, parent, r * 2, r * 2)
  o.x, o.y = x or 0, y or 0
  p.radius = r
  p.draw, p.hit = drawCircle, "circle"
  shapeDefaults(o, p)
  return o
end

function display.newPolygon(...)
  local parent, x, y, verts = parentArg(...)
  if type(verts) ~= "table" or #verts < 6 then error("display.newPolygon: são necessários pelo menos 3 vértices", 2) end
  local minX, minY, maxX, maxY = math.huge, math.huge, -math.huge, -math.huge
  for i = 1, #verts - 1, 2 do
    local vx, vy = verts[i], verts[i + 1]
    if vx < minX then minX = vx end; if vx > maxX then maxX = vx end
    if vy < minY then minY = vy end; if vy > maxY then maxY = vy end
  end
  local cx, cy = (minX + maxX) / 2, (minY + maxY) / 2
  local o, p = newObject("polygon", Obj, parent, maxX - minX, maxY - minY)
  o.x, o.y = x or 0, y or 0
  p.path = N.pathNew()
  for i = 1, #verts - 1, 2 do N.pathPoint(p.path, verts[i] - cx, verts[i + 1] - cy) end
  p.verts = verts
  p.draw, p.hit = drawPoly, "rect"
  p.onRemove = function() N.pathFree(p.path) end
  shapeDefaults(o, p)
  return o
end

local Line = setmetatable({}, { __index = Obj })
function Line.append(o, ...)
  local p = rawget(o, "_p")
  local n = select("#", ...)
  for i = 1, n - 1, 2 do
    local x, y = select(i, ...)
    x, y = x - p.x1, y - p.y1
    N.pathPoint(p.path, x, y)
    if x < p.minX then p.minX = x end; if x > p.maxX then p.maxX = x end
    if y < p.minY then p.minY = y end; if y > p.maxY then p.maxY = y end
  end
  p.w, p.h = p.maxX - p.minX, p.maxY - p.minY
end
function Line.setColor(o, ...) Obj.setStrokeColor(o, ...) end

function display.newLine(...)
  local parent = parentArg(...)
  local args = { select(parent and 2 or 1, ...) }
  if #args < 4 then error("display.newLine: são necessários pelo menos 2 pontos", 2) end
  local o, p = newObject("line", Line, parent, 0, 0)
  p.x1, p.y1 = args[1], args[2]
  o.x, o.y = args[1], args[2]
  p.path = N.pathNew()
  N.pathPoint(p.path, 0, 0)
  p.minX, p.minY, p.maxX, p.maxY = 0, 0, 0, 0
  Line.append(o, unpack(args, 3))
  p.draw = drawLine
  local s = defaults.lineColor
  p.strokePaint, p.stroke = colorFill(s[1], s[2], s[3], s[4])
  o.strokeWidth = 1
  o.anchorX, o.anchorY = 0, 0
  p.onRemove = function() N.pathFree(p.path) end
  return o
end

---------------------------------------------------------------- imagens
local imageCache = {}
local function normPath(f)
  f = tostring(f):gsub("\\", "/"):gsub("^%./", ""):gsub("^/", "")
  return f
end
S.normPath = normPath
function S.imageId(filename)
  if type(filename) ~= "string" then return nil end
  local f = normPath(filename)
  local id = imageCache[f]
  if id == nil then
    id = N.imageId(f)
    imageCache[f] = id
  end
  if id < 0 then return nil end
  return id
end
function S.clearImageCache() imageCache = {} end

local function isSheet(v) return type(v) == "table" and rawget(v, "_isSheet") end
S.isSheet = isSheet

local function imageObject(parent, img, w, h, frameRect)
  local o, p = newObject("image", Obj, parent, w, h)
  p.img, p.frameRect = img, frameRect
  p.draw, p.hit = drawImage, "rect"
  local d = { 1, 1, 1, 1 }
  p.fillPaint, p.fill = colorFill(1, 1, 1, 1)
  local s = defaults.strokeColor
  p.strokePaint, p.stroke = colorFill(s[1], s[2], s[3], s[4])
  o.strokeWidth = 0
  return o, p
end

local function isBaseDir(v) return type(v) == "userdata" or (type(v) == "table" and rawget(v, "_baseDir")) end
S.isBaseDir = isBaseDir

function display.newImage(...)
  local parent, a, b, c, d = parentArg(...)
  if isSheet(a) then
    local fr = a.frames[b or 1]
    if not fr then N.log("warn", "display.newImage: frame " .. tostring(b) .. " inexistente na image sheet"); return nil end
    local o = imageObject(parent, a.img, fr.w, fr.h, fr)
    o.x, o.y = c or 0, d or 0
    return o
  end
  local x, y = b, c
  if isBaseDir(b) then x, y = c, d end
  local id = S.imageId(a)
  if not id then N.log("warn", "WARNING: Failed to find image '" .. tostring(a) .. "'"); return nil end
  local o = imageObject(parent, id, N.imageW(id), N.imageH(id))
  o.x, o.y = x or 0, y or 0
  return o
end

function display.newImageRect(...)
  local parent, a, b, c, d = parentArg(...)
  if isSheet(a) then
    local fr = a.frames[b or 1]
    if not fr then N.log("warn", "display.newImageRect: frame " .. tostring(b) .. " inexistente"); return nil end
    return (imageObject(parent, a.img, c or fr.w, d or fr.h, fr))
  end
  local w, h = b, c
  if isBaseDir(b) then w, h = c, d end
  local id = S.imageId(a)
  if not id then N.log("warn", "WARNING: Failed to find image '" .. tostring(a) .. "'"); return nil end
  return (imageObject(parent, id, w or N.imageW(id), h or N.imageH(id)))
end

---------------------------------------------------------------- texto
native = native or {}
native.systemFont = "__systemFont"
native.systemFontBold = "__systemFontBold"

local Text = setmetatable({}, { __index = Obj })
function Text.setEmbossColor() end

function S.updateText(o, p)
  local w = N.textSet(p.textId, tostring(p.text or ""), tostring(p.font or native.systemFont), p.size or 14, p.wrapW or 0, p.align or "left")
  p.w = (p.wrapW and p.wrapW > 0) and p.wrapW or w
  p.h = (p.boxH and p.boxH > 0) and p.boxH or N.textHeight(p.textId)
end
-- número em .text formatado como no Solar2D (Lua 5.1): 8 / 2 mostra "4", não "4.0"
local mtype, floor = math.type, math.floor
local function textOf(v)
  if v == nil then return "" end
  if mtype(v) == "float" and v == floor(v) and v > -1e15 and v < 1e15 then return string.format("%d", v) end
  if mtype(v) == "float" then return string.format("%.14g", v) end
  return tostring(v)
end
S.textOf = textOf
getters.text = function(o, p) if p.kind == "text" then return p.text end end
setters.text = function(o, p, v) if p.kind ~= "text" then return false end p.text = textOf(v); S.updateText(o, p) end
getters.size = function(o, p) if p.kind == "text" then return p.size end end
setters.size = function(o, p, v) if p.kind ~= "text" then return false end p.size = v; S.updateText(o, p) end
getters.font = function(o, p) if p.kind == "text" then return p.font end end
setters.font = function(o, p, v) if p.kind ~= "text" then return false end p.font = v; S.updateText(o, p) end
getters.align = function(o, p) if p.kind == "text" then return p.align end end
setters.align = function(o, p, v) if p.kind ~= "text" then return false end p.align = v; S.updateText(o, p) end

function display.newText(...)
  local parent, a, x, y, w, h, font, size = parentArg(...)
  local opts
  if type(a) == "table" then
    opts = a
    parent = opts.parent or parent
  else
    if type(w) ~= "number" then
      opts = { text = a, x = x, y = y, font = w, fontSize = h }
    else
      opts = { text = a, x = x, y = y, width = w, height = h, font = font, fontSize = size }
    end
  end
  local o, p = newObject("text", Text, parent, 0, 0)
  o.x, o.y = opts.x or 0, opts.y or 0
  p.textId = N.textNew()
  p.text = textOf(opts.text)
  p.font = opts.font or native.systemFont
  p.size = opts.fontSize or 14
  p.wrapW = opts.width
  p.boxH = opts.height
  p.align = opts.align or "left"
  p.draw, p.hit = drawText, "rect"
  local d = defaults.textColor
  p.fillPaint, p.fill = colorFill(d[1], d[2], d[3], d[4])
  p.onRemove = function() N.textFree(p.textId) end
  S.updateText(o, p)
  return o
end
display.newEmbossedText = display.newText

---------------------------------------------------------------- stage / escala de conteúdo
S.stage = setmetatable({
  x = 0, y = 0, rotation = 0, xScale = 1, yScale = 1, alpha = 1, isVisible = true, anchorX = 0, anchorY = 0,
  isHitTestable = false,
  _p = { id = 0, kind = "stage", cls = Group, children = {}, ext = {}, w = 0, h = 0 },
}, MT)

local focusById, globalFocus = {}, nil
function Group.setFocus(g, obj, id)
  if g ~= S.stage then return Obj.setFocus and Obj.setFocus(g, obj, id) end
  if id ~= nil then focusById[id] = obj else globalFocus = obj end
end
function S.clearFocus(o)
  if globalFocus == o then globalFocus = nil end
  for k, v in pairs(focusById) do if v == o then focusById[k] = nil end end
end
function S.resetFocus() focusById, globalFocus = {}, nil end

function display.getCurrentStage() return S.stage end
function display.remove(o) if o and o.removeSelf then o:removeSelf() end end
function display.setStatusBar() end
function display.getDefault(k) local v = defaults[k]; if type(v) == "table" then return unpack(v) end return v end
function display.setDefault(k, ...)
  if k == "background" or k == "fillColor" or k == "strokeColor" or k == "lineColor" or k == "textColor" then
    local r, g, b, a = toColor(...)
    defaults[k] = { r, g, b, a }
    if k == "background" then N.setBackground(r, g, b, a) end
  else
    defaults[k] = (...)
    if k == "magTextureFilter" then N.setSmoothing((...) ~= "nearest") end
  end
end
function display.captureScreen() S.warnOnce("capture", "display.capture*/save não são suportados no preview web."); return nil end
display.capture, display.captureBounds, display.save = display.captureScreen, display.captureScreen, display.captureScreen
function display.colorSample(x, y, listener) S.warnOnce("colorSample", "display.colorSample não é suportado no preview web.") end
function display.loadRemoteImage() S.warnOnce("remoteImage", "display.loadRemoteImage não é suportado no preview web.") end
display.statusBarHeight = 0
display.topStatusBarContentHeight = 0
display.DefaultStatusBar, display.HiddenStatusBar, display.TranslucentStatusBar, display.DarkStatusBar = 0, 1, 2, 3
display.imageSuffix = nil

S.scale = { sx = 1, sy = 1, ox = 0, oy = 0 }
function S.computeScaling(sw, sh, left, top, right, bottom)
  local app = S.config or {}
  local content = app.content or {}
  local cw, ch = content.width, content.height
  local mode = content.scale or "letterbox"
  local landscape = sw > sh
  if cw and ch and landscape and cw < ch then cw, ch = ch, cw end  -- conteúdo é sempre definido em retrato
  if not cw or not ch or mode == "adaptive" or mode == "none" then cw, ch = sw, sh; mode = "none" end
  local sx, sy
  if mode == "zoomEven" then local s = max(sw / cw, sh / ch); sx, sy = s, s
  elseif mode == "zoomStretch" then sx, sy = sw / cw, sh / ch
  elseif mode == "none" then sx, sy = 1, 1
  else local s = min(sw / cw, sh / ch); sx, sy = s, s end
  local function align(a, total, used)
    if a == "left" or a == "top" then return 0 elseif a == "right" or a == "bottom" then return total - used end
    return (total - used) / 2
  end
  local ox = align(content.xAlign or "center", sw, cw * sx)
  local oy = align(content.yAlign or "center", sh, ch * sy)
  S.scale = { sx = sx, sy = sy, ox = ox, oy = oy }
  display.contentWidth, display.contentHeight = cw, ch
  display.viewableContentWidth, display.viewableContentHeight = min(cw, sw / sx), min(ch, sh / sy)
  display.actualContentWidth, display.actualContentHeight = sw / sx, sh / sy
  display.contentCenterX, display.contentCenterY = cw / 2, ch / 2
  display.screenOriginX, display.screenOriginY = -ox / sx, -oy / sy
  left, top, right, bottom = left or 0, top or 0, right or 0, bottom or 0
  display.safeScreenOriginX, display.safeScreenOriginY = (left - ox) / sx, (top - oy) / sy
  display.safeActualContentWidth = max(0, sw - left - right) / sx
  display.safeActualContentHeight = max(0, sh - top - bottom) / sy
  display.contentScaleX, display.contentScaleY = 1 / sx, 1 / sy
  display.pixelWidth, display.pixelHeight = sw, sh
  display.fps = (app.content and app.content.fps) or 30
end

function S.screenToContent(x, y)
  local s = S.scale
  return (x - s.ox) / s.sx, (y - s.oy) / s.sy
end

---------------------------------------------------------------- render
local function renderNode(o, pa, pb, pc, pd, pe, pf, palpha)
  -- invisível + isHitTestable: não desenha, mas guarda a transformação para receber toques (como no Solar2D)
  local oculto = not o.isVisible
  if oculto and (not o.isHitTestable or rawget(o, "_p").children) then return end
  local al = palpha * o.alpha
  local p = rawget(o, "_p")
  local r = o.rotation
  local sx, sy = o.xScale, o.yScale
  local la, lb, lc, ld
  if r ~= 0 then
    local rr = r * DEG
    local cs, sn = cos(rr), sin(rr)
    la, lb, lc, ld = cs * sx, sn * sx, -sn * sy, cs * sy
  else
    la, lb, lc, ld = sx, 0, 0, sy
  end
  local x, y = o.x, o.y
  local a = pa * la + pc * lb
  local b = pb * la + pd * lb
  local c = pa * lc + pc * ld
  local d = pb * lc + pd * ld
  local e = pa * x + pc * y + pe
  local f = pb * x + pd * y + pf
  p.ma, p.mb, p.mc, p.md, p.me, p.mf, p.al = a, b, c, d, e, f, al
  p.rf = S.frameNo
  local ch = p.children
  if p.snap then
    if p.dirty or p.canvasDirty then S.renderSnapshot(o, p) end
    if al > 0 and not oculto then
      nDrawImage(a, b, c, d, e, f, al, p.tex, 0, 0, -1, -1, -o.anchorX * p.w, -o.anchorY * p.h, p.w, p.h,
        p.fillPaint or 0, o.blendMode or "normal")
    end
  elseif ch then
    if p.clip then nClipPush(a, b, c, d, e, f, -o.anchorX * p.w, -o.anchorY * p.h, p.w, p.h) end
    for i = 1, #ch do renderNode(ch[i], a, b, c, d, e, f, al) end
    if p.clip then nClipPop() end
  elseif al > 0 and p.draw and not oculto then
    p.draw(o, p, a, b, c, d, e, f, al)
  end
end

-- desenha o conteúdo do snapshot na sua textura; os filhos ficam fora do teste de toque (rf = -1)
function S.renderSnapshot(o, p)
  local full = p.dirty
  local cc = rawget(o, "clearColor")
  local cr, cg, cb, ca = 0, 0, 0, 0
  if type(cc) == "table" then cr, cg, cb, ca = cc[1] or cc.r or 0, cc[2] or cc.g or 0, cc[3] or cc.b or 0, cc[4] or cc.a or 1 end
  local s = S.scale
  if not N.targetBegin(p.tex, p.w, p.h, max(s.sx, s.sy), full, cr, cg, cb, ca) then p.dirty, p.canvasDirty = false, false; return end
  local frame = S.frameNo
  S.frameNo = -1
  local hw, hh = p.w / 2, p.h / 2
  local g, cv = rawget(o, "group"), rawget(o, "canvas")
  if full and g then renderNode(g, 1, 0, 0, 1, hw, hh, 1) end
  if cv then renderNode(cv, 1, 0, 0, 1, hw, hh, 1) end
  S.frameNo = frame
  local incompleta = N.targetEnd()
  p.dirty, p.canvasDirty = false, false
  -- imagem ainda decodificando: desenha de novo no próximo quadro
  if incompleta then p.dirty = true end
  -- objetos do canvas já estão na textura
  if cv and g then
    local kids = rawget(cv, "_p").children
    local mode = rawget(o, "canvasMode")
    while #kids > 0 do
      local k = kids[1]
      if mode == "discard" then k:removeSelf() else g:insert(k) end
    end
  end
end

function S.render()
  local s = S.scale
  N.beginFrame()
  renderNode(S.stage, s.sx, 0, 0, s.sy, s.ox, s.oy, 1)
  if S.afterRender then S.afterRender(s) end
  N.endFrame()
end

---------------------------------------------------------------- hit test / toque
local function hitObject(o, p, X, Y)
  if p.rf ~= S.frameNo or not p.hit then return false end
  if p.al <= 0 and not o.isHitTestable then return false end
  local a, b, c, d = p.ma, p.mb, p.mc, p.md
  local det = a * d - b * c
  if det == 0 then return false end
  local dx, dy = X - p.me, Y - p.mf
  local lx = (d * dx - c * dy) / det
  local ly = (-b * dx + a * dy) / det
  if p.hit == "circle" then
    local r = p.radius
    local cx, cy = (0.5 - o.anchorX) * 2 * r, (0.5 - o.anchorY) * 2 * r
    return (lx - cx) ^ 2 + (ly - cy) ^ 2 <= r * r
  end
  local x0, y0 = -o.anchorX * p.w, -o.anchorY * p.h
  return lx >= x0 and lx <= x0 + p.w and ly >= y0 and ly <= y0 + p.h
end

-- coordenadas X,Y em pixels de tela; retorna lista ordenada (topo primeiro, com ancestrais)
local function collectHits(g, X, Y, out, seen)
  if not g.isVisible then return end
  local gp = rawget(g, "_p")
  if gp.clip and gp.rf == S.frameNo then
    local a, b, c, d = gp.ma, gp.mb, gp.mc, gp.md
    local det = a * d - b * c
    if det ~= 0 then
      local dx, dy = X - gp.me, Y - gp.mf
      local lx, ly = (d * dx - c * dy) / det, (-b * dx + a * dy) / det
      local x0, y0 = -g.anchorX * gp.w, -g.anchorY * gp.h
      if lx < x0 or lx > x0 + gp.w or ly < y0 or ly > y0 + gp.h then return end
    end
  end
  local ch = gp.children
  for i = #ch, 1, -1 do
    local o = ch[i]
    local p = rawget(o, "_p")
    if p.children and not p.snap then
      collectHits(o, X, Y, out, seen)
    elseif (o.isVisible or o.isHitTestable) and hitObject(o, p, X, Y) then
      local cur = o
      while cur do
        if not seen[cur] then seen[cur] = true; out[#out + 1] = cur end
        cur = rawget(cur, "_p").parent
      end
    end
  end
end
function S.hitList(X, Y)
  local out = {}
  collectHits(S.stage, X, Y, out, {})
  return out
end

local function propagate(list, event)
  for i = 1, #list do
    local o = list[i]
    if rawget(o, "_p") and not rawget(o, "_p").removed and S.hasListener(o, event.name) then
      event.target = o
      if Events.dispatchEvent(o, event) then return true end
    end
  end
  event.target = nil
  return Runtime:dispatchEvent(event)
end
S.propagate = propagate

local touches = {}
local lastTap = { time = -1e9, x = 0, y = 0, count = 0 }
function S.touch(phase, X, Y, id, time)
  local x, y = S.screenToContent(X, Y)
  if phase == "began" then touches[id] = { xStart = x, yStart = y, t = time, moved = false } end
  local st = touches[id]
  if not st then return end
  if abs(x - st.xStart) > 10 or abs(y - st.yStart) > 10 then st.moved = true end
  local event = { name = "touch", phase = phase, x = x, y = y, xStart = st.xStart, yStart = st.yStart, id = id, time = time, pressure = 1 }
  local focus = focusById[id] or globalFocus
  if focus and rawget(focus, "_p") and not rawget(focus, "_p").removed then
    event.target = focus
    Events.dispatchEvent(focus, event)
  else
    propagate(S.hitList(X, Y), event)
  end
  if phase == "ended" or phase == "cancelled" then
    touches[id] = nil
    if phase == "ended" and not st.moved and time - st.t < 600 then
      if time - lastTap.time < 350 and abs(x - lastTap.x) < 20 and abs(y - lastTap.y) < 20 then
        lastTap.count = lastTap.count + 1
      else
        lastTap.count = 1
      end
      lastTap.time, lastTap.x, lastTap.y = time, x, y
      propagate(S.hitList(X, Y), { name = "tap", numTaps = lastTap.count, x = x, y = y, time = time })
    end
  end
end

function S.mouse(X, Y, primary, secondary, middle, scrollX, scrollY)
  local x, y = S.screenToContent(X, Y)
  Runtime:dispatchEvent({ name = "mouse", x = x, y = y, isPrimaryButtonDown = primary, isSecondaryButtonDown = secondary,
    isMiddleButtonDown = middle, scrollX = scrollX or 0, scrollY = scrollY or 0, type = (scrollX ~= 0 or scrollY ~= 0) and "scroll" or "move" })
end

function S.key(phase, keyName, nativeKeyCode, shift, ctrl, alt, cmd)
  return Runtime:dispatchEvent({ name = "key", phase = phase, keyName = keyName, nativeKeyCode = nativeKeyCode,
    isShiftDown = shift, isCtrlDown = ctrl, isAltDown = alt, isCommandDown = cmd, device = nil, descriptor = "Keyboard: " .. keyName })
end
