/**
 * Lua half of the LÖVE 11.5 emulation. Objects are Lua tables with a
 * metatable per type and an integer handle (__id) into the JS registry.
 * `J` is the table of JS bridge functions (bridge.ts). Everything here runs
 * as chunk "=gide:love" (hidden from the debugger's call stack).
 */
export const LOVE_API = String.raw`
local J = __love_js
__love_js = nil
local unpack = table.unpack
local floor, min, max, sqrt, sin, cos, abs = math.floor, math.min, math.max, math.sqrt, math.sin, math.cos, math.abs

love = {}
love._version = '11.5'
love._version_major, love._version_minor, love._version_revision = 11, 5, 0
love._version_codename = 'Mysterious Mysteries'
love._os = J.sys_os()
function love.getVersion() return 11, 5, 0, 'Mysterious Mysteries' end
function love.isVersionCompatible(v) return tostring(v):match('^11') ~= nil end
function love.hasDeprecationOutput() return false end
function love.setDeprecationOutput() end
love.arg = { parseGameArguments = function(a) return a or {} end }
arg = {}

---------------------------------------------------------------- object system
local types = {}
local Object = {}
local function class(name, parent)
  local c = {}
  c.__index = c
  c.__name = name
  c.__supers = { [name] = true, Object = true }
  if parent then
    for k in pairs(parent.__supers) do c.__supers[k] = true end
    setmetatable(c, { __index = parent })
  end
  c.type = function() return name end
  c.typeOf = function(_, t) return c.__supers[t] == true end
  c.release = function(self) if self.__id then J.release(self.__id) self.__id = nil end return true end
  c.__tostring = function(self) return name .. ': ' .. tostring(self.__id) end
  types[name] = c
  return c
end
local function wrap(c, id, extra)
  if not id then return nil end
  local o = extra or {}
  o.__id = id
  return setmetatable(o, c)
end
local function idof(o) return o and o.__id or 0 end
local function isobj(v, t) return type(v) == 'table' and getmetatable(v) and getmetatable(v).__supers and getmetatable(v).__supers[t] end
love._types = types

local Drawable = class('Drawable')
local Texture = class('Texture', Drawable)
local Data = class('Data')
function Data:getString() return self.s or '' end
function Data:getSize() return #(self.s or '') end
function Data:clone() return setmetatable({ s = self.s }, getmetatable(self)) end
function Data:getPointer() return nil end

-------------------------------------------------------------------- love.math
local lm = {}
love.math = lm

local Transform = class('Transform')
local function newT(a, b, c, d, e, f)
  return setmetatable({ __transform = true, a = a or 1, b = b or 0, c = c or 0, d = d or 1, e = e or 0, f = f or 0 }, Transform)
end
-- matrix [a c e; b d f; 0 0 1]
local function tmul(t, a, b, c, d, e, f)
  local A = t.a * a + t.c * b
  local B = t.b * a + t.d * b
  local C = t.a * c + t.c * d
  local D = t.b * c + t.d * d
  local E = t.a * e + t.c * f + t.e
  local F = t.b * e + t.d * f + t.f
  t.a, t.b, t.c, t.d, t.e, t.f = A, B, C, D, E, F
  return t
end
local function setTransformation(t, x, y, r, sx, sy, ox, oy, kx, ky)
  x, y, r = x or 0, y or 0, r or 0
  sx = sx or 1 sy = sy or sx
  ox, oy, kx, ky = ox or 0, oy or 0, kx or 0, ky or 0
  local c, s = cos(r), sin(r)
  -- T(x,y) R(r) S(sx,sy) K(kx,ky) T(-ox,-oy)
  local a = c * sx - s * sy * ky
  local b = s * sx + c * sy * ky
  local cc = c * sx * kx - s * sy
  local d = s * sx * kx + c * sy
  t.a, t.b, t.c, t.d = a, b, cc, d
  t.e = x - ox * a - oy * cc
  t.f = y - ox * b - oy * d
  return t
end
function lm.newTransform(x, y, r, sx, sy, ox, oy, kx, ky)
  local t = newT()
  if x then setTransformation(t, x, y, r, sx, sy, ox, oy, kx, ky) end
  return t
end
function Transform:clone() return newT(self.a, self.b, self.c, self.d, self.e, self.f) end
function Transform:reset() self.a, self.b, self.c, self.d, self.e, self.f = 1, 0, 0, 1, 0, 0 return self end
function Transform:translate(x, y) return tmul(self, 1, 0, 0, 1, x, y) end
function Transform:rotate(r) local c, s = cos(r), sin(r) return tmul(self, c, s, -s, c, 0, 0) end
function Transform:scale(sx, sy) return tmul(self, sx, 0, 0, sy or sx, 0, 0) end
function Transform:shear(kx, ky) return tmul(self, 1, ky or 0, kx or 0, 1, 0, 0) end
function Transform:apply(o) return tmul(self, o.a, o.b, o.c, o.d, o.e, o.f) end
function Transform:setTransformation(...) return setTransformation(self, ...) end
function Transform:transformPoint(x, y) return self.a * x + self.c * y + self.e, self.b * x + self.d * y + self.f end
function Transform:inverseTransformPoint(x, y)
  local det = self.a * self.d - self.b * self.c
  x, y = x - self.e, y - self.f
  return (self.d * x - self.c * y) / det, (-self.b * x + self.a * y) / det
end
function Transform:inverse()
  local det = self.a * self.d - self.b * self.c
  local a, b, c, d = self.d / det, -self.b / det, -self.c / det, self.a / det
  return newT(a, b, c, d, -(a * self.e + c * self.f), -(b * self.e + d * self.f))
end
function Transform:isAffine2DTransform() return true end
function Transform:getMatrix()
  return self.a, self.c, 0, self.e, self.b, self.d, 0, self.f, 0, 0, 1, 0, 0, 0, 0, 1
end
function Transform:setMatrix(...)
  local m = { ... }
  if type(m[1]) == 'string' then table.remove(m, 1) end
  if type(m[1]) == 'table' then
    local t = m[1]
    if type(t[1]) == 'table' then m = { t[1][1], t[1][2], t[1][3], t[1][4], t[2][1], t[2][2], t[2][3], t[2][4] } else m = t end
  end
  self.a, self.c, self.e, self.b, self.d, self.f = m[1], m[2], m[4], m[5], m[6], m[8]
  return self
end
Transform.__mul = function(x, y) return x:clone():apply(y) end
Transform.__tostring = function(t) return 'Transform' end

-- RandomGenerator (xorshift128+ in JS keeps exact sequences per seed)
local RandomGenerator = class('RandomGenerator')
local function rnd(id, a, b)
  local r = J.rng_random(id)
  if a == nil then return r end
  if b == nil then return floor(r * a) + 1 end
  return floor(r * (b - a + 1)) + a
end
function RandomGenerator:random(a, b) return rnd(self.__id, a, b) end
function RandomGenerator:randomNormal(sd, mean) return J.rng_normal(self.__id, sd or 1, mean or 0) end
function RandomGenerator:setSeed(lo, hi) J.rng_setseed(self.__id, lo, hi) end
function RandomGenerator:getSeed() return J.rng_getseed(self.__id) end
function RandomGenerator:getState() return J.rng_getstate(self.__id) end
function RandomGenerator:setState(s) J.rng_setstate(self.__id, s) end
function lm.newRandomGenerator(lo, hi) local id = J.rng_new() if lo then J.rng_setseed(id, lo, hi) end return wrap(RandomGenerator, id) end
local globalRng = J.rng_new()
J.rng_setseed(globalRng, os.time())
function lm.random(a, b) return rnd(globalRng, a, b) end
function lm.randomNormal(sd, mean) return J.rng_normal(globalRng, sd or 1, mean or 0) end
function lm.setRandomSeed(lo, hi) J.rng_setseed(globalRng, lo, hi) end
function lm.getRandomSeed() return J.rng_getseed(globalRng) end
function lm.getRandomState() return J.rng_getstate(globalRng) end
function lm.setRandomState(s) J.rng_setstate(globalRng, s) end
function lm.noise(x, y, z, w) return J.noise(x, y, z, w) end
function lm.gammaToLinear(r, g, b, a)
  if type(r) == 'table' then r, g, b, a = r[1], r[2], r[3], r[4] end
  local function f(c) if c <= 0.04045 then return c / 12.92 end return ((c + 0.055) / 1.055) ^ 2.4 end
  return f(r), g and f(g), b and f(b), a
end
function lm.linearToGamma(r, g, b, a)
  if type(r) == 'table' then r, g, b, a = r[1], r[2], r[3], r[4] end
  local function f(c) if c <= 0.0031308 then return c * 12.92 end return 1.055 * c ^ (1 / 2.4) - 0.055 end
  return f(r), g and f(g), b and f(b), a
end
function lm.colorFromBytes(r, g, b, a)
  if type(r) == 'table' then r, g, b, a = r[1], r[2], r[3], r[4] end
  return r / 255, g / 255, b / 255, a and a / 255
end
function lm.colorToBytes(r, g, b, a)
  if type(r) == 'table' then r, g, b, a = r[1], r[2], r[3], r[4] end
  local function f(c) return floor(min(max(c, 0), 1) * 255 + 0.5) end
  return f(r), f(g), f(b), a and f(a)
end
local function flatten(...)
  local p = { ... }
  if type(p[1]) == 'table' then p = p[1] end
  return p
end
function lm.isConvex(...)
  local p = flatten(...)
  local n = #p / 2
  if n < 3 then return false end
  local sign = 0
  for i = 0, n - 1 do
    local j, k = (i + 1) % n, (i + 2) % n
    local cross = (p[j * 2 + 1] - p[i * 2 + 1]) * (p[k * 2 + 2] - p[j * 2 + 2]) - (p[j * 2 + 2] - p[i * 2 + 2]) * (p[k * 2 + 1] - p[j * 2 + 1])
    if cross ~= 0 then
      local s = cross > 0 and 1 or -1
      if sign == 0 then sign = s elseif s ~= sign then return false end
    end
  end
  return true
end
function lm.triangulate(...)
  local p = flatten(...)
  local tris = J.triangulate(p)
  return tris
end
-- Bezier curves (de Casteljau)
local BezierCurve = class('BezierCurve')
function lm.newBezierCurve(...)
  local p = flatten(...)
  local pts = {}
  for i = 1, #p, 2 do pts[#pts + 1] = { p[i], p[i + 1] } end
  return setmetatable({ pts = pts }, BezierCurve)
end
local function casteljau(pts, t)
  local tmp = {}
  for i, q in ipairs(pts) do tmp[i] = { q[1], q[2] } end
  for k = #tmp - 1, 1, -1 do
    for i = 1, k do tmp[i][1] = tmp[i][1] + (tmp[i + 1][1] - tmp[i][1]) * t tmp[i][2] = tmp[i][2] + (tmp[i + 1][2] - tmp[i][2]) * t end
  end
  return tmp[1][1], tmp[1][2]
end
function BezierCurve:evaluate(t) return casteljau(self.pts, t) end
function BezierCurve:getControlPointCount() return #self.pts end
function BezierCurve:getControlPoint(i) local q = self.pts[i] return q[1], q[2] end
function BezierCurve:setControlPoint(i, x, y) self.pts[i] = { x, y } end
function BezierCurve:insertControlPoint(x, y, i) i = i or -1 if i < 0 then i = #self.pts + 2 + i end table.insert(self.pts, i, { x, y }) end
function BezierCurve:removeControlPoint(i) table.remove(self.pts, i) end
function BezierCurve:getDegree() return #self.pts - 1 end
function BezierCurve:translate(dx, dy) for _, q in ipairs(self.pts) do q[1] = q[1] + dx q[2] = q[2] + dy end end
function BezierCurve:scale(s, ox, oy) ox, oy = ox or 0, oy or 0 for _, q in ipairs(self.pts) do q[1] = ox + (q[1] - ox) * s q[2] = oy + (q[2] - oy) * s end end
function BezierCurve:rotate(a, ox, oy) ox, oy = ox or 0, oy or 0 local c, s = cos(a), sin(a) for _, q in ipairs(self.pts) do local x, y = q[1] - ox, q[2] - oy q[1] = ox + c * x - s * y q[2] = oy + s * x + c * y end end
function BezierCurve:getDerivative()
  local n = #self.pts - 1
  local d = {}
  for i = 1, n do d[#d + 1] = n * (self.pts[i + 1][1] - self.pts[i][1]) d[#d + 1] = n * (self.pts[i + 1][2] - self.pts[i][2]) end
  return lm.newBezierCurve(d)
end
function BezierCurve:render(depth)
  local segs = 2 ^ (depth or 5)
  local out = {}
  for i = 0, segs do local x, y = casteljau(self.pts, i / segs) out[#out + 1] = x out[#out + 1] = y end
  return out
end
function BezierCurve:renderSegment(a, b, depth)
  local segs = 2 ^ (depth or 5)
  local out = {}
  for i = 0, segs do local x, y = casteljau(self.pts, a + (b - a) * i / segs) out[#out + 1] = x out[#out + 1] = y end
  return out
end
function BezierCurve:getSegment(a, b)
  local pts = self:renderSegment(a, b, 3)
  return lm.newBezierCurve(pts)
end

------------------------------------------------------------------- love.data
local ld = {}
love.data = ld
local ByteData = class('ByteData', Data)
function ByteData:getString() return self.s end
function ByteData:getSize() return #self.s end
function ByteData:clone() return setmetatable({ s = self.s }, ByteData) end
function ld.newByteData(s) if type(s) == 'number' then s = string.rep('\0', s) end return setmetatable({ s = s }, ByteData) end
local function datastr(v) if type(v) == 'table' and v.getString then return v:getString() end return v end
local b64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
local function b64enc(s)
  return ((s:gsub('.', function(x)
    local r, b = '', x:byte()
    for i = 8, 1, -1 do r = r .. (b % 2 ^ i - b % 2 ^ (i - 1) > 0 and '1' or '0') end
    return r
  end) .. '0000'):gsub('%d%d%d?%d?%d?%d?', function(x)
    if #x < 6 then return '' end
    local c = 0
    for i = 1, 6 do c = c + (x:sub(i, i) == '1' and 2 ^ (6 - i) or 0) end
    return b64:sub(c + 1, c + 1)
  end) .. ({ '', '==', '=' })[#s % 3 + 1])
end
local function b64dec(s)
  s = s:gsub('[^' .. b64 .. '=]', '')
  return (s:gsub('.', function(x)
    if x == '=' then return '' end
    local r, f = '', (b64:find(x, 1, true) - 1)
    for i = 6, 1, -1 do r = r .. (f % 2 ^ i - f % 2 ^ (i - 1) > 0 and '1' or '0') end
    return r
  end):gsub('%d%d%d?%d?%d?%d?%d?%d?', function(x)
    if #x ~= 8 then return '' end
    local c = 0
    for i = 1, 8 do c = c + (x:sub(i, i) == '1' and 2 ^ (8 - i) or 0) end
    return string.char(c)
  end))
end
function ld.encode(container, format, src)
  src = datastr(src)
  local r
  if format == 'base64' then r = b64enc(src)
  elseif format == 'hex' then r = src:gsub('.', function(c) return string.format('%02x', c:byte()) end)
  else error('formato de codificação inválido: ' .. tostring(format), 2) end
  if container == 'data' then return ld.newByteData(r) end
  return r
end
function ld.decode(container, format, src)
  src = datastr(src)
  local r
  if format == 'base64' then r = b64dec(src)
  elseif format == 'hex' then r = src:gsub('%x%x', function(h) return string.char(tonumber(h, 16)) end)
  else error('formato de decodificação inválido: ' .. tostring(format), 2) end
  if container == 'data' then return ld.newByteData(r) end
  return r
end
function ld.pack(container, fmt, ...) local s = string.pack(fmt, ...) if container == 'data' then return ld.newByteData(s) end return s end
function ld.unpack(fmt, data, pos) return string.unpack(fmt, datastr(data), pos) end
function ld.getPackedSize(fmt) return string.packsize(fmt) end
function ld.hash(fn, data)
  local h = J.hash(fn, datastr(data))
  if not h then error('hash não suportado no preview web: ' .. tostring(fn) .. ' (use sha1 ou sha256)', 2) end
  return (h:gsub('%x%x', function(x) return string.char(tonumber(x, 16)) end))
end
function ld.compress() error('love.data.compress não é suportado no preview web', 2) end
function ld.decompress() error('love.data.decompress não é suportado no preview web', 2) end
function ld.newDataView(data, offset, size) return ld.newByteData(datastr(data):sub(offset + 1, offset + size)) end

--------------------------------------------------------------- love.timer
local lt = {}
love.timer = lt
function lt.step() return J.t_step() end
function lt.getDelta() return J.t_delta() end
function lt.getFPS() return J.t_fps() end
function lt.getAverageDelta() return J.t_avg() end
function lt.getTime() return J.t_time() end
function lt.sleep() end

--------------------------------------------------------------- love.event
local le = {}
love.event = le
local queue = {}
function le.pump()
  local ev = J.ev_pump()
  if ev then for i = 1, #ev do queue[#queue + 1] = ev[i] end end
end
function le.poll()
  return function()
    local e = table.remove(queue, 1)
    if e then return unpack(e, 1, 7) end
  end
end
function le.push(name, ...) queue[#queue + 1] = { name, ... } end
function le.quit(status) if status == 'restart' then J.ev_restart() return end queue[#queue + 1] = { 'quit', status } end
function le.clear() queue = {} end
function le.wait() le.pump() local e = table.remove(queue, 1) if e then return unpack(e, 1, 7) end end

love.handlers = setmetatable({
  keypressed = function(b, s, r) if love.keypressed then return love.keypressed(b, s, r) end end,
  keyreleased = function(b, s) if love.keyreleased then return love.keyreleased(b, s) end end,
  textinput = function(t) if love.textinput then return love.textinput(t) end end,
  textedited = function(t, s, l) if love.textedited then return love.textedited(t, s, l) end end,
  mousemoved = function(x, y, dx, dy, t) if love.mousemoved then return love.mousemoved(x, y, dx, dy, t) end end,
  mousepressed = function(x, y, b, t, c) if love.mousepressed then return love.mousepressed(x, y, b, t, c) end end,
  mousereleased = function(x, y, b, t, c) if love.mousereleased then return love.mousereleased(x, y, b, t, c) end end,
  wheelmoved = function(x, y) if love.wheelmoved then return love.wheelmoved(x, y) end end,
  touchpressed = function(id, x, y, dx, dy, p) if love.touchpressed then return love.touchpressed(id, x, y, dx, dy, p) end end,
  touchreleased = function(id, x, y, dx, dy, p) if love.touchreleased then return love.touchreleased(id, x, y, dx, dy, p) end end,
  touchmoved = function(id, x, y, dx, dy, p) if love.touchmoved then return love.touchmoved(id, x, y, dx, dy, p) end end,
  joystickpressed = function(j, b) if love.joystickpressed then return love.joystickpressed(love.joystick._get(j), b) end end,
  joystickreleased = function(j, b) if love.joystickreleased then return love.joystickreleased(love.joystick._get(j), b) end end,
  joystickaxis = function(j, a, v) if love.joystickaxis then return love.joystickaxis(love.joystick._get(j), a, v) end end,
  joystickhat = function(j, h, v) if love.joystickhat then return love.joystickhat(love.joystick._get(j), h, v) end end,
  gamepadpressed = function(j, b) if love.gamepadpressed then return love.gamepadpressed(love.joystick._get(j), b) end end,
  gamepadreleased = function(j, b) if love.gamepadreleased then return love.gamepadreleased(love.joystick._get(j), b) end end,
  gamepadaxis = function(j, a, v) if love.gamepadaxis then return love.gamepadaxis(love.joystick._get(j), a, v) end end,
  joystickadded = function(j) if love.joystickadded then return love.joystickadded(love.joystick._get(j)) end end,
  joystickremoved = function(j) if love.joystickremoved then return love.joystickremoved(love.joystick._get(j)) end end,
  focus = function(f) if love.focus then return love.focus(f) end end,
  mousefocus = function(f) if love.mousefocus then return love.mousefocus(f) end end,
  visible = function(v) if love.visible then return love.visible(v) end end,
  resize = function(w, h) if love.resize then return love.resize(w, h) end end,
  filedropped = function(f) if love.filedropped then return love.filedropped(f) end end,
  directorydropped = function(d) if love.directorydropped then return love.directorydropped(d) end end,
  lowmemory = function() if love.lowmemory then return love.lowmemory() end end,
  threaderror = function(t, e) if love.threaderror then return love.threaderror(t, e) else error('Erro na thread: ' .. tostring(e), 0) end end,
  displayrotated = function(i, o) if love.displayrotated then return love.displayrotated(i, o) end end,
}, { __index = function(_, name) return function(...) local f = love[name] if type(f) == 'function' then return f(...) end end end })

--------------------------------------------------------------- love.graphics
local lg = {}
love.graphics = lg
local Image = class('Image', Texture)
local Canvas = class('Canvas', Texture)
local Quad = class('Quad')
local Font = class('Font')
local SpriteBatch = class('SpriteBatch', Drawable)
local Text = class('Text', Drawable)
local Mesh = class('Mesh', Drawable)
local ParticleSystem = class('ParticleSystem', Drawable)
local Shader = class('Shader')
local ImageData = class('ImageData', Data)

local currentFont
local currentCanvas
local currentShader
local function texsize(self) return J.tex_dims(self.__id) end

for _, C in ipairs({ Texture }) do
  function C:getWidth() local w = texsize(self) return w end
  function C:getHeight() local _, h = texsize(self) return h end
  function C:getDimensions() return texsize(self) end
  function C:getPixelWidth() return (texsize(self)) end
  function C:getPixelHeight() local _, h = texsize(self) return h end
  function C:getPixelDimensions() return texsize(self) end
  function C:getDPIScale() return 1 end
  function C:setFilter(mn, mg, an) J.tex_setfilter(self.__id, mn, mg or mn, an or 1) end
  function C:getFilter() return J.tex_getfilter(self.__id) end
  function C:setWrap(h, v) J.tex_setwrap(self.__id, h, v or h) end
  function C:getWrap() return J.tex_getwrap(self.__id) end
  function C:setMipmapFilter() end
  function C:getMipmapFilter() return nil end
  function C:getMipmapCount() return 1 end
  function C:getTextureType() return '2d' end
  function C:getFormat() return 'rgba8' end
  function C:isReadable() return true end
  function C:getLayerCount() return 1 end
  function C:getDepth() return 1 end
end
Image.__kind = 'image'
function Image:replacePixels(data) J.img_replace(self.__id, data.__id) end
function Image:isCompressed() return false end
function Image:isFormatLinear() return false end
Canvas.__kind = 'canvas'
function Canvas:renderTo(fn, ...)
  local prev = { lg.getCanvas() }
  lg.setCanvas(self)
  local ok, err = pcall(fn, ...)
  lg.setCanvas(unpack(prev))
  if not ok then error(err, 2) end
end
function Canvas:newImageData(slice, mip, x, y, w, h) return wrap(ImageData, J.canvas_imagedata(self.__id, x or 0, y or 0, w or 0, h or 0)) end
function Canvas:getMSAA() return 0 end
function Canvas:generateMipmaps() end

local function filterArgs(a) if type(a) == 'table' then return a end return {} end
function lg.newImage(src, settings)
  if type(src) == 'table' and isobj(src, 'ImageData') then return wrap(Image, J.img_fromdata(src.__id)) end
  if type(src) == 'table' and src.getFilename then src = src:getFilename() end
  local id, err = J.img_new(src)
  if not id then error(err or ('Não foi possível abrir a imagem ' .. tostring(src)), 2) end
  return wrap(Image, id)
end
lg.newArrayImage = function() error('newArrayImage não é suportado no preview web', 2) end
lg.newVolumeImage = lg.newArrayImage
lg.newCubeImage = lg.newArrayImage
function lg.newCanvas(w, h, settings)
  local sw, sh = J.g_dims()
  local id = J.canvas_new(w or sw, h or sh)
  return wrap(Canvas, id)
end
function lg.newQuad(x, y, w, h, sw, sh, sh2)
  if type(sw) == 'table' then sw, sh = sw:getDimensions() end
  return wrap(Quad, J.quad_new(x, y, w, h, sw or 1, sh or 1), { __quad = true })
end
function Quad:setViewport(x, y, w, h, sw, sh) J.quad_set(self.__id, x, y, w, h, sw, sh) end
function Quad:getViewport() return J.quad_get(self.__id) end
function Quad:getTextureDimensions() local _, _, _, _, sw, sh = J.quad_get(self.__id) return sw, sh end
function Quad:setLayer() end
function Quad:getLayer() return 1 end

-- colors
local function color4(r, g, b, a)
  if type(r) == 'table' then r, g, b, a = r[1], r[2], r[3], r[4] end
  return r or 1, g or 1, b or 1, a or 1
end
function lg.setColor(r, g, b, a) J.g_setcolor(color4(r, g, b, a)) end
function lg.getColor() return J.g_getcolor() end
function lg.setBackgroundColor(r, g, b, a) J.g_setbg(color4(r, g, b, a)) end
function lg.getBackgroundColor() return J.g_getbg() end
function lg.setColorMask(r, g, b, a) end
function lg.getColorMask() return true, true, true, true end
function lg.clear(...)
  local n = select('#', ...)
  if n == 0 then J.g_clear(0, 0, 0, 0, false) return end
  local r, g, b, a = ...
  if type(r) == 'table' then r, g, b, a = r[1], r[2], r[3], r[4] end
  if type(r) == 'boolean' then J.g_clear(0, 0, 0, 0, false) return end
  J.g_clear(r, g, b, a or 1, true)
end
function lg.discard() end
function lg.present() J.g_present() end
function lg.isActive() return true end
function lg.isGammaCorrect() return false end
function lg.isCreated() return true end
function lg.getWidth() return (J.g_dims()) end
function lg.getHeight() local _, h = J.g_dims() return h end
function lg.getDimensions() return J.g_dims() end
function lg.getPixelWidth() return (J.g_dims()) end
function lg.getPixelHeight() local _, h = J.g_dims() return h end
function lg.getPixelDimensions() return J.g_dims() end
function lg.getDPIScale() return 1 end
function lg.getRendererInfo() return 'WebGL/Canvas2D', '1.0', 'GameIDE', 'Preview web' end
function lg.getSystemLimits() return { pointsize = 64, texturesize = 8192, multicanvas = 1, canvasmsaa = 0, anisotropy = 1, texturelayers = 1, volumetexturesize = 1, cubetexturesize = 8192 } end
function lg.getSupported() return { clampzero = false, lighten = true, multicanvasformats = false, glsl3 = false, instancing = false, fullnpot = true, pixelshaderhighp = true, shaderderivatives = false } end
function lg.getTextureTypes() return { ['2d'] = true, array = false, cube = false, volume = false } end
function lg.getCanvasFormats() return { normal = true, rgba8 = true } end
function lg.getImageFormats() return { rgba8 = true } end
function lg.getStats(t) local s = J.g_stats() if t then for k, v in pairs(s) do t[k] = v end return t end return s end
function lg.captureScreenshot(cb)
  if type(cb) == 'function' then
    local id = J.g_screenshot()
    cb(wrap(ImageData, id))
  elseif type(cb) == 'string' then
    J.g_screenshotfile(cb)
  end
end
function lg.setDefaultFilter(mn, mg, an) J.g_setdefaultfilter(mn, mg or mn, an or 1) end
function lg.getDefaultFilter() return J.g_getdefaultfilter() end
function lg.setDefaultMipmapFilter() end
function lg.setLineWidth(w) J.g_setlinewidth(w) end
function lg.getLineWidth() return J.g_getlinewidth() end
function lg.setLineStyle(s) J.g_setlinestyle(s) end
function lg.getLineStyle() return J.g_getlinestyle() end
function lg.setLineJoin(j) J.g_setlinejoin(j) end
function lg.getLineJoin() return J.g_getlinejoin() end
function lg.setPointSize(s) J.g_setpointsize(s) end
function lg.getPointSize() return J.g_getpointsize() end
function lg.setBlendMode(m, am) J.g_setblend(m, am or 'alphamultiply') end
function lg.getBlendMode() return J.g_getblend() end
function lg.setWireframe() end
function lg.isWireframe() return false end
function lg.setMeshCullMode() end
function lg.getMeshCullMode() return 'none' end
function lg.setFrontFaceWinding() end
function lg.getFrontFaceWinding() return 'ccw' end
function lg.setDepthMode() end
function lg.getDepthMode() return 'always', false end
function lg.flushBatch() end
function lg.setScissor(x, y, w, h) if x then J.g_setscissor(x, y, w, h) else J.g_setscissor() end end
function lg.intersectScissor(x, y, w, h) J.g_intersectscissor(x, y, w, h) end
function lg.getScissor() return J.g_getscissor() end

-- transforms
function lg.origin() J.g_origin() end
function lg.reset()
  J.g_reset()
  currentFont, currentCanvas, currentShader = nil, nil, nil
end
function lg.translate(x, y) J.g_mul(1, 0, 0, 1, x, y) end
function lg.rotate(r) local c, s = cos(r), sin(r) J.g_mul(c, s, -s, c, 0, 0) end
function lg.scale(sx, sy) J.g_mul(sx, 0, 0, sy or sx, 0, 0) end
function lg.shear(kx, ky) J.g_mul(1, ky or 0, kx or 0, 1, 0, 0) end
function lg.applyTransform(t) J.g_mul(t.a, t.b, t.c, t.d, t.e, t.f) end
function lg.replaceTransform(t) J.g_origin() J.g_mul(t.a, t.b, t.c, t.d, t.e, t.f) end
function lg.transformPoint(x, y) return J.g_transformpoint(x, y) end
function lg.inverseTransformPoint(x, y) return J.g_inversetransformpoint(x, y) end
function lg.push(kind) J.g_push(kind or 'transform') end
function lg.pop() J.g_pop() end
function lg.getStackDepth() return J.g_stackdepth() end

-- primitives
local function flat(...) local p = { ... } if type(p[1]) == 'table' then p = p[1] end return p end
function lg.rectangle(mode, x, y, w, h, rx, ry, seg) J.g_rect(mode, x, y, w, h, rx or 0, ry or rx or 0, seg or 0) end
function lg.circle(mode, x, y, r, seg) J.g_ellipse(mode, x, y, r, r) end
function lg.ellipse(mode, x, y, rx, ry, seg) J.g_ellipse(mode, x, y, rx, ry or rx) end
function lg.arc(mode, arctype, x, y, r, a1, a2, seg)
  if type(arctype) == 'number' then arctype, x, y, r, a1, a2, seg = 'pie', arctype, x, y, r, a1, a2 end
  J.g_arc(mode, arctype, x, y, r, a1, a2)
end
function lg.polygon(mode, ...) J.g_poly(mode, flat(...)) end
function lg.line(...) J.g_line(flat(...)) end
function lg.points(...)
  local p = { ... }
  if type(p[1]) == 'table' then
    p = p[1]
    if type(p[1]) == 'table' then
      for _, q in ipairs(p) do
        if q[3] then local r, g, b, a = lg.getColor() lg.setColor(q[3], q[4], q[5], q[6]) J.g_points({ q[1], q[2] }) lg.setColor(r, g, b, a)
        else J.g_points({ q[1], q[2] }) end
      end
      return
    end
  end
  J.g_points(p)
end
function lg.stencil(fn, action, value, keep)
  J.g_stencilbegin(action or 'replace', value or 1, keep and true or false)
  local ok, err = pcall(fn)
  J.g_stencilend()
  if not ok then error(err, 2) end
end
function lg.setStencilTest(cmp, value) if cmp then J.g_setstenciltest(cmp, value or 0) else J.g_setstenciltest() end end
function lg.getStencilTest() return J.g_getstenciltest() end

-- drawing objects
local function drawArgs(id, q, x, y, r, sx, sy, ox, oy, kx, ky)
  if type(x) == 'table' and x.__transform then
    J.g_drawm(id, q, x.a, x.b, x.c, x.d, x.e, x.f)
  else
    sx = sx or 1
    J.g_draw(id, q, x or 0, y or 0, r or 0, sx, sy or sx, ox or 0, oy or 0, kx or 0, ky or 0)
  end
end
function lg.draw(d, a, ...)
  if type(d) ~= 'table' or not d.__id then error("bad argument #1 to 'draw' (Drawable expected)", 2) end
  if d.__draw then return d:__draw(a, ...) end
  if type(a) == 'table' and a.__quad then drawArgs(d.__id, a.__id, ...)
  else drawArgs(d.__id, 0, a, ...) end
end
function lg.drawLayer(tex, layer, ...) lg.draw(tex, ...) end
function lg.drawInstanced(mesh, n, ...) for i = 1, n do lg.draw(mesh, ...) end end

-- canvas / shader state
function lg.setCanvas(c, ...)
  if type(c) == 'table' and not c.__id then c = c[1] end
  currentCanvas = c
  J.g_setcanvas(c and c.__id or 0)
end
function lg.getCanvas() return currentCanvas end
function lg.newShader(a, b)
  local code = a
  if type(a) == 'string' and not a:find('[\n;{]') and J.fs_exists(a) then code = J.fs_read(a) end
  if b then
    local codeb = b
    if type(b) == 'string' and not b:find('[\n;{]') and J.fs_exists(b) then codeb = J.fs_read(b) end
    if a:find('effect') then code = a else code = codeb end
  end
  local id, err = J.shader_new(code)
  if not id then error(err, 2) end
  return wrap(Shader, id)
end
function lg.validateShader(gles, code) local ok, err = J.shader_validate(code) return ok, err end
function lg.setShader(s) currentShader = s J.g_setshader(s and s.__id or 0) end
function lg.getShader() return currentShader end
function Shader:send(name, ...)
  local vals = { ... }
  for i, v in ipairs(vals) do
    if type(v) == 'table' and v.__id then vals[i] = { __tex = v.__id }
    elseif type(v) == 'table' and v.__transform then vals[i] = { v.a, v.b, 0, v.c, v.d, 0, v.e, v.f, 1 } end
  end
  J.shader_send(self.__id, name, vals)
end
function Shader:sendColor(name, ...)
  local vals = { ... }
  J.shader_send(self.__id, name, vals)
end
function Shader:hasUniform(name) return J.shader_has(self.__id, name) end
function Shader:getWarnings() return J.shader_warnings(self.__id) end

-- fonts and text
local function makeFont(id) return wrap(Font, id) end
function lg.newFont(a, b, c)
  if type(a) == 'number' or a == nil then return makeFont(J.font_new(nil, a or 12)) end
  if type(a) == 'table' and a.getFilename then a = a:getFilename() end
  local id, err = J.font_new(a, b or 12)
  if not id then error(err, 2) end
  return makeFont(id)
end
function lg.newImageFont(src, glyphs, spacing)
  if type(src) == 'table' and isobj(src, 'ImageData') then src = src.__id end
  local id, err = J.font_newimage(src, glyphs, spacing or 0)
  if not id then error(err, 2) end
  return makeFont(id)
end
lg.setNewFont = function(...) local f = lg.newFont(...) lg.setFont(f) return f end
function lg.setFont(f) currentFont = f J.g_setfont(f.__id) end
function lg.getFont()
  if not currentFont then currentFont = makeFont(J.g_getfont()) end
  return currentFont
end
function Font:getWidth(s) return J.font_width(self.__id, tostring(s)) end
function Font:getHeight() return J.font_height(self.__id) end
function Font:getLineHeight() return J.font_getlineheight(self.__id) end
function Font:setLineHeight(h) J.font_setlineheight(self.__id, h) end
function Font:getAscent() return J.font_ascent(self.__id) end
function Font:getDescent() return J.font_descent(self.__id) end
function Font:getBaseline() return J.font_ascent(self.__id) end
function Font:getDPIScale() return 1 end
function Font:setFilter(mn, mg, an) J.font_setfilter(self.__id, mn, mg or mn) end
function Font:getFilter() return J.font_getfilter(self.__id) end
function Font:hasGlyphs(...) return true end
function Font:setFallbacks() end
function Font:getKerning() return 0 end
local function textstr(t)
  if type(t) == 'table' then
    local parts = {}
    for i = 1, #t do if type(t[i]) ~= 'table' then parts[#parts + 1] = tostring(t[i]) end end
    return table.concat(parts)
  end
  return tostring(t)
end
local function coloredspans(t)
  if type(t) ~= 'table' then return { tostring(t) } end
  local spans = {}
  local col = nil
  for i = 1, #t do
    local v = t[i]
    if type(v) == 'table' then col = { v[1] or 1, v[2] or 1, v[3] or 1, v[4] or 1 }
    else spans[#spans + 1] = col or false spans[#spans + 1] = tostring(v) end
  end
  return spans
end
function Font:getWrap(text, limit)
  local lines = J.font_wrap(self.__id, textstr(text), limit)
  local w = 0
  for _, l in ipairs(lines) do w = max(w, self:getWidth(l)) end
  return w, lines
end
local function fontOf(f) return f and f.__id or lg.getFont().__id end
function lg.print(text, x, y, r, sx, sy, ox, oy, kx, ky)
  local f = lg.getFont()
  if type(x) == 'table' and x.__transform then
    J.g_print(f.__id, coloredspans(text), 0, 0, 0, 1, 1, 0, 0, 0, 0, -1, 'left', x.a, x.b, x.c, x.d, x.e, x.f)
    return
  end
  if type(x) == 'table' and isobj(x, 'Font') then f = x x, y, r, sx, sy, ox, oy, kx, ky = y, r, sx, sy, ox, oy, kx, ky end
  sx = sx or 1
  J.g_print(f.__id, coloredspans(text), x or 0, y or 0, r or 0, sx, sy or sx, ox or 0, oy or 0, kx or 0, ky or 0, -1, 'left')
end
function lg.printf(text, x, y, limit, align, r, sx, sy, ox, oy, kx, ky)
  local f = lg.getFont()
  if type(x) == 'table' and isobj(x, 'Font') then f = x x, y, limit, align, r, sx, sy, ox, oy, kx, ky = y, limit, align, r, sx, sy, ox, oy, kx, ky end
  if type(x) == 'table' and x.__transform then
    J.g_print(f.__id, coloredspans(text), 0, 0, 0, 1, 1, 0, 0, 0, 0, y or 1e9, limit or 'left', x.a, x.b, x.c, x.d, x.e, x.f)
    return
  end
  sx = sx or 1
  J.g_print(f.__id, coloredspans(text), x or 0, y or 0, r or 0, sx, sy or sx, ox or 0, oy or 0, kx or 0, ky or 0, limit or 1e9, align or 'left')
end

-- Text objects (drawn through print)
function lg.newText(font, text)
  local t = setmetatable({ __id = -1, font = font, items = {} }, Text)
  if text then t:set(text) end
  return t
end
function Text:set(text) self.items = { { text = text, x = 0, y = 0 } } end
function Text:setf(text, limit, align) self.items = { { text = text, x = 0, y = 0, limit = limit, align = align } } end
function Text:add(text, x, y, r, sx, sy, ox, oy, kx, ky) self.items[#self.items + 1] = { text = text, x = x or 0, y = y or 0, r = r, sx = sx, sy = sy, ox = ox, oy = oy, kx = kx, ky = ky } return #self.items end
function Text:addf(text, limit, align, x, y, r, sx, sy, ox, oy, kx, ky) self.items[#self.items + 1] = { text = text, limit = limit, align = align, x = x or 0, y = y or 0, r = r, sx = sx, sy = sy, ox = ox, oy = oy, kx = kx, ky = ky } return #self.items end
function Text:clear() self.items = {} end
function Text:setFont(f) self.font = f end
function Text:getFont() return self.font end
function Text:getWidth() local w = 0 for _, it in ipairs(self.items) do w = max(w, it.limit or self.font:getWidth(textstr(it.text))) end return w end
function Text:getHeight() local h = 0 for _, it in ipairs(self.items) do local _, lines = self.font:getWrap(it.text, it.limit or 1e9) h = max(h, it.y + #lines * self.font:getHeight() * self.font:getLineHeight()) end return h end
function Text:getDimensions() return self:getWidth(), self:getHeight() end
function Text:__draw(x, y, r, sx, sy, ox, oy, kx, ky)
  lg.push()
  if type(x) == 'table' and x.__transform then lg.applyTransform(x) else lg.applyTransform(lm.newTransform(x or 0, y or 0, r, sx, sy, ox, oy, kx, ky)) end
  for _, it in ipairs(self.items) do
    if it.limit then lg.printf(it.text, self.font, it.x, it.y, it.limit, it.align, it.r, it.sx, it.sy, it.ox, it.oy, it.kx, it.ky)
    else lg.print(it.text, self.font, it.x, it.y, it.r, it.sx, it.sy, it.ox, it.oy, it.kx, it.ky) end
  end
  lg.pop()
end

-- SpriteBatch
function lg.newSpriteBatch(tex, size, usage) return wrap(SpriteBatch, J.batch_new(tex.__id, size or 1000), { tex = tex }) end
function SpriteBatch:add(a, ...)
  if type(a) == 'table' and a.__quad then
    local x, y, r, sx, sy, ox, oy, kx, ky = ...
    if type(x) == 'table' then return J.batch_addm(self.__id, a.__id, 0, x.a, x.b, x.c, x.d, x.e, x.f) end
    sx = sx or 1
    return J.batch_add(self.__id, a.__id, 0, x or 0, y or 0, r or 0, sx, sy or sx, ox or 0, oy or 0, kx or 0, ky or 0)
  end
  local x, y, r, sx, sy, ox, oy, kx, ky = a, ...
  if type(x) == 'table' then return J.batch_addm(self.__id, 0, 0, x.a, x.b, x.c, x.d, x.e, x.f) end
  sx = sx or 1
  return J.batch_add(self.__id, 0, 0, x or 0, y or 0, r or 0, sx, sy or sx, ox or 0, oy or 0, kx or 0, ky or 0)
end
function SpriteBatch:set(i, a, ...)
  if type(a) == 'table' and a.__quad then
    local x, y, r, sx, sy, ox, oy, kx, ky = ...
    sx = sx or 1
    J.batch_add(self.__id, a.__id, i, x or 0, y or 0, r or 0, sx, sy or sx, ox or 0, oy or 0, kx or 0, ky or 0)
  else
    local x, y, r, sx, sy, ox, oy, kx, ky = a, ...
    sx = sx or 1
    J.batch_add(self.__id, 0, i, x or 0, y or 0, r or 0, sx, sy or sx, ox or 0, oy or 0, kx or 0, ky or 0)
  end
end
SpriteBatch.addLayer = SpriteBatch.add
SpriteBatch.setLayer = SpriteBatch.set
function SpriteBatch:clear() J.batch_clear(self.__id) end
function SpriteBatch:flush() end
function SpriteBatch:setColor(r, g, b, a) if r == nil then J.batch_setcolor(self.__id) else J.batch_setcolor(self.__id, color4(r, g, b, a)) end end
function SpriteBatch:getColor() return J.batch_getcolor(self.__id) end
function SpriteBatch:getCount() return J.batch_count(self.__id) end
function SpriteBatch:getBufferSize() return J.batch_size(self.__id) end
function SpriteBatch:setBufferSize(n) end
function SpriteBatch:setTexture(t) self.tex = t J.batch_settex(self.__id, t.__id) end
function SpriteBatch:getTexture() return self.tex end
function SpriteBatch:setDrawRange(a, b) J.batch_range(self.__id, a or 0, b or 0) end
function SpriteBatch:attachAttribute() end

-- Mesh
function lg.newMesh(a, b, c, d)
  local verts, mode = a, b
  if type(a) == 'table' and type(a[1]) == 'table' and type(a[1][1]) == 'table' then verts, mode = b, c end
  if type(verts) == 'number' then local n = verts verts = {} for i = 1, n do verts[i] = { 0, 0, 0, 0, 1, 1, 1, 1 } end end
  return wrap(Mesh, J.mesh_new(verts, mode or 'fan'))
end
function Mesh:setTexture(t) self.tex = t J.mesh_settex(self.__id, t and t.__id or 0) end
function Mesh:getTexture() return self.tex end
function Mesh:setVertices(v, start) J.mesh_setverts(self.__id, v, start or 1) end
function Mesh:setVertex(i, ...) local v = { ... } if type(v[1]) == 'table' then v = v[1] end J.mesh_setverts(self.__id, { v }, i) end
function Mesh:getVertex(i) return unpack(J.mesh_getvert(self.__id, i)) end
function Mesh:getVertexCount() return J.mesh_count(self.__id) end
function Mesh:setVertexMap(...) local m = { ... } if type(m[1]) == 'table' then m = m[1] end J.mesh_setmap(self.__id, m) end
function Mesh:getVertexMap() return J.mesh_getmap(self.__id) end
function Mesh:setDrawMode(m) J.mesh_setmode(self.__id, m) end
function Mesh:getDrawMode() return J.mesh_getmode(self.__id) end
function Mesh:setDrawRange(a, b) J.mesh_range(self.__id, a or 0, b or 0) end
function Mesh:getDrawRange() return J.mesh_getrange(self.__id) end
function Mesh:setVertexAttribute() end
function Mesh:isAttributeEnabled() return true end
function Mesh:setAttributeEnabled() end
function Mesh:getVertexFormat() return { { 'VertexPosition', 'float', 2 }, { 'VertexTexCoord', 'float', 2 }, { 'VertexColor', 'byte', 4 } } end
function Mesh:attachAttribute() end
function Mesh:flush() end

-- ParticleSystem
function lg.newParticleSystem(tex, size) return wrap(ParticleSystem, J.ps_new(tex.__id, size or 1000), { tex = tex }) end
local psm = {
  'start', 'stop', 'pause', 'reset', 'emit', 'update', 'isActive', 'isPaused', 'isStopped', 'isEmpty', 'isFull', 'getCount',
  'setEmissionRate', 'getEmissionRate', 'setEmitterLifetime', 'getEmitterLifetime', 'setParticleLifetime', 'getParticleLifetime',
  'setPosition', 'getPosition', 'moveTo', 'setDirection', 'getDirection', 'setSpread', 'getSpread', 'setSpeed', 'getSpeed',
  'setLinearAcceleration', 'getLinearAcceleration', 'setRadialAcceleration', 'getRadialAcceleration',
  'setTangentialAcceleration', 'getTangentialAcceleration', 'setLinearDamping', 'getLinearDamping', 'setSizes', 'getSizes',
  'setSizeVariation', 'getSizeVariation', 'setRotation', 'getRotation', 'setSpin', 'getSpin', 'setSpinVariation', 'getSpinVariation',
  'setRelativeRotation', 'hasRelativeRotation', 'setOffset', 'getOffset', 'setBufferSize', 'getBufferSize', 'setInsertMode', 'getInsertMode',
  'setEmissionArea', 'getEmissionArea', 'setAreaSpread', 'getAreaSpread',
}
for _, name in ipairs(psm) do
  ParticleSystem[name] = function(self, ...) return J.ps_call(self.__id, name, ...) end
end
function ParticleSystem:setColors(...)
  local c = { ... }
  local flatc = {}
  if type(c[1]) == 'table' then for _, v in ipairs(c) do for i = 1, 4 do flatc[#flatc + 1] = v[i] or 1 end end
  else for i = 1, #c do flatc[i] = c[i] end end
  J.ps_call(self.__id, 'setColors', flatc)
end
function ParticleSystem:getColors() return unpack(J.ps_call(self.__id, 'getColors')) end
function ParticleSystem:setQuads(...)
  local q = { ... }
  if type(q[1]) == 'table' and not q[1].__quad then q = q[1] end
  local ids = {}
  for i, v in ipairs(q) do ids[i] = v.__id end
  J.ps_call(self.__id, 'setQuads', ids)
end
function ParticleSystem:getQuads() return {} end
function ParticleSystem:setTexture(t) self.tex = t J.ps_call(self.__id, 'setTexture', t.__id) end
function ParticleSystem:getTexture() return self.tex end
function ParticleSystem:clone() local c = wrap(ParticleSystem, J.ps_clone(self.__id), { tex = self.tex }) return c end

-- ImageData
function love.image_newImageData(a, b, c, d)
  if type(a) == 'number' then return wrap(ImageData, J.imgdata_new(a, b, d)) end
  if type(a) == 'table' and a.getFilename then a = a:getFilename() end
  local id, err = J.imgdata_load(a)
  if not id then error(err, 3) end
  return wrap(ImageData, id)
end
function ImageData:getWidth() return (J.imgdata_dims(self.__id)) end
function ImageData:getHeight() local _, h = J.imgdata_dims(self.__id) return h end
function ImageData:getDimensions() return J.imgdata_dims(self.__id) end
function ImageData:getPixel(x, y) return J.imgdata_get(self.__id, x, y) end
function ImageData:setPixel(x, y, r, g, b, a) r, g, b, a = color4(r, g, b, a) J.imgdata_set(self.__id, x, y, r, g, b, a) end
function ImageData:mapPixel(fn, x, y, w, h)
  local W, H = self:getDimensions()
  x, y, w, h = x or 0, y or 0, w or W, h or H
  for py = y, y + h - 1 do
    for px = x, x + w - 1 do
      local r, g, b, a = J.imgdata_get(self.__id, px, py)
      J.imgdata_set(self.__id, px, py, fn(px, py, r, g, b, a))
    end
  end
end
function ImageData:paste(src, dx, dy, sx, sy, sw, sh) J.imgdata_paste(self.__id, src.__id, dx, dy, sx or 0, sy or 0, sw or 0, sh or 0) end
function ImageData:encode(fmt, filename) local s = J.imgdata_encode(self.__id, fmt or 'png', filename) return ld.newByteData(s or '') end
function ImageData:getFormat() return 'rgba8' end
function ImageData:getString() return '' end
function ImageData:getSize() local w, h = self:getDimensions() return w * h * 4 end
function ImageData:clone() return wrap(ImageData, J.imgdata_clone(self.__id)) end

-- Video is not available
function lg.newVideo() error('Vídeo não é suportado no preview web (use o runtime nativo)', 2) end

------------------------------------------------------------------ love.image
love.image = {
  newImageData = love.image_newImageData,
  newCompressedData = function() error('CompressedImageData não é suportado no preview web', 2) end,
  isCompressed = function() return false end,
}
love.image_newImageData = nil

--------------------------------------------------------------- love.window
local lw = {}
love.window = lw
function lw.setMode(w, h, flags) J.win_setmode(w, h, flags or {}) return true end
function lw.updateMode(w, h, flags) local cw, ch = J.g_dims() J.win_setmode(w or cw, h or ch, flags or {}) return true end
function lw.getMode() local w, h = J.g_dims() return w, h, J.win_flags() end
function lw.setTitle(t) J.win_settitle(t) end
function lw.getTitle() return J.win_gettitle() end
function lw.getDimensions() return J.g_dims() end
function lw.getWidth() return (J.g_dims()) end
function lw.getHeight() local _, h = J.g_dims() return h end
function lw.setFullscreen(f) J.win_setfullscreen(f) return true end
function lw.getFullscreen() return J.win_getfullscreen(), 'desktop' end
function lw.getFullscreenModes() local w, h = J.win_desktop() return { { width = w, height = h } } end
function lw.getDesktopDimensions() return J.win_desktop() end
function lw.getDisplayCount() return 1 end
function lw.getDisplayName() return 'Tela' end
function lw.getDisplayOrientation() return J.win_orientation() end
function lw.getDPIScale() return 1 end
function lw.getNativeDPIScale() return 1 end
function lw.toPixels(v, v2) return v, v2 end
function lw.fromPixels(v, v2) return v, v2 end
function lw.getSafeArea() local w, h = J.g_dims() return 0, 0, w, h end
function lw.hasFocus() return J.win_hasfocus() end
function lw.hasMouseFocus() return J.win_hasfocus() end
function lw.isVisible() return true end
function lw.isOpen() return true end
function lw.isMinimized() return false end
function lw.isMaximized() return false end
function lw.minimize() end
function lw.maximize() end
function lw.restore() end
function lw.close() end
function lw.requestAttention() end
function lw.setIcon() return true end
function lw.getIcon() return nil end
function lw.setVSync() end
function lw.getVSync() return 1 end
function lw.setPosition() end
function lw.getPosition() return 0, 0, 1 end
function lw.isDisplaySleepEnabled() return true end
function lw.setDisplaySleepEnabled() end
function lw.showMessageBox(title, msg, buttons) J.win_message(title, msg) return 1 end

--------------------------------------------------------------- love.keyboard
local lk = {}
love.keyboard = lk
function lk.isDown(...) local k = { ... } if type(k[1]) == 'table' then k = k[1] end return J.kb_isdown(k) end
function lk.isScancodeDown(...) local k = { ... } if type(k[1]) == 'table' then k = k[1] end return J.kb_isscancodedown(k) end
function lk.getKeyFromScancode(s) return J.kb_keyfromscancode(s) end
function lk.getScancodeFromKey(k) return J.kb_scancodefromkey(k) end
function lk.setKeyRepeat(e) J.kb_setrepeat(e) end
function lk.hasKeyRepeat() return J.kb_hasrepeat() end
function lk.setTextInput(e) J.kb_settextinput(e) end
function lk.hasTextInput() return J.kb_hastextinput() end
function lk.hasScreenKeyboard() return J.sys_touch() end
function lk.isModifierActive(m) return false end

------------------------------------------------------------------ love.mouse
local lmouse = {}
love.mouse = lmouse
local Cursor = class('Cursor')
function lmouse.getPosition() return J.mouse_pos() end
function lmouse.getX() return (J.mouse_pos()) end
function lmouse.getY() local _, y = J.mouse_pos() return y end
function lmouse.setPosition(x, y) J.mouse_setpos(x, y) end
function lmouse.setX(x) local _, y = J.mouse_pos() J.mouse_setpos(x, y) end
function lmouse.setY(y) local x = J.mouse_pos() J.mouse_setpos(x, y) end
function lmouse.isDown(...) local b = { ... } if type(b[1]) == 'table' then b = b[1] end return J.mouse_isdown(b) end
function lmouse.setVisible(v) J.mouse_setvisible(v) end
function lmouse.isVisible() return J.mouse_isvisible() end
function lmouse.setGrabbed() end
function lmouse.isGrabbed() return false end
function lmouse.setRelativeMode(m) J.mouse_setrelative(m) end
function lmouse.getRelativeMode() return J.mouse_getrelative() end
function lmouse.isCursorSupported() return true end
function lmouse.newCursor(a, hx, hy) return setmetatable({ __id = -1, kind = 'custom' }, Cursor) end
function lmouse.getSystemCursor(name) return setmetatable({ __id = -1, kind = name }, Cursor) end
function lmouse.setCursor(c) J.mouse_setcursor(c and c.kind or 'arrow') end
function lmouse.getCursor() return nil end
function Cursor:getType() return self.kind == 'custom' and 'image' or 'system' end

------------------------------------------------------------------ love.touch
love.touch = {
  getTouches = function() return J.touch_list() end,
  getPosition = function(id) local x, y = J.touch_pos(id) if not x then error('ID de toque inválido', 2) end return x, y end,
  getPressure = function(id) return J.touch_pressure(id) end,
}

--------------------------------------------------------------- love.joystick
local lj = {}
love.joystick = lj
local Joystick = class('Joystick')
local joys = {}
function lj._get(index)
  local j = joys[index]
  if not j then j = setmetatable({ __id = index }, Joystick) joys[index] = j end
  return j
end
function lj.getJoysticks() local out = {} for _, i in ipairs(J.joy_list()) do out[#out + 1] = lj._get(i) end return out end
function lj.getJoystickCount() return #J.joy_list() end
function lj.setGamepadMapping() return false end
function lj.loadGamepadMappings() end
function lj.saveGamepadMappings() return '' end
function lj.getGamepadMappingString() return nil end
function Joystick:isConnected() return J.joy_connected(self.__id) end
function Joystick:getName() return J.joy_name(self.__id) end
function Joystick:getID() return self.__id, self.__id end
function Joystick:getGUID() return 'web-' .. self.__id end
function Joystick:getDeviceInfo() return 0, 0, 0 end
function Joystick:isGamepad() return J.joy_isgamepad(self.__id) end
function Joystick:getAxisCount() return J.joy_axiscount(self.__id) end
function Joystick:getButtonCount() return J.joy_buttoncount(self.__id) end
function Joystick:getHatCount() return 0 end
function Joystick:getAxis(i) return J.joy_axis(self.__id, i) end
function Joystick:getAxes() return unpack(J.joy_axes(self.__id)) end
function Joystick:getHat() return 'c' end
function Joystick:isDown(...) local b = { ... } if type(b[1]) == 'table' then b = b[1] end return J.joy_isdown(self.__id, b) end
function Joystick:isGamepadDown(...) local b = { ... } if type(b[1]) == 'table' then b = b[1] end return J.joy_isgamepaddown(self.__id, b) end
function Joystick:getGamepadAxis(a) return J.joy_gamepadaxis(self.__id, a) end
function Joystick:getGamepadMapping() return nil end
function Joystick:setVibration(l, r, d) return J.joy_vibrate(self.__id, l or 0, r or 0, d or -1) end
function Joystick:getVibration() return 0, 0 end
function Joystick:isVibrationSupported() return true end

------------------------------------------------------------------ love.audio
local la = {}
love.audio = la
local Source = class('Source')
function la.newSource(src, kind)
  if type(src) == 'table' and src.__sounddata then src = src.path end
  if type(src) == 'table' and src.getFilename then src = src:getFilename() end
  if kind == 'queue' then error('Source do tipo queue não é suportada no preview web', 2) end
  local id, err = J.au_new(src, kind or 'static')
  if not id then error(err, 2) end
  return wrap(Source, id)
end
la.newQueueableSource = function() error('newQueueableSource não é suportado no preview web', 2) end
local srcm = { 'play', 'stop', 'pause', 'isPlaying', 'setVolume', 'getVolume', 'setLooping', 'isLooping', 'setPitch', 'getPitch',
  'seek', 'tell', 'getDuration', 'getType', 'setPosition', 'getPosition', 'setVelocity', 'getVelocity', 'setRelative', 'isRelative',
  'setAttenuationDistances', 'getAttenuationDistances', 'setRolloff', 'getRolloff', 'setVolumeLimits', 'getVolumeLimits',
  'getChannelCount', 'setDirection', 'getDirection', 'setCone', 'getCone', 'setAirAbsorption', 'getAirAbsorption', 'setFilter', 'getFilter',
  'setEffect', 'getEffect', 'getActiveEffects', 'getFreeBufferCount', 'queue' }
for _, name in ipairs(srcm) do Source[name] = function(self, ...) return J.au_call(self.__id, name, ...) end end
function Source:clone() return wrap(Source, J.au_clone(self.__id)) end
function la.play(...) local s = { ... } if type(s[1]) == 'table' and not s[1].__id then s = s[1] end for _, v in ipairs(s) do v:play() end return true end
function la.stop(...) local s = { ... } if #s == 0 then J.au_stopall() return end if type(s[1]) == 'table' and not s[1].__id then s = s[1] end for _, v in ipairs(s) do v:stop() end end
function la.pause(...) local s = { ... } if #s == 0 then return J.au_pauseall() end if type(s[1]) == 'table' and not s[1].__id then s = s[1] end for _, v in ipairs(s) do v:pause() end end
function la.setVolume(v) J.au_setmaster(v) end
function la.getVolume() return J.au_getmaster() end
function la.getActiveSourceCount() return J.au_active() end
function la.getSourceCount() return J.au_active() end
function la.setPosition() end
function la.getPosition() return 0, 0, 0 end
function la.setOrientation() end
function la.getOrientation() return 0, 0, -1, 0, 1, 0 end
function la.setVelocity() end
function la.getVelocity() return 0, 0, 0 end
function la.setDopplerScale() end
function la.getDopplerScale() return 1 end
function la.setDistanceModel() end
function la.getDistanceModel() return 'inverseclamped' end
function la.setEffect() return false end
function la.getEffect() return nil end
function la.getActiveEffects() return {} end
function la.isEffectsSupported() return false end
function la.getMaxSceneEffects() return 0 end
function la.getMaxSourceEffects() return 0 end
function la.setMixWithSystem() return true end
function la.getRecordingDevices() return {} end

love.sound = {
  newSoundData = function(src, rate, bits, ch)
    if type(src) == 'number' then return setmetatable({ __sounddata = true, samples = src, rate = rate or 44100, bits = bits or 16, ch = ch or 2, data = {} }, types.SoundData) end
    return setmetatable({ __sounddata = true, path = src, rate = 44100, bits = 16, ch = 2, data = {} }, types.SoundData)
  end,
  newDecoder = function(src) return setmetatable({ path = src }, types.Decoder) end,
}
local SoundData = class('SoundData', Data)
class('Decoder')
function SoundData:getSampleRate() return self.rate end
function SoundData:getBitDepth() return self.bits end
function SoundData:getChannelCount() return self.ch end
function SoundData:getSampleCount() return self.samples or 0 end
function SoundData:getDuration() return (self.samples or 0) / self.rate end
function SoundData:setSample(i, c, v) if v == nil then v = c c = 1 end self.data[i * self.ch + c] = v end
function SoundData:getSample(i, c) return self.data[i * self.ch + (c or 1)] or 0 end

-------------------------------------------------------------- love.filesystem
local lf = {}
love.filesystem = lf
local File = class('File')
local FileData = class('FileData', Data)
function lf.read(container, name, size)
  if container ~= 'string' and container ~= 'data' then name, size = container, name container = 'string' end
  local s = J.fs_read(name)
  if s == nil then return nil, 'Não foi possível abrir ' .. tostring(name) .. ': arquivo não existe' end
  if size then s = s:sub(1, size) end
  if container == 'data' then return lf.newFileData(s, name), #s end
  return s, #s
end
function lf.write(name, data, size) data = datastr(data) if size then data = data:sub(1, size) end return J.fs_write(name, data, false) end
function lf.append(name, data, size) data = datastr(data) if size then data = data:sub(1, size) end return J.fs_write(name, data, true) end
function lf.getInfo(path, a, b)
  local filter, t = nil, nil
  if type(a) == 'string' then filter, t = a, b elseif type(a) == 'table' then t = a end
  local kind, size, mod = J.fs_info(path)
  if not kind or (filter and filter ~= kind) then return nil end
  t = t or {}
  t.type, t.size, t.modtime = kind, size, mod
  return t
end
function lf.exists(p) return J.fs_info(p) ~= nil end
function lf.isFile(p) return J.fs_info(p) == 'file' end
function lf.isDirectory(p) return J.fs_info(p) == 'directory' end
function lf.getDirectoryItems(d, cb) local items = J.fs_list(d or '') if cb then for _, i in ipairs(items) do cb(i) end end return items end
function lf.createDirectory(d) return J.fs_mkdir(d) end
function lf.remove(p) return J.fs_remove(p) end
function lf.lines(name)
  local s = J.fs_read(name)
  if not s then error('Não foi possível abrir ' .. tostring(name), 2) end
  return s:gmatch('([^\n]*)\n?')
end
function lf.load(name)
  local s = J.fs_read(name)
  if not s then return nil, 'Não foi possível abrir ' .. tostring(name) end
  return load(s, '@' .. name)
end
function lf.getSaveDirectory() return '/save/' .. J.fs_identity() end
function lf.getAppdataDirectory() return '/save' end
function lf.getUserDirectory() return '/user' end
function lf.getWorkingDirectory() return '/' end
function lf.getSourceBaseDirectory() return '/' end
function lf.getSource() return '/projeto' end
function lf.getRealDirectory(p) if J.fs_insave(p) then return lf.getSaveDirectory() end return '/projeto' end
function lf.setIdentity(n) J.fs_setidentity(n) end
function lf.getIdentity() return J.fs_identity() end
function lf.isFused() return false end
function lf.mount() return false end
function lf.unmount() return false end
function lf.setSymlinksEnabled() end
function lf.areSymlinksEnabled() return false end
function lf.isSymlink() return false end
function lf.setRequirePath(p) package.path = p end
function lf.getRequirePath() return package.path end
function lf.setCRequirePath() end
function lf.getCRequirePath() return '' end
function lf.getLastModified(p) local _, _, m = J.fs_info(p) return m end
function lf.getSize(p) local _, s = J.fs_info(p) return s end
function lf.newFileData(contents, name)
  if name == nil then local p = contents contents = J.fs_read(p) or '' name = p end
  return setmetatable({ s = datastr(contents), name = name }, FileData)
end
function FileData:getString() return self.s end
function FileData:getSize() return #self.s end
function FileData:getFilename() return self.name end
function FileData:getExtension() return self.name:match('%.([^.]+)$') or '' end
function lf.newFile(name, mode)
  local f = setmetatable({ name = name, mode = 'c', buf = nil, pos = 0 }, File)
  if mode and mode ~= 'c' then local ok, err = f:open(mode) if not ok then return nil, err end end
  return f
end
function File:open(mode)
  self.mode = mode
  if mode == 'r' then self.buf = J.fs_read(self.name) if not self.buf then return false, 'arquivo não existe' end
  elseif mode == 'w' then self.buf = ''
  elseif mode == 'a' then self.buf = J.fs_read(self.name) or '' end
  self.pos = 0
  return true
end
function File:close() if self.mode == 'w' or self.mode == 'a' then J.fs_write(self.name, self.buf, false) end self.mode = 'c' return true end
function File:read(container, n)
  if type(container) == 'number' then n = container container = 'string' end
  n = n or #self.buf
  local s = self.buf:sub(self.pos + 1, self.pos + n)
  self.pos = self.pos + #s
  if container == 'data' then return lf.newFileData(s, self.name), #s end
  return s, #s
end
function File:write(d) self.buf = (self.buf or '') .. datastr(d) return true end
function File:lines() return (self.buf or ''):gmatch('([^\n]*)\n?') end
function File:seek(p) self.pos = p return true end
function File:tell() return self.pos end
function File:getSize() return #(self.buf or J.fs_read(self.name) or '') end
function File:isOpen() return self.mode ~= 'c' end
function File:getMode() return self.mode end
function File:isEOF() return self.pos >= #(self.buf or '') end
function File:getFilename() return self.name end
function File:flush() if self.mode == 'w' or self.mode == 'a' then J.fs_write(self.name, self.buf, false) end return true end
function File:setBuffer() return true end
function File:getBuffer() return 'none', 0 end

------------------------------------------------------------------ love.system
love.system = {
  getOS = function() return J.sys_os() end,
  getProcessorCount = function() return J.sys_cpus() end,
  getPowerInfo = function() return J.sys_power() end,
  getClipboardText = function() return J.sys_getclip() end,
  setClipboardText = function(t) J.sys_setclip(t) end,
  openURL = function(u) return J.sys_openurl(u) end,
  vibrate = function(s) J.sys_vibrate(s or 0.5) end,
  getPreferredLocales = function() return J.sys_locales() end,
  hasBackgroundMusic = function() return false end,
}

------------------------------------------------------------------ love.thread
-- Cooperative emulation: each Thread is a coroutine with its own globals,
-- resumed every frame; Channel:demand()/supply() yield instead of blocking.
local lthread = {}
love.thread = lthread
local Thread = class('Thread')
local Channel = class('Channel')
local channels = {}
local threads = {}
local function newChannel() return setmetatable({ q = {}, pushed = 0, popped = 0 }, Channel) end
function lthread.newChannel() return newChannel() end
function lthread.getChannel(name) local c = channels[name] if not c then c = newChannel() channels[name] = c end return c end
local function copyval(v) return v end
function Channel:push(v) self.q[#self.q + 1] = copyval(v) self.pushed = self.pushed + 1 return self.pushed end
function Channel:pop() if #self.q == 0 then return nil end self.popped = self.popped + 1 return table.remove(self.q, 1) end
function Channel:peek() return self.q[1] end
function Channel:getCount() return #self.q end
function Channel:hasRead(id) return self.popped >= id end
function Channel:clear() self.q = {} end
function Channel:performAtomic(fn, ...) return fn(self, ...) end
local function inThread() local c = coroutine.running() return c and threads[c] end
function Channel:demand(timeout)
  local t0 = love.timer.getTime()
  while #self.q == 0 do
    if not inThread() then return nil end
    if timeout and love.timer.getTime() - t0 >= timeout then return nil end
    coroutine.yield()
  end
  return self:pop()
end
function Channel:supply(v, timeout)
  local id = self:push(v)
  local t0 = love.timer.getTime()
  while not self:hasRead(id) do
    if not inThread() then return true end
    if timeout and love.timer.getTime() - t0 >= timeout then return false end
    coroutine.yield()
  end
  return true
end
function lthread.newThread(code)
  local fn, err
  local env = setmetatable({}, { __index = _G })
  env._G = env
  if type(code) == 'string' and not code:find('\n') and J.fs_exists(code) then fn, err = __gide.loadfile(code, env)
  else
    if type(code) == 'table' and code.getString then code = code:getString() end
    fn, err = load(code, '=thread', 't', env)
  end
  if not fn then error(err, 2) end
  return setmetatable({ fn = fn, running = false }, Thread)
end
function Thread:start(...)
  if self.running then return end
  local args = table.pack(...)
  self.running = true
  self.err = nil
  self.co = coroutine.create(function() return self.fn(table.unpack(args, 1, args.n)) end)
  threads[self.co] = self
end
function Thread:wait()
  local budget = love.timer.getTime() + 5
  while self.running and love.timer.getTime() < budget do lthread._step(self) end
end
function Thread:isRunning() return self.running end
function Thread:getError() return self.err end
function lthread._step(only)
  for c, t in pairs(threads) do
    if (not only or only == t) and t.running then
      local ok, err = coroutine.resume(c)
      if not ok then t.err = tostring(err) t.running = false threads[c] = nil love.event.push('threaderror', t, t.err)
      elseif coroutine.status(c) == 'dead' then t.running = false threads[c] = nil end
    end
  end
end

----------------------------------------------------------------- love.video / font
love.video = { newVideoStream = function() error('Vídeo não é suportado no preview web', 2) end }
love.font = {
  newRasterizer = function() error('Rasterizer não é suportado no preview web; use love.graphics.newFont', 2) end,
  newGlyphData = function() error('GlyphData não é suportado no preview web', 2) end,
  newTrueTypeRasterizer = function() error('Rasterizer não é suportado no preview web; use love.graphics.newFont', 2) end,
  newBMFontRasterizer = function() error('Rasterizer não é suportado no preview web; use love.graphics.newFont', 2) end,
  newImageRasterizer = function() error('Rasterizer não é suportado no preview web; use love.graphics.newImageFont', 2) end,
}

----------------------------------------------------------------- love.physics
-- see physics section (bridge to the JS rigid body engine)
local lp = {}
love.physics = lp
local World = class('World')
local Body = class('Body')
local Fixture = class('Fixture')
local Shape = class('Shape')
local CircleShape = class('CircleShape', Shape)
local PolygonShape = class('PolygonShape', Shape)
local EdgeShape = class('EdgeShape', Shape)
local ChainShape = class('ChainShape', Shape)
local Contact = class('Contact')
local Joint = class('Joint')
for _, n in ipairs({ 'DistanceJoint', 'RevoluteJoint', 'WeldJoint', 'RopeJoint', 'MouseJoint' }) do types[n] = Joint end
local objs = {} -- strong: keeps setUserData values alive while the object exists
local function pobj(c, id)
  if not id or id == 0 then return nil end
  local o = objs[id]
  if not o then o = setmetatable({ __id = id }, c) objs[id] = o end
  return o
end
local shapeClass = { circle = CircleShape, polygon = PolygonShape, edge = EdgeShape, chain = ChainShape }
local function shapeOf(id) if not id or id == 0 then return nil end return pobj(shapeClass[J.ph_shapetype(id)] or Shape, id) end

function lp.setMeter(m) J.ph_setmeter(m) end
function lp.getMeter() return J.ph_getmeter() end
function lp.newWorld(gx, gy, sleep) return pobj(World, J.ph_newworld(gx or 0, gy or 0, sleep ~= false)) end
function lp.newBody(world, x, y, kind) return pobj(Body, J.ph_newbody(world.__id, x or 0, y or 0, kind or 'static')) end
function lp.newFixture(body, shape, density) return pobj(Fixture, J.ph_newfixture(body.__id, shape.__id, density or 1)) end
function lp.newCircleShape(a, b, c) if c then return shapeOf(J.ph_circle(a, b, c)) end return shapeOf(J.ph_circle(0, 0, a)) end
function lp.newRectangleShape(a, b, c, d, e)
  if c then return shapeOf(J.ph_rect(a, b, c, d, e or 0)) end
  return shapeOf(J.ph_rect(0, 0, a, b, 0))
end
function lp.newPolygonShape(...) return shapeOf(J.ph_polygon(flatten(...))) end
function lp.newEdgeShape(x1, y1, x2, y2) return shapeOf(J.ph_edge(x1, y1, x2, y2)) end
function lp.newChainShape(loop, ...) return shapeOf(J.ph_chain(loop and true or false, flatten(...))) end
function lp.getDistance(f1, f2) return J.ph_distance(f1.__id, f2.__id) end
local function joint(kind, ...) return pobj(Joint, J.ph_joint(kind, ...)) end
function lp.newDistanceJoint(b1, b2, x1, y1, x2, y2, cc) return joint('distance', b1.__id, b2.__id, x1, y1, x2, y2, cc or false) end
function lp.newRevoluteJoint(b1, b2, x, y, x2, y2, cc)
  if type(x2) ~= 'number' then cc = x2 x2, y2 = x, y end
  return joint('revolute', b1.__id, b2.__id, x, y, x2, y2, cc or false)
end
function lp.newWeldJoint(b1, b2, x, y, x2, y2, cc)
  if type(x2) ~= 'number' then cc = x2 x2, y2 = x, y end
  return joint('weld', b1.__id, b2.__id, x, y, x2, y2, cc or false)
end
function lp.newRopeJoint(b1, b2, x1, y1, x2, y2, maxlen, cc) return joint('rope', b1.__id, b2.__id, x1, y1, x2, y2, cc or false, maxlen) end
function lp.newMouseJoint(b, x, y) return joint('mouse', b.__id, 0, x, y, x, y, false) end
local function unsupportedJoint(name) return function() error(name .. ' não é suportado pela física do preview web', 2) end end
lp.newPrismaticJoint = unsupportedJoint('PrismaticJoint')
lp.newPulleyJoint = unsupportedJoint('PulleyJoint')
lp.newGearJoint = unsupportedJoint('GearJoint')
lp.newWheelJoint = unsupportedJoint('WheelJoint')
lp.newFrictionJoint = unsupportedJoint('FrictionJoint')
lp.newMotorJoint = unsupportedJoint('MotorJoint')

-- World
local callbacks = setmetatable({}, { __mode = 'k' })
local function dispatchContacts(self, events)
  local cb = callbacks[self]
  if not cb or not events then return end
  for i = 1, #events, 3 do
    local kind, fa, fb = events[i], events[i + 1], events[i + 2]
    local f = cb[kind]
    if f then
      local a, b = pobj(Fixture, fa), pobj(Fixture, fb)
      if a and b then
        local c = setmetatable({ __id = -1, fa = fa, fb = fb, enabled = true }, Contact)
        f(a, b, c)
      end
    end
  end
end
function World:update(dt, vi, pi)
  dispatchContacts(self, J.ph_step(self.__id, dt))
  dispatchContacts(self, J.ph_step2(self.__id))
end
function World:setCallbacks(b, e, pre, post) callbacks[self] = { begin = b, ['end'] = e, pre = pre, post = post } J.ph_setcallbacks(self.__id, pre ~= nil or post ~= nil) end
function World:getCallbacks() local c = callbacks[self] or {} return c.begin, c['end'], c.pre, c.post end
function World:setContactFilter(f) callbacks[self] = callbacks[self] or {} callbacks[self].filter = f end
function World:getContactFilter() return (callbacks[self] or {}).filter end
function World:setGravity(x, y) J.ph_setgravity(self.__id, x, y) end
function World:getGravity() return J.ph_getgravity(self.__id) end
function World:getBodies() local out = {} for _, id in ipairs(J.ph_bodies(self.__id)) do out[#out + 1] = pobj(Body, id) end return out end
function World:getBodyCount() return #J.ph_bodies(self.__id) end
function World:getJoints() local out = {} for _, id in ipairs(J.ph_joints(self.__id)) do out[#out + 1] = pobj(Joint, id) end return out end
function World:getJointCount() return #J.ph_joints(self.__id) end
function World:getContacts() local out = {} local c = J.ph_contacts(self.__id) for i = 1, #c, 2 do out[#out + 1] = setmetatable({ __id = -1, fa = c[i], fb = c[i + 1], enabled = true }, Contact) end return out end
function World:getContactCount() return #J.ph_contacts(self.__id) / 2 end
function World:queryBoundingBox(x1, y1, x2, y2, cb) for _, id in ipairs(J.ph_query(self.__id, x1, y1, x2, y2)) do if cb(pobj(Fixture, id)) == false then break end end end
function World:rayCast(x1, y1, x2, y2, cb)
  local hits = J.ph_raycast(self.__id, x1, y1, x2, y2)
  for i = 1, #hits, 6 do
    local r = cb(pobj(Fixture, hits[i]), hits[i + 1], hits[i + 2], hits[i + 3], hits[i + 4], hits[i + 5])
    if r == 0 then break end
  end
end
function World:setSleepingAllowed(v) J.ph_setsleep(self.__id, v) end
function World:isSleepingAllowed() return J.ph_getsleep(self.__id) end
function World:isLocked() return false end
function World:translateOrigin(x, y) J.ph_translateorigin(self.__id, x, y) end
function World:destroy() J.ph_destroy(self.__id) end
function World:isDestroyed() return J.ph_isdestroyed(self.__id) end

-- Body
local bodym = {
  'getPosition', 'setPosition', 'getX', 'getY', 'setX', 'setY', 'getAngle', 'setAngle', 'getLinearVelocity', 'setLinearVelocity',
  'getAngularVelocity', 'setAngularVelocity', 'applyForce', 'applyLinearImpulse', 'applyTorque', 'applyAngularImpulse',
  'getMass', 'setMass', 'getInertia', 'setInertia', 'getType', 'setType', 'isBullet', 'setBullet', 'isFixedRotation', 'setFixedRotation',
  'getLinearDamping', 'setLinearDamping', 'getAngularDamping', 'setAngularDamping', 'getGravityScale', 'setGravityScale',
  'isAwake', 'setAwake', 'isActive', 'setActive', 'isSleepingAllowed', 'setSleepingAllowed', 'getWorldCenter', 'getLocalCenter',
  'getWorldPoint', 'getLocalPoint', 'getWorldVector', 'getLocalVector', 'getLinearVelocityFromWorldPoint', 'getLinearVelocityFromLocalPoint',
  'resetMassData', 'getMassData', 'setMassData', 'isDestroyed', 'getTransform', 'setTransform', 'isTouching', 'getWorldPoints', 'getKinematicState', 'setKinematicState',
}
for _, name in ipairs(bodym) do Body[name] = function(self, ...) return J.ph_body(self.__id, name, ...) end end
function Body:isTouching(other) return J.ph_body(self.__id, 'isTouching', other.__id) end
function Body:getFixtures() local out = {} for _, id in ipairs(J.ph_body(self.__id, 'getFixtures')) do out[#out + 1] = pobj(Fixture, id) end return out end
Body.getFixtureList = Body.getFixtures
function Body:getJoints() local out = {} for _, id in ipairs(J.ph_body(self.__id, 'getJoints')) do out[#out + 1] = pobj(Joint, id) end return out end
function Body:getContacts() return {} end
function Body:getWorld() return pobj(World, J.ph_body(self.__id, 'getWorld')) end
function Body:destroy() J.ph_body(self.__id, 'destroy') end
function Body:setUserData(v) self.__ud = v end
function Body:getUserData() return self.__ud end

-- Fixture
local fixm = {
  'getDensity', 'setDensity', 'getFriction', 'setFriction', 'getRestitution', 'setRestitution', 'isSensor', 'setSensor',
  'getCategory', 'setCategory', 'getMask', 'setMask', 'getGroupIndex', 'setGroupIndex', 'getFilterData', 'setFilterData',
  'testPoint', 'getBoundingBox', 'isDestroyed', 'getMassData', 'rayCast',
}
for _, name in ipairs(fixm) do Fixture[name] = function(self, ...) return J.ph_fixture(self.__id, name, ...) end end
function Fixture:getBody() return pobj(Body, J.ph_fixture(self.__id, 'getBody')) end
function Fixture:getShape() return shapeOf(J.ph_fixture(self.__id, 'getShape')) end
function Fixture:getType() return J.ph_shapetype(J.ph_fixture(self.__id, 'getShape')) end
function Fixture:destroy() J.ph_fixture(self.__id, 'destroy') end
function Fixture:setUserData(v) self.__ud = v end
function Fixture:getUserData() return self.__ud end

-- Shapes
local shapem = { 'getRadius', 'setRadius', 'getPoint', 'setPoint', 'getPoints', 'getVertexCount', 'getPoint', 'getChildCount',
  'testPoint', 'computeAABB', 'computeMass', 'rayCast', 'getVertex', 'getChildEdge', 'setNextVertex', 'setPreviousVertex', 'validate' }
for _, name in ipairs(shapem) do Shape[name] = function(self, ...) return J.ph_shape(self.__id, name, ...) end end
function Shape:getType() return J.ph_shapetype(self.__id) end
function Shape:getPoints() return unpack(J.ph_shape(self.__id, 'getPoints')) end
function Shape:clone() return shapeOf(J.ph_shape(self.__id, 'clone')) end

-- Contact
function Contact:getFixtures() return pobj(Fixture, self.fa), pobj(Fixture, self.fb) end
function Contact:isTouching() return true end
function Contact:setEnabled(e) self.enabled = e J.ph_contactenable(self.fa, self.fb, e) end
function Contact:isEnabled() return self.enabled end
function Contact:getNormal() return J.ph_contactinfo(self.fa, self.fb, 'normal') end
function Contact:getPositions() return J.ph_contactinfo(self.fa, self.fb, 'positions') end
function Contact:getFriction() return J.ph_contactinfo(self.fa, self.fb, 'friction') end
function Contact:getRestitution() return J.ph_contactinfo(self.fa, self.fb, 'restitution') end
function Contact:setFriction() end
function Contact:setRestitution() end
function Contact:resetFriction() end
function Contact:resetRestitution() end
function Contact:getTangentSpeed() return 0 end
function Contact:setTangentSpeed() end
function Contact:getChildren() return 1, 1 end
function Contact:isDestroyed() return false end

-- Joint
local jointm = { 'getType', 'getAnchors', 'getReactionForce', 'getReactionTorque', 'isDestroyed', 'setLength', 'getLength',
  'setFrequency', 'getFrequency', 'setDampingRatio', 'getDampingRatio', 'setTarget', 'getTarget', 'setMaxForce', 'getMaxForce',
  'setMaxLength', 'getMaxLength', 'getJointAngle', 'getJointSpeed', 'setLimitsEnabled', 'areLimitsEnabled', 'setLimits', 'getLimits',
  'setLowerLimit', 'setUpperLimit', 'getLowerLimit', 'getUpperLimit', 'setMotorEnabled', 'isMotorEnabled', 'setMotorSpeed', 'getMotorSpeed',
  'setMaxMotorTorque', 'getMaxMotorTorque', 'getCollideConnected' }
for _, name in ipairs(jointm) do Joint[name] = function(self, ...) return J.ph_jointcall(self.__id, name, ...) end end
function Joint:getBodies() local a, b = J.ph_jointcall(self.__id, 'getBodies') return pobj(Body, a), pobj(Body, b) end
function Joint:destroy() J.ph_jointcall(self.__id, 'destroy') end
function Joint:setUserData(v) self.__ud = v end
function Joint:getUserData() return self.__ud end

--------------------------------------------------------------- default loop
function love.run()
  if love.load then love.load(love.arg.parseGameArguments(arg), arg) end
  if love.timer then love.timer.step() end
  local dt = 0
  return function()
    if love.event then
      love.event.pump()
      for name, a, b, c, d, e, f in love.event.poll() do
        if name == 'quit' then
          if not love.quit or not love.quit() then return a or 0 end
        end
        love.handlers[name](a, b, c, d, e, f)
      end
    end
    if love.timer then dt = love.timer.step() end
    love.thread._step()
    J.t_phase('update')
    local t0 = J.t_now()
    if love.update then love.update(dt) end
    local t1 = J.t_now()
    J.t_phase('draw')
    if love.graphics and love.graphics.isActive() then
      love.graphics.origin()
      love.graphics.clear(love.graphics.getBackgroundColor())
      if love.draw then love.draw() end
      love.graphics.present()
    end
    local t2 = J.t_now()
    J.t_phase('')
    J.t_mark(t1 - t0, t2 - t1)
    if love.timer then love.timer.sleep(0.001) end
  end
end

-- love.conf defaults (t table passed to love.conf)
function love._confdefaults()
  return {
    identity = nil, appendidentity = false, version = '11.5', console = false, accelerometerjoystick = true,
    externalstorage = false, gammacorrect = false,
    audio = { mic = false, mixwithsystem = true },
    window = { title = 'Untitled', icon = nil, width = 800, height = 600, borderless = false, resizable = false,
      minwidth = 1, minheight = 1, fullscreen = false, fullscreentype = 'desktop', vsync = 1, msaa = 0, depth = nil,
      stencil = nil, display = 1, highdpi = false, usedpiscale = true, x = nil, y = nil },
    modules = { audio = true, data = true, event = true, font = true, graphics = true, image = true, joystick = true,
      keyboard = true, math = true, mouse = true, physics = true, sound = true, system = true, thread = true, timer = true,
      touch = true, video = true, window = true },
  }
end
function love._runframe_register(fn) return __gide.register(fn) end
`;
