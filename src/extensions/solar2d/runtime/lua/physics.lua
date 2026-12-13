-- [solar2d physics] wrapper Lua sobre o motor JS simplificado
local S = __solar
local N = S.N
local getters, setters = S.getters, S.setters
local rawget, type, pairs = rawget, type, pairs

local physics = {}
S.physics = physics
local bodies = {}      -- bodyId -> obj
local started, paused = false, false
local drawMode = "normal"
local scale = 30

function physics.start(noSleep) started = true; paused = false; N.physStart() end
function physics.pause() paused = true end
function physics.stop()
  for id, o in pairs(bodies) do physics.removeBody(o) end
  started = false
end
function physics.setGravity(gx, gy) N.physGravity(gx or 0, gy or 9.8) end
function physics.getGravity() return N.physGetGravity(0), N.physGetGravity(1) end
function physics.setScale(s) scale = s or 30; N.physScale(scale) end
function physics.getScale() return scale end
function physics.setDrawMode(m) drawMode = m or "normal" end
function physics.getDrawMode() return drawMode end
function physics.setPositionIterations() end
function physics.setVelocityIterations() end
function physics.setContinuous() end
function physics.setTimeStep() end
function physics.setAverageCollisionPositions() end
function physics.setReportCollisionsInContentCoordinates() end
function physics.setDebugErrorsEnabled() end
function physics.setMKS() end
function physics.engineVersion() return "GameIDE web (simplificado)" end

local function jointStub(kind)
  S.warnOnce("joint", "physics.newJoint: joints não são suportados no preview web (o objeto retornado não tem efeito).")
  local j = { jointType = kind }
  function j:removeSelf() end
  function j:getAnchorA() return 0, 0 end
  function j:getAnchorB() return 0, 0 end
  function j:setRotationLimits() end
  function j:setLimits() end
  function j:getReactionForce() return 0, 0 end
  return j
end
function physics.newJoint(kind) return jointStub(kind) end
function physics.rayCast() S.warnOnce("rayCast", "physics.rayCast não é suportado no preview web."); return nil end
function physics.reflectRay() return nil end
function physics.queryRegion(x1, y1, x2, y2)
  local out = {}
  for id, o in pairs(bodies) do
    local b = o.contentBounds
    if b.xMax >= x1 and b.xMin <= x2 and b.yMax >= y1 and b.yMin <= y2 then out[#out + 1] = o end
  end
  return #out > 0 and out or false
end

local function addShape(o, p, id, el)
  el = el or {}
  local density, friction, bounce = el.density or 1, el.friction or 0.3, el.bounce or 0
  local f = el.filter or {}
  local cat, mask, group = f.categoryBits or 1, f.maskBits or 0xFFFF, f.groupIndex or 0
  local sensor = el.isSensor and true or false
  local sx, sy = math.abs(o.xScale), math.abs(o.yScale)
  if el.radius then
    N.physShape(id, "circle", 0, 0, el.radius, 0, 0, density, friction, bounce, sensor, cat, mask, group)
  elseif el.box then
    local bx = el.box
    N.physShape(id, "rect", (bx.halfWidth or 0) * 2, (bx.halfHeight or 0) * 2, 0, bx.x or 0, bx.y or 0, density, friction, bounce, sensor, cat, mask, group, bx.angle or 0)
  elseif el.shape or el.outline then
    local pts = el.shape or el.outline
    N.physPoly(id, table.concat(pts, ","), density, friction, bounce, sensor, cat, mask, group)
  elseif el.chain then
    N.physChain(id, table.concat(el.chain, ","), el.connectFirstAndLastChainVertex and true or false, density, friction, bounce, sensor, cat, mask, group)
  else
    local w, h = p.w * sx, p.h * sy
    if p.kind == "line" then
      N.physShape(id, "rect", math.max(p.w, 1), math.max(p.h, 1), 0, (p.minX + p.maxX) / 2, (p.minY + p.maxY) / 2, density, friction, bounce, sensor, cat, mask, group)
    else
      N.physShape(id, "rect", w, h, 0, (0.5 - o.anchorX) * w, (0.5 - o.anchorY) * h, density, friction, bounce, sensor, cat, mask, group)
    end
  end
end

function physics.addBody(o, ...)
  if not started then error("physics.addBody: chame physics.start() antes", 2) end
  if not S.isDisplayObject(o) then error("physics.addBody: objeto inválido", 2) end
  local p = rawget(o, "_p")
  if p.body then physics.removeBody(o) end
  local args = { ... }
  local bodyType = "dynamic"
  if type(args[1]) == "string" then bodyType = table.remove(args, 1) end
  local id = N.physAdd(bodyType, o.x, o.y, o.rotation)
  p.body = id
  p.bx, p.by, p.br = o.x, o.y, o.rotation
  bodies[id] = o
  if #args == 0 then args = { {} } end
  for i = 1, #args do addShape(o, p, id, args[i]) end
  return true
end

function physics.removeBody(o)
  local p = type(o) == "table" and rawget(o, "_p")
  if not p or not p.body then return false end
  N.physRemove(p.body)
  bodies[p.body] = nil
  p.body = nil
  return true
end
S.physicsRemove = physics.removeBody

-- propriedades de corpo
local bodyProps = { bodyType = true, isSensor = true, gravityScale = true, linearDamping = true, angularDamping = true,
  angularVelocity = true, isFixedRotation = true, isAwake = true, isBullet = true, isBodyActive = true, isSleepingAllowed = true, mass = true }
for k in pairs(bodyProps) do
  getters[k] = function(o, p) if p.body then return N.physGet(p.body, k) end end
  setters[k] = function(o, p, v) if not p.body then return false end if k ~= "mass" then N.physSet(p.body, k, v) end end
end

local Obj = S.Obj
function Obj.setLinearVelocity(o, vx, vy) local p = rawget(o, "_p"); if p.body then N.physSet(p.body, "vx", vx or 0); N.physSet(p.body, "vy", vy or 0) end end
function Obj.getLinearVelocity(o) local p = rawget(o, "_p"); if p.body then return N.physGet(p.body, "vx"), N.physGet(p.body, "vy") end return 0, 0 end
function Obj.applyForce(o, fx, fy, px, py) local p = rawget(o, "_p"); if p.body then N.physForce(p.body, fx or 0, fy or 0, px, py) end end
function Obj.applyLinearImpulse(o, ix, iy, px, py) local p = rawget(o, "_p"); if p.body then N.physImpulse(p.body, ix or 0, iy or 0, px, py) end end
function Obj.applyTorque(o, t) local p = rawget(o, "_p"); if p.body then N.physTorque(p.body, t or 0) end end
function Obj.applyAngularImpulse(o, t) local p = rawget(o, "_p"); if p.body then N.physAngularImpulse(p.body, t or 0) end end
function Obj.resetMassData(o) end
function Obj.getMassWorldCenter(o) return o.x, o.y end
function Obj.getMassLocalCenter(o) return 0, 0 end
function Obj.getWorldVector(o, x, y) return x, y end
function Obj.getInertia(o) return 1 end

local function element(o, idx)
  return idx
end

function S.updatePhysics(dt)
  if not started or paused then return end
  for id, o in pairs(bodies) do
    local p = rawget(o, "_p")
    if not p or p.removed then bodies[id] = nil; N.physRemove(id)
    elseif o.x ~= p.bx or o.y ~= p.by or o.rotation ~= p.br then
      N.physTeleport(id, o.x, o.y, o.rotation)
    end
  end
  local n = N.physStep(dt)
  for id, o in pairs(bodies) do
    local p = rawget(o, "_p")
    local x, y, r = N.physGet(id, "x"), N.physGet(id, "y"), N.physGet(id, "rotation")
    rawset(o, "x", x); rawset(o, "y", y); rawset(o, "rotation", r)
    p.bx, p.by, p.br = x, y, r
  end
  for i = 0, n - 1 do
    local ev = N.physEvent(i)
    local phase, a, b, ea, eb, cx, cy = ev:match("^(%a+)|(%d+)|(%d+)|(%d+)|(%d+)|([%-%d%.e]+)|([%-%d%.e]+)$")
    local oa, ob = bodies[tonumber(a)], bodies[tonumber(b)]
    if oa and ob then
      ea, eb, cx, cy = tonumber(ea), tonumber(eb), tonumber(cx), tonumber(cy)
      local contact = { isEnabled = true, isTouching = phase == "began", friction = 0, bounce = 0 }
      if S.hasListener(oa, "collision") then
        S.Events.dispatchEvent(oa, { name = "collision", phase = phase, target = oa, other = ob, selfElement = ea, otherElement = eb, x = cx, y = cy, contact = contact })
      end
      if rawget(ob, "_p") and S.hasListener(ob, "collision") then
        S.Events.dispatchEvent(ob, { name = "collision", phase = phase, target = ob, other = oa, selfElement = eb, otherElement = ea, x = cx, y = cy, contact = contact })
      end
      Runtime:dispatchEvent({ name = "collision", phase = phase, object1 = oa, object2 = ob, element1 = ea, element2 = eb, x = cx, y = cy, contact = contact })
    end
  end
end

-- desenho de depuração (setDrawMode "hybrid"/"debug")
S.afterRender = function(s)
  if drawMode == "normal" or not started then return end
  for id, o in pairs(bodies) do
    local p = rawget(o, "_p")
    local par = p and p.parent and rawget(p.parent, "_p")
    if par and par.ma then N.physDebugDraw(id, par.ma, par.mb, par.mc, par.md, par.me, par.mf) end
  end
end

function S.resetPhysics()
  bodies = {}
  started, paused, drawMode, scale = false, false, "normal", 30
  N.physReset()
end

package.preload["physics"] = function() return physics end
