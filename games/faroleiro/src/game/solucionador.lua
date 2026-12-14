-- Busca em largura pela solução com menos lances.
-- Usado pelos testes (par de cada nível) e pela dica no jogo (em corrotina, alguns estados por quadro).
local T = require 'src.game.tabuleiro'
local Luz = require 'src.game.luz'

local S = {}

--- devolve { lances = {...}, estados = n } ou nil, n
-- opts.limite: máximo de estados; opts.ceder: chama coroutine.yield a cada N estados
function S.resolver(nivel, inicio, opts)
  opts = opts or {}
  local limite = opts.limite or 400000
  local ceder = opts.ceder
  if Luz.tracar(nivel, inicio, true).vitoria then return { lances = {}, estados = 1 } end
  local fila, cab = { inicio }, 1
  local pai, lancePai = {}, {}
  local vistos = { [T.chave(nivel, inicio)] = true }
  local n = 1
  while cab <= #fila do
    local e = fila[cab]
    cab = cab + 1
    for _, l in ipairs(T.lances(nivel, e)) do
      local f = T.aplicar(nivel, e, l)
      if f then
        local k = T.chave(nivel, f)
        if not vistos[k] then
          vistos[k] = true
          n = n + 1
          pai[f], lancePai[f] = e, l
          if Luz.tracar(nivel, f, true).vitoria then
            local caminho = {}
            local x = f
            while pai[x] do table.insert(caminho, 1, lancePai[x]) x = pai[x] end
            return { lances = caminho, estados = n }
          end
          fila[#fila + 1] = f
          if n >= limite then return nil, n end
          if ceder and n % ceder == 0 then coroutine.yield(n) end
        end
      end
    end
  end
  return nil, n
end

--- conta quantas soluções ótimas distintas existem (para avaliar o design: muitas = fácil demais)
function S.contarOtimas(nivel, inicio, prof)
  local count = 0
  local function dfs(e, d, vistos)
    if d == prof then
      if Luz.tracar(nivel, e, true).vitoria then count = count + 1 end
      return
    end
    if Luz.tracar(nivel, e, true).vitoria then return end
    for _, l in ipairs(T.lances(nivel, e)) do
      local f = T.aplicar(nivel, e, l)
      if f then
        local k = T.chave(nivel, f)
        if not vistos[k] then
          vistos[k] = true
          dfs(f, d + 1, vistos)
          vistos[k] = nil
        end
      end
      if count > 200 then return end
    end
  end
  dfs(inicio, 0, { [T.chave(nivel, inicio)] = true })
  return count
end

return S
