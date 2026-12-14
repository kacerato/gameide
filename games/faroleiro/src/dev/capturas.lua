-- lovec . --capturas [--largura=1920 --altura=1080]
-- Monta estados do jogo e grava capturas do canvas (ampliado sem suavizar) na pasta de dados do LÖVE: capturas/*.png
local Tela = require 'src.core.tela'
local Save = require 'src.core.save'
local Niveis = require 'src.game.niveis'
local Solver = require 'src.game.solucionador'
local FX = require 'src.gfx.fx'

local D = {}

local LW, LH = 1920, 1080
for _, a in ipairs(arg or {}) do
  local w = a:match('^%-%-largura=(%d+)') if w then LW = tonumber(w) end
  local h = a:match('^%-%-altura=(%d+)') if h then LH = tonumber(h) end
end

local function progresso(ate, estrelas)
  Save.d.niveis = {}
  for i = 1, ate do Save.d.niveis[Niveis.lista[i]] = { estrelas = estrelas and estrelas(i) or 3, melhor = 1 } end
end

local function cena(nome, p) App.trocar(nome, p or {}, true) end
local function jogo() return App.cenaMod('jogo') end

--- aplica n lances da solução ótima ao nível aberto
local function resolverAte(n)
  local J = jogo()
  local r = Solver.resolver(J.nivel, J.partida.estado)
  for k = 1, math.min(n, #r.lances) do J.jogar(r.lances[k]) end
end

local function rodar(seg)
  local dt = 1 / 60
  for _ = 1, math.floor(seg * 60) do love.update(dt) end
end

-- cada passo: nome do arquivo, preparação, tempo de animação antes da captura
D.passos = {
  { '01-titulo', function() progresso(0) cena('titulo') end, 2.6 },
  { '02-mapa-ilha1', function() progresso(6, function(i) return i % 3 == 0 and 2 or 3 end) cena('mapa', { id = '1-07' }) end, 1.6 },
  { '03-tutorial-girar', function() progresso(0) cena('jogo', { id = '1-01' }) end, 1.0 },
  { '04-vidro-partido', function() cena('jogo', { id = '1-08' }) resolverAte(2) end, 2.2 },
  { '05-arrastando-jangada', function() cena('jogo', { id = '1-10' }) resolverAte(2)
    local J = jogo()
    local i
    for k, p in ipairs(J.nivel.pecas) do if p.move then i = k end end
    local a = J.vista.anim[i]
    local L = J.layout()
    J.vista:posicionar(L.ox, L.oy)
    local cx, cy = J.vista:centro(a.x, a.y)
    J.pressionar(cx, cy)
    J.mover(cx - 30, cy + 40)
    J.mover(cx - 46, cy + 62)
  end, 0.8 },
  { '06-prisma-aceso', function() cena('jogo', { id = '2-03' }) resolverAte(2) end, 1.5 },
  { '07-mistura-amarelo', function() cena('jogo', { id = '2-05' }) resolverAte(2) end, 2.0 },
  { '08-mare-alta-boias', function() cena('jogo', { id = '3-03' }) resolverAte(2) end, 2.0 },
  { '09-vitoria-branco', function() cena('jogo', { id = '2-08' }) resolverAte(4) end, 3.2 },
  { '10-grande-mare', function() cena('jogo', { id = '3-10' }) resolverAte(5) end, 2.4 },
  { '11-mapa-ilha3', function() progresso(25) cena('mapa', { id = '3-06' }) end, 1.8 },
  { '12-final', function() progresso(30) cena('final') end, 4.5 },
}

function D.iniciar()
  Save.memoria = true
  Save.carregar()
  App.dev = D
  love.window.setMode(LW / 2, LH / 2, { resizable = false })
  Tela.redimensionar(LW, LH, { l = 0, r = 0, t = 0, b = 0 })
  D.canvasGrande = love.graphics.newCanvas(LW, LH)
  D.canvasGrande:setFilter('nearest', 'nearest')
  love.filesystem.createDirectory('capturas')
  D.i = 1
  D.feitos = {}
end

function D.atualizar() end

function D.desenhar()
  local p = D.passos[D.i]
  if not p then
    print('capturas em ' .. love.filesystem.getSaveDirectory() .. '/capturas')
    love.event.quit()
    return
  end
  FX.limpar()
  p[2]()
  rodar(p[3])
  App.desenharQuadro()
  love.graphics.setCanvas(D.canvasGrande)
  love.graphics.clear(0, 0, 0, 1)
  love.graphics.setColor(1, 1, 1, 1)
  love.graphics.setBlendMode('alpha', 'premultiplied')
  love.graphics.draw(Tela.canvas, Tela.ox, Tela.oy, 0, Tela.escala, Tela.escala)
  love.graphics.setBlendMode('alpha')
  love.graphics.setCanvas()
  local dados = D.canvasGrande:newImageData()
  dados:encode('png', 'capturas/' .. p[1] .. '.png')
  print('ok ' .. p[1])
  love.graphics.draw(D.canvasGrande, 0, 0, 0, 0.5, 0.5)
  D.i = D.i + 1
end

return D
