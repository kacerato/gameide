-- Estado persistente do jogo (tudo que vai para o save). Sistemas leem e escrevem aqui;
-- o mundo (mapas carregados, entidades) é reconstruído a partir deste estado.
local U = require 'src.lib.util'
local NPCS = require 'src.data.npcs'
local RECIPES = require 'src.data.recipes'

local S = {}
S.VERSAO = 3
S.SLOTS_INV = 36
S.HOTBAR = 10

S.ESTACOES = { 'primavera', 'verao', 'outono', 'inverno' }
S.NOME_ESTACAO = { primavera = 'Primavera', verao = 'Verão', outono = 'Outono', inverno = 'Inverno' }
S.DIAS_SEMANA = { 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom' }

S.current = nil

function S.new(nome)
  local g = {
    versao = S.VERSAO,
    jogadora = nome or 'Lia',
    dinheiro = 500,
    ano = 1, estacao = 1, dia = 1,
    minutos = 6 * 60,
    clima = 'sol', climaAmanha = 'sol',
    energia = 100, energiaMax = 100,
    vida = 10, vidaMax = 10,          -- meios corações (mina)
    mina = { maisFundo = 0 },
    presentesConhecidos = {},         -- npc -> item -> gosto
    inventario = {},
    hot = 1,
    ferramentas = { enxada = 1, regador = 1, machado = 1, picareta = 1, foice = 1, vara = 1 },
    agua = 20, aguaMax = 20,
    mapa = 'casa', x = 0, y = 0, dir = 'sul', entrada = 'cama',
    flags = {},
    amizade = {},
    mapas = {},          -- estado por mapa: solo, recursos, colocados
    envio = {},          -- itens na caixa de envio { {id, qtd, q} }
    receitas = {},       -- receitas conhecidas (id -> true)
    stats = { colhidos = 0, enviados = 0, ganhos = 0, passos = 0, dias = 1 },
    ultimoResumo = nil,
  }
  for i = 1, S.SLOTS_INV do g.inventario[i] = false end
  local start = { { 'enxada', 1 }, { 'regador', 1 }, { 'machado', 1 }, { 'picareta', 1 }, { 'foice', 1 }, { 'semente_nabo', 15 }, { 'semente_cenoura', 5 } }
  for i, it in ipairs(start) do g.inventario[i] = { id = it[1], qtd = it[2] } end
  for id in pairs(NPCS) do g.amizade[id] = { pontos = 0, falouHoje = false, presenteHoje = false, conversasHoje = {} } end
  for _, r in ipairs(RECIPES) do if r.desbloqueio.inicial then g.receitas[r.id] = true end end
  S.current = g
  return g
end

function S.get() return S.current end

function S.estacao(g) g = g or S.current return S.ESTACOES[g.estacao] end
function S.diaSemana(g) g = g or S.current return S.DIAS_SEMANA[((g.dia - 1) % 7) + 1] end
function S.dataTexto(g)
  g = g or S.current
  return string.format('%s %d', S.diaSemana(g), g.dia)
end

--- estado salvo de um mapa (criado sob demanda)
function S.mapa(id)
  local g = S.current
  local m = g.mapas[id]
  if not m then
    m = { solo = {}, recursos = {}, colocados = {}, gerado = false }
    g.mapas[id] = m
  end
  return m
end

function S.flag(n) return S.current.flags[n] end
function S.setFlag(n, v) if v == nil then v = true end S.current.flags[n] = v end

--- migra saves antigos para a versão atual
function S.migrate(g)
  g.versao = g.versao or 1
  if g.versao < 2 then
    -- v1 não tinha água no regador nem estatísticas
    g.agua = g.agua or 20; g.aguaMax = g.aguaMax or 20
    g.stats = g.stats or { colhidos = 0, enviados = 0, ganhos = 0, passos = 0, dias = 1 }
    g.versao = 2
  end
  if g.versao < 3 then
    -- v3: vida (mina), progresso da mina, presentes descobertos
    g.vida, g.vidaMax = g.vida or 10, g.vidaMax or 10
    g.mina = g.mina or { maisFundo = 0 }
    g.presentesConhecidos = g.presentesConhecidos or {}
    g.versao = 3
  end
  -- quem salvou dentro da mina volta para a entrada da gruta
  if type(g.mapa) == 'string' and g.mapa:match('^mina_') then g.mapa, g.entrada, g.x, g.y = 'caverna', 'entrada', nil, nil end
  -- saneamento geral
  for i = 1, S.SLOTS_INV do if g.inventario[i] == nil then g.inventario[i] = false end end
  for id in pairs(NPCS) do
    g.amizade[id] = g.amizade[id] or { pontos = 0 }
    local a = g.amizade[id]
    a.conversasHoje = a.conversasHoje or {}
  end
  g.flags = g.flags or {}
  g.receitas = g.receitas or {}
  g.envio = g.envio or {}
  g.mapas = g.mapas or {}
  return g
end

function S.load(g) S.current = S.migrate(g) return S.current end

return S
