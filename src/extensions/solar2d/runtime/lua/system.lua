-- [solar2d system] system, native, network, audio, media, json, io
local S = __solar
local N = S.N
local type, pairs, tostring = type, pairs, tostring

---------------------------------------------------------------- system
system = {}
local function baseDir(name) return setmetatable({ _baseDir = name }, { __tostring = function() return name end }) end
system.ResourceDirectory = baseDir("ResourceDirectory")
system.DocumentsDirectory = baseDir("DocumentsDirectory")
system.TemporaryDirectory = baseDir("TemporaryDirectory")
system.CachesDirectory = baseDir("CachesDirectory")
system.ApplicationSupportDirectory = baseDir("ApplicationSupportDirectory")

function system.getTimer() return S.time end
function system.pathForFile(name, dir)
  local d = dir and dir._baseDir or "ResourceDirectory"
  if name == nil then return d == "ResourceDirectory" and "" or ("@" .. d .. "/") end
  name = S.normPath(name)
  if d == "ResourceDirectory" then
    if not N.fileExists(name) then return nil end
    return name
  end
  return "@" .. d .. "/" .. name
end
local info = {
  platform = "html5", platformName = "HTML5", environment = "simulator", model = "GameIDE Preview",
  name = "GameIDE", deviceID = "gameide-preview", architectureInfo = "wasm", build = "2024.3703",
  version = "1.0", platformVersion = "web", appName = "GameIDE", appVersionString = "1.0",
  maxTextureSize = 4096, targetAppStore = "none", manufacturer = "GameIDE", textureMemoryUsed = 0,
  maxTextureUnits = 8, androidApiLevel = nil, isoCountryCode = "BR", GL_VENDOR = "WebCanvas", GL_RENDERER = "Canvas2D",
}
function system.getInfo(k)
  if k == "textureMemoryUsed" then return N.textureMemory() end
  if k == "maxTextureSize" then return 4096 end
  return info[k]
end
function system.getPreference(cat, name, typ)
  if cat == "locale" or cat == "ui" then
    if name == "language" or name == "identifier" then return "pt_BR" end
    if name == "country" then return "BR" end
  end
  local v = N.prefGet(tostring(name))
  if v == nil then return nil end
  if typ == "number" then return tonumber(v) end
  if typ == "boolean" then return v == "true" end
  return v
end
function system.setPreferences(cat, t)
  for k, v in pairs(t or {}) do N.prefSet(tostring(k), tostring(v)) end
  return true
end
function system.deletePreferences(cat, t) for _, k in pairs(t or {}) do N.prefSet(tostring(k), nil) end return true end
function system.activate(what) end
function system.deactivate(what) end
function system.setIdleTimer() end
function system.getIdleTimer() return true end
function system.vibrate() N.vibrate() end
function system.openURL(url) N.log("info", "system.openURL: " .. tostring(url)); return N.openURL(tostring(url)) end
function system.canOpenURL() return true end
function system.setAccelerometerInterval() end
function system.setGyroscopeInterval() end
function system.setLocationAccuracy() end
function system.setLocationThreshold() end
function system.hasEventSource(name) return name == "accelerometer" or name == "key" or name == "mouse" end
function system.getInputDevices() return {} end
function system.cancelNotification() end
function system.scheduleNotification() S.warnOnce("notif", "Notificações locais não são suportadas no preview web.") end
function system.setTapDelay() end
function system.request() end
system.orientation = "portrait"

---------------------------------------------------------------- native
native = native or {}
native.systemFont = native.systemFont or "__systemFont"
native.systemFontBold = native.systemFontBold or "__systemFontBold"
local alertListeners, alertSeq = {}, 0
function native.showAlert(title, message, buttons, listener)
  alertSeq = alertSeq + 1
  buttons = buttons or { "OK" }
  alertListeners[alertSeq] = listener
  N.alert(alertSeq, tostring(title or ""), tostring(message or ""), table.concat(buttons, "\n"))
  return alertSeq
end
function native.cancelAlert(id) N.alertCancel(id or 0) end
function S.alertResult(id, index)
  local l = alertListeners[id]
  alertListeners[id] = nil
  if l then
    local ev = { name = "completion", action = index > 0 and "clicked" or "cancelled", index = index }
    if type(l) == "function" then l(ev) elseif l.completion then l.completion(l, ev) end
  end
end
function native.setActivityIndicator() end
function native.setKeyboardFocus() end
function native.getFontNames() return { "sans-serif", "serif", "monospace" } end
function native.newFont(name, size) return name end
function native.requestExit() N.log("info", "native.requestExit(): jogo encerrado"); N.exit() end
function native.showWebPopup(...) S.warnOnce("webpopup", "native.showWebPopup não é suportado no preview web.") end
function native.cancelWebPopup() end
function native.setProperty() end
function native.getProperty() return nil end
function native.showPopup() S.warnOnce("popup", "native.showPopup não é suportado no preview web."); return false end
function native.canShowPopup() return false end
local function nativeStub(kind)
  return function(...)
    S.warnOnce("native:" .. kind, "native." .. kind .. " não é suportado no preview web (retornando um retângulo marcador).")
    local _, x, y, w, h = nil, ...
    if S.isGroup(x) then x, y, w, h = select(2, ...) end
    local r = display.newRect(x or 0, y or 0, w or 100, h or 30)
    r:setFillColor(0.9, 0.9, 0.9)
    rawset(r, "text", "")
    return r
  end
end
native.newTextField = nativeStub("newTextField")
native.newTextBox = nativeStub("newTextBox")
native.newMapView = nativeStub("newMapView")
native.newWebView = nativeStub("newWebView")
native.newVideo = nativeStub("newVideo")

---------------------------------------------------------------- network
network = {}
local netListeners, netSeq = {}, 0
function network.request(url, method, listener, params)
  netSeq = netSeq + 1
  netListeners[netSeq] = listener
  local headers = {}
  params = params or {}
  for k, v in pairs(params.headers or {}) do headers[#headers + 1] = tostring(k) .. ": " .. tostring(v) end
  N.netRequest(netSeq, tostring(url), tostring(method or "GET"), table.concat(headers, "\n"), params.body and tostring(params.body) or nil)
  return netSeq
end
function network.cancel(id) netListeners[id] = nil end
function network.download(url, method, listener)
  S.warnOnce("download", "network.download não é suportado no preview web; use network.request.")
  if listener then S.later(function() listener({ name = "networkRequest", isError = true, phase = "ended", status = -1, response = "não suportado" }) end) end
end
network.upload = network.download
function network.getConnectionStatus() return { isConnected = N.online(), isMobile = false } end
function network.setStatusListener() return false end
function S.netResult(id, status, isError, body, url)
  local l = netListeners[id]
  netListeners[id] = nil
  if l then
    l({ name = "networkRequest", phase = "ended", status = status, isError = isError, response = body, url = url, requestId = id, bytesTransferred = #(body or "") })
  end
end

---------------------------------------------------------------- tarefas diferidas
local later = {}
function S.later(fn) later[#later + 1] = fn end
function S.runLater()
  if #later == 0 then return end
  local l = later
  later = {}
  for i = 1, #l do l[i]() end
end

---------------------------------------------------------------- audio
audio = {}
local channelCb = {}
local function handleOf(file, stream)
  file = S.normPath(file)
  local id = N.audioLoad(file)
  if id < 0 then N.log("warn", "audio: arquivo '" .. file .. "' não encontrado"); return nil end
  return setmetatable({ _audio = id, file = file, stream = stream }, { __tostring = function() return "AudioHandle(" .. file .. ")" end })
end
function audio.loadSound(file, dir) return handleOf(file, false) end
function audio.loadStream(file, dir) return handleOf(file, true) end
function audio.play(h, opts)
  if type(h) ~= "table" or not h._audio then return 0 end
  opts = opts or {}
  local ch = N.audioPlay(h._audio, opts.channel or 0, opts.loops or 0, opts.duration or 0, opts.fadein or 0)
  if ch > 0 then channelCb[ch] = opts.onComplete end
  return ch
end
function audio.stop(ch) N.audioStop(ch or 0) end
function audio.pause(ch) N.audioPause(ch or 0) end
function audio.resume(ch) N.audioResume(ch or 0) end
function audio.rewind(a) end
function audio.seek(ms, opts) end
function audio.dispose(h) if type(h) == "table" and h._audio then N.audioDispose(h._audio); h._audio = nil end end
function audio.setVolume(v, opts) N.audioSetVolume(v or 1, opts and opts.channel or 0) return true end
function audio.getVolume(opts) return N.audioGetVolume(opts and opts.channel or 0) end
function audio.setMaxVolume() return true end
function audio.setMinVolume() return true end
function audio.getMaxVolume() return 1 end
function audio.getMinVolume() return 0 end
function audio.fade(opts)
  opts = opts or {}
  N.audioFade(opts.channel or 0, opts.time or 1000, opts.volume or 0)
  return 1
end
function audio.fadeOut(opts) opts = opts or {}; N.audioFade(opts.channel or 0, opts.time or 1000, 0); N.audioStopAfter(opts.channel or 0, opts.time or 1000) return 1 end
function audio.isChannelActive(ch) return N.audioActive(ch) end
function audio.isChannelPlaying(ch) return N.audioPlaying(ch) end
function audio.isChannelPaused(ch) return N.audioPaused(ch) end
function audio.findFreeChannel(start) return N.audioFreeChannel(start or 1) end
function audio.reserveChannels(n) N.audioReserve(n or 0); return n or 0 end
function audio.getDuration(h) if type(h) == "table" and h._audio then return N.audioDuration(h._audio) end return 0 end
audio.totalChannels = 32
audio.reservedChannels = 0
audio.unreservedFreeChannels = 32
audio.freeChannels = 32
function S.audioDone(ch, completed)
  local cb = channelCb[ch]
  channelCb[ch] = nil
  if cb then
    local ev = { name = "audio", channel = ch, completed = completed, phase = "stopped" }
    if type(cb) == "function" then cb(ev) elseif cb.audio then cb.audio(cb, ev) end
  end
end

media = {}
function media.newEventSound(file) return audio.loadSound(file) end
function media.playEventSound(h, dir, listener)
  if type(h) == "string" then h = audio.loadSound(h) end
  return audio.play(h, { onComplete = listener })
end
local mediaCh
function media.playSound(file, dir, loop, listener)
  if type(dir) == "boolean" or type(dir) == "function" then dir, loop, listener = nil, dir, loop end
  if mediaCh then audio.stop(mediaCh) end
  mediaCh = audio.play(audio.loadStream(file), { loops = loop == true and -1 or 0, onComplete = listener })
end
function media.stopSound() if mediaCh then audio.stop(mediaCh); mediaCh = nil end end
function media.pauseSound() if mediaCh then audio.pause(mediaCh) end end
function media.setSoundVolume(v) if mediaCh then audio.setVolume(v, { channel = mediaCh }) end end
function media.getSoundVolume() return mediaCh and audio.getVolume({ channel = mediaCh }) or 1 end
function media.playVideo() S.warnOnce("video", "media.playVideo não é suportado no preview web.") end
function media.capturePhoto() S.warnOnce("camera", "Câmera não é suportada no preview web.") end
media.capturePhoto, media.captureVideo, media.selectPhoto, media.selectVideo = media.capturePhoto, media.capturePhoto, media.capturePhoto, media.capturePhoto
function media.hasSource() return false end
media.PhotoLibrary, media.Camera, media.SavedPhotosAlbum = "PhotoLibrary", "Camera", "SavedPhotosAlbum"

---------------------------------------------------------------- json
local json = {}
local escapes = { ['"'] = '\\"', ['\\'] = '\\\\', ['\b'] = '\\b', ['\f'] = '\\f', ['\n'] = '\\n', ['\r'] = '\\r', ['\t'] = '\\t' }
local function encode(v, indent, cur, seen)
  local t = type(v)
  if t == "nil" then return "null" end
  if t == "boolean" then return tostring(v) end
  if t == "number" then
    if v ~= v or v == math.huge or v == -math.huge then return "null" end
    if math.type(v) == "integer" or v == math.floor(v) and math.abs(v) < 1e15 then return string.format("%d", v) end
    return string.format("%.14g", v)
  end
  if t == "string" then return '"' .. v:gsub('[%c"\\]', function(c) return escapes[c] or string.format("\\u%04x", c:byte()) end) .. '"' end
  if t ~= "table" then return "null" end
  if seen[v] then error("json.encode: referência circular") end
  seen[v] = true
  local nl, ind, ind2 = "", "", ""
  if indent then nl = "\n"; ind = string.rep("  ", cur); ind2 = string.rep("  ", cur + 1) end
  local n = #v
  local isArray = n > 0 or next(v) == nil
  if isArray then for k in pairs(v) do if type(k) ~= "number" or k > n or k < 1 or k % 1 ~= 0 then isArray = false break end end end
  local parts = {}
  if isArray and n > 0 then
    for i = 1, n do parts[i] = ind2 .. encode(v[i], indent, cur + 1, seen) end
    seen[v] = nil
    return "[" .. nl .. table.concat(parts, "," .. nl) .. nl .. ind .. "]"
  elseif isArray then
    seen[v] = nil
    return "[]"
  end
  local keys = {}
  for k in pairs(v) do if type(k) == "string" or type(k) == "number" then keys[#keys + 1] = k end end
  table.sort(keys, function(a, b) return tostring(a) < tostring(b) end)
  for _, k in ipairs(keys) do
    local val = v[k]
    if type(val) ~= "function" and type(val) ~= "userdata" then
      parts[#parts + 1] = ind2 .. encode(tostring(k), nil, 0, seen) .. ":" .. (indent and " " or "") .. encode(val, indent, cur + 1, seen)
    end
  end
  seen[v] = nil
  return "{" .. nl .. table.concat(parts, "," .. nl) .. nl .. ind .. "}"
end
function json.encode(v, opts) return encode(v, opts and opts.indent, 0, {}) end
json.prettify = function(v) if type(v) == "string" then v = json.decode(v) end return encode(v, true, 0, {}) end
json.null = setmetatable({}, { __tojson = function() return "null" end })

local function decodeErr(str, i, msg) error({ json = true, msg = msg .. " (posição " .. i .. ")", pos = i }, 0) end
local function skip(str, i) local _, e = str:find("^[ \n\r\t]*", i); return e + 1 end
local decodeValue
local function decodeString(str, i)
  local out, j = {}, i + 1
  while true do
    local c = str:sub(j, j)
    if c == "" then decodeErr(str, j, "string não terminada") end
    if c == '"' then return table.concat(out), j + 1 end
    if c == "\\" then
      local e = str:sub(j + 1, j + 1)
      local map = { b = "\b", f = "\f", n = "\n", r = "\r", t = "\t", ['"'] = '"', ["\\"] = "\\", ["/"] = "/" }
      if e == "u" then
        local hex = str:sub(j + 2, j + 5)
        out[#out + 1] = utf8.char(tonumber(hex, 16) or 63)
        j = j + 6
      else
        out[#out + 1] = map[e] or e
        j = j + 2
      end
    else
      out[#out + 1] = c
      j = j + 1
    end
  end
end
decodeValue = function(str, i)
  i = skip(str, i)
  local c = str:sub(i, i)
  if c == "{" then
    local obj = {}
    i = skip(str, i + 1)
    if str:sub(i, i) == "}" then return obj, i + 1 end
    while true do
      i = skip(str, i)
      if str:sub(i, i) ~= '"' then decodeErr(str, i, "esperado nome de chave") end
      local k; k, i = decodeString(str, i)
      i = skip(str, i)
      if str:sub(i, i) ~= ":" then decodeErr(str, i, "esperado ':'") end
      local v; v, i = decodeValue(str, i + 1)
      obj[k] = v
      i = skip(str, i)
      local d = str:sub(i, i)
      if d == "}" then return obj, i + 1 end
      if d ~= "," then decodeErr(str, i, "esperado ',' ou '}'") end
      i = i + 1
    end
  elseif c == "[" then
    local arr = {}
    i = skip(str, i + 1)
    if str:sub(i, i) == "]" then return arr, i + 1 end
    while true do
      local v; v, i = decodeValue(str, i)
      arr[#arr + 1] = v
      i = skip(str, i)
      local d = str:sub(i, i)
      if d == "]" then return arr, i + 1 end
      if d ~= "," then decodeErr(str, i, "esperado ',' ou ']'") end
      i = i + 1
    end
  elseif c == '"' then return decodeString(str, i)
  elseif str:sub(i, i + 3) == "true" then return true, i + 4
  elseif str:sub(i, i + 4) == "false" then return false, i + 5
  elseif str:sub(i, i + 3) == "null" then return nil, i + 4
  else
    local num = str:match("^-?%d+%.?%d*[eE]?[-+]?%d*", i)
    if not num or num == "" then decodeErr(str, i, "valor inválido") end
    return tonumber(num), i + #num
  end
end
function json.decode(str, pos, nullval)
  if type(str) ~= "string" then return nil, 0, "json.decode: string esperada" end
  local ok, v, i = pcall(decodeValue, str, pos or 1)
  if not ok then
    if type(v) == "table" and v.json then return nil, v.pos, v.msg end
    error(v, 0)
  end
  return v, i
end
function json.decodeFile(path)
  local f = io.open(path, "r")
  if not f then return nil, 0, "arquivo não encontrado" end
  local s = f:read("*a"); f:close()
  return json.decode(s)
end
package.preload["json"] = function() return json end
S.json = json

---------------------------------------------------------------- io (projeto somente leitura + Documents persistido)
local File = {}
File.__index = File
function File:read(fmt, ...)
  if self.closed then return nil end
  fmt = fmt or "l"
  if type(fmt) == "number" then
    if self.pos > #self.data then return nil end
    local s = self.data:sub(self.pos, self.pos + fmt - 1); self.pos = self.pos + fmt; return s
  end
  fmt = fmt:gsub("^%*", "")
  local c = fmt:sub(1, 1)
  if c == "a" then local s = self.data:sub(self.pos); self.pos = #self.data + 1; return s end
  if c == "n" then
    local num, e = self.data:match("^%s*([-+]?%d+%.?%d*[eE]?[-+]?%d*)()", self.pos)
    if not num then return nil end
    self.pos = e; return tonumber(num)
  end
  if self.pos > #self.data then return nil end
  local s, e = self.data:find("\n", self.pos, true)
  local line
  if s then line = self.data:sub(self.pos, c == "L" and s or s - 1); self.pos = s + 1
  else line = self.data:sub(self.pos); self.pos = #self.data + 1 end
  return line
end
function File:lines(fmt) return function() return self:read(fmt) end end
function File:write(...)
  if not self.writable then return nil, "arquivo aberto somente para leitura" end
  for i = 1, select("#", ...) do self.buf[#self.buf + 1] = tostring((select(i, ...))) end
  return self
end
function File:seek(whence, off)
  whence = whence or "cur"
  if whence == "set" then self.pos = (off or 0) + 1 elseif whence == "end" then self.pos = #self.data + 1 + (off or 0) else self.pos = self.pos + (off or 0) end
  return self.pos - 1
end
function File:flush() if self.writable then N.docWrite(self.path, self.prefix .. table.concat(self.buf)) end return self end
function File:close() if self.closed then return end self:flush(); self.closed = true; return true end
function File:setvbuf() return true end

local luaOpen = io.open
io.open = function(path, mode)
  mode = mode or "r"
  path = tostring(path)
  local doc = path:match("^@[%w]+Directory/(.*)$")
  if doc then
    local key = path
    local cur = N.docRead(key)
    if mode:find("[wa]") then
      return setmetatable({ path = key, data = "", pos = 1, buf = {}, writable = true, prefix = mode:find("a") and (cur or "") or "" }, File)
    end
    if cur == nil then return nil, path .. ": No such file or directory" end
    return setmetatable({ path = key, data = cur, pos = 1, buf = {}, writable = false }, File)
  end
  if mode:find("[wa]") then return nil, "o diretório de recursos é somente leitura" end
  local data = N.readFile(S.normPath(path))
  if data == nil then return nil, path .. ": No such file or directory" end
  return setmetatable({ path = path, data = data, pos = 1, buf = {}, writable = false }, File)
end
io.lines = function(path, fmt)
  local f = assert(io.open(path, "r"))
  return f:lines(fmt)
end
os.remove = function(path)
  path = tostring(path)
  if path:match("^@") and N.docRead(path) ~= nil then N.docWrite(path, nil); return true end
  return nil, "arquivo não encontrado"
end
os.rename = function(a, b)
  local d = N.docRead(tostring(a))
  if d == nil then return nil, "arquivo não encontrado" end
  N.docWrite(tostring(b), d); N.docWrite(tostring(a), nil)
  return true
end
os.exit = function() native.requestExit() end
---------------------------------------------------------------- módulos extras
package.preload["crypto"] = function()
  return { digest = function() S.warnOnce("crypto", "crypto não é suportado no preview web."); return "" end, md5 = "md5", sha1 = "sha1", sha256 = "sha256" }
end
package.preload["ads"] = function() S.warnOnce("ads", "ads é um stub no preview web."); return { init = function() end, show = function() end, hide = function() end } end
package.preload["store"] = function() S.warnOnce("store", "store é um stub no preview web."); return { init = function() end, purchase = function() end, isActive = false } end
package.preload["gameNetwork"] = function() return { init = function() end, request = function() end, show = function() end } end
package.preload["licensing"] = function() return { init = function() return true end, verify = function() end } end
package.preload["socket"] = function() return { gettime = function() return S.time / 1000 end } end
