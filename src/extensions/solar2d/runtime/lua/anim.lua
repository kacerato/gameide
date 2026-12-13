-- [solar2d anim] easing, transition, timer, image sheets, sprites, emitters
local S = __solar
local N = S.N
local Obj, getters, setters = S.Obj, S.getters, S.setters
local sin, cos, sqrt, abs, pi, floor, min, max, random = math.sin, math.cos, math.sqrt, math.abs, math.pi, math.floor, math.min, math.max, math.random
local rawget, type, pairs, tremove = rawget, type, pairs, table.remove

---------------------------------------------------------------- easing  f(t, tMax, start, delta)
easing = {}
function easing.linear(t, d, b, c) return c * t / d + b end
local function pw(n)
  local i = function(t, d, b, c) t = t / d; return c * t ^ n + b end
  local o = function(t, d, b, c) t = t / d - 1; if n % 2 == 0 then return -c * (t ^ n - 1) + b end return c * (t ^ n + 1) + b end
  local io = function(t, d, b, c)
    t = t / (d / 2)
    if t < 1 then return c / 2 * t ^ n + b end
    t = t - 2
    if n % 2 == 0 then return -c / 2 * (t ^ n - 2) + b end
    return c / 2 * (t ^ n + 2) + b
  end
  return i, o, io
end
easing.inQuad, easing.outQuad, easing.inOutQuad = pw(2)
easing.inCubic, easing.outCubic, easing.inOutCubic = pw(3)
easing.inQuart, easing.outQuart, easing.inOutQuart = pw(4)
easing.inQuint, easing.outQuint, easing.inOutQuint = pw(5)
function easing.inSine(t, d, b, c) return -c * cos(t / d * (pi / 2)) + c + b end
function easing.outSine(t, d, b, c) return c * sin(t / d * (pi / 2)) + b end
function easing.inOutSine(t, d, b, c) return -c / 2 * (cos(pi * t / d) - 1) + b end
function easing.inExpo(t, d, b, c) if t == 0 then return b end return c * 2 ^ (10 * (t / d - 1)) + b - c * 0.001 end
function easing.outExpo(t, d, b, c) if t == d then return b + c end return c * 1.001 * (-(2 ^ (-10 * t / d)) + 1) + b end
function easing.inOutExpo(t, d, b, c)
  if t == 0 then return b end
  if t == d then return b + c end
  t = t / (d / 2)
  if t < 1 then return c / 2 * 2 ^ (10 * (t - 1)) + b - c * 0.0005 end
  return c / 2 * 1.0005 * (-(2 ^ (-10 * (t - 1))) + 2) + b
end
function easing.inCirc(t, d, b, c) t = t / d; return -c * (sqrt(1 - t * t) - 1) + b end
function easing.outCirc(t, d, b, c) t = t / d - 1; return c * sqrt(1 - t * t) + b end
function easing.inOutCirc(t, d, b, c)
  t = t / (d / 2)
  if t < 1 then return -c / 2 * (sqrt(1 - t * t) - 1) + b end
  t = t - 2
  return c / 2 * (sqrt(1 - t * t) + 1) + b
end
local BACK = 1.70158
function easing.inBack(t, d, b, c, s) s = s or BACK; t = t / d; return c * t * t * ((s + 1) * t - s) + b end
function easing.outBack(t, d, b, c, s) s = s or BACK; t = t / d - 1; return c * (t * t * ((s + 1) * t + s) + 1) + b end
function easing.inOutBack(t, d, b, c, s)
  s = (s or BACK) * 1.525
  t = t / (d / 2)
  if t < 1 then return c / 2 * (t * t * ((s + 1) * t - s)) + b end
  t = t - 2
  return c / 2 * (t * t * ((s + 1) * t + s) + 2) + b
end
function easing.outBounce(t, d, b, c)
  t = t / d
  if t < 1 / 2.75 then return c * (7.5625 * t * t) + b
  elseif t < 2 / 2.75 then t = t - 1.5 / 2.75; return c * (7.5625 * t * t + 0.75) + b
  elseif t < 2.5 / 2.75 then t = t - 2.25 / 2.75; return c * (7.5625 * t * t + 0.9375) + b end
  t = t - 2.625 / 2.75
  return c * (7.5625 * t * t + 0.984375) + b
end
function easing.inBounce(t, d, b, c) return c - easing.outBounce(d - t, d, 0, c) + b end
function easing.inOutBounce(t, d, b, c)
  if t < d / 2 then return easing.inBounce(t * 2, d, 0, c) * 0.5 + b end
  return easing.outBounce(t * 2 - d, d, 0, c) * 0.5 + c * 0.5 + b
end
function easing.inElastic(t, d, b, c, a, p)
  if t == 0 then return b end
  t = t / d
  if t == 1 then return b + c end
  p = p or d * 0.3
  local s
  if not a or a < abs(c) then a = c; s = p / 4 else s = p / (2 * pi) * math.asin(c / a) end
  t = t - 1
  return -(a * 2 ^ (10 * t) * sin((t * d - s) * (2 * pi) / p)) + b
end
function easing.outElastic(t, d, b, c, a, p)
  if t == 0 then return b end
  t = t / d
  if t == 1 then return b + c end
  p = p or d * 0.3
  local s
  if not a or a < abs(c) then a = c; s = p / 4 else s = p / (2 * pi) * math.asin(c / a) end
  return a * 2 ^ (-10 * t) * sin((t * d - s) * (2 * pi) / p) + c + b
end
function easing.inOutElastic(t, d, b, c, a, p)
  if t == 0 then return b end
  t = t / (d / 2)
  if t == 2 then return b + c end
  p = p or d * (0.3 * 1.5)
  local s
  if not a or a < abs(c) then a = c; s = p / 4 else s = p / (2 * pi) * math.asin(c / a) end
  t = t - 1
  if t < 0 then return -0.5 * (a * 2 ^ (10 * t) * sin((t * d - s) * (2 * pi) / p)) + b end
  return a * 2 ^ (-10 * t) * sin((t * d - s) * (2 * pi) / p) * 0.5 + c + b
end
local function outIn(o, i)
  return function(t, d, b, c)
    if t < d / 2 then return o(t * 2, d, b, c / 2) end
    return i(t * 2 - d, d, b + c / 2, c / 2)
  end
end
easing.outInQuad = outIn(easing.outQuad, easing.inQuad)
easing.outInCubic = outIn(easing.outCubic, easing.inCubic)
easing.outInQuart = outIn(easing.outQuart, easing.inQuart)
easing.outInQuint = outIn(easing.outQuint, easing.inQuint)
easing.outInSine = outIn(easing.outSine, easing.inSine)
easing.outInExpo = outIn(easing.outExpo, easing.inExpo)
easing.outInCirc = outIn(easing.outCirc, easing.inCirc)
easing.outInBack = outIn(easing.outBack, easing.inBack)
easing.outInBounce = outIn(easing.outBounce, easing.inBounce)
easing.outInElastic = outIn(easing.outElastic, easing.inElastic)
function easing.continuousLoop(t, d, b, c)
  local half = d / 2
  if t < half then return c * t / half + b end
  return c * (d - t) / half + b
end

---------------------------------------------------------------- timer
timer = {}
local timers = {}

function timer.performWithDelay(delay, listener, iterations, tag)
  if type(listener) ~= "function" and type(listener) ~= "table" then error("timer.performWithDelay: listener inválido", 2) end
  if type(iterations) == "string" then tag, iterations = iterations, 1 end
  iterations = iterations or 1
  local h = { _isTimer = true, _delay = max(0, delay or 0), _listener = listener, _iterations = iterations,
    _count = 0, _tag = tag, _next = S.time + max(0, delay or 0) }
  timers[#timers + 1] = h
  return h
end

local function eachTimer(arg, fn)
  if arg == nil or type(arg) == "string" then
    for i = #timers, 1, -1 do local h = timers[i]; if arg == nil or h._tag == arg then fn(h, i) end end
  else
    for i = #timers, 1, -1 do if timers[i] == arg then fn(arg, i) return end end
  end
end

function timer.cancel(arg)
  local remaining, iter
  eachTimer(arg, function(h, i)
    remaining = h._paused and h._remaining or max(0, h._next - S.time)
    iter = h._iterations
    h._cancelled = true
    tremove(timers, i)
  end)
  return remaining, iter
end
function timer.cancelAll() timer.cancel(nil) end
function timer.pause(arg)
  local rem
  eachTimer(arg, function(h)
    if not h._paused then h._paused = true; h._remaining = max(0, h._next - S.time); rem = h._remaining end
  end)
  return rem
end
function timer.pauseAll() timer.pause(nil) end
function timer.resume(arg)
  local rem
  eachTimer(arg, function(h)
    if h._paused then h._paused = false; h._next = S.time + h._remaining; rem = h._remaining end
  end)
  return rem
end
function timer.resumeAll() timer.resume(nil) end
function S.resetTimers() timers = {} end

function S.updateTimers(now)
  local list = { table.unpack(timers) }
  for i = 1, #list do
    local h = list[i]
    if not h._paused and not h._cancelled and now >= h._next then
      h._count = h._count + 1
      local infinite = h._iterations <= 0
      if not infinite and h._count >= h._iterations then
        h._cancelled = true
        for j = #timers, 1, -1 do if timers[j] == h then tremove(timers, j) break end end
      else
        h._next = h._next + h._delay
        if h._next < now then h._next = now + h._delay end
      end
      local ev = { name = "timer", source = h, count = h._count, time = now }
      local l = h._listener
      if type(l) == "function" then S.call(l, "timer", ev) else local f = l.timer; if f then S.call(f, "timer", l, ev) end end
    end
  end
end

---------------------------------------------------------------- transition
transition = {}
local tweens = {}
local reserved = { time = true, delay = true, delta = true, iterations = true, tag = true, transition = true,
  onStart = true, onComplete = true, onPause = true, onResume = true, onCancel = true, onRepeat = true, generateId = true }

local function isRemoved(t)
  local p = type(t) == "table" and rawget(t, "_p")
  return p and p.removed
end

local function callCb(cb, target)
  if type(cb) == "function" then S.call(cb, "transition", target)
  elseif type(cb) == "table" then local f = cb.onComplete; if f then S.call(f, "transition", cb, target) end end
end

local function newTween(target, params, from)
  if type(target) ~= "table" then error("transition: alvo inválido", 3) end
  if type(params) ~= "table" then error("transition: params deve ser uma tabela", 3) end
  local tw = { _isTween = true, target = target, params = params, props = {},
    time = params.time or 500, delay = params.delay or 0, ease = params.transition or easing.linear,
    iterations = params.iterations or 1, tag = params.tag, started = false, from = from, done = 0 }
  tw.startAt = S.time + tw.delay
  tweens[#tweens + 1] = tw
  return tw
end

local function begin(tw)
  local target, params = tw.target, tw.params
  tw.props = {}
  for k, v in pairs(params) do
    if not reserved[k] and type(v) == "number" then
      local cur = target[k]
      if type(cur) == "number" then
        local finish = params.delta and (cur + v) or v
        if tw.from then
          tw.props[k] = { start = finish, delta = cur - finish }
          target[k] = finish
        else
          tw.props[k] = { start = cur, delta = finish - cur }
        end
      end
    end
  end
  tw.started = true
  tw.t0 = tw.startAt
  if params.onStart and tw.done == 0 then callCb(params.onStart, target) end
end

function transition.to(target, params) return newTween(target, params, false) end
function transition.from(target, params) return newTween(target, params, true) end

local function eachTween(arg, fn)
  for i = #tweens, 1, -1 do
    local tw = tweens[i]
    if arg == nil or tw == arg or tw.target == arg or (type(arg) == "string" and tw.tag == arg) then fn(tw, i) end
  end
end
function transition.cancel(arg)
  eachTween(arg, function(tw, i)
    tremove(tweens, i)
    tw.cancelled = true
    if tw.params.onCancel then callCb(tw.params.onCancel, tw.target) end
  end)
end
function transition.cancelAll() transition.cancel(nil) end
function transition.pause(arg)
  eachTween(arg, function(tw)
    if not tw.paused then tw.paused = true; tw.pausedAt = S.time; if tw.params.onPause then callCb(tw.params.onPause, tw.target) end end
  end)
end
function transition.pauseAll() transition.pause(nil) end
function transition.resume(arg)
  eachTween(arg, function(tw)
    if tw.paused then
      tw.paused = false
      local dt = S.time - tw.pausedAt
      tw.startAt = tw.startAt + dt
      if tw.t0 then tw.t0 = tw.t0 + dt end
      if tw.params.onResume then callCb(tw.params.onResume, tw.target) end
    end
  end)
end
function transition.resumeAll() transition.resume(nil) end
function S.resetTweens() tweens = {} end

local function withProps(params, extra)
  local p = {}
  for k, v in pairs(params or {}) do p[k] = v end
  for k, v in pairs(extra) do if p[k] == nil then p[k] = v end end
  return p
end
function transition.fadeIn(t, params) return transition.to(t, withProps(params, { alpha = 1 })) end
function transition.fadeOut(t, params) return transition.to(t, withProps(params, { alpha = 0 })) end
function transition.moveTo(t, params) return transition.to(t, params) end
function transition.moveBy(t, params) local p = withProps(params, {}); p.delta = true; return transition.to(t, p) end
function transition.scaleTo(t, params) return transition.to(t, params) end
function transition.scaleBy(t, params) local p = withProps(params, {}); p.delta = true; return transition.to(t, p) end
function transition.blink(t, params)
  local p = withProps(params, { alpha = 0, iterations = -1, transition = easing.continuousLoop })
  return transition.to(t, p)
end
function transition.dissolve(src, dst, time, delay)
  transition.to(src, { alpha = 0, time = time, delay = delay })
  dst.alpha = 0
  transition.to(dst, { alpha = 1, time = time, delay = delay })
end

function S.updateTweens(now)
  if #tweens == 0 then return end
  local list = { table.unpack(tweens) }
  for i = 1, #list do
    local tw = list[i]
    if not tw.cancelled and not tw.paused then
      if isRemoved(tw.target) then
        tw.cancelled = true
        for j = #tweens, 1, -1 do if tweens[j] == tw then tremove(tweens, j) break end end
      elseif now >= tw.startAt then
        if not tw.started then begin(tw) end
        local elapsed = now - tw.t0
        local d = tw.time
        local t = d <= 0 and d or min(elapsed, d)
        local target = tw.target
        for k, pr in pairs(tw.props) do
          if d <= 0 then target[k] = pr.start + pr.delta else target[k] = tw.ease(t, d, pr.start, pr.delta) end
        end
        if elapsed >= d then
          for k, pr in pairs(tw.props) do target[k] = pr.start + pr.delta end
          tw.done = tw.done + 1
          if tw.iterations > 0 and tw.done >= tw.iterations then
            tw.cancelled = true
            for j = #tweens, 1, -1 do if tweens[j] == tw then tremove(tweens, j) break end end
            if tw.params.onComplete then callCb(tw.params.onComplete, target) end
          else
            for k, pr in pairs(tw.props) do target[k] = pr.start end
            tw.t0 = tw.t0 + max(d, 1)
            if tw.params.onRepeat then callCb(tw.params.onRepeat, target) end
          end
        end
      end
    end
  end
end

---------------------------------------------------------------- image sheets
graphics = graphics or {}
function graphics.newImageSheet(filename, a, b)
  local opts = S.isBaseDir(a) and b or a
  local img = S.imageId(filename)
  if not img then N.log("warn", "graphics.newImageSheet: arquivo '" .. tostring(filename) .. "' não encontrado"); return nil end
  if type(opts) ~= "table" then error("graphics.newImageSheet: options obrigatório", 2) end
  local iw, ih = N.imageW(img), N.imageH(img)
  local frames = {}
  if opts.frames then
    for i, f in ipairs(opts.frames) do
      frames[i] = { x = f.x or 0, y = f.y or 0, w = f.width or 0, h = f.height or 0 }
    end
  else
    local fw, fh = opts.width or iw, opts.height or ih
    local border = opts.border or 0
    local cols = floor((iw + border) / (fw + border))
    local rows = floor((ih + border) / (fh + border))
    local n = opts.numFrames or cols * rows
    for i = 0, n - 1 do
      local cx, cy = i % cols, floor(i / cols)
      frames[i + 1] = { x = cx * (fw + border), y = cy * (fh + border), w = fw, h = fh }
    end
  end
  local sheet = { _isSheet = true, img = img, frames = frames, filename = filename }
  function sheet.getFrameIndex(_, name) return nil end
  return sheet
end
function graphics.newMask() S.warnOnce("newMask", "graphics.newMask não é suportado no preview web."); return {} end
function graphics.newOutline(step, file)
  local id = S.imageId(file)
  if not id then return nil end
  local w, h = N.imageW(id), N.imageH(id)
  return { -w / 2, -h / 2, w / 2, -h / 2, w / 2, h / 2, -w / 2, h / 2 }
end
function graphics.newTexture() S.warnOnce("newTexture", "graphics.newTexture não é suportado no preview web."); return nil end
function graphics.defineEffect() S.warnOnce("defineEffect", "graphics.defineEffect (shaders customizados) não é suportado no preview web.") end
function graphics.undefineEffect() end
function graphics.listEffects() return {} end
function graphics.releaseTextures() end

---------------------------------------------------------------- sprites
local Sprite = setmetatable({}, { __index = Obj })
local sprites = setmetatable({}, { __mode = "k" })

local function seqFrames(seq)
  if seq.frames then return seq.frames end
  local t, s = {}, seq.start or 1
  for i = 0, (seq.count or 1) - 1 do t[#t + 1] = s + i end
  return t
end

local function applyFrame(o, p)
  local seq = p.seq
  local sheet = seq.sheet or p.sheet
  local fi = seq._frames[p.frameIdx]
  local fr = sheet.frames[fi]
  if fr then
    p.img, p.frameRect = sheet.img, fr
    p.w, p.h = fr.w, fr.h
  end
end

local function setSequence(o, name)
  local p = rawget(o, "_p")
  local seq
  if name == nil then seq = p.seqs[1] else
    for _, s in ipairs(p.seqs) do if s.name == name then seq = s break end end
  end
  if not seq then N.log("warn", "sprite:setSequence: sequência '" .. tostring(name) .. "' não existe"); return end
  p.seq = seq
  seq._frames = seq._frames or seqFrames(seq)
  p.frameIdx = 1
  p.dir = 1
  p.loops = 0
  p.playing = false
  applyFrame(o, p)
end
Sprite.setSequence = setSequence
function Sprite.play(o)
  local p = rawget(o, "_p")
  if not p.playing then
    p.playing = true
    p.acc = 0
    p.last = S.time
    S.Events.dispatchEvent(o, { name = "sprite", phase = "began", target = o })
  end
end
function Sprite.pause(o) rawget(o, "_p").playing = false end
function Sprite.setFrame(o, i)
  local p = rawget(o, "_p")
  p.frameIdx = max(1, min(i, #p.seq._frames))
  applyFrame(o, p)
end

getters.frame = function(o, p) if p.kind == "sprite" then return p.frameIdx end end
getters.sequence = function(o, p) if p.kind == "sprite" then return p.seq.name end end
getters.isPlaying = function(o, p) if p.kind == "sprite" then return p.playing end end
getters.numFrames = function(o, p) if p.kind == "sprite" then return #p.seq._frames end end
getters.timeScale = function(o, p) if p.kind == "sprite" then return p.timeScale or 1 end end
setters.timeScale = function(o, p, v) if p.kind ~= "sprite" then return false end p.timeScale = v end

function display.newSprite(...)
  local parent, sheet, seqData = S.parentArg(...)
  if not S.isSheet(sheet) then error("display.newSprite: image sheet inválida", 2) end
  local seqs = seqData
  if type(seqData) ~= "table" then error("display.newSprite: sequenceData obrigatório", 2) end
  if seqData.name or seqData.start or seqData.frames then seqs = { seqData } end
  local o, p = S.newObject("sprite", Sprite, parent, 0, 0)
  p.sheet, p.seqs, p.timeScale = sheet, seqs, 1
  p.draw, p.hit = S.draw.image, "rect"
  p.fillPaint, p.fill = 0, nil
  Obj.setFillColor(o, 1, 1, 1, 1)
  o.strokeWidth = 0
  setSequence(o, nil)
  sprites[o] = true
  return o
end

function S.updateSprites(now)
  for o in pairs(sprites) do
    local p = rawget(o, "_p")
    if not p or p.removed then sprites[o] = nil
    elseif p.playing then
      local seq = p.seq
      local frames = seq._frames
      local n = #frames
      local frameTime = seq.time and (seq.time / n) or (1000 / (display.fps or 30))
      local dt = (now - p.last) * (p.timeScale or 1)
      p.last = now
      p.acc = p.acc + dt
      while p.playing and p.acc >= frameTime do
        p.acc = p.acc - frameTime
        local nxt = p.frameIdx + p.dir
        if nxt > n or nxt < 1 then
          p.loops = p.loops + 1
          local lc = seq.loopCount or 0
          if lc > 0 and p.loops >= lc then
            p.playing = false
            S.Events.dispatchEvent(o, { name = "sprite", phase = "ended", target = o })
            break
          end
          if seq.loopDirection == "bounce" then
            p.dir = -p.dir
            nxt = p.frameIdx + p.dir
            if nxt < 1 or nxt > n then nxt = p.frameIdx end
            S.Events.dispatchEvent(o, { name = "sprite", phase = "bounce", target = o })
          else
            nxt = 1
            S.Events.dispatchEvent(o, { name = "sprite", phase = "loop", target = o })
          end
        else
          S.Events.dispatchEvent(o, { name = "sprite", phase = "next", target = o })
        end
        p.frameIdx = nxt
        applyFrame(o, p)
      end
    end
  end
end
function S.resetSprites() sprites = setmetatable({}, { __mode = "k" }) end

---------------------------------------------------------------- emitters (subconjunto: tipo gravidade)
local Emitter = setmetatable({}, { __index = Obj })
local emitters = setmetatable({}, { __mode = "k" })
function Emitter.start(o) rawget(o, "_p").state = "playing" end
function Emitter.stop(o) rawget(o, "_p").state = "stopped" end
function Emitter.pause(o) rawget(o, "_p").state = "paused" end
getters.state = function(o, p) if p.kind == "emitter" then return p.state end end

local function rnd(v, var) return v + (var or 0) * (random() * 2 - 1) end

local function drawEmitter(o, p, a, b, c, d, e, f, al)
  local parts = p.parts
  for i = 1, #parts do
    local q = parts[i]
    local k = 1 - q.life / q.maxLife
    local size = q.s0 + (q.s1 - q.s0) * k
    local r = q.c0[1] + (q.c1[1] - q.c0[1]) * k
    local g = q.c0[2] + (q.c1[2] - q.c0[2]) * k
    local bb = q.c0[3] + (q.c1[3] - q.c0[3]) * k
    local aa = q.c0[4] + (q.c1[4] - q.c0[4]) * k
    N.drawParticle(a, b, c, d, e, f, al, q.x, q.y, size, r, g, bb, aa, p.tex or -1, p.additive)
  end
end

function display.newEmitter(params, baseDir)
  local o, p = S.newObject("emitter", Emitter, nil, 0, 0)
  local P = params or {}
  p.P, p.parts, p.acc, p.state = P, {}, 0, "playing"
  p.tex = P.textureFileName and S.imageId(P.textureFileName) or nil
  p.additive = (P.blendFuncDestination == 1)
  if (P.emitterType or 0) ~= 0 then S.warnOnce("radialEmitter", "Emitters radiais são aproximados como emitters de gravidade no preview web.") end
  p.draw = drawEmitter
  p.elapsed = 0
  emitters[o] = true
  return o
end

function S.updateEmitters(dt)
  local sec = dt / 1000
  for o in pairs(emitters) do
    local p = rawget(o, "_p")
    if not p or p.removed then emitters[o] = nil
    elseif p.state ~= "paused" then
      local P = p.P
      local parts = p.parts
      local maxP = P.maxParticles or 100
      local life = P.particleLifespan or 1
      if p.state == "playing" then
        p.elapsed = p.elapsed + sec
        if (P.duration or -1) > 0 and p.elapsed > P.duration then p.state = "stopped" end
        local rate = maxP / max(life, 0.01)
        p.acc = p.acc + rate * sec
        while p.acc >= 1 and #parts < maxP do
          p.acc = p.acc - 1
          local ang = math.rad(rnd(P.angle or 0, P.angleVariance))
          local spd = rnd(P.speed or 100, P.speedVariance)
          local ml = max(0.01, rnd(life, P.particleLifespanVariance))
          local function col(prefix)
            return { rnd(P[prefix .. "Red"] or 1, P[prefix .. "VarianceRed"]), rnd(P[prefix .. "Green"] or 1, P[prefix .. "VarianceGreen"]),
              rnd(P[prefix .. "Blue"] or 1, P[prefix .. "VarianceBlue"]), rnd(P[prefix .. "Alpha"] or 1, P[prefix .. "VarianceAlpha"]) }
          end
          parts[#parts + 1] = {
            x = rnd(0, P.sourcePositionVariancex), y = rnd(0, P.sourcePositionVariancey),
            vx = cos(ang) * spd, vy = sin(ang) * spd, life = ml, maxLife = ml, -- ângulo em espaço de tela (y para baixo): -90 = para cima, como o editor de partículas
            s0 = max(0, rnd(P.startParticleSize or 16, P.startParticleSizeVariance)),
            s1 = max(0, rnd(P.finishParticleSize or 4, P.finishParticleSizeVariance)),
            c0 = { P.startColorRed or 1, P.startColorGreen or 1, P.startColorBlue or 1, P.startColorAlpha or 1 },
            c1 = { P.finishColorRed or 1, P.finishColorGreen or 1, P.finishColorBlue or 1, P.finishColorAlpha or 0 },
          }
          if P.startColorVarianceRed then parts[#parts].c0 = col("startColor") end
        end
        if p.acc > 1 then p.acc = 1 end
      end
      local gx, gy = P.gravityx or 0, P.gravityy or 0
      for i = #parts, 1, -1 do
        local q = parts[i]
        q.life = q.life - sec
        if q.life <= 0 then table.remove(parts, i)
        else
          q.vx, q.vy = q.vx + gx * sec, q.vy + gy * sec
          q.x, q.y = q.x + q.vx * sec, q.y + q.vy * sec
        end
      end
    end
  end
end
function S.resetEmitters() emitters = setmetatable({}, { __mode = "k" }) end
