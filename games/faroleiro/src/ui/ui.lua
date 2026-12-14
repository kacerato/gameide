-- Interface em modo imediato: painéis 9-slice, botões com ícone, textos medidos.
-- Todo texto desenhado com largura máxima é conferido; o que não cabe é registrado em UI.estouros
-- (o teste de layout em várias resoluções falha se houver algum).
local A = require 'src.core.assets'

local UI = { alvos = {}, novos = {}, estouros = {}, pressionado = nil, foco = nil, tempo = 0 }

UI.COR = {
  texto = { 0.96, 0.92, 0.82 }, fraco = { 0.62, 0.66, 0.80 }, ouro = { 1.0, 0.81, 0.43 }, quente = { 0.93, 0.56, 0.23 },
  fundo = { 0.06, 0.08, 0.18 }, tinta = { 0.03, 0.04, 0.10 }, bom = { 0.55, 0.92, 0.62 }, ruim = { 1.0, 0.45, 0.40 },
}

local fonte
function UI.fonte()
  fonte = fonte or A.fonte()
  return fonte
end
UI.ALTURA_LINHA = 11

function UI.inicioQuadro()
  UI.alvos, UI.novos = UI.novos, {}
end
function UI.fimQuadro()
  UI.alvos = UI.novos
end

function UI.cor(c, a) love.graphics.setColor(c[1], c[2], c[3], a or c[4] or 1) end

function UI.largura(s) return UI.fonte():getWidth(s) end

--- registra texto que não coube (para o teste automático)
local function estouro(s, w, onde)
  UI.estouros[#UI.estouros + 1] = { texto = s, largura = UI.largura(s), caixa = w, onde = onde or '?' }
end

--- texto de uma linha. alinh: 'esq' | 'centro' | 'dir'. Se w for dado, confere se cabe.
function UI.texto(s, x, y, w, alinh, cor, opts)
  opts = opts or {}
  local f = UI.fonte()
  love.graphics.setFont(f)
  local lw = f:getWidth(s)
  if w and lw > w then estouro(s, w, opts.onde) end
  local px = x
  if w and alinh == 'centro' then px = x + math.floor((w - lw) / 2)
  elseif w and alinh == 'dir' then px = x + w - lw end
  px, y = math.floor(px), math.floor(y)
  local esc = opts.escala or 1
  if opts.sombra ~= false then
    love.graphics.setColor(0.02, 0.03, 0.08, (cor and cor[4] or 1) * 0.9)
    love.graphics.print(s, px, y + esc, 0, esc, esc)
  end
  UI.cor(cor or UI.COR.texto)
  love.graphics.print(s, px, y, 0, esc, esc)
  return lw
end

--- texto grande com contorno (títulos)
function UI.titulo(s, cx, y, esc, cor, contorno)
  local f = UI.fonte()
  love.graphics.setFont(f)
  local w = f:getWidth(s) * esc
  local x = math.floor(cx - w / 2)
  love.graphics.setColor(contorno or { 0.03, 0.04, 0.10, 1 })
  for _, d in ipairs({ { -1, 0 }, { 1, 0 }, { 0, -1 }, { 0, 1 }, { 1, 1 }, { 0, 2 }, { 1, 2 }, { -1, 1 } }) do
    love.graphics.print(s, x + d[1], y + d[2], 0, esc, esc)
  end
  UI.cor(cor or UI.COR.ouro)
  love.graphics.print(s, x, y, 0, esc, esc)
  return w
end

--- parágrafo com quebra de linha; confere se cabe em maxLinhas
function UI.paragrafo(s, x, y, w, maxLinhas, alinh, cor, onde)
  local f = UI.fonte()
  love.graphics.setFont(f)
  local _, linhas = f:getWrap(s, w)
  for i, l in ipairs(linhas) do linhas[i] = l:gsub('%s+$', '') end
  if maxLinhas and #linhas > maxLinhas then estouro(s, w * maxLinhas, onde) end
  for i, l in ipairs(linhas) do
    if maxLinhas and i > maxLinhas then break end
    UI.texto(l, x, y + (i - 1) * UI.ALTURA_LINHA, w, alinh or 'esq', cor, { onde = onde })
  end
  return #linhas
end

function UI.linhas(s, w)
  local _, linhas = UI.fonte():getWrap(s, w)
  return #linhas
end

---------------------------------------------------------------- 9-slice
local slices = {}
local function nineSlice(frame)
  if slices[frame] then return slices[frame] end
  local a = A.atlas('ui')
  local f = a.q[frame]
  local qx, qy = f.quad:getViewport()
  local iw, ih = a.img:getDimensions()
  local c = 4
  local q = {}
  local xs = { 0, c, f.w - c }
  local ws = { c, f.w - 2 * c, c }
  for j = 1, 3 do for i = 1, 3 do
    q[(j - 1) * 3 + i] = love.graphics.newQuad(qx + xs[i], qy + xs[j], ws[i], ws[j], iw, ih)
  end end
  slices[frame] = { q = q, c = c, mid = f.w - 2 * c, img = a.img }
  return slices[frame]
end

function UI.painel(x, y, w, h, frame, alfa)
  local s = nineSlice(frame or 'painel')
  x, y, w, h = math.floor(x), math.floor(y), math.floor(w), math.floor(h)
  local c, m = s.c, s.mid
  love.graphics.setColor(1, 1, 1, alfa or 1)
  local sx, sy = (w - 2 * c) / m, (h - 2 * c) / m
  love.graphics.draw(s.img, s.q[1], x, y)
  love.graphics.draw(s.img, s.q[2], x + c, y, 0, sx, 1)
  love.graphics.draw(s.img, s.q[3], x + w - c, y)
  love.graphics.draw(s.img, s.q[4], x, y + c, 0, 1, sy)
  love.graphics.draw(s.img, s.q[5], x + c, y + c, 0, sx, sy)
  love.graphics.draw(s.img, s.q[6], x + w - c, y + c, 0, 1, sy)
  love.graphics.draw(s.img, s.q[7], x, y + h - c)
  love.graphics.draw(s.img, s.q[8], x + c, y + h - c, 0, sx, 1)
  love.graphics.draw(s.img, s.q[9], x + w - c, y + h - c)
end

---------------------------------------------------------------- botões
-- opts: icone, rotulo, acao, foco, desativado, tom (cor do ícone), onde
function UI.botao(id, x, y, w, h, opts)
  x, y = math.floor(x), math.floor(y)
  local press = UI.pressionado == id
  local frame = opts.desativado and 'botao_off' or press and 'botao_press' or 'botao'
  UI.painel(x, y, w, h, frame)
  local dy = press and 1 or 0
  if opts.foco then
    local p = 0.6 + 0.4 * math.sin(UI.tempo * 6)
    love.graphics.setColor(1, 0.81, 0.43, p)
    love.graphics.rectangle('line', x - 1.5, y - 1.5, w + 3, h + 3, 3, 3)
  end
  local cor = opts.desativado and UI.COR.fraco or opts.tom or UI.COR.texto
  if opts.icone and opts.rotulo then
    UI.cor(cor)
    A.quadro('ui', 'ic_' .. opts.icone, x + 12, y + h / 2 + dy)
    UI.texto(opts.rotulo, x + 21, y + math.floor((h - 11) / 2) + dy, w - 25, 'esq', cor, { onde = opts.onde or id })
  elseif opts.icone then
    UI.cor(cor)
    A.quadro('ui', 'ic_' .. opts.icone, x + w / 2, y + h / 2 + dy)
  elseif opts.rotulo then
    UI.texto(opts.rotulo, x + 4, y + math.floor((h - 11) / 2) + dy, w - 8, 'centro', cor, { onde = opts.onde or id })
  end
  love.graphics.setColor(1, 1, 1, 1)
  if not opts.desativado then
    -- área de toque um pouco maior que o desenho (mínimo de ~44 dp no celular)
    local m = opts.margem or 2
    UI.novos[#UI.novos + 1] = { id = id, x = x - m, y = y - m, w = w + 2 * m, h = h + 2 * m, acao = opts.acao }
  end
  return press
end

function UI.alvoEm(x, y)
  for i = #UI.alvos, 1, -1 do
    local a = UI.alvos[i]
    if x >= a.x and y >= a.y and x < a.x + a.w and y < a.y + a.h then return a end
  end
end

function UI.pressionar(x, y)
  local a = UI.alvoEm(x, y)
  if a then UI.pressionado = a.id return true end
  return false
end

function UI.soltar(x, y)
  local id = UI.pressionado
  UI.pressionado = nil
  if not id then return false end
  local a = UI.alvoEm(x, y)
  if a and a.id == id and a.acao then
    require('src.core.audio').tocar('clique', 0.7)
    a.acao()
  end
  return true
end

function UI.acionar(id)
  for _, a in ipairs(UI.alvos) do if a.id == id and a.acao then a.acao() return true end end
  return false
end

--- estrelas (0..3) centradas em cx
function UI.estrelas(n, cx, y, esp, cheiaCor)
  esp = esp or 12
  for i = 1, 3 do
    local x = cx + (i - 2) * esp
    if i <= n then UI.cor(cheiaCor or UI.COR.ouro) A.quadro('ui', 'ic_estrela_cheia', x, y)
    else love.graphics.setColor(0.35, 0.40, 0.58, 1) A.quadro('ui', 'ic_estrela', x, y) end
  end
  love.graphics.setColor(1, 1, 1, 1)
end

return UI
