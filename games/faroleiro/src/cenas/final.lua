-- Final: o arquipélago aceso e os créditos.
local Tela = require 'src.core.tela'
local UI = require 'src.ui.ui'
local Save = require 'src.core.save'
local FX = require 'src.gfx.fx'
local Cena = require 'src.gfx.cenario'
local Audio = require 'src.core.audio'

local F = {}

local LINHAS = {
  { 'O arquipélago voltou a brilhar.', 'ouro' },
  { '' },
  { 'Faroleiro' , 'ouro' },
  { 'Arte, música, sons e código originais' },
  { 'Domínio público (CC0)' , 'fraco' },
  { '' },
  { 'Feito dentro da GameIDE', 'fraco' },
  { 'com LÖVE 11.5' , 'fraco' },
  { '' },
  { 'Obrigado por jogar!', 'ouro' },
}

function F.entrar()
  F.t = 0
  Audio.tocar('vitoria', 0.8, 0.9)
  FX.continuo('vagalumes_final', 'vagalumes')
end

function F.atualizar(dt)
  F.t = F.t + dt
  if math.floor(F.t * 1.2) ~= math.floor((F.t - dt) * 1.2) then
    FX.rajada('festa', math.random(40, Tela.w - 40), math.random(30, 90), 25)
  end
end

function F.desenhar()
  local w, h = Tela.w, Tela.h
  Cena.ceu(F.t, w, h, 112, w * 0.40)
  Cena.mar(F.t, w, h, 112, w * 0.40)
  local fx = math.floor(w * 0.18)
  Cena.ilhaFarol(fx, 112, F.t)
  Cena.feixeFarol(fx, 112 - 92, F.t * 1.3, App.brilho, w, h)
  FX.desenharContinuo('vagalumes_final', w / 2, 110)
  FX.desenharRajadas()
  local cx = math.floor(w * 0.62)
  local y0 = 12
  for i, l in ipairs(LINHAS) do
    local a = math.max(0, math.min(1, (F.t - i * 0.35) * 2))
    local c = UI.COR[l[2] or 'texto']
    if l[1] ~= '' then UI.texto(l[1], cx - 100, y0 + (i - 1) * 11, 200, 'centro', { c[1], c[2], c[3], a }, { onde = 'créditos' }) end
  end
  local est = Save.totalEstrelas()
  UI.texto('Estrelas: ' .. est .. ' de 90', cx - 100, y0 + #LINHAS * 11 + 3, 200, 'centro', UI.COR.texto, { onde = 'créditos estrelas' })
  if F.t > 3 then
    UI.botao('f-titulo', cx - 50, h - Tela.seguro.b - 27, 100, 22, { rotulo = 'Título', icone = 'voltar', foco = not App.usandoToque, acao = function() App.trocar('titulo') end })
  end
end

function F.tecla(k)
  if F.t > 3 and (k == 'return' or k == 'space') then App.trocar('titulo') end
end
function F.voltar() App.trocar('titulo') end

return F
