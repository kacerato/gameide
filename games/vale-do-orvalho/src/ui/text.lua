-- Texto com a fonte pixel: sombra, centralização, quebra de linha (UTF-8).
local Assets = require 'src.core.assets'
local U = require 'src.lib.util'

local T = {}

T.C = {
  tinta = { 0.25, 0.15, 0.19 },       -- #3F2631
  branco = { 1, 1, 1 },
  creme = { 0.97, 0.76, 0.51 },
  apagado = { 0.55, 0.45, 0.42 },
  verde = { 0.15, 0.58, 0.42 },
  vermelho = { 0.77, 0.29, 0.21 },
  ouro = { 0.99, 0.75, 0.33 },
  sombra = { 0.25, 0.15, 0.19 },
}
T.LH = 10

function T.font() return Assets.font() end

function T.width(s) return T.font():getWidth(s) end

function T.print(s, x, y, c, a)
  local f = T.font()
  love.graphics.setFont(f)
  c = c or T.C.tinta
  love.graphics.setColor(c[1], c[2], c[3], a or 1)
  love.graphics.print(s, math.floor(x), math.floor(y))
  love.graphics.setColor(1, 1, 1, 1)
end

--- texto claro com sombra (sobre o mundo)
function T.shadow(s, x, y, c, a)
  T.print(s, x + 1, y + 1, T.C.sombra, (a or 1) * 0.9)
  T.print(s, x, y, c or T.C.branco, a)
end

function T.printc(s, cx, y, c, a) T.print(s, cx - math.floor(T.width(s) / 2), y, c, a) end
function T.printr(s, rx, y, c, a) T.print(s, rx - T.width(s), y, c, a) end

--- quebra em linhas de largura máxima
function T.wrap(s, maxw)
  local lines = {}
  for para in (s .. '\n'):gmatch('(.-)\n') do
    local line = ''
    for word in para:gmatch('%S+') do
      local cand = line == '' and word or (line .. ' ' .. word)
      if T.width(cand) > maxw and line ~= '' then lines[#lines + 1] = line line = word else line = cand end
    end
    lines[#lines + 1] = line
  end
  return lines
end

--- desenha texto quebrado; `nchars` limita caracteres visíveis (máquina de escrever)
function T.box(s, x, y, maxw, c, nchars, lh)
  local lines = T.wrap(s, maxw)
  local left = nchars or math.huge
  for i, l in ipairs(lines) do
    if left <= 0 then break end
    local n = U.utf8len(l)
    T.print(left >= n and l or U.utf8sub(l, left), x, y + (i - 1) * (lh or T.LH), c)
    left = left - n
  end
  return #lines
end

return T
