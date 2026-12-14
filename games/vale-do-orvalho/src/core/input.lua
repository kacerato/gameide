-- Input unificado: teclado, gamepad e toque (joystick virtual + botões contextuais).
-- O jogo consulta AÇÕES (input.pressed('usar')), nunca teclas.
local Screen = require 'src.core.screen'

local I = {
  down = {}, pressedSet = {}, releasedSet = {},
  taps = {},           -- toques/cliques curtos em coordenadas virtuais neste frame
  pointer = { x = -100, y = -100, down = false },
  touchMode = false,   -- mostra controles de toque
  joy = nil,           -- { id, ox, oy, x, y }
  buttons = {},        -- botões virtuais: { id, x, y, r, action, visible }
  touches = {},
  wheel = 0,
  pad = nil,
  padAxis = { x = 0, y = 0 },
}

I.keymap = {
  cima = { 'up', 'w' }, baixo = { 'down', 's' }, esq = { 'left', 'a' }, dir = { 'right', 'd' },
  usar = { 'space', 'j', 'c' }, interagir = { 'e', 'k', 'return', 'kpenter' },
  cancelar = { 'escape', 'backspace', 'x' }, inventario = { 'i', 'tab' }, pausa = { 'escape', 'p' },
  hot_prox = { ']', 'pagedown' }, hot_ant = { '[', 'pageup' },
  correr = { 'lshift', 'rshift' },
  debug = { 'f3' },
}
for i = 1, 10 do I.keymap['hot' .. i] = { tostring(i % 10) } end

I.padmap = {
  usar = { 'a' }, interagir = { 'x' }, cancelar = { 'b' }, inventario = { 'y' }, pausa = { 'start' },
  hot_prox = { 'rightshoulder' }, hot_ant = { 'leftshoulder' },
  cima = { 'dpup' }, baixo = { 'dpdown' }, esq = { 'dpleft' }, dir = { 'dpright' },
}

local keyToActions, padToActions = {}, {}
local function index(map, dst)
  for action, list in pairs(map) do
    for _, k in ipairs(list) do dst[k] = dst[k] or {}; table.insert(dst[k], action) end
  end
end
index(I.keymap, keyToActions)
index(I.padmap, padToActions)

local function press(action) if not I.down[action] then I.pressedSet[action] = true end I.down[action] = (I.down[action] or 0) + 1 end
local function release(action)
  if I.down[action] then
    I.down[action] = I.down[action] - 1
    if I.down[action] <= 0 then I.down[action] = nil I.releasedSet[action] = true end
  end
end

function I.pressed(a) return I.pressedSet[a] == true end
function I.isDown(a) return I.down[a] ~= nil end
function I.released(a) return I.releasedSet[a] == true end
function I.consume(a) I.pressedSet[a] = nil end

--- vetor de movimento normalizado
function I.axis()
  local x, y = 0, 0
  if I.isDown('esq') then x = x - 1 end
  if I.isDown('dir') then x = x + 1 end
  if I.isDown('cima') then y = y - 1 end
  if I.isDown('baixo') then y = y + 1 end
  if math.abs(I.padAxis.x) > 0.25 or math.abs(I.padAxis.y) > 0.25 then x, y = I.padAxis.x, I.padAxis.y end
  if I.joy then
    local dx, dy = I.joy.x - I.joy.ox, I.joy.y - I.joy.oy
    local d = math.sqrt(dx * dx + dy * dy)
    if d > 3 then x, y = dx / math.max(d, 18), dy / math.max(d, 18) end
  end
  local len = math.sqrt(x * x + y * y)
  if len > 1 then x, y = x / len, y / len end
  return x, y
end

function I.endFrame()
  I.pressedSet = {}
  I.releasedSet = {}
  I.taps = {}
  I.wheel = 0
  I.pointer.moved = false
end

--- consome um toque dentro do retângulo (coords virtuais)
function I.tapIn(x, y, w, h)
  for i, t in ipairs(I.taps) do
    if t.x >= x and t.x < x + w and t.y >= y and t.y < y + h then
      table.remove(I.taps, i)
      return true, t.x, t.y
    end
  end
  return false
end

-- teclado ------------------------------------------------------------------
function I.keypressed(key)
  I.touchMode = false
  for _, a in ipairs(keyToActions[key] or {}) do press(a) end
end
function I.keyreleased(key)
  for _, a in ipairs(keyToActions[key] or {}) do release(a) end
end

-- gamepad ------------------------------------------------------------------
function I.gamepadpressed(_, b) I.touchMode = false for _, a in ipairs(padToActions[b] or {}) do press(a) end end
function I.gamepadreleased(_, b) for _, a in ipairs(padToActions[b] or {}) do release(a) end end
function I.gamepadaxis(_, axis, v)
  if axis == 'leftx' then I.padAxis.x = v elseif axis == 'lefty' then I.padAxis.y = v end
end

-- botões virtuais ----------------------------------------------------------
function I.setButton(id, x, y, r, action, visible)
  local b = I.buttons[id] or { id = id }
  b.w, b.h = nil, nil
  b.x, b.y, b.r, b.action, b.visible = x, y, r, action, visible ~= false
  I.buttons[id] = b
  return b
end

local function hitButton(vx, vy)
  for _, b in pairs(I.buttons) do
    if b.visible then
      if b.w then
        if math.abs(vx - b.x) <= b.w / 2 and math.abs(vy - b.y) <= b.h / 2 then return b end
      else
        local dx, dy = vx - b.x, vy - b.y
        if dx * dx + dy * dy <= b.r * b.r then return b end
      end
    end
  end
end

-- área do joystick: metade esquerda da tela, abaixo do HUD
function I.joyZone(vx, vy) return vx >= Screen.safe.l and vx < Screen.w * 0.40 and vy > 44 and vy < Screen.h - Screen.safe.b - 34 end
I.joyEnabled = true -- desligado quando um menu está aberto

local function pointerDown(id, vx, vy)
  local b = hitButton(vx, vy)
  if b and I.touchMode then
    I.touches[id] = { kind = 'button', button = b }
    b.held = true
    press(b.action)
    return
  end
  -- joystick órfão (o dedo que o criou já não está na tela): libera
  if I.joy and not I.touches[I.joy.id] then I.joy = nil end
  if I.touchMode and I.joyEnabled and not I.joy and I.joyZone(vx, vy) then
    I.joy = { id = id, ox = vx, oy = vy, x = vx, y = vy }
    I.touches[id] = { kind = 'joy', sx = vx, sy = vy, t = love.timer.getTime() }
    return
  end
  I.touches[id] = { kind = 'tap', sx = vx, sy = vy, t = love.timer.getTime() }
end

local function pointerMove(id, vx, vy)
  local t = I.touches[id]
  if not t then return end
  if t.kind == 'joy' and I.joy then
    local dx, dy = vx - I.joy.ox, vy - I.joy.oy
    local d = math.sqrt(dx * dx + dy * dy)
    if d > 22 then I.joy.ox, I.joy.oy = vx - dx / d * 22, vy - dy / d * 22 end
    I.joy.x, I.joy.y = vx, vy
  end
  t.x, t.y = vx, vy
end

local function pointerUp(id, vx, vy)
  local t = I.touches[id]
  I.touches[id] = nil
  -- nenhum dedo na tela: nada pode continuar pressionado
  if next(I.touches) == nil then
    if I.joy and (not t or t.kind ~= 'joy') then I.joy = nil end
    for _, b in pairs(I.buttons) do if b.held and (not t or t.button ~= b) then b.held = false release(b.action) end end
  end
  if not t then return end
  if t.kind == 'button' then
    t.button.held = false
    release(t.button.action)
  elseif t.kind == 'joy' then
    I.joy = nil
    -- toque curto no joystick conta como toque normal (ex.: tocar no mundo)
    if math.abs(vx - t.sx) < 4 and math.abs(vy - t.sy) < 4 and love.timer.getTime() - t.t < 0.25 then
      I.taps[#I.taps + 1] = { x = vx, y = vy }
    end
  else
    if math.abs(vx - t.sx) < 8 and math.abs(vy - t.sy) < 8 then I.taps[#I.taps + 1] = { x = vx, y = vy } end
  end
end

function I.touchpressed(id, x, y)
  I.touchMode = true
  local vx, vy = Screen.toVirtual(x, y)
  pointerDown(id, vx, vy)
end
function I.touchmoved(id, x, y) pointerMove(id, Screen.toVirtual(x, y)) end
function I.touchreleased(id, x, y) pointerUp(id, Screen.toVirtual(x, y)) end

-- mouse (desktop): cliques viram toques; sem joystick, a não ser no modo toque
function I.mousepressed(x, y, button, istouch)
  if istouch then return end
  local vx, vy = Screen.toVirtual(x, y)
  I.pointer.down = true
  if button == 2 then press('interagir') I.touches.mouse2 = { kind = 'mouse2' } return end
  pointerDown('mouse', vx, vy)
end
function I.mousemoved(x, y, _, _, istouch)
  if istouch then return end
  local vx, vy = Screen.toVirtual(x, y)
  I.pointer.x, I.pointer.y = vx, vy
  I.pointer.moved = true
  pointerMove('mouse', vx, vy)
end
function I.mousereleased(x, y, button, istouch)
  if istouch then return end
  I.pointer.down = false
  if button == 2 then if I.touches.mouse2 then I.touches.mouse2 = nil release('interagir') end return end
  pointerUp('mouse', Screen.toVirtual(x, y))
end
function I.wheelmoved(_, y) I.wheel = I.wheel + y end

function I.joystickadded(j) if j:isGamepad() then I.pad = j end end

-- solta tudo (ex.: ao perder o foco)
function I.reset()
  I.down, I.pressedSet, I.releasedSet, I.touches, I.joy = {}, {}, {}, {}, nil
  for _, b in pairs(I.buttons) do b.held = false end
end

return I
