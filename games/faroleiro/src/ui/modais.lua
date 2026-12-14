-- Janelas sobrepostas: pausa, opções, confirmação.
local Tela = require 'src.core.tela'
local UI = require 'src.ui.ui'
local Save = require 'src.core.save'
local Audio = require 'src.core.audio'

local M = {}

local function caixa(w, h)
  local x = math.floor((Tela.w - w) / 2)
  local y = math.floor((Tela.h - h) / 2)
  return x, y
end

--- lista vertical de botões de texto. itens = { {id, rotulo, icone, acao} }
local function menu(titulo, itens, larg)
  local m = { botoes = {}, foco = 1 }
  for i, it in ipairs(itens) do m.botoes[i] = it.id end
  function m.desenhar()
    local w = larg or 136
    local h = 26 + #itens * 26 + 6
    local x, y = caixa(w, h)
    UI.painel(x, y, w, h)
    UI.texto(titulo, x + 6, y + 6, w - 12, 'centro', UI.COR.ouro, { onde = 'titulo modal' })
    for i, it in ipairs(itens) do
      UI.botao(it.id, x + 8, y + 22 + (i - 1) * 26, w - 16, 22, { rotulo = it.rotulo, icone = it.icone, acao = it.acao, foco = (m.foco == i and not App.usandoToque), onde = 'menu ' .. it.id })
    end
  end
  return m
end

function M.pausa(acoes)
  local m = menu('Pausa', {
    { id = 'continuar', rotulo = 'Continuar', icone = 'jogar', acao = function() App.fecharModal() end },
    { id = 'reiniciar', rotulo = 'Reiniciar', icone = 'reiniciar', acao = function() App.fecharModal() acoes.reiniciar() end },
    { id = 'opcoes', rotulo = 'Opções', icone = 'menu', acao = function() App.abrirModal(M.opcoes()) end },
    { id = 'mapa', rotulo = 'Mapa das ilhas', icone = 'voltar', acao = function() App.fecharModal() acoes.mapa() end },
  }, 140)
  m.abrir = function() Audio.pausar(false) end
  return m
end

--- linha de ajuste com setas: rótulo à esquerda, valor no meio
local function linhaAjuste(id, x, y, w, rotulo, valor, menos, mais, foco)
  UI.texto(rotulo, x, y + 6, 70, 'esq', foco and UI.COR.ouro or UI.COR.texto, { onde = 'opções ' .. id })
  local bx = x + w - 22 * 2 - 44
  UI.botao(id .. '-', bx, y, 22, 22, { rotulo = '-', acao = menos })
  UI.texto(valor, bx + 22, y + 6, 44, 'centro', UI.COR.texto, { onde = 'opções valor ' .. id })
  UI.botao(id .. '+', bx + 66, y, 22, 22, { rotulo = '+', acao = mais })
end

function M.opcoes()
  local o = Save.d.opcoes
  local m = { botoes = { 'musica', 'efeitos', 'tela', 'fps', 'apagar', 'fechar' }, foco = 1 }
  local function pct(v) return math.floor(v * 100 + 0.5) .. '%' end
  local function ajusta(campo, d)
    o[campo] = math.max(0, math.min(1, math.floor((o[campo] + d) * 10 + 0.5) / 10))
    Save.gravar()
    App.aplicarOpcoes()
    Audio.tocar('girar', 0.6)
  end
  local function alterna(campo)
    o[campo] = not o[campo]
    Save.gravar()
    App.aplicarOpcoes()
  end
  function m.tecla(k)
    local id = m.botoes[m.foco]
    local dir = (k == 'left' or k == 'a') and -1 or (k == 'right' or k == 'd') and 1 or 0
    if dir ~= 0 then
      if id == 'musica' or id == 'efeitos' then ajusta(id, dir * 0.1) return true end
      if id == 'tela' or id == 'fps' then alterna(id == 'tela' and 'telaCheia' or 'fps') return true end
    end
    if (k == 'return' or k == 'space') and (id == 'musica' or id == 'efeitos') then return true end
    return false
  end
  function m.desenhar()
    local w, h = 200, 166
    local x, y = caixa(w, h)
    UI.painel(x, y, w, h)
    UI.texto('Opções', x + 6, y + 6, w - 12, 'centro', UI.COR.ouro, { onde = 'opções título' })
    local lx, lw = x + 10, w - 20
    local f = (not App.usandoToque) and m.botoes[m.foco] or nil
    linhaAjuste('musica', lx, y + 20, lw, 'Música', pct(o.musica), function() ajusta('musica', -0.1) end, function() ajusta('musica', 0.1) end, f == 'musica')
    linhaAjuste('efeitos', lx, y + 45, lw, 'Efeitos', pct(o.efeitos), function() ajusta('efeitos', -0.1) end, function() ajusta('efeitos', 0.1) end, f == 'efeitos')
    local mobile = Tela.mobile()
    UI.texto('Tela cheia', lx, y + 76, 100, 'esq', f == 'tela' and UI.COR.ouro or (mobile and UI.COR.fraco or UI.COR.texto), { onde = 'opções tela' })
    UI.botao('tela', lx + lw - 66, y + 70, 66, 22, { rotulo = mobile and 'Sempre' or (o.telaCheia and 'Sim' or 'Não'), desativado = mobile, acao = function() alterna('telaCheia') end, foco = f == 'tela' })
    UI.texto('Mostrar FPS', lx, y + 101, 100, 'esq', f == 'fps' and UI.COR.ouro or UI.COR.texto, { onde = 'opções fps' })
    UI.botao('fps', lx + lw - 66, y + 95, 66, 22, { rotulo = o.fps and 'Sim' or 'Não', acao = function() alterna('fps') end, foco = f == 'fps' })
    UI.botao('apagar', lx, y + 128, 104, 22, { rotulo = 'Apagar progresso', tom = UI.COR.ruim, foco = f == 'apagar', acao = function()
      App.abrirModal(M.confirmar('Apagar todo o progresso? As estrelas e os níveis liberados serão perdidos.', 'Apagar', function()
        Save.apagar()
        if App.cena and App.cena.progressoApagado then App.cena.progressoApagado() end
      end))
    end })
    UI.botao('fechar', lx + lw - 66, y + 128, 66, 22, { rotulo = 'Voltar', icone = 'voltar', acao = function() App.fecharModal() end, foco = f == 'fechar' })
  end
  return m
end

function M.confirmar(msg, rotuloSim, sim)
  local m = { botoes = { 'nao', 'sim' }, foco = 1 }
  function m.desenhar()
    local w = 190
    local linhas = UI.linhas(msg, w - 20)
    local h = 24 + linhas * UI.ALTURA_LINHA + 34
    local x, y = caixa(w, h)
    UI.painel(x, y, w, h)
    UI.paragrafo(msg, x + 10, y + 10, w - 20, 4, 'centro', UI.COR.texto, 'confirmação')
    local by = y + h - 30
    UI.botao('nao', x + 10, by, 80, 22, { rotulo = 'Cancelar', acao = function() App.fecharModal() end, foco = m.foco == 1 and not App.usandoToque })
    UI.botao('sim', x + w - 90, by, 80, 22, { rotulo = rotuloSim, tom = UI.COR.ruim, acao = function() App.fecharModal() App.fecharModal() sim() end, foco = m.foco == 2 and not App.usandoToque })
  end
  return m
end

return M
