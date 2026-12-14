-- Progresso e opções em love.filesystem (progresso.json).
local json = require 'src.lib.json'

local Save = { arquivo = 'progresso.json' }

local function padrao()
  return { versao = 1, niveis = {}, opcoes = { musica = 0.6, efeitos = 0.8, fps = false, telaCheia = false }, ultimo = nil, vistos = {} }
end

function Save.carregar()
  Save.d = padrao()
  if Save.memoria then return Save.d end
  local s = love.filesystem.getInfo(Save.arquivo) and love.filesystem.read(Save.arquivo)
  if s then
    local ok, d = pcall(json.decode, s)
    if ok and type(d) == 'table' then
      for k, v in pairs(d) do Save.d[k] = v end
      local op = padrao().opcoes
      for k, v in pairs(op) do if Save.d.opcoes[k] == nil then Save.d.opcoes[k] = v end end
      Save.d.niveis = Save.d.niveis or {}
      Save.d.vistos = Save.d.vistos or {}
    end
  end
  return Save.d
end

function Save.gravar()
  if Save.memoria then return end
  love.filesystem.write(Save.arquivo, json.encode(Save.d))
end

function Save.nivel(id) return Save.d.niveis[id] end

--- registra vitória; devolve true se foi recorde
function Save.concluir(id, estrelas, mov)
  local n = Save.d.niveis[id]
  local recorde = false
  if not n then n = { estrelas = 0, melhor = mov } Save.d.niveis[id] = n recorde = true end
  if estrelas > n.estrelas then n.estrelas = estrelas recorde = true end
  if mov < n.melhor then n.melhor = mov recorde = true end
  Save.gravar()
  return recorde
end

function Save.totalEstrelas()
  local t = 0
  for _, n in pairs(Save.d.niveis) do t = t + (n.estrelas or 0) end
  return t
end

function Save.apagar()
  local op = Save.d.opcoes
  Save.d = padrao()
  Save.d.opcoes = op
  Save.gravar()
end

return Save
