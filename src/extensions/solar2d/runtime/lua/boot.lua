-- [solar2d boot] config.lua, laço de frame e pontos de entrada chamados pelo JS.
-- Todos os __solar_* rodam como "jobs" da VM compartilhada (src/runtime/lua):
-- erros e breakpoints em listeners do usuário são tratados pelo depurador.
local S = __solar
local N = S.N

-- mensagem clara para plugins
local baseRequire = require
require = function(name)
  if type(name) == "string" and (name:match("^plugin%.") or name:match("^plugin_")) and package.loaded[name] == nil and package.preload[name] == nil then
    error("plugins do Solar2D ('" .. name .. "') não estão disponíveis no preview web; rode no Solar2D nativo", 2)
  end
  return baseRequire(name)
end

S.onListener = function(obj, name)
  if obj == Runtime and name == "accelerometer" then N.wantAccel() end
end

-- config.lua
function S.loadConfig()
  local src = N.readFile("config.lua")
  S.config = {}
  if not src then return end
  local env = setmetatable({ display = display, system = system }, { __index = _G })
  local fn, err = load(src, "@config.lua", "t", env)
  if not fn then N.log("warn", "config.lua: " .. tostring(err)); return end
  local ok, e = pcall(fn)
  if not ok then N.log("warn", "config.lua: " .. tostring(e)); return end
  S.config = env.application or {}
end

local lastNow = 0
__solar_frame = function(now)
  local dt = now - lastNow
  if dt > 250 then dt = 250 end
  lastNow = now
  S.time = now
  S.updateTimers(now)
  S.updateTweens(now)
  S.updatePhysics(dt)
  S.updateSprites(now)
  S.updateEmitters(dt)
  S.runLater()
  Runtime:dispatchEvent({ name = "enterFrame", time = now, frame = S.frameNo })
  S.frameNo = S.frameNo + 1
  S.render()
end

__solar_touch = function(phase, x, y, id, time) S.touch(phase, x, y, id, time) end
__solar_mouse = function(x, y, a, b, c, sx, sy) S.mouse(x, y, a, b, c, sx, sy) end
__solar_key = function(phase, name, code, shift, ctrl, alt, cmd) return S.key(phase, name, code, shift, ctrl, alt, cmd) and true or false end
__solar_event = function(kind, a, b, c, d, e, f)
  if kind == "net" then S.netResult(a, b, c, d)
  elseif kind == "alert" then S.alertResult(a, b)
  elseif kind == "audio" then S.audioDone(a, b)
  elseif kind == "resize" then
    S.computeScaling(a, b, c, d, e, f)
    Runtime:dispatchEvent({ name = "resize" })
  elseif kind == "system" then Runtime:dispatchEvent({ name = "system", type = a })
  elseif kind == "accel" then
    Runtime:dispatchEvent({ name = "accelerometer", xGravity = a, yGravity = b, zGravity = c, xInstant = a, yInstant = b, zInstant = c, isShake = d, deltaTime = 0.1 })
  end
end
__solar_reloadScene = function(name) return S.reloadScene(name) end
__solar_isScene = function(name)
  name = tostring(name)
  return S.composer.scenes[name] ~= nil
end

-- prepara config e escala antes de main.lua (chamado pelo JS)
__solar_init = function(sw, sh, left, top, right, bottom)
  S.loadConfig()
  S.computeScaling(sw, sh, left, top, right, bottom)
  local bg = S.defaults.background
  N.setBackground(bg[1], bg[2], bg[3], bg[4])
  N.setFps(display.fps or 30)
end
__solar_isLoaded = function(name) return package.loaded[tostring(name)] ~= nil end
-- perfil de callbacks desde a última leitura, como JSON {nome: [chamadas, ms]}
__solar_profile = function()
  local t = S.takeProfile()
  local out = {}
  for name, e in pairs(t) do out[name] = { e[1], e[2] } end
  if next(out) == nil then return "{}" end
  return S.json.encode(out)
end
