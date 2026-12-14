-- Faroleiro: cenas, entrada (toque, mouse, teclado), transições e modais.
local Tela = require 'src.core.tela'
local A = require 'src.core.assets'
local Audio = require 'src.core.audio'
local Save = require 'src.core.save'
local UI = require 'src.ui.ui'
local FX = require 'src.gfx.fx'

local App = { cenas = {}, cena = nil, modais = {}, tempo = 0, args = {} }
_G.App = App

for _, a in ipairs(arg or {}) do App.args[a] = true end

local MUSICA = 'assets/musica/mar_noturno.wav'

function App.cenaMod(nome)
  if not App.cenas[nome] then App.cenas[nome] = require('src.cenas.' .. nome) end
  return App.cenas[nome]
end

--- troca de cena com a transição de "maré" (onda escura que cobre e descobre a tela)
function App.trocar(nome, params, instantaneo)
  if instantaneo then
    App.cena = App.cenaMod(nome)
    App.nomeCena = nome
    if App.cena.entrar then App.cena.entrar(params or {}) end
    return
  end
  if App.transicao then return end
  App.transicao = { t = 0, destino = nome, params = params or {}, trocou = false }
  Audio.tocar('onda', 0.5)
end

function App.abrirModal(m)
  App.modais[#App.modais + 1] = m
  m.foco = m.foco or 1
  if m.abrir then m.abrir() end
end
function App.fecharModal()
  local m = table.remove(App.modais)
  if m and m.fechar then m.fechar() end
end
function App.modal() return App.modais[#App.modais] end

function App.aplicarOpcoes()
  local o = Save.d.opcoes
  Audio.ajustar(o.musica, o.efeitos)
  if not Tela.mobile() and love.window then
    local fs = love.window.getFullscreen()
    if fs ~= (o.telaCheia == true) then love.window.setFullscreen(o.telaCheia == true, 'desktop') end
  end
end

function love.load()
  love.graphics.setDefaultFilter('nearest', 'nearest')
  love.keyboard.setKeyRepeat(true)
  Tela.carregar()
  Save.carregar()
  App.fonte = A.fonte()
  App.brilho = A.shader('assets/shaders/brilho.glsl')
  App.aplicarOpcoes()
  if App.args['--capturas'] or App.args['--teste-ui'] then
    require('src.dev.' .. (App.args['--capturas'] and 'capturas' or 'teste_ui')).iniciar()
    return
  end
  Audio.musica(MUSICA)
  -- atalhos para gravar vídeo: --liberar (todos os níveis abertos) e --nivel=2-05 (começa no nível)
  local Niveis = require 'src.game.niveis'
  local nivel
  for _, a in ipairs(arg or {}) do nivel = a:match('^%-%-nivel=(%d%-%d%d)$') or nivel end
  App.liberarTudo = App.args['--liberar'] == true
  if nivel and Niveis.indice(nivel) then App.trocar('jogo', { id = nivel }, true)
  else App.trocar('titulo', {}, true) end
end

function love.resize(w, h) if App.dev then return end Tela.redimensionar(w, h) end

function love.update(dt)
  dt = math.min(dt, 1 / 20)
  App.tempo = App.tempo + dt
  UI.tempo = App.tempo
  if App.dev and App.dev.atualizar then App.dev.atualizar(dt) end
  local tr = App.transicao
  if tr then
    tr.t = tr.t + dt
    if not tr.trocou and tr.t >= 0.42 then
      tr.trocou = true
      App.modais = {}
      FX.limpar()
      App.trocar(tr.destino, tr.params, true)
    end
    if tr.t >= 0.9 then App.transicao = nil end
  end
  if App.cena and App.cena.atualizar then App.cena.atualizar(dt, #App.modais > 0) end
  local m = App.modal()
  if m and m.atualizar then m.atualizar(dt) end
  FX.atualizar(dt)
end

local function desenharTransicao()
  local tr = App.transicao
  if not tr then return end
  -- cobre da esquerda para a direita e descobre seguindo em frente, com borda de espuma
  local k
  if tr.t < 0.42 then k = tr.t / 0.42 else k = 1 + (tr.t - 0.42) / 0.48 end
  local w, h = Tela.w, Tela.h
  local function borda(y) return math.sin(y * 0.09 + App.tempo * 5) * 6 + math.sin(y * 0.23) * 3 end
  for y = 0, h - 1, 2 do
    local frente = (k <= 1) and (k * (w + 40) - 20 + borda(y)) or (w + 20)
    local tras = (k <= 1) and -40 or ((k - 1) * (w + 40) - 20 + borda(y))
    if frente > tras then
      love.graphics.setColor(0.03, 0.05, 0.14, 1)
      love.graphics.rectangle('fill', math.floor(tras), y, math.ceil(frente - tras), 2)
      love.graphics.setColor(0.56, 0.76, 0.84, 0.8)
      if k <= 1 then love.graphics.rectangle('fill', math.floor(frente) - 1, y, 2, 2) end
      if k > 1 then love.graphics.rectangle('fill', math.floor(tras), y, 2, 2) end
    end
  end
  love.graphics.setColor(1, 1, 1, 1)
end

function App.desenharQuadro()
  UI.inicioQuadro()
  Tela.comecar()
  if App.cena and App.cena.desenhar then App.cena.desenhar() end
  for _, m in ipairs(App.modais) do
    love.graphics.setColor(0.02, 0.03, 0.08, 0.6)
    love.graphics.rectangle('fill', 0, 0, Tela.w, Tela.h)
    -- só o modal do topo recebe toque: limpa alvos dos de baixo
    UI.novos = {}
    if m.desenhar then m.desenhar() end
  end
  desenharTransicao()
  if Save.d and Save.d.opcoes.fps then
    UI.texto(love.timer.getFPS() .. ' fps', Tela.seguro.l + 2, Tela.h - 12, nil, 'esq', UI.COR.fraco)
  end
  UI.fimQuadro()
end

function love.draw()
  if App.dev and App.dev.desenhar then App.dev.desenhar() return end
  App.desenharQuadro()
  Tela.terminar(App.fonte)
end

---------------------------------------------------------------- entrada
local ponteiro = nil -- { id, x, y, viaUI }

local function pressionar(id, sx, sy)
  if App.transicao or ponteiro then return end
  local x, y = Tela.paraVirtual(sx, sy)
  ponteiro = { id = id, x = x, y = y }
  App.usandoToque = id ~= 'mouse'
  if UI.pressionar(x, y) then ponteiro.viaUI = true return end
  if App.modal() then
    local m = App.modal()
    if m.tocarFora then m.tocarFora(x, y) end
    ponteiro.viaUI = true
    return
  end
  if App.cena and App.cena.pressionar then App.cena.pressionar(x, y) end
end

local function mover(id, sx, sy)
  if not ponteiro or ponteiro.id ~= id then return end
  local x, y = Tela.paraVirtual(sx, sy)
  ponteiro.x, ponteiro.y = x, y
  if not ponteiro.viaUI and App.cena and App.cena.mover then App.cena.mover(x, y) end
end

local function soltar(id, sx, sy)
  if not ponteiro or ponteiro.id ~= id then return end
  local x, y = Tela.paraVirtual(sx, sy)
  local via = ponteiro.viaUI
  ponteiro = nil
  if via then UI.soltar(x, y) return end
  if App.cena and App.cena.soltar then App.cena.soltar(x, y) end
end

function App.ponteiroVirtual()
  if ponteiro then return ponteiro.x, ponteiro.y end
  if love.mouse and not App.usandoToque then return Tela.paraVirtual(love.mouse.getPosition()) end
end

function love.mousepressed(x, y, b, istouch) if not istouch and b == 1 then pressionar('mouse', x, y) end end
function love.mousemoved(x, y, dx, dy, istouch)
  if istouch then return end
  App.usandoToque = false
  mover('mouse', x, y)
end
function love.mousereleased(x, y, b, istouch) if not istouch and b == 1 then soltar('mouse', x, y) end end
function love.touchpressed(id, x, y) pressionar(id, x, y) end
function love.touchmoved(id, x, y) mover(id, x, y) end
function love.touchreleased(id, x, y) soltar(id, x, y) end

function App.voltar()
  local m = App.modal()
  if m then
    if m.voltar then m.voltar() else App.fecharModal() end
    return
  end
  if App.cena and App.cena.voltar then App.cena.voltar() end
end

function love.keypressed(k)
  if App.dev and App.dev.tecla then App.dev.tecla(k) return end
  if App.transicao then return end
  if k == 'f11' or (k == 'return' and (love.keyboard.isDown('lalt') or love.keyboard.isDown('ralt'))) then
    Save.d.opcoes.telaCheia = not Save.d.opcoes.telaCheia
    Save.gravar()
    App.aplicarOpcoes()
    return
  end
  App.usandoToque = false
  if k == 'escape' or k == 'acback' then App.voltar() return end
  local m = App.modal()
  if m then
    if m.tecla and m.tecla(k) then return end
    local n = m.botoes and #m.botoes or 0
    if n > 0 then
      if k == 'up' or k == 'w' or k == 'left' or k == 'a' then m.foco = (m.foco - 2) % n + 1 Audio.tocar('foco', 0.5)
      elseif k == 'down' or k == 's' or k == 'right' or k == 'd' or k == 'tab' then m.foco = m.foco % n + 1 Audio.tocar('foco', 0.5)
      elseif k == 'return' or k == 'space' or k == 'kpenter' then
        if UI.acionar(m.botoes[m.foco]) then Audio.tocar('clique', 0.7) end
      end
    end
    return
  end
  if App.cena and App.cena.tecla then App.cena.tecla(k) end
end

-- perder o foco (trocar de app no celular) abre a pausa no jogo
function love.focus(f)
  if not f and App.cena and App.cena.semFoco then App.cena.semFoco() end
end

return App
