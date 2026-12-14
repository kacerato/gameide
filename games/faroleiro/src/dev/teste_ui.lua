-- lovec . --teste-ui
-- Desenha todas as telas em várias resoluções (16:9 a 21:9, 4:3, com e sem recorte de câmera)
-- e confere: nenhum texto passa da caixa, botões dentro da área segura, tabuleiro sem invadir os painéis.
local Tela = require 'src.core.tela'
local Save = require 'src.core.save'
local UI = require 'src.ui.ui'
local Niveis = require 'src.game.niveis'
local Modais = require 'src.ui.modais'
local Solver = require 'src.game.solucionador'

local D = {}

local RESOLUCOES = {
  { 1280, 720 }, { 1920, 1080 }, { 2340, 1080 }, { 2400, 1080 }, { 2560, 1080 }, { 2772, 1280 },
  { 1024, 768 }, { 800, 600 }, { 1366, 768 },
  { 2400, 1080, { l = 28, r = 0, t = 0, b = 6 } }, -- celular com recorte à esquerda e barra de gestos
  { 2772, 1280, { l = 0, r = 30, t = 0, b = 8 } },
}

local falhas, oks = {}, 0
local function falha(m) falhas[#falhas + 1] = m end

local function quadro(rotulo)
  UI.estouros = {}
  App.desenharQuadro()
  for _, e in ipairs(UI.estouros) do
    falha(string.format('%s: "%s" tem %d px numa caixa de %d (%s)', rotulo, e.texto, e.largura, e.caixa, e.onde))
  end
  local s = Tela.seguro
  for _, a in ipairs(UI.alvos) do
    local m = 2
    if a.x + m < s.l - 0.5 or a.y + m < s.t - 0.5 or a.x + a.w - m > Tela.w - s.r + 0.5 or a.y + a.h - m > Tela.h - s.b + 0.5 then
      falha(string.format('%s: botão %s fora da área segura (%d,%d %dx%d)', rotulo, a.id, a.x, a.y, a.w, a.h))
    end
  end
  oks = oks + 1
end

local function rodar(seg) for _ = 1, math.floor(seg * 60) do love.update(1 / 60) end end
local function cena(n, p) App.modais = {} App.trocar(n, p or {}, true) end

function D.iniciar()
  Save.memoria = true
  Save.carregar()
  App.dev = D
end

function D.desenhar()
  for _, r in ipairs(RESOLUCOES) do
    Tela.redimensionar(r[1], r[2], r[3] or { l = 0, r = 0, t = 0, b = 0 })
    local tag = r[1] .. 'x' .. r[2] .. (r[3] and ' recorte' or '') .. ' (' .. Tela.w .. 'x' .. Tela.h .. ')'
    -- título, opções, confirmação
    Save.d.niveis = {}
    cena('titulo') rodar(0.2) quadro(tag .. ' título')
    App.abrirModal(Modais.opcoes()) quadro(tag .. ' opções')
    App.abrirModal(Modais.confirmar('Apagar todo o progresso? As estrelas e os níveis liberados serão perdidos.', 'Apagar', function() end))
    quadro(tag .. ' confirmar')
    -- mapa de cada ilha, com progresso parcial e total
    for _, ate in ipairs({ 0, 12, 30 }) do
      Save.d.niveis = {}
      for i = 1, ate do Save.d.niveis[Niveis.lista[i]] = { estrelas = 2, melhor = 99 } end
      for k = 1, 3 do
        cena('mapa', { id = Niveis.lista[math.min(30, (k - 1) * 10 + 1)] })
        local M = App.cenaMod('mapa')
        M.ilha, M.camX = k, k
        rodar(0.1)
        quadro(tag .. ' mapa ilha ' .. k .. ' progresso ' .. ate)
      end
    end
    -- todos os níveis: dica aberta, pausa, vitória com recorde
    for _, id in ipairs(Niveis.lista) do
      cena('jogo', { id = id })
      local J = App.cenaMod('jogo')
      J.mostrarBanner(J.nivel.dica)
      rodar(0.3)
      quadro(tag .. ' ' .. id)
      local L = J.layout()
      if L.ox < L.painel.x + L.painel.w + 2 or L.ox + J.vista:largura() > L.botoes.x - 2 then falha(tag .. ' ' .. id .. ': tabuleiro invade os painéis') end
      if L.oy + J.vista:altura() > Tela.h - Tela.seguro.b then falha(tag .. ' ' .. id .. ': tabuleiro passa do fundo') end
      -- texto mais longo possível dos avisos
      J.mostrarBanner('Esta peça está debaixo d’água. Ela só aparece na maré baixa.', true)
      rodar(0.3)
      quadro(tag .. ' ' .. id .. ' aviso')
      if id == '3-10' or id == '1-01' or id == '2-10' then
        J.pausar() quadro(tag .. ' ' .. id .. ' pausa')
        App.modais = {}
        local r2 = Solver.resolver(J.nivel, J.partida.estado)
        for _, l in ipairs(r2.lances) do J.jogar(l) end
        for _ = 1, 3 do J.jogar(r2.lances[1]) J.desfazer() end
        Save.d.niveis[id] = { estrelas = 1, melhor = 999 }
        rodar(4)
        quadro(tag .. ' ' .. id .. ' vitória')
        if J.fase ~= 'vitoria' then falha(tag .. ' ' .. id .. ': vitória não apareceu') end
      end
    end
    cena('final') rodar(4) quadro(tag .. ' final')
  end
  love.graphics.setCanvas()
  for _, f in ipairs(falhas) do print('FALHA ' .. f) end
  print(string.format('teste de layout: %d telas, %d falhas', oks, #falhas))
  love.event.quit(#falhas > 0 and 1 or 0)
end

return D
