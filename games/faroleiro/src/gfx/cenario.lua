-- Cenário noturno compartilhado (título, mapa, final): céu, estrelas, lua, mar com reflexo e o grande farol.
local A = require 'src.core.assets'
local Tela = require 'src.core.tela'

local C = {}

local estrelas
local function gerarEstrelas()
  estrelas = {}
  local s = 7
  local function rnd() s = (s * 1103515245 + 12345) % 2147483648 return s / 2147483648 end
  for i = 1, 90 do estrelas[i] = { rnd() * 420, rnd() * 110, rnd() * 6.28, rnd() < 0.15 and 2 or 1, 0.4 + rnd() * 0.6 } end
end

function C.ceu(t, w, h, horizonte, luaX)
  local faixas = { { 0.03, 0.04, 0.12 }, { 0.04, 0.06, 0.16 }, { 0.06, 0.08, 0.21 }, { 0.08, 0.11, 0.26 }, { 0.12, 0.13, 0.30 }, { 0.18, 0.15, 0.32 } }
  local n = #faixas
  for i, c in ipairs(faixas) do
    love.graphics.setColor(c[1], c[2], c[3], 1)
    local y0 = math.floor((i - 1) * horizonte / n)
    love.graphics.rectangle('fill', 0, y0, w, math.ceil(horizonte / n) + 1)
  end
  -- pontilhado entre faixas (transição em pixel art)
  for i = 1, n - 1 do
    local y = math.floor(i * horizonte / n)
    local c = faixas[i + 1]
    love.graphics.setColor(c[1], c[2], c[3], 1)
    for x = (i % 2), w, 2 do love.graphics.rectangle('fill', x, y - 1, 1, 1) end
  end
  if not estrelas then gerarEstrelas() end
  for _, e in ipairs(estrelas) do
    if e[2] < horizonte - 6 and e[1] < w then
      local b = e[5] * (0.55 + 0.45 * math.sin(t * 1.7 + e[3]))
      love.graphics.setColor(0.95, 0.92, 0.80, b)
      love.graphics.rectangle('fill', math.floor(e[1]), math.floor(e[2]), 1, 1)
      if e[4] == 2 and b > 0.7 then
        love.graphics.setColor(0.95, 0.92, 0.80, b * 0.4)
        love.graphics.rectangle('fill', math.floor(e[1]) - 1, math.floor(e[2]), 3, 1)
        love.graphics.rectangle('fill', math.floor(e[1]), math.floor(e[2]) - 1, 1, 3)
      end
    end
  end
  -- lua
  local lx, ly = math.floor(luaX or w * 0.86), 22
  love.graphics.setBlendMode('add')
  love.graphics.setColor(0.95, 0.9, 0.7, 0.10)
  A.quadro('fx', 'brilho', lx, ly, 0, 2.2)
  love.graphics.setBlendMode('alpha')
  love.graphics.setColor(1, 1, 1, 1)
  love.graphics.draw(A.img('assets/img/lua.png'), lx - 11, ly - 11)
end

function C.mar(t, w, h, horizonte, luaX)
  -- mar escuro com faixas e reflexo da lua
  love.graphics.setColor(0.04, 0.08, 0.19, 1)
  love.graphics.rectangle('fill', 0, horizonte, w, h - horizonte)
  local mar = A.img('assets/img/mar.png')
  local q = math.floor(t * 3) % 4
  C.qm = C.qm or {}
  C.qm[q] = C.qm[q] or love.graphics.newQuad(q * 64, 0, 64, 64, 256, 64)
  love.graphics.setScissor()
  for y = horizonte, h, 64 do
    for x = -64 + (math.floor(t * 3) % 64), w, 64 do
      local k = (y - horizonte) / (h - horizonte)
      love.graphics.setColor(0.7 + k * 0.3, 0.7 + k * 0.3, 0.8 + k * 0.2, 0.55 + k * 0.45)
      love.graphics.draw(mar, C.qm[q], x, y)
    end
  end
  -- linha do horizonte e ilhotas distantes
  love.graphics.setColor(0.20, 0.23, 0.42, 1)
  love.graphics.rectangle('fill', 0, horizonte, w, 1)
  love.graphics.setColor(0.07, 0.09, 0.20, 1)
  for _, il in ipairs({ { 0.50, 26, 4 }, { 0.58, 14, 2 }, { 0.93, 30, 5 } }) do
    local x = math.floor(w * il[1])
    love.graphics.polygon('fill', x, horizonte, x + il[2] * 0.3, horizonte - il[3], x + il[2] * 0.7, horizonte - il[3] + 1, x + il[2], horizonte)
  end
  -- reflexo da lua
  local lx = math.floor(luaX or w * 0.86)
  -- reflexo da lua: traços curtos que cintilam e se abrem com a distância
  local passo = math.floor(t * 4)
  for i = 0, 34 do
    local y = horizonte + 2 + i * 2
    local r = math.abs(math.sin(i * 12.9898 + passo * 78.233) * 43758.5453) % 1
    if r > 0.28 then
      local ww = 2 + r * (4 + i * 0.35)
      local dx = math.sin(t * 1.3 + i * 0.9) * (1 + i * 0.12) + (math.abs(math.sin(i * 3.7)) - 0.5) * i * 0.4
      love.graphics.setColor(0.95, 0.90, 0.72, (0.55 - i * 0.014) * (0.4 + 0.6 * r))
      love.graphics.rectangle('fill', math.floor(lx - ww / 2 + dx), y, math.floor(ww), 1)
    end
  end
  love.graphics.setColor(1, 1, 1, 1)
end

--- ilha de pedra com o farol grande; base no horizonte+offset
function C.ilhaFarol(x, horizonte, t)
  local img = A.img('assets/img/farol_grande.png')
  local base = horizonte + 26
  -- rochedo
  love.graphics.setColor(0.10, 0.11, 0.20, 1)
  love.graphics.polygon('fill', x - 46, base + 8, x - 34, base - 10, x - 10, base - 16, x + 16, base - 15, x + 38, base - 6, x + 52, base + 8)
  love.graphics.setColor(0.18, 0.19, 0.31, 1)
  love.graphics.polygon('fill', x - 34, base - 10, x - 10, base - 16, x + 16, base - 15, x + 6, base - 10, x - 20, base - 7)
  love.graphics.setColor(0.24, 0.26, 0.38, 1)
  love.graphics.rectangle('fill', x - 26, base - 14, 30, 1)
  -- espuma
  for i = -46, 52, 3 do
    local a = 0.4 + 0.3 * math.sin(t * 2 + i * 0.4)
    love.graphics.setColor(0.56, 0.76, 0.84, a)
    love.graphics.rectangle('fill', x + i, base + 7 + math.floor(math.sin(t * 1.5 + i) * 1.2), 2, 1)
  end
  love.graphics.setColor(1, 1, 1, 1)
  love.graphics.draw(img, x - 20, base - 14 - 112)
  -- janelas acesas brilham
  love.graphics.setBlendMode('add')
  love.graphics.setColor(1, 0.8, 0.4, 0.35)
  A.quadro('fx', 'brilho_duro', x, base - 14 - 112 + 46, 0, 0.6)
  A.quadro('fx', 'brilho_duro', x, base - 14 - 112 + 72, 0, 0.6)
  love.graphics.setBlendMode('alpha')
end

--- feixe giratório do farol grande (lanterna em lx, ly), com brilho por shader
function C.feixeFarol(lx, ly, t, shader, w, h)
  C.canvas = (C.canvas and C.versao == Tela.versao) and C.canvas or love.graphics.newCanvas(Tela.w, Tela.h)
  C.versao = Tela.versao
  local antes = love.graphics.getCanvas()
  love.graphics.push('all')
  love.graphics.setCanvas(C.canvas)
  love.graphics.clear(0, 0, 0, 0)
  love.graphics.origin()
  local th = t * 0.8
  local c = math.cos(th)
  local frente = math.abs(c) < 0.25 and math.sin(th) > 0
  local L = 420 * c
  local larg = 6 + 26 * math.abs(math.sin(th))
  local a = 0.22 + 0.12 * (1 - math.abs(c))
  love.graphics.setBlendMode('add')
  for k = 3, 1, -1 do
    local f = k / 3
    love.graphics.setColor(1, 0.86, 0.55, a * (1.2 - f * 0.6))
    love.graphics.polygon('fill', lx, ly - 1.5 * f, lx + L, ly - larg * f - 4, lx + L, ly + larg * f + 4, lx, ly + 1.5 * f)
  end
  -- lanterna
  love.graphics.setColor(1, 0.9, 0.6, frente and 1 or 0.85)
  A.quadro('fx', 'brilho', lx, ly, 0, frente and 2.2 or 1.1)
  love.graphics.setColor(1, 1, 0.9, 1)
  love.graphics.rectangle('fill', lx - 2, ly - 2, 4, 4)
  love.graphics.pop()
  love.graphics.setCanvas(antes)
  love.graphics.setBlendMode('add', 'premultiplied')
  love.graphics.setColor(1, 1, 1, 1)
  if shader then
    shader:send('texel', { 1 / Tela.w, 1 / Tela.h })
    shader:send('forca', 0.8)
    shader:send('tempo', t)
    love.graphics.setShader(shader)
  end
  love.graphics.draw(C.canvas, 0, 0)
  love.graphics.setShader()
  love.graphics.setBlendMode('alpha')
end

return C
