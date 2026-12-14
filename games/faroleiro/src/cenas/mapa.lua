-- Mapa das ilhas: uma ilha por página, dez faróis (níveis) ligados por uma trilha.
local Tela = require 'src.core.tela'
local A = require 'src.core.assets'
local Audio = require 'src.core.audio'
local Save = require 'src.core.save'
local UI = require 'src.ui.ui'
local Modais = require 'src.ui.modais'
local FX = require 'src.gfx.fx'
local Niveis = require 'src.game.niveis'

local M = {}

-- posição dos dez níveis em relação ao centro da tela (px virtuais)
local TRILHAS = {
  { { -126, 34 }, { -100, 10 }, { -72, -8 }, { -42, -20 }, { -12, -6 }, { 14, 12 }, { 42, 4 }, { 70, -14 }, { 98, -2 }, { 124, 22 } },
  { { -124, -18 }, { -100, 8 }, { -70, 22 }, { -40, 10 }, { -14, -12 }, { 14, -22 }, { 40, -6 }, { 66, 14 }, { 96, 24 }, { 124, 2 } },
  { { -126, 10 }, { -98, -14 }, { -66, -22 }, { -38, -2 }, { -12, 18 }, { 16, 24 }, { 42, 6 }, { 68, -16 }, { 96, -20 }, { 124, 4 } },
}

local function liberado(id)
  if App.liberarTudo then return true end
  local i = Niveis.indice(id)
  if i == 1 then return true end
  return Save.nivel(Niveis.lista[i - 1]) ~= nil
end
M.liberado = liberado

local function ilhaLiberada(k) return liberado(Niveis.lista[(k - 1) * 10 + 1]) end

local function primeiroPendente()
  for _, id in ipairs(Niveis.lista) do
    if liberado(id) and not Save.nivel(id) then return id end
  end
  return Niveis.lista[#Niveis.lista]
end

function M.entrar(p)
  M.t = 0
  local id = p.id
  if not id or not liberado(id) then id = primeiroPendente() end
  if p.id and Save.nivel(p.id) and not p.novaIlha then
    -- voltando de um nível concluído: aponta para o seguinte, se liberado
    local i = Niveis.indice(p.id)
    local prox = Niveis.lista[i + 1]
    if prox and liberado(prox) and prox:sub(1, 1) == p.id:sub(1, 1) and not Save.nivel(prox) then id = prox end
  end
  M.sel = Niveis.indice(id)
  M.ilha = math.floor((M.sel - 1) / 10) + 1
  M.camX = M.ilha
  M.anda = nil
  local pos = M.posNo(M.sel)
  M.heroi = { x = pos[1], y = pos[2], dir = 1 }
  M.novaIlha = nil
  if p.novaIlha then
    -- chegada a uma ilha nova: a câmera parte da anterior
    M.camX = p.novaIlha - 1
    M.novaIlha = { t = 0, k = p.novaIlha }
    Audio.tocar('vitoria', 0.6, 1.15)
  end
  FX.continuo('vagalumes_mapa', 'vagalumes')
end

--- posição do nó i (índice global) na tela, sem câmera
function M.posNo(i)
  local k = math.floor((i - 1) / 10) + 1
  local j = (i - 1) % 10 + 1
  local tr = TRILHAS[k][j]
  local cx, cy = Tela.w / 2, Tela.h / 2 + 6
  return { cx + tr[1] + (k - 1) * Tela.w, cy + tr[2] }
end

local function cam() return (M.camX - 1) * Tela.w end

function M.selecionar(i)
  if i < 1 or i > #Niveis.lista then return end
  local id = Niveis.lista[i]
  if not liberado(id) then Audio.tocar('bloqueado', 0.5) return end
  if i == M.sel and not M.anda then return end
  local k = math.floor((i - 1) / 10) + 1
  M.sel = i
  if k ~= M.ilha then M.ilha = k end
  local p = M.posNo(i)
  M.anda = { x = p[1], y = p[2] }
  M.heroi.dir = p[1] >= M.heroi.x and 1 or -1
  Audio.tocar('passo', 0.5)
end

function M.jogar()
  local id = Niveis.lista[M.sel]
  if liberado(id) then App.trocar('jogo', { id = id }) end
end

function M.trocarIlha(d)
  local k = M.ilha + d
  if k < 1 or k > #TRILHAS then return end
  M.ilha = k
  Audio.tocar('onda', 0.4)
  -- seleciona o primeiro pendente (ou o último liberado) da ilha
  if ilhaLiberada(k) then
    local alvo
    for j = 1, 10 do
      local i = (k - 1) * 10 + j
      if liberado(Niveis.lista[i]) then alvo = i if not Save.nivel(Niveis.lista[i]) then break end end
    end
    M.sel = alvo
    local p = M.posNo(alvo)
    M.heroi.x, M.heroi.y = p[1], p[2]
    M.anda = nil
  end
end

function M.atualizar(dt)
  M.t = M.t + dt
  M.camX = M.camX + (M.ilha - M.camX) * (1 - math.exp(-6 * dt))
  if math.abs(M.camX - M.ilha) < 0.001 then M.camX = M.ilha end
  if M.anda then
    local h = M.heroi
    local dx, dy = M.anda.x - h.x, M.anda.y - h.y
    local d = math.sqrt(dx * dx + dy * dy)
    local v = 90 * dt
    if d <= v then h.x, h.y = M.anda.x, M.anda.y M.anda = nil
    else h.x, h.y = h.x + dx / d * v, h.y + dy / d * v end
  end
  if M.novaIlha then
    M.novaIlha.t = M.novaIlha.t + dt
    if M.novaIlha.t > 0.6 and M.ilha ~= M.novaIlha.k then
      M.ilha = M.novaIlha.k
      FX.rajada('festa', Tela.w / 2, Tela.h / 2, 60)
    end
    if M.novaIlha.t > 3.5 then M.novaIlha = nil end
  end
end

local function desenharIlha(k, ox)
  local img = A.img('assets/img/ilha_' .. k .. '.png')
  local cx, cy = Tela.w / 2 + ox, Tela.h / 2 + 8
  local trancada = not ilhaLiberada(k)
  -- sombra/reflexo
  love.graphics.setColor(0.02, 0.04, 0.12, 0.5)
  love.graphics.draw(img, cx - 75 + 2, cy - 42 + 3)
  love.graphics.setColor(trancada and 0.35 or 1, trancada and 0.38 or 1, trancada and 0.55 or 1, 1)
  love.graphics.draw(img, cx - 75, cy - 42)
  -- trilha
  for j = 1, 9 do
    local a, b = M.posNo((k - 1) * 10 + j), M.posNo((k - 1) * 10 + j + 1)
    local feito = Save.nivel(Niveis.lista[(k - 1) * 10 + j]) ~= nil
    local n = math.floor(math.sqrt((b[1] - a[1]) ^ 2 + (b[2] - a[2]) ^ 2) / 4)
    for s = 1, n - 1 do
      local f = s / n
      local x = a[1] + (b[1] - a[1]) * f - cam()
      local y = a[2] + (b[2] - a[2]) * f + math.sin(f * math.pi) * -3
      if feito then love.graphics.setColor(1, 0.81, 0.43, 0.85) else love.graphics.setColor(0.55, 0.62, 0.80, 0.45) end
      love.graphics.rectangle('fill', math.floor(x), math.floor(y), 1, 1)
    end
  end
  -- nós
  for j = 1, 10 do
    local i = (k - 1) * 10 + j
    local id = Niveis.lista[i]
    local p = M.posNo(i)
    local x, y = math.floor(p[1] - cam()), math.floor(p[2])
    local s = Save.nivel(id)
    local lib = liberado(id)
    -- ilhota de pedra e areia sob cada farol
    love.graphics.setColor(0.02, 0.04, 0.12, 0.45)
    love.graphics.ellipse('fill', x + 1, y + 7, 9, 3.5)
    love.graphics.setColor(0.24, 0.26, 0.40, 1)
    love.graphics.ellipse('fill', x, y + 5, 8.5, 3.5)
    love.graphics.setColor(0.42, 0.35, 0.45, 1)
    love.graphics.ellipse('fill', x, y + 4, 7, 2.5)
    love.graphics.setColor(0.56, 0.76, 0.84, 0.35 + 0.2 * math.sin(M.t * 2 + j))
    love.graphics.ellipse('line', x, y + 6, 9.5 + math.sin(M.t * 2 + j) * 0.5, 4)
    if i == M.sel then
      love.graphics.setColor(1, 0.85, 0.5, 0.5 + 0.3 * math.sin(M.t * 5))
      love.graphics.ellipse('line', x, y + 5, 9, 4)
    end
    if s then
      love.graphics.setBlendMode('add')
      love.graphics.setColor(1, 0.8, 0.45, 0.45 + 0.1 * math.sin(M.t * 4 + j))
      A.quadro('fx', 'brilho', x, y - 3, 0, 0.8)
      love.graphics.setBlendMode('alpha')
      love.graphics.setColor(1, 1, 1, 1)
      A.quadro('pecas', 'farol', x, y - 2, 0, 0.75)
      for e = 1, 3 do
        if e <= s.estrelas then love.graphics.setColor(1, 0.81, 0.43, 1) else love.graphics.setColor(0.25, 0.29, 0.45, 1) end
        love.graphics.rectangle('fill', x - 5 + (e - 1) * 4, y + 9, 2, 2)
      end
    elseif lib then
      love.graphics.setColor(1, 1, 1, 1)
      A.quadro('pecas', 'farol_apagado', x, y - 2, 0, 0.75)
    else
      love.graphics.setColor(0.10, 0.12, 0.24, 1)
      love.graphics.circle('fill', x, y + 2, 5)
      love.graphics.setColor(0.45, 0.50, 0.68, 1)
      A.quadro('ui', 'ic_cadeado', x, y + 2, 0, 0.75)
    end
  end
  if trancada then
    UI.painel(cx - 92, cy - 12, 184, 26, 'painel', 0.95)
    UI.texto('Termine a ilha anterior', cx - 88, cy - 4, 176, 'centro', UI.COR.texto, { onde = 'ilha trancada' })
  end
  love.graphics.setColor(1, 1, 1, 1)
end

function M.desenhar()
  local w, h = Tela.w, Tela.h
  -- mar de fundo
  local mar = A.img('assets/img/mar.png')
  local q = math.floor(M.t * 3) % 4
  M.qm = M.qm or {}
  M.qm[q] = M.qm[q] or love.graphics.newQuad(q * 64, 0, 64, 64, 256, 64)
  local off = -(cam() % 64)
  love.graphics.setColor(1, 1, 1, 1)
  for y = 0, h, 64 do for x = off - 64, w + 64, 64 do love.graphics.draw(mar, M.qm[q], x + math.floor(M.t * 2) % 64, y) end end
  love.graphics.setColor(0.02, 0.03, 0.10, 0.25)
  love.graphics.rectangle('fill', 0, 0, w, h)
  for k = 1, #TRILHAS do
    local ox = (k - 1) * w - cam()
    if ox > -w and ox < w then desenharIlha(k, ox) end
  end
  -- faroleira
  local hx, hy = math.floor(M.heroi.x - cam()), math.floor(M.heroi.y)
  local quadro = M.anda and ('anda_' .. (math.floor(M.t * 8) % 2)) or ('parada_' .. (math.floor(M.t * 2) % 2))
  love.graphics.setColor(0.02, 0.04, 0.12, 0.5)
  love.graphics.ellipse('fill', hx - 9, hy + 9, 5, 2)
  love.graphics.setColor(1, 1, 1, 1)
  A.quadro('faroleira', quadro, hx - 9, hy - 1, 0, M.heroi.dir < 0 and -1 or 1, 1)
  FX.desenharContinuo('vagalumes_mapa', w / 2, h / 2)
  FX.desenharRajadas()
  -- cabeçalho
  local l, t, uw = Tela.util()
  local ilha = Niveis.ILHAS[M.ilha]
  UI.painel(l + 4, t + 3, uw - 8, 20, 'painel', 0.9)
  UI.texto('Ilha ' .. M.ilha .. ' · ' .. ilha.nome, l + 32, t + 8, uw - 120, 'esq', UI.COR.ouro, { onde = 'cabeçalho mapa' })
  local tot = 0
  for j = 1, 10 do local s = Save.nivel(Niveis.lista[(M.ilha - 1) * 10 + j]) tot = tot + (s and s.estrelas or 0) end
  UI.cor(UI.COR.ouro)
  A.quadro('ui', 'ic_estrela_cheia', l + uw - 62, t + 13)
  UI.texto(tot .. ' / 30', l + uw - 54, t + 8, 46, 'esq', UI.COR.texto, { onde = 'estrelas ilha' })
  UI.botao('m-voltar', l + 6, t + 4, 18, 18, { icone = 'voltar', acao = function() App.trocar('titulo') end })
  -- setas de ilha
  if M.ilha > 1 then UI.botao('m-ant', l + 4, h / 2 - 12, 22, 24, { icone = 'voltar', acao = function() M.trocarIlha(-1) end }) end
  if M.ilha < #TRILHAS then UI.botao('m-prox', l + uw - 26, h / 2 - 12, 22, 24, { icone = 'jogar', acao = function() M.trocarIlha(1) end }) end
  -- cartão do nível selecionado
  local id = Niveis.lista[M.sel]
  if math.floor((M.sel - 1) / 10) + 1 == M.ilha and ilhaLiberada(M.ilha) then
    local nv = Niveis.carregar(id)
    local cw = math.min(uw - 8, 236)
    local cx = math.floor(l + (uw - cw) / 2)
    local cy = h - Tela.seguro.b - 32
    UI.painel(cx, cy, cw, 28, 'painel', 0.95)
    UI.texto(id .. '  ' .. nv.nome, cx + 8, cy + 4, cw - 84, 'esq', UI.COR.texto, { onde = 'cartão nome' })
    local s = Save.nivel(id)
    local info = s and ('Melhor: ' .. s.melhor .. ' mov.') or ('Meta: ' .. nv.par .. ' mov.')
    UI.texto(info, cx + 8, cy + 15, 84, 'esq', UI.COR.fraco, { onde = 'cartão melhor' })
    UI.estrelas(s and s.estrelas or 0, cx + 116, cy + 20, 11)
    UI.botao('m-jogar', cx + cw - 70, cy + 3, 64, 22, { icone = 'jogar', rotulo = 'Jogar', acao = M.jogar, tom = UI.COR.ouro, foco = not App.usandoToque })
  end
  if M.novaIlha and M.novaIlha.t > 0.6 then
    local a = math.min(1, (M.novaIlha.t - 0.6) * 3) * math.min(1, (3.5 - M.novaIlha.t) * 2)
    UI.painel(w / 2 - 90, 34, 180, 22, 'painel', a)
    UI.texto('Nova ilha: ' .. Niveis.ILHAS[M.novaIlha.k].nome, w / 2 - 86, 40, 172, 'centro', { 1, 0.81, 0.43, a }, { onde = 'nova ilha' })
  end
end

function M.pressionar(x, y)
  -- toque num nó: seleciona; segundo toque: joga
  local k = M.ilha
  for j = 1, 10 do
    local i = (k - 1) * 10 + j
    local p = M.posNo(i)
    local px, py = p[1] - cam(), p[2]
    if math.abs(x - px) <= 10 and math.abs(y - py) <= 12 then
      if i == M.sel and not M.anda then M.jogar() else M.selecionar(i) end
      return
    end
  end
  M.arrasto = { x = x }
end

function M.soltar(x)
  if M.arrasto then
    local d = x - M.arrasto.x
    if d > 50 then M.trocarIlha(-1) elseif d < -50 then M.trocarIlha(1) end
    M.arrasto = nil
  end
end

function M.tecla(k)
  if k == 'left' or k == 'a' then
    if (M.sel - 1) % 10 == 0 then M.trocarIlha(-1) else M.selecionar(M.sel - 1) end
  elseif k == 'right' or k == 'd' then
    if M.sel % 10 == 0 then
      if M.ilha < #TRILHAS and ilhaLiberada(M.ilha + 1) then M.trocarIlha(1) end
    else M.selecionar(M.sel + 1) end
  elseif k == 'pageup' or k == 'q' then M.trocarIlha(-1)
  elseif k == 'pagedown' or k == 'e' then M.trocarIlha(1)
  elseif k == 'return' or k == 'space' or k == 'kpenter' then M.jogar()
  elseif k == 'o' then App.abrirModal(Modais.opcoes()) end
end

function M.voltar() App.trocar('titulo') end

return M
