-- Save/load em JSON versionado, 3 slots (saves/slotN.json) e autosave ao dormir.
local json = require 'src.lib.json'
local State = require 'src.game.state'

local Save = { SLOTS = 3, slot = nil }

local function path(n) return 'saves/slot' .. n .. '.json' end

function Save.write(n, g)
  n = n or Save.slot or 1
  g = g or State.current
  love.filesystem.createDirectory('saves')
  local data = { formato = 'vale-do-orvalho-save', versao = State.VERSAO, quando = os.time(), jogo = g }
  local ok, err = love.filesystem.write(path(n), json.encode(data))
  if ok then Save.slot = n end
  return ok, err
end

function Save.read(n)
  local s = love.filesystem.read(path(n))
  if not s then return nil end
  local ok, data = pcall(json.decode, s)
  if not ok or type(data) ~= 'table' or not data.jogo then return nil, 'corrompido' end
  return data
end

--- resumo para a tela de slots
function Save.info(n)
  local d, err = Save.read(n)
  if not d then return err and { erro = true } or nil end
  local g = d.jogo
  return {
    dia = g.dia, estacao = State.NOME_ESTACAO[State.ESTACOES[g.estacao or 1]], ano = g.ano,
    dinheiro = g.dinheiro, nome = g.jogadora, quando = d.quando,
  }
end

function Save.load(n)
  local d = Save.read(n)
  if not d then return false end
  State.load(d.jogo)
  Save.slot = n
  return true
end

function Save.latest()
  local best, bt
  for i = 1, Save.SLOTS do
    local d = Save.read(i)
    if d and (not bt or (d.quando or 0) > bt) then best, bt = i, d.quando or 0 end
  end
  return best
end

function Save.delete(n) love.filesystem.remove(path(n)) end

return Save
