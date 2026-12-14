-- Testes unitários das regras da luz, do tabuleiro e das estrelas.
local Luz = require 'src.game.luz'
local Tab = require 'src.game.tabuleiro'

--- nível mínimo em memória: grade de 7×5 de mar
local function nivel(pecas, extra)
  local nv = { w = 7, h = 5, ter = {}, encaixe = {}, encaixes = {}, pecas = pecas, mare0 = 0, ciclo = 0, par = 1 }
  for k = 1, 35 do nv.ter[k] = 'mar' end
  for k, v in pairs(extra or {}) do nv[k] = v end
  return nv
end
local function tracar(nv) return Luz.tracar(nv, Tab.estadoInicial(nv)) end

return function(ok, falha)
  local function confere(cond, msg) if cond then ok(msg) else falha(msg) end end
  -- espelho "/" leva leste para norte
  local nv = nivel({ { tipo = 'farol', x = 1, y = 3, o = 0, cor = 7 }, { tipo = 'espelho', x = 4, y = 3, o = 0 }, { tipo = 'lanterna', x = 4, y = 1 } })
  confere(tracar(nv).vitoria, 'espelho / reflete leste -> norte')
  nv.pecas[2].o = 1
  confere(not tracar(nv).vitoria, 'espelho \\ reflete leste -> sul')
  -- prisma: vermelho à esquerda, verde reto, azul à direita
  nv = nivel({ { tipo = 'farol', x = 1, y = 3, o = 0, cor = 7 }, { tipo = 'prisma', x = 4, y = 3 },
    { tipo = 'cristal', x = 4, y = 1, cor = 1 }, { tipo = 'cristal', x = 7, y = 3, cor = 2 }, { tipo = 'cristal', x = 4, y = 5, cor = 4 } })
  local r = tracar(nv)
  confere(r.vitoria and r.acesos == 3, 'prisma separa R/G/B nas três direções')
  -- filtro amarelo deixa R+G; cristal amarelo precisa dos dois
  nv = nivel({ { tipo = 'farol', x = 1, y = 3, o = 0, cor = 7 }, { tipo = 'filtro', x = 3, y = 3, cor = 3 }, { tipo = 'cristal', x = 6, y = 3, cor = 3 } })
  confere(tracar(nv).vitoria, 'filtro amarelo gera amarelo')
  nv.pecas[3].cor = 7
  confere(not tracar(nv).vitoria, 'cristal branco não acende com amarelo')
  -- mistura aditiva de dois faróis
  nv = nivel({ { tipo = 'farol', x = 1, y = 3, o = 0, cor = 1 }, { tipo = 'farol', x = 7, y = 3, o = 2, cor = 4 }, { tipo = 'cristal', x = 4, y = 3, cor = 5 } })
  confere(tracar(nv).vitoria, 'vermelho + azul = magenta')
  -- divisor: passa e reflete
  nv = nivel({ { tipo = 'farol', x = 1, y = 3, o = 0, cor = 7 }, { tipo = 'divisor', x = 4, y = 3, o = 0 }, { tipo = 'lanterna', x = 4, y = 1 }, { tipo = 'lanterna', x = 7, y = 3 } })
  confere(tracar(nv).vitoria, 'divisor acende os dois lados')
  -- recife bloqueia só na maré baixa; peças de maré
  nv = nivel({ { tipo = 'farol', x = 1, y = 3, o = 0, cor = 7 }, { tipo = 'lanterna', x = 7, y = 3 }, { tipo = 'sino', x = 1, y = 5 } })
  nv.ter[(3 - 1) * 7 + 4] = 'recife'
  confere(not tracar(nv).vitoria, 'recife bloqueia na maré baixa')
  local e = Tab.aplicar(nv, Tab.estadoInicial(nv), { 'sino', 3 })
  confere(e.mare == 1 and Luz.tracar(nv, e).vitoria, 'sino sobe a maré e a luz passa')
  nv = nivel({ { tipo = 'farol', x = 1, y = 3, o = 0, cor = 7 }, { tipo = 'espelho', x = 4, y = 3, o = 0, mare = 'alta', gira = true }, { tipo = 'lanterna', x = 4, y = 1 } })
  confere(not tracar(nv).vitoria, 'boia submersa na maré baixa não reflete')
  confere(Tab.aplicar(nv, Tab.estadoInicial(nv), { 'girar', 2 }) == nil, 'boia submersa não gira')
  -- maré automática a cada 2 movimentos
  nv = nivel({ { tipo = 'farol', x = 1, y = 3, o = 0, cor = 7, gira = true }, { tipo = 'lanterna', x = 7, y = 5 } }, { ciclo = 2 })
  e = Tab.estadoInicial(nv)
  e = Tab.aplicar(nv, e, { 'girar', 1 })
  confere(e.mare == 0, 'maré não muda no 1º movimento (ciclo 2)')
  e = Tab.aplicar(nv, e, { 'girar', 1 })
  confere(e.mare == 1, 'maré muda no 2º movimento (ciclo 2)')
  -- mover só para argola livre
  nv = nivel({ { tipo = 'espelho', x = 2, y = 2, o = 0, move = true }, { tipo = 'espelho', x = 5, y = 2, o = 0, move = true } })
  nv.encaixe = { [(2 - 1) * 7 + 2] = true, [(2 - 1) * 7 + 5] = true, [(4 - 1) * 7 + 3] = true }
  nv.encaixes = { { 2, 2 }, { 5, 2 }, { 3, 4 } }
  e = Tab.estadoInicial(nv)
  confere(Tab.aplicar(nv, e, { 'mover', 1, 5, 2 }) == nil, 'não move para argola ocupada')
  confere(Tab.aplicar(nv, e, { 'mover', 1, 4, 4 }) == nil, 'não move para fora de argola')
  confere(Tab.aplicar(nv, e, { 'mover', 1, 3, 4 }) ~= nil, 'move para argola livre')
  -- desfazer e reiniciar
  local p = Tab.novo(nv)
  p:jogar({ 'mover', 1, 3, 4 })
  p:jogar({ 'mover', 2, 2, 2 })
  p:desfazer()
  confere(p.estado.mov == 1 and p.estado.pos[2][1] == 5, 'desfazer volta um lance')
  p:reiniciar()
  confere(p.estado.mov == 0 and p.estado.pos[1][2] == 2, 'reiniciar volta ao começo')
  -- estrelas
  confere(Tab.estrelas(4, 4) == 3 and Tab.estrelas(4, 6) == 2 and Tab.estrelas(4, 7) == 1 and Tab.estrelas(1, 3) == 2, 'estrelas por movimentos')
  -- laço de espelhos não trava
  nv = nivel({ { tipo = 'farol', x = 2, y = 1, o = 1, cor = 7 }, { tipo = 'espelho', x = 2, y = 4, o = 1 }, { tipo = 'espelho', x = 6, y = 4, o = 0 },
    { tipo = 'espelho', x = 6, y = 2, o = 1 }, { tipo = 'espelho', x = 2, y = 2, o = 0 }, { tipo = 'lanterna', x = 7, y = 5 } })
  confere(#tracar(nv).segs < 20, 'feixe em laço termina')
end
