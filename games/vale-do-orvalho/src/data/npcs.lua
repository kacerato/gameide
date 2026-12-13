-- Moradores. Rotina: lista de { hora (minutos), mapa, ponto } — "ponto" é um objeto do tipo
-- ponto no mapa (editável no editor de tilemap). mapa = nil significa "em casa" (fora de cena).
-- Variações: rotina.chuva substitui a padrão em dias de chuva; rotina.domingo no dia 7 de cada semana.
local H = function(h, m) return h * 60 + (m or 0) end

local NPCS = {
  iara = {
    nome = 'Iara', oficio = 'Florista', retrato = 'iara', sprite = 'npc_iara', aniversario = { 'primavera', 18 },
    ama = { 'flor_silvestre', 'girassol', 'geleia_morango', 'morango' },
    gosta = { 'cenoura', 'nabo', 'cha_ervas', 'maca', 'amora' },
    odeia = { 'carvao', 'minerio_ferro', 'fibra' },
    rotina = {
      padrao = { { H(8), 'vila', 'canteiros' }, { H(9), 'loja', 'balcao' }, { H(17), 'vila', 'praca_fonte' }, { H(20), nil } },
      domingo = { { H(9), 'vila', 'canteiros' }, { H(13), 'praia', 'areia' }, { H(17), 'vila', 'praca_fonte' }, { H(20), nil } },
      chuva = { { H(9), 'loja', 'balcao' }, { H(18), nil } },
    },
  },
  bento = {
    nome = 'Bento', oficio = 'Pescador', retrato = 'bento', sprite = 'npc_bento', aniversario = { 'verao', 9 },
    ama = { 'peixe_lua', 'torta_maca', 'robalo' },
    gosta = { 'sardinha', 'tilapia', 'pao_milho', 'cha_ervas', 'concha' },
    odeia = { 'flor_silvestre', 'cristal' },
    rotina = {
      padrao = { { H(6), 'praia', 'cais' }, { H(14), 'vila', 'praca_banco' }, { H(19), nil } },
      chuva = { { H(6), 'praia', 'cais' }, { H(11), 'vila', 'praca_banco' }, { H(16), nil } },
    },
  },
  tome = {
    nome = 'Tomé', oficio = 'Ferreiro', retrato = 'tome', sprite = 'npc_tome', aniversario = { 'outono', 3 },
    ama = { 'barra_ferro', 'sopa_abobora', 'cristal' },
    gosta = { 'carvao', 'minerio_cobre', 'minerio_ferro', 'batata', 'pao_milho' },
    odeia = { 'flor_silvestre', 'morango', 'geleia_morango' },
    rotina = {
      padrao = { { H(8), 'vila', 'forja' }, { H(18), 'vila', 'praca_fonte' }, { H(21), nil } },
      domingo = { { H(10), 'caverna', 'fundo' }, { H(15), 'vila', 'praca_banco' }, { H(20), nil } },
    },
  },
  bia = {
    nome = 'Bia', oficio = 'Inventora', retrato = 'bia', sprite = 'npc_bia', aniversario = { 'inverno', 12 },
    ama = { 'cristal', 'barra_cobre', 'bolo_cenoura' },
    gosta = { 'minerio_cobre', 'seiva', 'cenoura', 'milho' },
    odeia = { 'nabo', 'concha' },
    rotina = {
      padrao = { { H(9), 'vila', 'oficina' }, { H(12), 'fazenda', 'lago' }, { H(15), 'vila', 'quadro' }, { H(19), nil } },
      chuva = { { H(10), 'vila', 'oficina' }, { H(16), nil } },
    },
  },
  lume = {
    nome = 'Lume', oficio = 'Faroleira', retrato = 'lume', sprite = 'npc_lume', aniversario = { 'outono', 21 },
    ama = { 'cha_ervas', 'concha', 'coral', 'torta_maca' },
    gosta = { 'maca', 'peixe_lua', 'flor_silvestre', 'cogumelo' },
    odeia = { 'pedra', 'madeira' },
    rotina = {
      padrao = { { H(7), 'praia', 'farol' }, { H(12), 'vila', 'quadro' }, { H(16), 'praia', 'pedras' }, { H(20), 'praia', 'farol' }, { H(23), nil } },
      chuva = { { H(7), 'praia', 'farol' }, { H(23), nil } },
    },
  },
  nilo = {
    nome = 'Nilo', oficio = 'Entregador', retrato = 'nilo', sprite = 'npc_nilo', aniversario = { 'primavera', 26 },
    ama = { 'pao_milho', 'bolo_cenoura', 'melancia' },
    gosta = { 'maca', 'milho', 'tomate', 'amora', 'batata' },
    odeia = { 'cogumelo', 'carvao' },
    rotina = {
      padrao = { { H(7), 'fazenda', 'caixa' }, { H(9), 'vila', 'frente_mercearia' }, { H(12), 'praia', 'areia' }, { H(15), 'vila', 'caminho_norte' }, { H(18), 'vila', 'casa_nilo' }, { H(21), nil } },
      domingo = { { H(10), 'vila', 'praca_banco' }, { H(16), 'praia', 'areia' }, { H(20), nil } },
    },
  },
}
for id, def in pairs(NPCS) do def.id = id end
return NPCS
