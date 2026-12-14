-- Desenho do tabuleiro: mar animado, ilhas do tilemap, peças com animação, feixes com brilho (shader) e luzes.
local A = require 'src.core.assets'
local Tela = require 'src.core.tela'
local Luz = require 'src.game.luz'

local V = {}
V.__index = V
local TS = 16

function V.novo(nivel, partida)
  local self = setmetatable({}, V)
  self.nivel, self.partida = nivel, partida
  self.t = 0
  self.ox, self.oy = 0, 0
  self.anim = {}
  for i, p in ipairs(nivel.pecas) do
    local q = partida.estado.pos[i]
    self.anim[i] = { x = q[1], y = q[2], ang = (q[3] or 0) * math.pi / 2, aceso = 0, bump = 0, vis = Luz.ativa(p, partida.estado.mare) and 1 or 0, recebido = 0 }
  end
  self.mareVis = partida.estado.mare
  self:montarTerreno()
  self.feixe = { segs = {}, base = 0, revela = 9999 }
  self:novaLuz(true)
  self.escuro = 0.30
  self.amanhecer = 0
  return self
end

function V:montarTerreno()
  local nv = self.nivel
  local ts = A.img(nv.tileset.image)
  local cols = nv.tileset.columns
  local iw, ih = ts:getDimensions()
  self.lotes = {}
  local function quad(local_)
    return love.graphics.newQuad((local_ % cols) * TS, math.floor(local_ / cols) * TS, TS, TS, iw, ih)
  end
  local quads = {}
  for _, c in ipairs(nv.camadas) do
    local lote = love.graphics.newSpriteBatch(ts, nv.w * nv.h)
    local temAlgo = false
    for k, g in ipairs(c.data) do
      local l = g - nv.tileset.firstGid
      -- mar (16) e recifes (20/21) são desenhados à parte (água animada; recife muda com a maré)
      if g > 0 and l ~= 16 and l ~= 20 and l ~= 21 then
        quads[l] = quads[l] or quad(l)
        local x, y = (k - 1) % nv.w, math.floor((k - 1) / nv.w)
        lote:add(quads[l], x * TS, y * TS)
        temAlgo = true
      end
    end
    if temAlgo then self.lotes[#self.lotes + 1] = { nome = c.nome, lote = lote } end
  end
  self.recifes = {}
  for k, t in pairs(nv.ter) do
    if t == 'recife' then self.recifes[#self.recifes + 1] = { (k - 1) % nv.w + 1, math.floor((k - 1) / nv.w) + 1 } end
  end
end

function V:posicionar(ox, oy) self.ox, self.oy = math.floor(ox), math.floor(oy) end
function V:largura() return self.nivel.w * TS end
function V:altura() return self.nivel.h * TS end
function V:centro(x, y) return self.ox + (x - 0.5) * TS, self.oy + (y - 0.5) * TS end
function V:celulaEm(px, py)
  local x = math.floor((px - self.ox) / TS) + 1
  local y = math.floor((py - self.oy) / TS) + 1
  if x < 1 or y < 1 or x > self.nivel.w or y > self.nivel.h then return nil end
  return x, y
end

---------------------------------------------------------------- feixes
--- chamado depois de cada lance: guarda os segmentos novos para a animação de revelar
function V:novaLuz(instantaneo)
  local luz = self.partida.luz
  local antigos = {}
  for _, s in ipairs(self.feixe.segs) do antigos[table.concat(s, ',', 1, 5)] = true end
  local base = math.huge
  local segs = {}
  for _, s in ipairs(luz.segs) do
    local novo = not antigos[table.concat(s, ',', 1, 5)]
    segs[#segs + 1] = { s[1], s[2], s[3], s[4], s[5], s[6], novo = novo and not instantaneo }
    if novo then base = math.min(base, s[6]) end
  end
  local fim = 0
  base = base == math.huge and 0 or base
  for _, s in ipairs(segs) do
    if s.novo then fim = math.max(fim, s[6] - base + math.abs(s[3] - s[1]) + math.abs(s[4] - s[2])) end
  end
  self.feixe = { segs = segs, base = base, fim = fim, revela = instantaneo and 9999 or 0 }
  -- quando cada alvo recebe a luz (em células de feixe a partir do início da revelação)
  self.chegada = {}
  for i, d in pairs(luz.dist) do self.chegada[i] = instantaneo and -1 or math.max(0, d - self.feixe.base) end
end

V.VEL = 22 -- células por segundo na revelação

function V:revelando() return self.feixe.revela < (self.feixe.fim or 0) end

function V:alvoChegou(i)
  local c = self.chegada[i]
  return c == nil or c < 0 or self.feixe.revela >= c
end

---------------------------------------------------------------- atualização
local function aprox(a, b, k, dt) return a + (b - a) * (1 - math.exp(-k * dt)) end

function V:atualizar(dt, arrasto)
  self.t = self.t + dt
  self.feixe.revela = self.feixe.revela + dt * V.VEL
  local e, luz = self.partida.estado, self.partida.luz
  for i, p in ipairs(self.nivel.pecas) do
    local a, q = self.anim[i], e.pos[i]
    if not (arrasto and arrasto.i == i) then
      a.x = aprox(a.x, q[1], 18, dt)
      a.y = aprox(a.y, q[2], 18, dt)
    end
    local alvoAng = a.ang
    a.voltas = a.voltas or q[3]
    if p.tipo == 'espelho' or p.tipo == 'divisor' then
      -- gira sempre no mesmo sentido (quartos de volta acumulados)
      if a.voltas % 2 ~= q[3] then a.voltas = a.voltas + 1 end
      alvoAng = a.voltas * math.pi / 2
    elseif p.tipo == 'farol' then
      local d = (q[3] - a.voltas) % 4
      if d == 3 then a.voltas = a.voltas - 1 elseif d > 0 then a.voltas = a.voltas + d end
      alvoAng = a.voltas * math.pi / 2
    end
    a.ang = aprox(a.ang, alvoAng, 20, dt)
    a.bump = math.max(0, a.bump - dt * 4)
    local vis = Luz.ativa(p, e.mare) and 1 or 0
    a.vis = aprox(a.vis, vis, 6, dt)
    local lit = luz.aceso[i] and self:alvoChegou(i)
    a.aceso = aprox(a.aceso, lit and 1 or 0, lit and 8 or 5, dt)
    local rec = (luz.cor[i] or 0)
    if self:alvoChegou(i) then a.recebido = rec end
  end
  self.mareAnim = aprox(self.mareAnim or e.mare, e.mare, 3, dt)
end

---------------------------------------------------------------- desenho
function V:desenharMar(x0, y0, w, h, alfa)
  local mar = A.img('assets/img/mar.png')
  local quadro = math.floor(self.t * 3) % 4
  self.quadsMar = self.quadsMar or {}
  if not self.quadsMar[quadro] then self.quadsMar[quadro] = love.graphics.newQuad(quadro * 64, 0, 64, 64, 256, 64) end
  local dx = math.floor(self.t * 2) % 64
  love.graphics.setColor(1, 1, 1, alfa or 1)
  for y = y0 - 64, y0 + h, 64 do
    for x = x0 - 64 - dx, x0 + w, 64 do
      love.graphics.draw(mar, self.quadsMar[quadro], x + 64 - (x0 % 64), y + 64 - (y0 % 64))
    end
  end
end

function V:desenharTerreno()
  local nv = self.nivel
  -- borda do tabuleiro: mar um pouco mais claro dentro da área do puzzle
  love.graphics.setColor(0.32, 0.55, 0.80, 0.10)
  love.graphics.rectangle('fill', self.ox, self.oy, self:largura(), self:altura())
  love.graphics.setColor(0.55, 0.76, 0.86, 0.22)
  for x = 0, nv.w do love.graphics.rectangle('fill', self.ox + x * TS, self.oy - 2, 1, 1) love.graphics.rectangle('fill', self.ox + x * TS, self.oy + self:altura() + 1, 1, 1) end
  for y = 0, nv.h do love.graphics.rectangle('fill', self.ox - 2, self.oy + y * TS, 1, 1) love.graphics.rectangle('fill', self.ox + self:largura() + 1, self.oy + y * TS, 1, 1) end
  -- sombra sob as ilhas
  love.graphics.setColor(0.02, 0.04, 0.12, 0.35)
  for _, l in ipairs(self.lotes) do if l.nome == 'Terreno' then love.graphics.draw(l.lote, self.ox + 1, self.oy + 2) end end
  love.graphics.setColor(1, 1, 1, 1)
  for _, l in ipairs(self.lotes) do
    if l.nome ~= 'Encaixes' then love.graphics.draw(l.lote, self.ox, self.oy) end
  end
  -- recifes: secos na maré baixa, submersos na alta (com transição)
  local m = self.mareAnim or 0
  for _, r in ipairs(self.recifes) do
    local cx, cy = self:centro(r[1], r[2])
    love.graphics.setColor(1, 1, 1, 1 - m)
    A.quadro('pecas', 'recife_seco', cx, cy)
    love.graphics.setColor(1, 1, 1, m)
    A.quadro('pecas', 'recife_submerso', cx, cy + math.sin(self.t * 2 + r[1]) * 0.5)
  end
  love.graphics.setColor(1, 1, 1, 1)
end

function V:desenharEncaixes(destaque)
  for _, c in ipairs(self.nivel.encaixes) do
    local cx, cy = self:centro(c[1], c[2])
    local ativo = destaque and destaque[c[1] .. ',' .. c[2]]
    local p = ativo and (0.75 + 0.25 * math.sin(self.t * 8)) or 0.85
    love.graphics.setColor(1, 1, 1, p)
    A.quadro('pecas', 'encaixe', cx, cy + math.sin(self.t * 1.7 + c[1] * 1.3) * 0.5, 0, ativo and 1.15 or 1)
    if ativo then
      love.graphics.setColor(1, 0.85, 0.5, 0.25 + 0.15 * math.sin(self.t * 8))
      love.graphics.rectangle('fill', cx - 7, cy - 7, 14, 14, 3, 3)
    end
  end
  love.graphics.setColor(1, 1, 1, 1)
end

local function tom(mask, k)
  local c = Luz.RGB[mask] or Luz.RGB[7]
  return c[1] * k, c[2] * k, c[3] * k
end

--- uma peça na posição de tela (cx, cy). opts: fantasma, alfa
function V:desenharPeca(i, cx, cy, opts)
  opts = opts or {}
  local p = self.nivel.pecas[i]
  local a = self.anim[i]
  local vis = a.vis
  local alfa = (opts.alfa or 1) * (0.42 + 0.58 * vis)
  local afunda = (1 - vis) * 3
  cy = cy + afunda
  local esc = 1 + a.bump * 0.18
  local t = p.tipo
  local sob = vis < 0.5
  if vis < 0.95 then
    -- ondulação sobre a peça submersa
    local f = (self.t * 0.8 + i * 0.37) % 1
    love.graphics.setColor(0.70, 0.88, 1, (1 - vis) * 0.5 * (1 - f))
    love.graphics.ellipse('line', cx, cy + 2, 3 + f * 6, 1.5 + f * 2.5)
  end
  if sob then love.graphics.setColor(0.45, 0.65, 0.95, alfa) else love.graphics.setColor(1, 1, 1, alfa) end
  -- base
  if t == 'espelho' or t == 'divisor' or t == 'prisma' or t == 'filtro' then
    local base = p.move and 'base_jangada' or p.gira and 'base_pedra' or 'base_ferro'
    local boia = p.move and math.sin(self.t * 2.2 + i) * 0.6 or 0
    A.quadro('pecas', base, cx, cy + 1 + boia, 0, esc)
    cy = cy + boia
  end
  if sob then love.graphics.setColor(0.45, 0.65, 0.95, alfa) else love.graphics.setColor(1, 1, 1, alfa) end
  if t == 'espelho' or t == 'divisor' then
    A.quadro('pecas', t, cx, cy - 1, a.ang, esc)
  elseif t == 'prisma' then
    A.quadro('pecas', 'prisma', cx, cy - 1, 0, esc)
  elseif t == 'filtro' then
    local r, g, b = tom(p.cor, 1)
    love.graphics.setColor(r, g, b, alfa * 0.85)
    A.quadro('pecas', 'filtro_vidro', cx, cy - 1, 0, esc)
    love.graphics.setColor(1, 1, 1, alfa)
    A.quadro('pecas', 'filtro_moldura', cx, cy - 1, 0, esc)
  elseif t == 'lanterna' then
    local f = a.aceso > 0.5 and (math.floor(self.t * 5 + i) % 2 == 0 and 'lanterna_acesa_0' or 'lanterna_acesa_1') or 'lanterna_apagada'
    A.quadro('pecas', f, cx, cy - 1, 0, esc)
  elseif t == 'cristal' then
    local k = 0.62 + 0.38 * a.aceso
    local r, g, b = tom(p.cor, k)
    love.graphics.setColor(r, g, b, alfa)
    A.quadro('pecas', a.aceso > 0.5 and 'cristal_aceso' or 'cristal', cx, cy - 2, 0, esc)
    -- luz recebida de cor errada: reflexo fraco da cor que chega
    if a.recebido ~= 0 and a.aceso < 0.5 then
      local rr, gg, bb = tom(a.recebido, 1)
      love.graphics.setBlendMode('add')
      love.graphics.setColor(rr, gg, bb, 0.35 + 0.15 * math.sin(self.t * 6))
      A.quadro('pecas', 'cristal', cx, cy - 2, 0, esc)
      love.graphics.setBlendMode('alpha')
    end
    -- marcas de cor (acessibilidade): um ponto por componente pedido
    self:marcasCor(p.cor, cx, cy + 7, alfa)
  elseif t == 'farol' then
    if p.gira then A.quadro('pecas', 'base_pedra', cx, cy + 4) end
    A.quadro('pecas', vis > 0.5 and 'farol' or 'farol_apagado', cx, cy - 1, 0, esc, esc, 8, 10)
    -- lente: chevron na direção do feixe
    local ang = a.ang
    local lx, ly = cx + math.cos(ang) * 5, cy - 2 + math.sin(ang) * 5
    local r, g, b = tom(p.cor, 1)
    love.graphics.setColor(r, g, b, alfa)
    love.graphics.circle('fill', lx, ly, 1.6)
    if p.cor ~= 7 then self:marcasCor(p.cor, cx, cy + 9, alfa) end
  elseif t == 'sino' then
    local f = a.bump > 0.05 and (math.floor(self.t * 14) % 2 == 0 and 'sino_1' or 'sino_2') or 'sino_0'
    A.quadro('pecas', f, cx, cy - 2, 0, 1, 1, 8, 10)
  end
  love.graphics.setColor(1, 1, 1, 1)
end

function V:marcasCor(mask, cx, cy, alfa)
  local comps = {}
  for _, b in ipairs({ 1, 2, 4 }) do if Luz.tem(mask, b) then comps[#comps + 1] = b end end
  local x0 = cx - (#comps - 1) * 2
  for j, b in ipairs(comps) do
    local r, g, bb = tom(b, 1)
    love.graphics.setColor(0.02, 0.03, 0.08, alfa)
    love.graphics.rectangle('fill', x0 + (j - 1) * 4 - 1.5, cy - 1.5, 3, 3)
    love.graphics.setColor(r, g, bb, alfa)
    love.graphics.rectangle('fill', x0 + (j - 1) * 4 - 1, cy - 1, 2, 2)
  end
end

function V:desenharPecas(arrasto)
  local ordem = {}
  for i in ipairs(self.nivel.pecas) do ordem[#ordem + 1] = i end
  table.sort(ordem, function(a, b) return self.anim[a].y < self.anim[b].y end)
  for _, i in ipairs(ordem) do
    if not (arrasto and arrasto.i == i) then
      local a = self.anim[i]
      local cx, cy = self:centro(a.x, a.y)
      self:desenharPeca(i, cx, cy)
    end
  end
end

---------------------------------------------------------------- luz
function V:canvasLuz()
  if not self.cLuz or self.cLuzVersao ~= Tela.versao then
    self.cLuz = love.graphics.newCanvas(Tela.w, Tela.h)
    self.cLuzVersao = Tela.versao
  end
  return self.cLuz
end

--- feixes no canvas de luz (coordenadas de tela)
function V:desenharFeixes()
  local revela = self.feixe.revela
  for _, s in ipairs(self.feixe.segs) do
    local x1, y1 = self:centro(s[1], s[2])
    local x2, y2 = self:centro(s[3], s[4])
    local len = math.abs(s[3] - s[1]) + math.abs(s[4] - s[2])
    local vis = len
    if s.novo then vis = math.max(0, math.min(len, revela - (s[6] - self.feixe.base))) end
    if vis > 0 then
      if vis < len then
        local k = vis / len
        x2, y2 = x1 + (x2 - x1) * k, y1 + (y2 - y1) * k
      end
      local r, g, b = tom(s[5], 1)
      local xa, xb = math.min(x1, x2), math.max(x1, x2)
      local ya, yb = math.min(y1, y2), math.max(y1, y2)
      love.graphics.setColor(r, g, b, 0.55)
      love.graphics.rectangle('fill', math.floor(xa) - 1, math.floor(ya) - 1, math.floor(xb - xa) + 3, math.floor(yb - ya) + 3)
      love.graphics.setColor(r * 0.4 + 0.6, g * 0.4 + 0.6, b * 0.4 + 0.6, 1)
      love.graphics.rectangle('fill', math.floor(xa), math.floor(ya), math.floor(xb - xa) + 1, math.floor(yb - ya) + 1)
      -- fótons correndo no sentido do feixe
      local dist = vis * TS
      local dx, dy = (x2 - x1), (y2 - y1)
      local l = math.max(1, math.abs(dx) + math.abs(dy))
      local passo = 11
      local off = (self.t * 46 + s[6] * TS) % passo
      love.graphics.setColor(1, 1, 1, 0.9)
      for d = off, dist, passo do
        local k = d / l
        love.graphics.rectangle('fill', math.floor(x1 + dx * k), math.floor(y1 + dy * k), 1, 1)
      end
    end
  end
end

function V:desenharLuz(sh, extra)
  local c = self:canvasLuz()
  local antes = love.graphics.getCanvas()
  love.graphics.push('all')
  love.graphics.setCanvas(c)
  love.graphics.clear(0, 0, 0, 0)
  love.graphics.origin()
  love.graphics.setBlendMode('add')
  self:desenharFeixes()
  -- brilho dos alvos acesos e das lentes dos faróis
  for i, p in ipairs(self.nivel.pecas) do
    local a = self.anim[i]
    local cx, cy = self:centro(a.x, a.y)
    if (p.tipo == 'lanterna' or p.tipo == 'cristal') and a.aceso > 0.02 then
      local r, g, b = tom(p.tipo == 'lanterna' and 3 or p.cor, 1)
      if p.tipo == 'lanterna' then r, g, b = 1, 0.78, 0.42 end
      local fl = 0.85 + 0.15 * math.sin(self.t * 9 + i * 2)
      love.graphics.setColor(r, g, b, 0.75 * a.aceso * fl)
      A.quadro('fx', 'brilho', cx, cy - 3, 0, 0.9)
    elseif p.tipo == 'farol' and a.vis > 0.5 then
      local r, g, b = tom(p.cor, 1)
      love.graphics.setColor(r, g, b, 0.9)
      A.quadro('fx', 'brilho', cx, cy - 2, 0, 0.55)
    end
  end
  if extra then extra() end
  love.graphics.pop()
  love.graphics.setCanvas(antes)
  -- composição: halo pelo shader + o próprio feixe, somados à cena
  love.graphics.setBlendMode('add', 'premultiplied')
  love.graphics.setColor(1, 1, 1, 1)
  if sh then
    sh:send('texel', { 1 / Tela.w, 1 / Tela.h })
    sh:send('forca', 1.0)
    sh:send('tempo', self.t)
    love.graphics.setShader(sh)
  end
  love.graphics.draw(c, 0, 0)
  love.graphics.setShader()
  love.graphics.setBlendMode('alpha')
end

--- poças de luz quente das lanternas sobre a ilha (luz ambiente)
function V:desenharPocas()
  love.graphics.setBlendMode('add')
  for i, p in ipairs(self.nivel.pecas) do
    local a = self.anim[i]
    if (p.tipo == 'lanterna' or p.tipo == 'cristal') and a.aceso > 0.02 then
      local cx, cy = self:centro(a.x, a.y)
      local r, g, b = 1, 0.7, 0.35
      if p.tipo == 'cristal' then r, g, b = tom(p.cor, 1) end
      love.graphics.setColor(r, g, b, 0.16 * a.aceso)
      A.quadro('fx', 'brilho', cx, cy, 0, 2.6)
    end
  end
  love.graphics.setBlendMode('alpha')
  love.graphics.setColor(1, 1, 1, 1)
end

return V
