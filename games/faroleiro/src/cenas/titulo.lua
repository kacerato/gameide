-- Tela de título: noite no mar, farol com feixe girando, menu.
local Tela = require 'src.core.tela'
local A = require 'src.core.assets'
local Save = require 'src.core.save'
local UI = require 'src.ui.ui'
local Modais = require 'src.ui.modais'
local FX = require 'src.gfx.fx'
local Cena = require 'src.gfx.cenario'

local T = { foco = 1 }

function T.entrar()
  T.t = 0
  T.foco = 1
  FX.continuo('vagalumes_titulo', 'vagalumes')
end

local function itens()
  local l = {}
  local temProgresso = next(Save.d.niveis) ~= nil
  l[#l + 1] = { id = 'jogar', rotulo = temProgresso and 'Continuar' or 'Jogar', icone = 'jogar', acao = function() App.trocar('mapa', { id = Save.d.ultimo }) end }
  l[#l + 1] = { id = 'opcoes', rotulo = 'Opções', icone = 'menu', acao = function() App.abrirModal(Modais.opcoes()) end }
  if not Tela.mobile() and love.system.getOS() ~= 'Web' then
    l[#l + 1] = { id = 'sair', rotulo = 'Sair', icone = 'fechar', acao = function() love.event.quit() end }
  end
  return l
end

function T.atualizar(dt)
  T.t = T.t + dt
end

function T.desenhar()
  local w, h = Tela.w, Tela.h
  Cena.ceu(T.t, w, h, 104)
  Cena.mar(T.t, w, h, 104)
  -- farol na ilha de pedra, à esquerda
  local fx = math.floor(w * 0.24)
  Cena.ilhaFarol(fx, 104, T.t)
  Cena.feixeFarol(fx, 104 - 92, T.t, App.brilho, w, h)
  FX.desenharContinuo('vagalumes_titulo', fx + 20, 96)
  -- título
  local cx = math.floor(w * 0.64)
  local y = math.floor(h * 0.17)
  UI.titulo('FAROLEIRO', cx, y, 3, UI.COR.ouro)
  UI.texto('Devolva a luz ao arquipélago', cx - 90, y + 28, 180, 'centro', UI.COR.texto, { onde = 'subtítulo' })
  -- menu
  local l = itens()
  local bw, bh = 108, 24
  local by = math.floor(h * 0.17) + 48
  for i, it in ipairs(l) do
    UI.botao(it.id, cx - bw / 2, by + (i - 1) * 30, bw, bh, { rotulo = it.rotulo, icone = it.icone, acao = it.acao, foco = T.foco == i and not App.usandoToque, onde = 'menu título' })
  end
  local est = Save.totalEstrelas()
  if est > 0 then
    UI.cor(UI.COR.ouro)
    A.quadro('ui', 'ic_estrela_cheia', cx - 14, by + #l * 30 + 6)
    UI.texto(est .. ' / 90', cx - 6, by + #l * 30 + 1, 60, 'esq', UI.COR.texto, { onde = 'estrelas título' })
  end
  UI.texto('v1.0', w - Tela.seguro.r - 30, h - Tela.seguro.b - 12, 26, 'dir', UI.COR.fraco, { onde = 'versão' })
end

function T.tecla(k)
  local n = #itens()
  if k == 'up' or k == 'w' then T.foco = (T.foco - 2) % n + 1 require('src.core.audio').tocar('foco', 0.5)
  elseif k == 'down' or k == 's' or k == 'tab' then T.foco = T.foco % n + 1 require('src.core.audio').tocar('foco', 0.5)
  elseif k == 'return' or k == 'space' or k == 'kpenter' then
    local it = itens()[T.foco]
    if it then require('src.core.audio').tocar('clique', 0.7) it.acao() end
  end
end

function T.voltar()
  if Tela.mobile() then love.event.quit() end
end

return T
