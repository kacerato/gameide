-- GameIDE debug agent (injected by the IDE; do not edit, regenerated every run).
-- Talks to the IDE over TCP (127.0.0.1:$GAMEIDE_DEBUG_PORT) with one JSON
-- object per line: PreviewCommand in, PreviewMessage out. Falls back to
-- stdout ("\30GAMEIDE " prefix, events only) when LuaSocket is missing.
-- Works with LÖVE (LuaJIT) and Solar2D (Lua 5.1).
if rawget(_G, "__GAMEIDE_DEBUG") then return rawget(_G, "__GAMEIDE_DEBUG") end

local M = {}
rawset(_G, "__GAMEIDE_DEBUG", M)

local SELF = "__gameide_debug.lua"
local getinfo, sethook, getlocal, getupvalue = debug.getinfo, debug.sethook, debug.getlocal, debug.getupvalue
local loadstring = loadstring or load
local setfenv = setfenv
local unpack = unpack or table.unpack
local os_getenv = os and os.getenv or function() return nil end

local engine = "lua"
if type(love) == "table" then engine = "love"
elseif type(Runtime) == "table" and type(system) == "table" then engine = "solar2d" end

----------------------------------------------------------------------- JSON
local ARRAY = {}
local function arr(t) return setmetatable(t or {}, ARRAY) end

local escapes = { ['"'] = '\\"', ['\\'] = '\\\\', ['\b'] = '\\b', ['\f'] = '\\f', ['\n'] = '\\n', ['\r'] = '\\r', ['\t'] = '\\t' }
local function escstr(s)
  return '"' .. s:gsub('[%c"\\]', function(c) return escapes[c] or string.format("\\u%04x", c:byte()) end) .. '"'
end

local encode
function encode(v, depth)
  depth = depth or 0
  local t = type(v)
  if v == nil then return "null"
  elseif t == "boolean" then return tostring(v)
  elseif t == "number" then
    if v ~= v or v == math.huge or v == -math.huge then return "null" end
    if math.floor(v) == v and math.abs(v) < 1e15 then return string.format("%d", v) end
    return string.format("%.14g", v)
  elseif t == "string" then return escstr(v)
  elseif t == "table" then
    if depth > 20 then return "null" end
    local out = {}
    if getmetatable(v) == ARRAY or (#v > 0 and next(v, #v) == nil) then
      for i = 1, #v do out[i] = encode(v[i], depth + 1) end
      return "[" .. table.concat(out, ",") .. "]"
    end
    for k, val in pairs(v) do
      out[#out + 1] = escstr(tostring(k)) .. ":" .. encode(val, depth + 1)
    end
    return "{" .. table.concat(out, ",") .. "}"
  end
  return escstr(tostring(v))
end

local function decode(s)
  local pos = 1
  local function ws() pos = s:find("[^ \t\r\n]", pos) or #s + 1 end
  local value
  local function str()
    local out, i = {}, pos + 1
    while true do
      local c = s:sub(i, i)
      if c == "" then error("json: unterminated string") end
      if c == '"' then pos = i + 1; break end
      if c == "\\" then
        local n = s:sub(i + 1, i + 1)
        local map = { b = "\b", f = "\f", n = "\n", r = "\r", t = "\t" }
        if n == "u" then
          local code = tonumber(s:sub(i + 2, i + 5), 16) or 63
          if code < 128 then out[#out + 1] = string.char(code)
          elseif code < 2048 then out[#out + 1] = string.char(192 + math.floor(code / 64), 128 + code % 64)
          else out[#out + 1] = string.char(224 + math.floor(code / 4096), 128 + math.floor(code / 64) % 64, 128 + code % 64) end
          i = i + 6
        else
          out[#out + 1] = map[n] or n
          i = i + 2
        end
      else
        local j = s:find('["\\]', i) or #s + 1
        out[#out + 1] = s:sub(i, j - 1)
        i = j
      end
    end
    return table.concat(out)
  end
  function value()
    ws()
    local c = s:sub(pos, pos)
    if c == "{" then
      pos = pos + 1
      local t = {}
      ws()
      if s:sub(pos, pos) == "}" then pos = pos + 1; return t end
      while true do
        ws()
        local k = str()
        ws(); pos = pos + 1 -- :
        t[k] = value()
        ws()
        local d = s:sub(pos, pos); pos = pos + 1
        if d == "}" then return t end
      end
    elseif c == "[" then
      pos = pos + 1
      local t = arr()
      ws()
      if s:sub(pos, pos) == "]" then pos = pos + 1; return t end
      while true do
        t[#t + 1] = value()
        ws()
        local d = s:sub(pos, pos); pos = pos + 1
        if d == "]" then return t end
      end
    elseif c == '"' then return str()
    elseif s:sub(pos, pos + 3) == "true" then pos = pos + 4; return true
    elseif s:sub(pos, pos + 4) == "false" then pos = pos + 5; return false
    elseif s:sub(pos, pos + 3) == "null" then pos = pos + 4; return nil
    else
      local num = s:match("^-?%d+%.?%d*[eE]?[-+]?%d*", pos)
      if not num or num == "" then error("json: unexpected '" .. c .. "' at " .. pos) end
      pos = pos + #num
      return tonumber(num)
    end
  end
  return value()
end
M.json = { encode = encode, decode = decode, array = arr }

------------------------------------------------------------------ transport
local sock, pending = nil, ""
local port = tonumber(os_getenv("GAMEIDE_DEBUG_PORT") or "")
local root = (os_getenv("GAMEIDE_PROJECT_ROOT") or ""):gsub("\\", "/")
if root ~= "" and root:sub(-1) ~= "/" then root = root .. "/" end
local rawprint = print

local function send(obj)
  local line = encode(obj)
  if sock then
    local ok = sock:send(line .. "\n")
    if not ok then sock = nil end
  elseif io and io.stdout then
    io.stdout:write("\30GAMEIDE ", line, "\n")
    io.stdout:flush()
  end
end
M.send = send
local function emit(ev) send({ type = "runtime", event = ev }) end
M.emit = emit

if port then
  local ok, socket = pcall(require, "socket")
  if ok and socket then
    local s = socket.tcp()
    s:settimeout(3)
    if s:connect("127.0.0.1", port) then
      pcall(function() s:setoption("tcp-nodelay", true) end)
      sock = s
    end
  end
end

----------------------------------------------------------------- utilities
local lowerRoot = root:lower()
local function normalize(src)
  if type(src) ~= "string" then return "?" end
  if src:sub(1, 1) == "@" then src = src:sub(2) end
  src = src:gsub("\\", "/")
  if lowerRoot ~= "" and src:lower():sub(1, #lowerRoot) == lowerRoot then src = src:sub(#lowerRoot + 1) end
  if src:sub(1, 2) == "./" then src = src:sub(3) end
  return src
end
local function isUserSource(src)
  return type(src) == "string" and src:sub(1, 1) == "@" and normalize(src) ~= SELF
end

local function parseLocation(msg)
  msg = tostring(msg)
  local file, line = msg:match("^(.-):(%d+): ")
  if file then return normalize(file), tonumber(line) end
end

local function parseTraceback(tb)
  local frames = arr()
  for l in tostring(tb or ""):gmatch("[^\n]+") do
    local file, line, rest = l:match("^%s*(.-):(%d+):%s*(.*)$")
    if file and not file:find("%[C%]") and not file:find("boot.lua") and normalize(file) ~= SELF then
      frames[#frames + 1] = { id = #frames, name = rest:match("function '([^']+)'") or rest:match("in (.*)") or "?", file = normalize(file), line = tonumber(line) }
    end
  end
  return frames
end

------------------------------------------------------------- debug state
local debugOn = false
local breakOnError = true
local bps, bpLines = {}, {}
local stepMode, stepDepth, pendingPause = nil, 0, false
local paused, inHook = false, false
local frames, refs, nextRef = {}, {}, 1
local coroutines = setmetatable({}, { __mode = "k" })
local hook

local function hookWanted() return debugOn and (next(bpLines) ~= nil or stepMode ~= nil or pendingPause) end
local function updateHook()
  if hookWanted() then
    sethook(hook, "l")
    for co in pairs(coroutines) do if coroutine.status(co) ~= "dead" then sethook(co, hook, "l") end end
  else
    sethook()
    for co in pairs(coroutines) do if coroutine.status(co) ~= "dead" then sethook(co) end end
  end
end

local cocreate = coroutine.create
coroutine.create = function(f)
  local co = cocreate(f)
  coroutines[co] = true
  if hookWanted() then sethook(co, hook, "l") end
  return co
end
coroutine.wrap = function(f)
  local co = coroutine.create(f)
  return function(...)
    local r = { coroutine.resume(co, ...) }
    if not r[1] then error(r[2], 0) end
    return unpack(r, 2, table.maxn and table.maxn(r) or #r)
  end
end

local function setBreakpoints(list)
  bps, bpLines = {}, {}
  for _, bp in ipairs(list or {}) do
    if bp.enabled ~= false and bp.file and bp.line then
      local f = normalize(bp.file)
      bps[f] = bps[f] or {}
      bps[f][bp.line] = bp
      bpLines[bp.line] = true
    end
  end
  updateHook()
end

local function stackDepth()
  local d = 1
  while getinfo(d + 1, "l") do d = d + 1 end
  return d
end

local function newRef(v)
  local r = nextRef
  nextRef = nextRef + 1
  refs[r] = v
  return r
end

local function describe(v)
  local t = type(v)
  if t == "string" then
    if #v > 200 then return string.format("%q", v:sub(1, 200)) .. "…" end
    return string.format("%q", v)
  elseif t == "function" then
    local i = getinfo(v, "S")
    if i.what == "C" then return "function [C]" end
    return "function " .. normalize(i.source) .. ":" .. tostring(i.linedefined)
  elseif t == "table" then
    local ok, s = pcall(tostring, v)
    local n = 0
    for _ in pairs(v) do n = n + 1; if n > 999 then break end end
    return (ok and s or "table") .. " {" .. n .. (n > 999 and "+" or "") .. "}"
  end
  local ok, s = pcall(tostring, v)
  return ok and s or t
end

local function toVar(name, v)
  local ref = 0
  if type(v) == "table" and (next(v) ~= nil or getmetatable(v)) then ref = newRef({ kind = "table", value = v }) end
  return { name = tostring(name), value = describe(v), type = type(v), ref = ref }
end

local function tableVars(t)
  local keys = {}
  for k in pairs(t) do keys[#keys + 1] = k end
  table.sort(keys, function(a, b)
    local ta, tb = type(a), type(b)
    if ta ~= tb then return ta == "number" end
    if ta == "number" or ta == "string" then return a < b end
    return tostring(a) < tostring(b)
  end)
  local out = arr()
  for i = 1, math.min(#keys, 500) do
    local k = keys[i]
    out[#out + 1] = toVar(type(k) == "string" and k or "[" .. tostring(k) .. "]", t[k])
  end
  local mt = getmetatable(t)
  if type(mt) == "table" then out[#out + 1] = toVar("[metatable]", mt) end
  return out
end

-- snapshot a frame at `level` (relative to the caller of snapshot)
local function snapshot(level)
  level = level + 1
  local info = getinfo(level, "nSlf")
  if not info then return nil end
  local fr = { info = info, locals = {}, upvalues = {}, lookup = {} }
  local i = 1
  while true do
    local name, value = getlocal(level, i)
    if not name then break end
    if name:sub(1, 1) ~= "(" then
      fr.locals[#fr.locals + 1] = { name = name, value = value }
      fr.lookup[name] = { value = value }
    end
    i = i + 1
  end
  if info.func then
    i = 1
    while true do
      local name, value = getupvalue(info.func, i)
      if not name then break end
      fr.upvalues[#fr.upvalues + 1] = { name = name, value = value }
      if not fr.lookup[name] then fr.lookup[name] = { value = value } end
      i = i + 1
    end
  end
  return fr
end

-- names visible from `fr`: its locals/upvalues, then those of the outer frames, then _G
local function frameEnv(fr)
  local chain, found = {}, false
  for _, f in ipairs(frames) do
    if f == fr then found = true end
    if found then chain[#chain + 1] = f.lookup end
  end
  if fr and not found then chain[1] = fr.lookup end
  local function find(k)
    for _, lk in ipairs(chain) do if lk[k] then return lk[k] end end
  end
  return setmetatable({}, {
    __index = function(_, k)
      local l = find(k)
      if l then return l.value end
      return _G[k]
    end,
    __newindex = function(_, k, v)
      local l = find(k)
      if l then l.value = v else _G[k] = v end
    end,
  })
end

local function loadIn(code, name, env)
  if setfenv then
    local f, e = loadstring(code, name)
    if f then setfenv(f, env) end
    return f, e
  end
  return load(code, name, "t", env)
end

local function evalIn(expr, fr)
  local f, err = loadIn("return " .. expr, "=eval", frameEnv(fr))
  if not f then f, err = loadIn(expr, "=eval", frameEnv(fr)) end
  if not f then return false, err end
  return pcall(f)
end

local function interpolate(msg, fr)
  return (msg:gsub("{(.-)}", function(e)
    local ok, v = evalIn(e, fr)
    return ok and describe(v) or "<" .. tostring(v) .. ">"
  end))
end

---------------------------------------------------------------- commands
local handle -- forward

local function pumpWindow()
  if engine == "love" and love.event and love.event.pump then pcall(love.event.pump) end
end

local function poll(timeout)
  if not sock then return end
  sock:settimeout(timeout or 0)
  while true do
    local line, err, partial = sock:receive("*l", pending ~= "" and pending or nil)
    if line then
      pending = ""
      local ok, cmd = pcall(decode, line)
      if ok and type(cmd) == "table" then
        local hok, herr = pcall(handle, cmd)
        if not hok then emit({ type = "log", level = "error", message = "[gameide] " .. tostring(herr) }) end
      end
      sock:settimeout(0)
    elseif err == "timeout" then
      pending = partial or ""
      return
    else
      sock = nil
      return
    end
  end
end
M.poll = poll

local function sendStack()
  local stack = arr()
  for i, fr in ipairs(frames) do
    stack[#stack + 1] = { id = i - 1, name = fr.info.name or (fr.info.what == "main" and "(main)" or "?"), file = normalize(fr.info.source), line = fr.info.currentline }
  end
  return stack
end

-- enter the blocking pause loop. `level` = level of the first frame to show,
-- relative to the caller of doPause.
local function doPause(reason, level, depth)
  paused, pendingPause = true, false
  refs, nextRef, frames = {}, 1, {}
  local lvl = level + 1
  while true do
    local info = getinfo(lvl, "S")
    if not info then break end
    if isUserSource(info.source) then frames[#frames + 1] = snapshot(lvl) end
    lvl = lvl + 1
  end
  stepDepth = depth or 0
  local top = frames[1]
  emit({ type = "paused", reason = reason, file = top and normalize(top.info.source), line = top and top.info.currentline, stack = sendStack(),
         scopes = top and arr({ { name = "Locais", ref = newRef({ kind = "locals", frame = top }) } }) or nil })
  while paused and sock do
    poll(0.05)
    pumpWindow()
  end
  paused = false
  refs, frames = {}, {}
  updateHook()
  emit({ type = "resumed" })
end
M.pause = doPause

function hook(ev, line)
  if inHook or paused then return end
  if not stepMode and not pendingPause and not bpLines[line] then return end
  local info = getinfo(2, "S")
  if not info or not isUserSource(info.source) then return end
  inHook = true
  local file = normalize(info.source)
  local reason
  if pendingPause then
    reason = "pause"
  elseif stepMode == "into" or stepDepth == 0 then
    reason = "step"
  elseif stepMode == "over" or stepMode == "out" then
    local d = stackDepth()
    if (stepMode == "over" and d <= stepDepth) or (stepMode == "out" and d < stepDepth) then reason = "step" end
  end
  local bp = bps[file] and bps[file][line]
  if bp then
    local fr = snapshot(2)
    local hit = true
    if bp.condition and bp.condition ~= "" then
      local ok, v = evalIn(bp.condition, fr)
      hit = ok and v and true or false
    end
    if hit and bp.logMessage and bp.logMessage ~= "" then
      emit({ type = "log", level = "info", message = interpolate(bp.logMessage, fr), file = file, line = line })
      hit = false
    end
    if hit then reason = "breakpoint" end
  end
  if reason then
    stepMode = nil
    doPause(reason, 2, stackDepth())
  end
  inHook = false
end

local function frameById(id) return frames[(tonumber(id) or 0) + 1] end

local function respond(id, result, err)
  send({ type = "response", id = id, result = result, error = err })
end

local hotReload -- forward

function handle(cmd)
  local t = cmd.type
  if t == "init" then
    debugOn = cmd.debug ~= false
    if cmd.breakOnError ~= nil then breakOnError = cmd.breakOnError end
    if debugOn and type(jit) == "table" and jit.off then jit.off(); jit.flush() end
    setBreakpoints(cmd.breakpoints)
    if cmd.stopOnEntry then stepMode = "into"; updateHook() end
  elseif t == "setBreakpoints" then setBreakpoints(cmd.breakpoints)
  elseif t == "pause" then
    if not paused then pendingPause = true; debugOn = true; updateHook() end
  elseif t == "resume" or t == "continue" then
    stepMode = nil; paused = false
  elseif t == "step" then
    stepMode = cmd.kind or "over"; paused = false
  elseif t == "stop" then
    if engine == "love" and not paused and love.event then love.event.quit() else os.exit(0) end
  elseif t == "getScopes" then
    local fr = frameById(cmd.frameId)
    if not fr then return respond(cmd.id, nil, "frame inválido") end
    respond(cmd.id, arr({
      { name = "Locais", ref = newRef({ kind = "locals", frame = fr }) },
      { name = "Upvalues", ref = newRef({ kind = "upvalues", frame = fr }) },
      { name = "Globais", ref = newRef({ kind = "table", value = _G }) },
    }))
  elseif t == "getVariables" then
    local r = refs[cmd.ref]
    if not r then return respond(cmd.id, arr()) end
    local out = arr()
    if r.kind == "locals" then for _, l in ipairs(r.frame.locals) do out[#out + 1] = toVar(l.name, l.value) end
    elseif r.kind == "upvalues" then for _, l in ipairs(r.frame.upvalues) do out[#out + 1] = toVar(l.name, l.value) end
    else out = tableVars(r.value) end
    respond(cmd.id, out)
  elseif t == "evaluate" then
    local fr = paused and frameById(cmd.frameId) or nil
    local ok, v = evalIn(cmd.expr or "", fr)
    if ok then respond(cmd.id, toVar(cmd.expr, v)) else respond(cmd.id, nil, tostring(v)) end
  elseif t == "repl" then
    local fr = paused and frames[1] or nil
    local f, err = loadIn("return " .. (cmd.code or ""), "=repl", frameEnv(fr))
    if not f then f, err = loadIn(cmd.code or "", "=repl", frameEnv(fr)) end
    if not f then return respond(cmd.id, nil, err) end
    local r = { pcall(f) }
    if not r[1] then return respond(cmd.id, nil, tostring(r[2])) end
    local parts = {}
    for i = 2, table.maxn and table.maxn(r) or #r do parts[#parts + 1] = describe(r[i]) end
    respond(cmd.id, table.concat(parts, "\t"))
  elseif t == "hotReload" then
    hotReload(cmd.paths or {})
  elseif t == "resize" and engine == "love" and cmd.resolution and love.window then
    pcall(love.window.updateMode, cmd.resolution.width, cmd.resolution.height)
  elseif t == "input" and engine == "love" and love.event then
    if cmd.device == "key" then love.event.push(cmd.down and "keypressed" or "keyreleased", cmd.name, cmd.name, false) end
  end
end

--------------------------------------------------------------- hot reload
local function readChunk(path)
  if engine == "love" and love.filesystem then return love.filesystem.load(path) end
  return loadfile(root .. path)
end

function hotReload(paths)
  local okAll, msgs = true, {}
  for _, p in ipairs(paths) do
    p = normalize(p)
    if p:match("%.lua$") and p ~= SELF and p ~= "conf.lua" and p ~= "config.lua" then
      local mod = p:gsub("%.lua$", ""):gsub("/init$", ""):gsub("/", ".")
      local chunk, err = readChunk(p)
      if not chunk then
        okAll = false; msgs[#msgs + 1] = tostring(err)
      elseif p == "main.lua" then
        local ok, e = pcall(chunk)
        if not ok then okAll = false; msgs[#msgs + 1] = tostring(e) end
      elseif package.loaded[mod] ~= nil then
        local ok, res = pcall(chunk, mod)
        if not ok then
          okAll = false; msgs[#msgs + 1] = tostring(res)
        else
          local old = package.loaded[mod]
          if type(old) == "table" and type(res) == "table" then
            for k, v in pairs(res) do old[k] = v end -- keep identity for existing references
          elseif res ~= nil then
            package.loaded[mod] = res
          end
        end
      end
    end
  end
  emit({ type = "hotReloaded", ok = okAll, message = #msgs > 0 and table.concat(msgs, "\n") or nil })
  if engine == "love" and type(love.hotreload) == "function" then pcall(love.hotreload, paths) end
end

---------------------------------------------------------------- logging
print = function(...)
  local n = select("#", ...)
  local parts = {}
  for i = 1, n do parts[i] = tostring((select(i, ...))) end
  local info = getinfo(2, "Sl")
  emit({ type = "log", level = "log", message = table.concat(parts, "\t"), file = info and isUserSource(info.source) and normalize(info.source) or nil, line = info and info.currentline })
end
M.rawprint = rawprint

local function reportError(msg, level, fatal)
  local file, line = parseLocation(msg)
  local stack = arr()
  local lvl = (level or 1) + 1
  while true do
    local info = getinfo(lvl, "nSl")
    if not info then break end
    if isUserSource(info.source) then
      stack[#stack + 1] = { id = #stack, name = info.name or "?", file = normalize(info.source), line = info.currentline }
    end
    lvl = lvl + 1
  end
  if not file and stack[1] then file, line = stack[1].file, stack[1].line end
  emit({ type = "error", message = tostring(msg), file = file, line = line, stack = stack, fatal = fatal ~= false })
end
M.reportError = reportError

----------------------------------------------------------- engine glue
local metricsEvery = 0.5

if engine == "love" then
  local user = {}
  local INTERCEPT = { update = true, draw = true, errorhandler = true, errhand = true }
  for k in pairs(INTERCEPT) do user[k] = rawget(love, k); rawset(love, k, nil) end
  local timer = love.timer
  local acc, frames_, updT, drawT, lastStats = 0, 0, 0, 0, nil

  local function wrappedUpdate(dt)
    poll(0)
    local t0 = timer and timer.getTime() or 0
    if user.update then user.update(dt) end
    if pendingPause and debugOn then doPause("pause", 1, 0) end
    updT = updT + ((timer and timer.getTime() or 0) - t0)
    acc = acc + (dt or 0)
    if acc >= metricsEvery then
      local stats = lastStats or {}
      emit({ type = "metrics", metrics = {
        fps = timer and timer.getFPS() or 0,
        frameTime = (timer and timer.getAverageDelta() or 0) * 1000,
        updateTime = frames_ > 0 and updT / frames_ * 1000 or 0,
        drawTime = frames_ > 0 and drawT / frames_ * 1000 or 0,
        memoryKB = collectgarbage("count"),
        drawCalls = stats.drawcalls,
        textureMemoryKB = stats.texturememory and stats.texturememory / 1024 or nil,
      } })
      acc, frames_, updT, drawT = 0, 0, 0, 0
    end
  end
  local function wrappedDraw()
    local t0 = timer and timer.getTime() or 0
    if user.draw then user.draw() end
    drawT = drawT + ((timer and timer.getTime() or 0) - t0)
    frames_ = frames_ + 1
    if love.graphics and love.graphics.getStats then lastStats = love.graphics.getStats() end
  end
  local function wrappedError(msg, ...)
    reportError(msg, 2, true)
    if debugOn and breakOnError and sock and not paused then
      emit({ type = "log", level = "warn", message = "Execução pausada no erro (continue para ver a tela de erro do LÖVE)." })
      doPause("exception", 1, 0)
    end
    local h = user.errorhandler or user.errhand
    if h then return h(msg, ...) end
  end
  local proxies = { update = wrappedUpdate, draw = wrappedDraw, errorhandler = wrappedError }
  local mt = getmetatable(love) or {}
  local oldIndex, oldNewIndex = mt.__index, mt.__newindex
  mt.__index = function(t, k)
    if proxies[k] then return proxies[k] end
    if k == "errhand" then return nil end
    if type(oldIndex) == "function" then return oldIndex(t, k) elseif type(oldIndex) == "table" then return oldIndex[k] end
  end
  mt.__newindex = function(t, k, v)
    if INTERCEPT[k] then user[k] = v; return end
    if type(oldNewIndex) == "function" then return oldNewIndex(t, k, v) end
    rawset(t, k, v)
  end
  setmetatable(love, mt)
  M.user = user
elseif engine == "solar2d" then
  if root == "" and system.pathForFile then
    local p = system.pathForFile("main.lua", system.ResourceDirectory)
    if p then root = p:gsub("\\", "/"):gsub("main%.lua$", ""); lowerRoot = root:lower() end
  end
  local acc, count, last = 0, 0, system.getTimer()
  Runtime:addEventListener("enterFrame", function()
    poll(0)
    if pendingPause and debugOn then doPause("pause", 1, 0) end
    local now = system.getTimer()
    acc, count = acc + (now - last), count + 1
    last = now
    if acc >= metricsEvery * 1000 then
      emit({ type = "metrics", metrics = {
        fps = count / (acc / 1000), frameTime = acc / count,
        memoryKB = collectgarbage("count"),
        textureMemoryKB = (system.getInfo("textureMemoryUsed") or 0) / 1024,
      } })
      acc, count = 0, 0
    end
  end)
  Runtime:addEventListener("unhandledError", function(e)
    local frames_ = parseTraceback(e.stackTrace)
    local file, line = parseLocation(e.errorMessage)
    emit({ type = "error", message = tostring(e.errorMessage), file = file or (frames_[1] and frames_[1].file), line = line or (frames_[1] and frames_[1].line), stack = frames_, fatal = false })
    return false
  end)
end

------------------------------------------------------------------ start
emit({ type = "ready" })
if sock then
  -- the IDE queues an "init" command (breakpoints, stopOnEntry) before launch
  sock:settimeout(3)
  local line = sock:receive("*l")
  if line then
    local ok, cmd = pcall(decode, line)
    if ok and type(cmd) == "table" then handle(cmd) end
  end
  sock:settimeout(0)
  poll(0)
end
emit({ type = "started" })

return M
