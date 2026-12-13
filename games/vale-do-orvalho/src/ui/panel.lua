-- Painéis 9-slice a partir das peças de assets/ui (papel, madeira, folha, encaixe, ativo, ceu),
-- com as margens de assets/ui/layout.json.
local Assets = require 'src.core.assets'

local P = { cache = {} }

local function load(name)
  local c = P.cache[name]
  if c then return c end
  if not P.layout then P.layout = Assets.readJson('assets/ui/layout.json') end
  local img = Assets.image('assets/ui/' .. name .. '.png')
  local s = P.layout.slices[name .. '.png'] or { left = 5, top = 5, right = 5, bottom = 6 }
  local w, h = img:getDimensions()
  local l, t, r, b = s.left, s.top, s.right, s.bottom
  local q = function(x, y, qw, qh) return love.graphics.newQuad(x, y, qw, qh, w, h) end
  c = { img = img, l = l, t = t, r = r, b = b, w = w, h = h,
    q = {
      q(0, 0, l, t), q(l, 0, w - l - r, t), q(w - r, 0, r, t),
      q(0, t, l, h - t - b), q(l, t, w - l - r, h - t - b), q(w - r, t, r, h - t - b),
      q(0, h - b, l, b), q(l, h - b, w - l - r, b), q(w - r, h - b, r, b),
    } }
  P.cache[name] = c
  return c
end

function P.draw(name, x, y, w, h, alpha)
  local c = load(name)
  x, y, w, h = math.floor(x), math.floor(y), math.floor(w), math.floor(h)
  local mw, mh = c.w - c.l - c.r, c.h - c.t - c.b
  local iw, ih = math.max(0, w - c.l - c.r), math.max(0, h - c.t - c.b)
  love.graphics.setColor(1, 1, 1, alpha or 1)
  local g = love.graphics
  g.draw(c.img, c.q[1], x, y)
  g.draw(c.img, c.q[2], x + c.l, y, 0, iw / mw, 1)
  g.draw(c.img, c.q[3], x + c.l + iw, y)
  g.draw(c.img, c.q[4], x, y + c.t, 0, 1, ih / mh)
  g.draw(c.img, c.q[5], x + c.l, y + c.t, 0, iw / mw, ih / mh)
  g.draw(c.img, c.q[6], x + c.l + iw, y + c.t, 0, 1, ih / mh)
  g.draw(c.img, c.q[7], x, y + c.t + ih)
  g.draw(c.img, c.q[8], x + c.l, y + c.t + ih, 0, iw / mw, 1)
  g.draw(c.img, c.q[9], x + c.l + iw, y + c.t + ih)
  love.graphics.setColor(1, 1, 1, 1)
end

return P
