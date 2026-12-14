-- Teste dos níveis: cada um tem solução, o "par" é o mínimo e nenhum começa resolvido.
local Niveis = require 'src.game.niveis'
local T = require 'src.game.tabuleiro'
local S = require 'src.game.solucionador'
local Luz = require 'src.game.luz'

return function(ok, falha, log)
  for _, id in ipairs(Niveis.lista) do
    local nv = Niveis.carregar(id)
    local e0 = T.estadoInicial(nv)
    local t0 = love.timer.getTime()
    local r, n = S.resolver(nv, e0)
    local dt = love.timer.getTime() - t0
    if not r then
      falha(id .. ' sem solução (' .. n .. ' estados)')
    else
      local m = #r.lances
      local otimas = m <= 4 and S.contarOtimas(nv, e0, m) or -1
      local passos = {}
      for _, l in ipairs(r.lances) do
        local p = nv.pecas[l[2]]
        passos[#passos + 1] = l[1] .. ':' .. p.tipo .. '@' .. p.x .. ',' .. p.y .. (l[3] and ('->' .. l[3] .. ',' .. l[4]) or '')
      end
      log(string.format('%s %-22s par=%d min=%d estados=%d otimas=%d %.2fs  %s', id, nv.nome, nv.par, m, r.estados or 0, otimas, dt, table.concat(passos, ' ')))
      if m == 0 then falha(id .. ' já começa resolvido') end
      if m ~= nv.par then falha(id .. ': par ' .. nv.par .. ' mas o mínimo é ' .. m) else ok(id .. ' par confere') end
    end
    if Luz.tracar(nv, e0, true).total == 0 then falha(id .. ' sem alvos') end
  end
end
