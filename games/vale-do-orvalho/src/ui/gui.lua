-- GUI imediata para menus: botões registrados a cada frame; navegação espacial por teclado/gamepad
-- (setas/WASD/D-pad escolhem o vizinho mais próximo na direção) e toque/clique direto.
local Input = require 'src.core.input'
local Assets = require 'src.core.assets'
local Text = require 'src.ui.text'
local Panel = require 'src.ui.panel'

local Gui = { items = {}, prev = {}, focus = nil, scope = nil, hover = nil }

function Gui.begin(scope)
  if Gui.scope ~= scope then Gui.focus = nil Gui.scope = scope end
  Gui.prev = Gui.items
  Gui.items = {}
end

local function center(r) return r.x + r.w / 2, r.y + r.h / 2 end

--- navegação entre os itens registrados no frame anterior
function Gui.navigate()
  local items = Gui.prev
  if #items == 0 then return end
  local cur
  for _, it in ipairs(items) do if it.id == Gui.focus then cur = it end end
  if not cur then
    if not Input.touchMode then Gui.focus = items[1].id end
    cur = items[1]
  end
  local dirs = { { 'cima', 0, -1 }, { 'baixo', 0, 1 }, { 'esq', -1, 0 }, { 'dir', 1, 0 } }
  for _, d in ipairs(dirs) do
    if Input.pressed(d[1]) then
      Input.touchMode = false
      local cx, cy = center(cur)
      local best, bs
      for _, it in ipairs(items) do
        if it ~= cur and not it.skip then
          local x, y = center(it)
          local dx, dy = x - cx, y - cy
          local along = dx * d[2] + dy * d[3]
          if along > 1 then
            local across = math.abs(dx * d[3]) + math.abs(dy * d[2])
            local score = along + across * 2.2
            if not best or score < bs then best, bs = it, score end
          end
        end
      end
      if best then Gui.focus = best.id end
    end
  end
end

--- registra uma área clicável; retorna pressionado, focado
function Gui.hit(id, x, y, w, h, opts)
  opts = opts or {}
  local r = { id = id, x = x, y = y, w = w, h = h, skip = opts.skip }
  Gui.items[#Gui.items + 1] = r
  local focused = Gui.focus == id and not Input.touchMode
  local px, py = Input.pointer.x, Input.pointer.y
  local hovered = px >= x and px < x + w and py >= y and py < y + h
  if hovered and not Input.touchMode and Input.pointer.moved then Gui.focus = id end
  local pressed = false
  if Input.tapIn(x, y, w, h) then pressed = true Gui.focus = id end
  if focused and (Input.pressed('usar') or Input.pressed('interagir')) and not opts.noKey then
    pressed = true
    Input.consume('usar') Input.consume('interagir')
  end
  return pressed, focused or (hovered and not Input.touchMode)
end

--- botão desenhado (painel + texto/ícone)
function Gui.button(id, x, y, w, h, label, opts)
  opts = opts or {}
  local pressed, focused = Gui.hit(id, x, y, w, h, opts)
  local style = opts.style or (focused and 'ativo' or 'papel')
  if opts.disabled then style = 'encaixe' end
  Panel.draw(style, x, y, w, h)
  local tx = x + w / 2
  if opts.icon then
    Assets.drawRef(opts.icon, x + 4, y + math.floor((h - 16) / 2))
    Text.print(label, x + 22, y + math.floor((h - 8) / 2), opts.disabled and Text.C.apagado or Text.C.tinta)
  else
    Text.printc(label, tx, y + math.floor((h - 8) / 2), opts.disabled and Text.C.apagado or Text.C.tinta)
  end
  if opts.disabled then return false, focused end
  return pressed, focused
end

function Gui.setFocus(id) Gui.focus = id end
function Gui.isFocused(id) return Gui.focus == id and not Input.touchMode end

return Gui
