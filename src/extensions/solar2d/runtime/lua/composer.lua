-- [solar2d composer] gerenciamento de cenas
local S = __solar
local N = S.N
local Events = S.Events

local composer = { scenes = {}, vars = {}, recycleOnSceneChange = false, recycleOnLowMemory = true, recycleAutomatically = true, isDebug = false }
S.composer = composer
composer.stage = display.newGroup()

local current, previous, overlay = nil, nil, nil
local lastParams = {}
local busy = false

local SceneMT = { __index = Events }
function composer.newScene(name)
  local scene = setmetatable({ _p = { listeners = {} }, view = nil }, SceneMT)
  return scene
end

local function moduleName(name) return (tostring(name):gsub("/", "."):gsub("%.lua$", "")) end

local function loadScene(name)
  local scene = composer.scenes[name]
  if scene then return scene end
  scene = require(name)
  if type(scene) ~= "table" or not scene.dispatchEvent then
    error("composer: o módulo '" .. name .. "' precisa retornar a cena criada com composer.newScene()", 3)
  end
  composer.scenes[name] = scene
  scene._name = name
  return scene
end

local function ensureView(scene, params)
  if scene.view and rawget(scene.view, "_p") and not rawget(scene.view, "_p").removed then return end
  scene.view = display.newGroup(composer.stage)
  scene.view.isVisible = false
  scene:dispatchEvent({ name = "create", params = params })
end

local function send(scene, name, phase, extra)
  local ev = { name = name, phase = phase }
  if extra then for k, v in pairs(extra) do ev[k] = v end end
  scene:dispatchEvent(ev)
end

function composer.getScene(name) return composer.scenes[moduleName(name)] end
function composer.getSceneName(which)
  if which == "previous" then return previous end
  if which == "overlay" then return overlay and overlay._name end
  return current and current._name
end
function composer.setVariable(k, v) composer.vars[k] = v end
function composer.getVariable(k) return composer.vars[k] end

function composer.removeScene(name, shouldRecycle)
  name = moduleName(name)
  local scene = composer.scenes[name]
  if not scene then return end
  if scene == current then
    send(scene, "hide", "will"); if scene.view then scene.view.isVisible = false end; send(scene, "hide", "did")
    current = nil
  end
  if scene.view and rawget(scene.view, "_p") and not rawget(scene.view, "_p").removed then
    scene:dispatchEvent({ name = "destroy" })
    scene.view:removeSelf()
  end
  scene.view = nil
  if not shouldRecycle then
    composer.scenes[name] = nil
    package.loaded[name] = nil
  end
end
function composer.removeHidden(shouldRecycle)
  for name, scene in pairs(composer.scenes) do
    if scene ~= current and scene ~= overlay then composer.removeScene(name, shouldRecycle) end
  end
end
function composer.loadScene(name, doNotLoadView, params)
  name = moduleName(name)
  local scene = loadScene(name)
  if not doNotLoadView then ensureView(scene, params) end
  return scene
end

local W = function() return display.actualContentWidth end
local H = function() return display.actualContentHeight end
local effects = {
  fade = function(old, new, t) return { out = { alpha = 0, time = t / 2 }, inn = { alpha = 1, time = t / 2, delay = old and t / 2 or 0 }, newStart = { alpha = 0 } } end,
  crossFade = function(old, new, t) return { out = { alpha = 0, time = t }, inn = { alpha = 1, time = t }, newStart = { alpha = 0 } } end,
  slideLeft = function(old, new, t) return { out = { x = -W(), time = t }, inn = { x = 0, time = t }, newStart = { x = W() } } end,
  slideRight = function(old, new, t) return { out = { x = W(), time = t }, inn = { x = 0, time = t }, newStart = { x = -W() } } end,
  slideUp = function(old, new, t) return { out = { y = -H(), time = t }, inn = { y = 0, time = t }, newStart = { y = H() } } end,
  slideDown = function(old, new, t) return { out = { y = H(), time = t }, inn = { y = 0, time = t }, newStart = { y = -H() } } end,
  fromRight = function(old, new, t) return { inn = { x = 0, time = t }, newStart = { x = W() } } end,
  fromLeft = function(old, new, t) return { inn = { x = 0, time = t }, newStart = { x = -W() } } end,
  fromTop = function(old, new, t) return { inn = { y = 0, time = t }, newStart = { y = -H() } } end,
  fromBottom = function(old, new, t) return { inn = { y = 0, time = t }, newStart = { y = H() } } end,
  zoomOutIn = function(old, new, t) return { out = { xScale = 0.001, yScale = 0.001, time = t / 2 }, inn = { xScale = 1, yScale = 1, time = t / 2, delay = t / 2 }, newStart = { xScale = 0.001, yScale = 0.001 } } end,
  zoomInOutFade = function(old, new, t) return { out = { alpha = 0, time = t / 2 }, inn = { alpha = 1, time = t / 2, delay = t / 2 }, newStart = { alpha = 0 } } end,
}

local function runTransition(old, new, options, onDone)
  local effect = options.effect
  local t = options.time or 500
  local fx = effect and (effects[effect] or effects.crossFade)
  if effect and not effects[effect] then S.warnOnce("fx:" .. effect, "composer: efeito '" .. effect .. "' aproximado por crossFade no preview web.") end
  if not fx or t <= 0 then onDone(); return end
  local spec = fx(old, new, t)
  local v = new.view
  for k, val in pairs(spec.newStart or {}) do v[k] = val end
  local pending = 0
  local function step()
    pending = pending - 1
    if pending == 0 then onDone() end
  end
  if old and old.view and spec.out then
    pending = pending + 1
    local p = {}; for k, val in pairs(spec.out) do p[k] = val end
    p.onComplete = step
    transition.to(old.view, p)
  end
  pending = pending + 1
  local p = {}; for k, val in pairs(spec.inn) do p[k] = val end
  p.onComplete = step
  transition.to(v, p)
end

local function resetView(v)
  v.x, v.y, v.alpha, v.xScale, v.yScale, v.rotation = 0, 0, 1, 1, 1, 0
end

function composer.gotoScene(name, options, time)
  name = moduleName(name)
  if type(options) == "string" then options = { effect = options, time = time } end
  options = options or {}
  if current and current._name == name then return end
  if busy then S.warnOnce("composerBusy", "composer.gotoScene chamado durante uma transição de cena; a chamada foi ignorada.") return end
  local scene = loadScene(name)
  ensureView(scene, options.params)
  lastParams[name] = options.params
  local old = current
  if overlay then composer.hideOverlay() end
  if old then send(old, "hide", "will") end
  scene.view:toFront()
  resetView(scene.view)
  scene.view.isVisible = true
  send(scene, "show", "will", { params = options.params })
  busy = true
  runTransition(old, scene, options, function()
    busy = false
    if old then
      if old.view then old.view.isVisible = false; resetView(old.view) end
      send(old, "hide", "did")
      previous = old._name
      if composer.recycleOnSceneChange then composer.removeScene(old._name, true) end
    end
    current = scene
    send(scene, "show", "did", { params = options.params })
  end)
  if not old or busy then current = scene end
end

function composer.showOverlay(name, options)
  name = moduleName(name)
  options = options or {}
  if overlay then composer.hideOverlay() end
  local scene = loadScene(name)
  ensureView(scene, options.params)
  overlay = scene
  scene.view:toFront()
  resetView(scene.view)
  scene.view.isVisible = true
  if options.isModal then
    local blocker = display.newRect(scene.view, display.contentCenterX, display.contentCenterY, display.actualContentWidth, display.actualContentHeight)
    blocker.isVisible = false
    blocker.isHitTestable = true
    blocker:toBack()
    local swallow = function() return true end
    blocker:addEventListener("touch", swallow)
    blocker:addEventListener("tap", swallow)
    scene._blocker = blocker
  end
  send(scene, "show", "will", { params = options.params, parent = current })
  runTransition(nil, scene, options, function() send(scene, "show", "did", { params = options.params, parent = current }) end)
end

function composer.hideOverlay(recycle, effect, time)
  local scene = overlay
  if not scene then return end
  overlay = nil
  send(scene, "hide", "will", { parent = current })
  if scene._blocker then display.remove(scene._blocker); scene._blocker = nil end
  if scene.view then scene.view.isVisible = false end
  send(scene, "hide", "did", { parent = current })
  composer.removeScene(scene._name, recycle)
end

function composer.recycleScenes() composer.removeHidden(true) end

-- hot reload: recarrega a cena atual se o arquivo alterado for o módulo dela
function S.reloadScene(name)
  name = moduleName(name)
  local isCurrent = current and current._name == name
  local isOverlay = overlay and overlay._name == name
  if isOverlay then composer.hideOverlay(false) end
  if composer.scenes[name] and not isCurrent then
    composer.removeScene(name, false)
    return isOverlay and "overlay" or "unloaded"
  end
  if not isCurrent then
    -- não é cena: o JS decide (módulo carregado -> vm.reloadFile preservando estado)
    return "none"
  end
  busy = false
  local params = lastParams[name]
  composer.removeScene(name, false)
  previous = nil
  composer.gotoScene(name, { params = params })
  return "reloaded"
end
function S.currentSceneName() return current and current._name end

package.preload["composer"] = function() return composer end
package.preload["storyboard"] = function()
  S.warnOnce("storyboard", "storyboard é obsoleto; usando composer no lugar.")
  return composer
end
