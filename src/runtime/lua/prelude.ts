/**
 * Lua side of the shared runtime: LuaJIT/5.1 compatibility shims, print
 * capture, pure-Lua `require` (so module top-level code is debuggable),
 * the job driver coroutine, coroutine wrappers that let the debugger pause
 * inside user coroutines, and inspection helpers (stack, variables,
 * evaluate, hot swap). Loaded once per VM with chunk name "=gide:prelude".
 *
 * `__gide_js` is a table of JS functions injected by vm.ts before this runs.
 */
export const PRELUDE = String.raw`
local js = __gide_js
__gide_js = nil
local gide = {}
__gide = gide

local rawresume, rawcreate, rawstatus, rawyield = coroutine.resume, coroutine.create, coroutine.status, coroutine.yield
local getinfo, getlocal, getupvalue, setlocal, setupvalue = debug.getinfo, debug.getlocal, debug.getupvalue, debug.setlocal, debug.setupvalue
local pack, unpack54 = table.pack, table.unpack
local floor, mtype = math.floor, math.type
local sformat, srep = string.format, string.rep

------------------------------------------------------------ LuaJIT / 5.1 shims
unpack = unpack or unpack54
loadstring = loadstring or load
table.getn = table.getn or function(t) return #t end
table.maxn = table.maxn or function(t) local m = 0 for k in pairs(t) do if type(k) == 'number' and k > m then m = k end end return m end
math.pow = math.pow or function(a, b) return a ^ b end
math.mod = math.mod or math.fmod
math.atan2 = math.atan2 or function(y, x) return math.atan(y, x) end
math.ldexp = math.ldexp or function(m, e) return m * 2.0 ^ e end
math.frexp = math.frexp or function(x)
  if x == 0 then return 0.0, 0 end
  local e = floor(math.log(math.abs(x), 2)) + 1
  local m = x / 2.0 ^ e
  if math.abs(m) >= 1 then m = m / 2; e = e + 1 elseif math.abs(m) < 0.5 then m = m * 2; e = e - 1 end
  return m, e
end
math.cosh = math.cosh or function(x) return (math.exp(x) + math.exp(-x)) / 2 end
math.sinh = math.sinh or function(x) return (math.exp(x) - math.exp(-x)) / 2 end
math.tanh = math.tanh or function(x) local a, b = math.exp(x), math.exp(-x) return (a - b) / (a + b) end
math.log10 = math.log10 or function(x) return math.log(x, 10) end
string.gfind = string.gfind or string.gmatch

-- LuaJIT prints integral floats without ".0"; Lua 5.4 does not. Keep LÖVE output identical.
local rawtostring = tostring
local function numstr(v)
  if mtype(v) == 'float' and v == floor(v) and v > -1e15 and v < 1e15 then return sformat('%d', v) end
  return rawtostring(v)
end
function tostring(v)
  if type(v) == 'number' then return numstr(v) end
  return rawtostring(v)
end
gide.tostring = tostring
-- %d with a float argument is an error in 5.4 but truncates in LuaJIT
function string.format(fmt, ...)
  local n = select('#', ...)
  if n == 0 then return sformat(fmt) end
  local args = pack(...)
  local i = 0
  for spec in fmt:gmatch('%%[-+ #0]*%d*%.?%d*([%a%%])') do
    if spec ~= '%' then
      i = i + 1
      local v = args[i]
      if (spec == 'd' or spec == 'i' or spec == 'x' or spec == 'X' or spec == 'o' or spec == 'c') and mtype(v) == 'float' then
        args[i] = v >= 0 and floor(v) or -floor(-v)
      elseif spec == 's' and type(v) == 'number' then
        args[i] = numstr(v)
      end
    end
  end
  return sformat(fmt, unpack54(args, 1, args.n))
end

function setfenv(fn, env)
  if type(fn) == 'number' then local info = getinfo(fn + 1, 'f'); fn = info and info.func end
  if type(fn) ~= 'function' then error('setfenv: função inválida', 2) end
  local i = 1
  while true do
    local name = getupvalue(fn, i)
    if name == '_ENV' then debug.upvaluejoin(fn, i, function() return env end, 1) break
    elseif not name then break end
    i = i + 1
  end
  return fn
end
function getfenv(fn)
  if fn == nil then fn = 2 end
  if type(fn) == 'number' then
    if fn == 0 then return _G end
    local info = getinfo(fn + 1, 'f'); fn = info and info.func
  end
  if type(fn) ~= 'function' then return _G end
  local i = 1
  while true do
    local name, val = getupvalue(fn, i)
    if name == '_ENV' then return val elseif not name then break end
    i = i + 1
  end
  return _G
end

-- LuaJIT 'bit' library (32-bit semantics)
do
  local function tobit(x) x = floor(x) & 0xffffffff if x >= 0x80000000 then x = x - 0x100000000 end return x end
  local function u(x) return floor(x) & 0xffffffff end
  bit = {
    tobit = tobit,
    tohex = function(x, n) n = n or 8 local s = sformat('%0' .. math.abs(n) .. 'x', u(x)) s = s:sub(-math.abs(n)) return n < 0 and s:upper() or s end,
    bnot = function(x) return tobit(~u(x)) end,
    band = function(a, ...) local r = u(a) for _, v in ipairs({...}) do r = r & u(v) end return tobit(r) end,
    bor = function(a, ...) local r = u(a) for _, v in ipairs({...}) do r = r | u(v) end return tobit(r) end,
    bxor = function(a, ...) local r = u(a) for _, v in ipairs({...}) do r = r ~ u(v) end return tobit(r) end,
    lshift = function(a, n) return tobit(u(a) << (n & 31)) end,
    rshift = function(a, n) return tobit(u(a) >> (n & 31)) end,
    arshift = function(a, n) local x = tobit(a) n = n & 31 if x >= 0 then return tobit(x >> n) end return tobit(~((~u(x) & 0xffffffff) >> n)) end,
    rol = function(a, n) a = u(a) n = n & 31 return tobit((a << n) | (a >> (32 - n))) end,
    ror = function(a, n) a = u(a) n = n & 31 return tobit((a >> n) | (a << (32 - n))) end,
    bswap = function(a) a = u(a) return tobit(((a & 0xff) << 24) | ((a & 0xff00) << 8) | ((a >> 8) & 0xff00) | (a >> 24)) end,
  }
  package.loaded.bit = bit
end

------------------------------------------------------------------- print / io
local function where(level)
  local info = getinfo(level, 'Sl')
  if info and info.source:sub(1, 1) == '@' then return info.source:sub(2), info.currentline end
end
gide.where = where
local function joinargs(...)
  local n = select('#', ...)
  local parts = {}
  for i = 1, n do parts[i] = tostring((select(i, ...))) end
  return table.concat(parts, '\t')
end
gide.joinargs = joinargs
function print(...)
  local f, l = where(3)
  js.log('log', joinargs(...), f, l)
end
io = io or {}
io.write = function(...)
  local parts = {}
  for i = 1, select('#', ...) do parts[i] = tostring((select(i, ...))) end
  js.write(table.concat(parts))
  return io
end
gide.warn = function(msg) js.log('warn', msg) end

----------------------------------------------------------------- module loader
gide.moduleFiles = {}   -- module name -> file
gide.fileModules = {}   -- file -> module name
gide.chunkEnvIdx = {}
package.path = '?.lua;?/init.lua'
package.cpath = ''

local function findModule(name)
  local base = name:gsub('%.', '/')
  for pat in package.path:gmatch('[^;]+') do
    local path = pat:gsub('%?', base)
    if js.exists(path) then return path end
  end
end
gide.findModule = findModule

-- load errors already carry "file:line:" of the faulty chunk: raise them as is so "Ir para" opens that file
local function loaderror(err, level)
  if type(err) == 'string' and err:match('^[^%s:]+:%d+:') then error(err, 0) end
  error(err, level + 1)
end
gide.loaderror = loaderror

function gide.loadfile(path, env)
  local src = js.readFile(path)
  if src == nil then return nil, 'arquivo não encontrado: ' .. path end
  if src:sub(1, 1) == '#' then src = '--' .. src end
  local bad = js.check(path, src)
  if bad then return nil, bad end
  return load(src, '@' .. path, 't', env or _G)
end
loadfile = function(path, mode, env) return gide.loadfile(path, env) end
dofile = function(path)
  local fn, err = gide.loadfile(path)
  if not fn then loaderror(err, 2) end
  return fn()
end

function require(name)
  if type(name) ~= 'string' then error("bad argument #1 to 'require' (string expected)", 2) end
  local v = package.loaded[name]
  if v ~= nil then return v end
  local pre = package.preload[name]
  if pre then
    v = pre(name)
    if v == nil then v = package.loaded[name] if v == nil then v = true end end
    package.loaded[name] = v
    return v
  end
  local path = findModule(name)
  if not path then
    error("módulo '" .. name .. "' não encontrado:\n\tno field package.preload['" .. name .. "']\n\tno file '" .. name:gsub('%.', '/') .. ".lua' no projeto", 2)
  end
  local fn, err = gide.loadfile(path)
  if not fn then loaderror(err, 2) end
  gide.moduleFiles[name] = path
  gide.fileModules[path] = name
  v = fn(name, path)
  if v == nil then v = package.loaded[name] if v == nil then v = true end end
  package.loaded[name] = v
  return v
end

---------------------------------------------------------------- job driver
-- Every piece of user code runs inside one long-lived coroutine ("job co"),
-- resumed from JS through gide.run/gide.resume. A C line hook (vm.ts) yields
-- it to pause on breakpoints; the driver then reports 'paused' to JS.
local DONE = {}
local co = nil
gide.chain = {}       -- user coroutines suspended by the debugger, innermost first
gide.result = nil
gide.err = nil

local function isInternal(info)
  local s = info.source
  return s:sub(1, 5) == '=gide' or s == '=[C]'
end

local function captureStack(level)
  local frames = {}
  local qmap = gide.qualifiedNames and gide.qualifiedNames() or {}
  while true do
    local info = getinfo(level, 'Slnf')
    if not info then break end
    if not isInternal(info) and info.source:sub(1, 1) == '@' then
      frames[#frames + 1] = { file = info.source:sub(2), line = info.currentline, name = gide.frameName and gide.frameName(info, qmap) or info.name or '?' }
    end
    level = level + 1
  end
  return frames
end

local function errHandler(e)
  local msg = e
  if type(e) ~= 'string' then
    local mt = getmetatable(e)
    msg = (mt and mt.__tostring) and tostring(e) or ('(erro do tipo ' .. type(e) .. ')')
  end
  return { msg = msg, stack = captureStack(3), traceback = debug.traceback(msg, 2) }
end

local function resolve(kind, target)
  if kind == 'path' then
    local v = _G
    for part in target:gmatch('[^%.]+') do
      if type(v) ~= 'table' then return nil end
      v = v[part]
    end
    return v
  elseif kind == 'file' then
    local fn, err = gide.loadfile(target)
    if not fn then error(err, 0) end
    return fn
  elseif kind == 'code' then
    local fn, err = load(target, '=gide:code', 't', _G)
    if not fn then error(err, 0) end
    return fn
  elseif kind == 'ref' then
    return gide.callables[target]
  end
end
gide.resolvePath = function(p) return resolve('path', p) end
gide.callables = setmetatable({}, { __mode = 'v' })
gide.callableIds = setmetatable({}, { __mode = 'k' })
local nextCallable = 0
function gide.register(fn)
  local id = gide.callableIds[fn]
  if id then return id end
  nextCallable = nextCallable + 1
  gide.callables[nextCallable] = fn
  gide.callableIds[fn] = nextCallable
  return nextCallable
end

local function body(...)
  local args = pack(...)
  while true do
    js.hookme()
    local ok, fn = pcall(resolve, args[1], args[2])
    local res
    if not ok then
      res = pack(false, { msg = tostring(fn), stack = {} })
    elseif fn == nil then
      res = pack(true) -- optional callback not defined
    else
      res = pack(xpcall(fn, errHandler, unpack54(args, 3, args.n)))
    end
    args = pack(rawyield(DONE, res))
  end
end

local function handle(ok, a, b)
  if not ok then
    co = nil
    gide.err = { msg = tostring(a), stack = {} }
    return 'error'
  end
  if a == DONE then
    if b[1] then gide.result = b return 'done' end
    gide.err = b[2]
    if type(gide.err) ~= 'table' then gide.err = { msg = tostring(gide.err), stack = {} } end
    return 'error'
  end
  if js.takePause() then return 'paused' end
  -- plain coroutine.yield() at job level: not inside a user coroutine
  co = nil
  gide.err = { msg = 'attempt to yield from outside a coroutine', stack = {} }
  return 'error'
end

function gide.run(kind, target, ...)
  if not co or rawstatus(co) == 'dead' then co = rawcreate(body) end
  gide.result = nil
  return handle(rawresume(co, kind, target, ...))
end
function gide.resume()
  if not co then return 'error' end
  return handle(rawresume(co))
end
function gide.reset() co = nil gide.chain = {} end
function gide.result1() local r = gide.result return r and r[2] end
function gide.errmsg() return gide.err and gide.err.msg or '' end
function gide.errjson() return gide.json(gide.err or {}) end

-- user coroutines: propagate debugger pauses out to the driver
function coroutine.create(f)
  if type(f) ~= 'function' then error("bad argument #1 to 'create' (function expected)", 2) end
  return rawcreate(function(...) js.hookme() return f(...) end)
end
function coroutine.resume(c, ...)
  local r = pack(rawresume(c, ...))
  while js.peekPause() and rawstatus(c) == 'suspended' do
    if coroutine.isyieldable() then
      table.insert(gide.chain, 1, c)
      rawyield()
      table.remove(gide.chain, 1)
    else
      js.takePause()
      js.log('warn', 'Breakpoint ignorado: corrotina retomada fora de um contexto pausável')
    end
    r = pack(rawresume(c))
  end
  return unpack54(r, 1, r.n)
end
function coroutine.wrap(f)
  local c = coroutine.create(f)
  return function(...)
    local r = pack(coroutine.resume(c, ...))
    if not r[1] then error(r[2], 2) end
    return unpack54(r, 2, r.n)
  end
end

------------------------------------------------------------------- JSON
local function jstr(s)
  return '"' .. s:gsub('[%c"\\]', function(c)
    if c == '"' then return '\\"' elseif c == '\\' then return '\\\\' elseif c == '\n' then return '\\n' elseif c == '\t' then return '\\t' elseif c == '\r' then return '\\r' end
    return sformat('\\u%04x', c:byte())
  end) .. '"'
end
function gide.json(v)
  local t = type(v)
  if t == 'table' then
    local n = #v
    local parts = {}
    if n > 0 or next(v) == nil then
      for i = 1, n do parts[i] = gide.json(v[i]) end
      return '[' .. table.concat(parts, ',') .. ']'
    end
    for k, x in pairs(v) do parts[#parts + 1] = jstr(tostring(k)) .. ':' .. gide.json(x) end
    return '{' .. table.concat(parts, ',') .. '}'
  elseif t == 'string' then return jstr(v)
  elseif t == 'number' then
    if v ~= v or v == math.huge or v == -math.huge then return 'null' end
    return rawtostring(v)
  elseif t == 'boolean' then return tostring(v) end
  return 'null'
end

------------------------------------------------------------------ inspection
gide.frames = {}
gide.refs = {}
local userGlobalsBase = {}

local function threads()
  local list = {}
  for i = 1, #gide.chain do list[#list + 1] = gide.chain[i] end
  if co then list[#list + 1] = co end
  return list
end

-- function -> qualified name ("love.update", "player:update"), like Lua's traceback
local function qualifiedNames()
  local map = {}
  local function scan(t, prefix, depth, seen)
    if depth > 2 or seen[t] then return end
    seen[t] = true
    for k, v in pairs(t) do
      if type(k) == 'string' and k:sub(1, 2) ~= '__' then
        if type(v) == 'function' then
          if not map[v] then map[v] = prefix .. k end
        elseif type(v) == 'table' and k ~= '_G' and k ~= 'package' then
          scan(v, prefix .. k .. '.', depth + 1, seen)
        end
      end
    end
  end
  for name, m in pairs(package.loaded) do
    if type(m) == 'table' and gide.moduleFiles[name] then scan(m, name .. '.', 1, {}) end
  end
  scan(_G, '', 0, { [package.loaded] = true })
  return map
end

local function frameName(info, qmap)
  local q = info.func and qmap[info.func]
  if q then
    if info.namewhat == 'method' then q = q:gsub('%.([%w_]+)$', ':%1') end
    return q
  end
  return info.name or (info.what == 'main' and 'main chunk') or ('função em ' .. info.short_src .. ':' .. info.linedefined)
end
gide.frameName = frameName
gide.qualifiedNames = qualifiedNames

function gide.stackjson()
  gide.frames = {}
  gide.refs = {}
  local qmap = qualifiedNames()
  local out = {}
  for _, th in ipairs(threads()) do
    local level = 0
    while true do
      local info = getinfo(th, level, 'Slnf')
      if not info then break end
      if not isInternal(info) and info.source:sub(1, 1) == '@' then
        gide.frames[#gide.frames + 1] = { th = th, level = level, func = info.func }
        out[#out + 1] = { id = #gide.frames, name = frameName(info, qmap), file = info.source:sub(2), line = info.currentline }
      end
      level = level + 1
    end
  end
  return gide.json(out)
end

local function newref(v)
  gide.refs[#gide.refs + 1] = v
  return #gide.refs
end

local function typename(v)
  local t = type(v)
  if t == 'table' then
    local mt = getmetatable(v)
    if mt and type(mt.__name) == 'string' then return mt.__name end
    if mt and type(mt.__type) == 'string' then return mt.__type end
  end
  return t
end

local function describe(v)
  local t = type(v)
  if t == 'string' then
    if #v > 200 then return jstr(v:sub(1, 200)):sub(1, -2) .. '…"' end
    return jstr(v)
  elseif t == 'table' then
    local mt = getmetatable(v)
    if mt and mt.__tostring then
      local ok, s = pcall(tostring, v)
      if ok then return s end
    end
    local n, count = #v, 0
    for _ in pairs(v) do count = count + 1 if count > 999 then break end end
    if n > 0 and n == count then return 'table [' .. n .. ']' end
    return 'table {' .. (count > 999 and '1000+' or count) .. '}'
  elseif t == 'function' then
    local info = getinfo(v, 'S')
    if info.what == 'C' then return 'function (nativa)' end
    return 'function ' .. info.short_src .. ':' .. info.linedefined
  end
  return tostring(v)
end
gide.describe = describe

local function var(name, v)
  local t = type(v)
  local ref = 0
  if t == 'table' or (t == 'function' and getinfo(v, 'u').nups > 0) then ref = newref({ value = v }) end
  return { name = tostring(name), value = describe(v), type = typename(v), ref = ref }
end
gide.var = var

function gide.scopesjson(frameId)
  local f = gide.frames[frameId]
  if not f then return '[]' end
  return gide.json({
    { name = 'Locais', ref = newref({ locals = frameId }) },
    { name = 'Upvalues', ref = newref({ upvalues = frameId }) },
    { name = 'Globais', ref = newref({ globals = true }) },
  })
end

local function keycmp(a, b)
  local ta, tb = type(a.k), type(b.k)
  if ta == 'number' and tb == 'number' then return a.k < b.k end
  if ta == 'number' then return true end
  if tb == 'number' then return false end
  return tostring(a.k) < tostring(b.k)
end

function gide.varsjson(ref)
  local r = gide.refs[ref]
  if not r then return '[]' end
  local out = {}
  if r.locals then
    local f = gide.frames[r.locals]
    local i = 1
    while true do
      local name, v = getlocal(f.th, f.level, i)
      if not name then break end
      if name:sub(1, 1) ~= '(' then out[#out + 1] = var(name, v) end
      i = i + 1
    end
    i = -1
    while true do
      local name, v = getlocal(f.th, f.level, i)
      if not name then break end
      out[#out + 1] = var('...[' .. -i .. ']', v)
      i = i - 1
    end
  elseif r.upvalues then
    local f = gide.frames[r.upvalues]
    local i = 1
    while f.func do
      local name, v = getupvalue(f.func, i)
      if not name then break end
      if name ~= '_ENV' then out[#out + 1] = var(name, v) end
      i = i + 1
    end
  elseif r.globals then
    local keys = {}
    for k, v in pairs(_G) do if not userGlobalsBase[k] and type(k) == 'string' and k:sub(1, 2) ~= '__' then keys[#keys + 1] = { k = k, v = v } end end
    table.sort(keys, keycmp)
    for _, e in ipairs(keys) do out[#out + 1] = var(e.k, e.v) end
  elseif type(r.value) == 'function' then
    local i = 1
    while true do
      local name, v = getupvalue(r.value, i)
      if not name then break end
      if name ~= '_ENV' then out[#out + 1] = var(name, v) end
      i = i + 1
    end
  else
    local t = r.value
    local keys = {}
    local count = 0
    for k, v in pairs(t) do
      count = count + 1
      if count > 2000 then break end
      keys[#keys + 1] = { k = k, v = v }
    end
    table.sort(keys, keycmp)
    for _, e in ipairs(keys) do
      local k = e.k
      local label = type(k) == 'string' and k or ('[' .. describe(k) .. ']')
      out[#out + 1] = var(label, e.v)
    end
    local mt = getmetatable(t)
    if type(mt) == 'table' then out[#out + 1] = var('[metatable]', mt) end
  end
  return gide.json(out)
end

-- environment for evaluate/REPL/conditions: locals > upvalues > globals
local function frameEnv(frameId)
  local f = frameId and gide.frames[frameId]
  if not f then return _G end
  local function findLocal(name)
    local idx, i = nil, 1
    while true do
      local n = getlocal(f.th, f.level, i)
      if not n then break end
      if n == name then idx = i end
      i = i + 1
    end
    return idx
  end
  local function findUp(name)
    if not f.func then return nil end
    local i = 1
    while true do
      local n = getupvalue(f.func, i)
      if not n then return nil end
      if n == name then return i end
      i = i + 1
    end
  end
  return setmetatable({}, {
    __index = function(_, k)
      local li = findLocal(k)
      if li then local _, v = getlocal(f.th, f.level, li) return v end
      local ui = findUp(k)
      if ui then local _, v = getupvalue(f.func, ui) return v end
      return _G[k]
    end,
    __newindex = function(_, k, v)
      local li = findLocal(k)
      if li then setlocal(f.th, f.level, li, v) return end
      local ui = findUp(k)
      if ui then setupvalue(f.func, ui, v) return end
      _G[k] = v
    end,
  })
end
gide.frameEnv = frameEnv

local function compile(code, env)
  local fn = load('return ' .. code, '=gide:eval', 't', env)
  if fn then return fn end
  local err
  fn, err = load(code, '=gide:eval', 't', env)
  return fn, err
end

function gide.evaljson(code, frameId)
  local fn, err = compile(code, frameEnv(frameId))
  if not fn then return gide.json({ name = code, value = tostring(err), type = 'error', ref = 0 }) end
  local r = pack(pcall(fn))
  if not r[1] then return gide.json({ name = code, value = tostring(r[2]), type = 'error', ref = 0 }) end
  return gide.json(var(code, r[2]))
end

-- condition for breakpoints: returns true/false (errors count as true so the user sees them)
function gide.cond(code, frameId)
  local fn = compile(code, frameEnv(frameId))
  if not fn then return true end
  local ok, v = pcall(fn)
  if not ok then return true end
  return v and true or false
end

-- logpoint message: {expr} interpolation
function gide.interp(msg, frameId)
  local env = frameEnv(frameId)
  return (msg:gsub('{(.-)}', function(expr)
    local fn = compile(expr, env)
    if not fn then return '{?}' end
    local ok, v = pcall(fn)
    return ok and tostring(v) or ('{erro: ' .. tostring(v) .. '}')
  end))
end

function gide.repl(code, frameId)
  local fn, err = compile(code, frameEnv(frameId))
  if not fn then return gide.json({ ok = false, text = tostring(err) }) end
  local r = pack(pcall(fn))
  if not r[1] then return gide.json({ ok = false, text = tostring(r[2]) }) end
  local parts = {}
  for i = 2, r.n do parts[#parts + 1] = describe(r[i]) end
  return gide.json({ ok = true, text = table.concat(parts, '\t') })
end

------------------------------------------------------------------ hot reload
-- Re-runs a chunk with a "state-preserving" environment, then rebinds the
-- upvalues of new functions to the cells of the old ones (keeps local state).
local mergeTable
local swapping = {}
local forceNew = {}
local function hotswapFn(old, new, pool)
  if type(new) ~= 'function' or old == new or swapping[new] then return end
  if type(old) ~= 'function' then old = nil end
  swapping[new] = true
  local olds = {}
  local i = 1
  while old do
    local n = getupvalue(old, i)
    if not n then break end
    olds[n] = i
    i = i + 1
  end
  i = 1
  while true do
    local n, newv = getupvalue(new, i)
    if not n then break end
    if n ~= '_ENV' then
      local src, j = old, olds[n]
      if not j and pool and pool[n] then src, j = pool[n][1], pool[n][2] end
      if j then
        local _, oldv = getupvalue(src, j)
        if type(newv) == 'function' then
          hotswapFn(oldv, newv, pool)
          setupvalue(src, j, newv)
        elseif forceNew[n] then
          -- the literal of this top-level local changed in the source: take the new value
          setupvalue(src, j, newv)
        elseif type(newv) == 'table' and type(oldv) == 'table' and newv ~= oldv then
          mergeTable(oldv, newv, nil, pool)
        end
        debug.upvaluejoin(new, i, src, j)
      end
    end
    i = i + 1
  end
end

local function snapshotFns(t, out, prefix, depth, seen)
  if depth > 2 or seen[t] then return end
  seen[t] = true
  for k, v in pairs(t) do
    if type(k) == 'string' then
      if type(v) == 'function' then out[prefix .. k] = v
      elseif type(v) == 'table' and k ~= '_G' and k ~= 'package' and k:sub(1, 2) ~= '__' then snapshotFns(v, out, prefix .. k .. '.', depth + 1, seen) end
    end
  end
end

local function lookup(path)
  local v = _G
  for part in path:gmatch('[^%.]+') do if type(v) ~= 'table' then return nil end v = rawget(v, part) end
  return v
end

function mergeTable(old, new, seen, pool)
  seen = seen or {}
  if seen[new] then return end
  seen[new] = true
  for k, v in pairs(new) do
    local o = rawget(old, k)
    if type(v) == 'function' then
      hotswapFn(o, v, pool)
      rawset(old, k, v)
    elseif type(v) == 'table' and type(o) == 'table' and v ~= o then
      mergeTable(o, v, seen, pool)
    elseif o == nil then
      rawset(old, k, v)
    end
  end
end

function gide.reload(path, changed)
  forceNew = {}
  for n in (changed or ''):gmatch('[^,]+') do forceNew[n] = true end
  local before = {}
  snapshotFns(_G, before, '', 0, {})
  for name, m in pairs(package.loaded) do
    if type(m) == 'table' and gide.moduleFiles[name] then snapshotFns(m, before, '@mod:' .. name .. '.', 1, {}) end
  end
  -- upvalue cells of every old function of this file: lets new closures
  -- reattach to state even when the same-named old function did not use it
  local pool = {}
  for _, f in pairs(before) do
    local info = getinfo(f, 'S')
    if info.source == '@' .. path then
      local i = 1
      while true do
        local n = getupvalue(f, i)
        if not n then break end
        if n ~= '_ENV' and not pool[n] then pool[n] = { f, i } end
        i = i + 1
      end
    end
  end
  swapping = {}
  local proxy = setmetatable({}, {
    __index = _G,
    __newindex = function(_, k, v)
      local o = rawget(_G, k)
      if o == nil or type(v) == 'function' then
        if type(v) == 'function' then hotswapFn(o, v, pool) end
        rawset(_G, k, v)
      elseif type(v) == 'table' and type(o) == 'table' and o ~= v then
        mergeTable(o, v, nil, pool)
      end
      -- other existing globals keep their current (runtime) value
    end,
  })
  local fn, err = gide.loadfile(path, proxy)
  if not fn then return 'erro: ' .. tostring(err) end
  local modname = gide.fileModules[path]
  local ok, res = pcall(fn, modname, path)
  -- functions created by the chunk now see the real globals
  local i = 1
  while true do
    local n = getupvalue(fn, i)
    if not n then break end
    if n == '_ENV' then setupvalue(fn, i, _G) break end
    i = i + 1
  end
  if not ok then return 'erro: ' .. tostring(res) end
  if modname then
    local old = package.loaded[modname]
    if type(old) == 'table' and type(res) == 'table' then mergeTable(old, res, nil, pool)
    elseif res ~= nil then package.loaded[modname] = res end
  end
  -- functions replaced through field assignment (function love.update ...)
  local after = {}
  snapshotFns(_G, after, '', 0, {})
  for p, newf in pairs(after) do
    local oldf = before[p]
    if oldf ~= newf then hotswapFn(oldf, newf, pool) end
  end
  swapping = {}
  return 'ok'
end

function gide.sealGlobals()
  for k in pairs(_G) do userGlobalsBase[k] = true end
end

function gide.memkb() return collectgarbage('count') end
`;
