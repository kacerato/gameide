-- Câmera com seguimento suave, limites do mapa e tremor leve.
local U = require 'src.lib.util'
local Screen = require 'src.core.screen'

local Cam = { x = 0, y = 0, shakeT = 0, shakeA = 0, bw = 0, bh = 0 }

function Cam.setBounds(w, h) Cam.bw, Cam.bh = w, h end

local function clampTo(x, y)
  local vw, vh = Screen.w, Screen.h
  if Cam.bw <= vw then x = (Cam.bw - vw) / 2 else x = U.clamp(x, 0, Cam.bw - vw) end
  if Cam.bh <= vh then y = (Cam.bh - vh) / 2 + 14 else y = U.clamp(y, 0, Cam.bh - vh + 24) end -- a barra rápida cobre o rodapé
  return x, y
end

function Cam.snap(tx, ty) Cam.x, Cam.y = clampTo(tx - Screen.w / 2, ty - Screen.h / 2) end

function Cam.follow(tx, ty, dt)
  local gx, gy = clampTo(tx - Screen.w / 2, ty - Screen.h / 2)
  Cam.x = U.damp(Cam.x, gx, 10, dt)
  Cam.y = U.damp(Cam.y, gy, 10, dt)
  if Cam.shakeT > 0 then Cam.shakeT = Cam.shakeT - dt end
end

function Cam.shake(a, t) Cam.shakeA, Cam.shakeT = math.max(Cam.shakeA * (Cam.shakeT > 0 and 1 or 0), a or 1.5), t or 0.15 end

function Cam.apply()
  local sx, sy = 0, 0
  if Cam.shakeT > 0 then sx, sy = (love.math.random() - 0.5) * Cam.shakeA * 2, (love.math.random() - 0.5) * Cam.shakeA * 2 end
  love.graphics.push()
  love.graphics.translate(-math.floor(Cam.x + sx + 0.5), -math.floor(Cam.y + sy + 0.5))
end
function Cam.release() love.graphics.pop() end

function Cam.toWorld(vx, vy) return vx + Cam.x, vy + Cam.y end
function Cam.toScreen(wx, wy) return wx - Cam.x, wy - Cam.y end
function Cam:visible(x, y, w, h)
  return x + w >= Cam.x - 8 and y + h >= Cam.y - 8 and x <= Cam.x + Screen.w + 8 and y <= Cam.y + Screen.h + 40
end

return Cam
