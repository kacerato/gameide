-- MANIFESTO DE ASSETS do Vale do Orvalho — o ÚNICO lugar que liga nomes lógicos a arquivos.
-- O código do jogo pede "arvore_macieira", "terra-arada-seca", planta "nabo" estágio 3, morador "iara"...
-- e este arquivo decide de onde vem a imagem. Quando chegar arte nova em assets/, adapte só aqui.
--
-- Atlas: caminho relativo a assets/ sem ".atlas.json" (ex.: 'mundo/arvores', 'tmp/objetos').
-- Cada entrada é uma LISTA DE OPÇÕES em ordem de preferência; vale a primeira cujo atlas e frame existem.
-- Modelos de frame aceitam {estacao}, {id}, {estagio}, {mascara}, {nivel}.
local M = {}

-- ------------------------------------------------------------------ sprites de mapa
-- Desenhados com âncora na BASE, AO CENTRO do retângulo do objeto no mapa (ou do tile).
-- telhado = segundo frame desenhado por cima (fica translúcido quando a jogadora passa atrás).
-- anim = { atlas da animação (.anim.json), clipe } para objetos animados.
local function opt(atlas, frame, extra)
  local o = { atlas = atlas, frame = frame }
  for k, v in pairs(extra or {}) do o[k] = v end
  return o
end

M.sprites = {
  -- construções (paredes e telhados separados na arte final)
  casa_lia   = { opt('mundo/paredes', 'casa_lia_0', { telhado = { 'mundo/telhados', 'casa_lia_0' } }), opt('tmp/objetos', 'casa_lia') },
  mercearia  = { opt('mundo/paredes', 'mercearia_0', { telhado = { 'mundo/telhados', 'mercearia_0' } }), opt('tmp/objetos', 'mercearia') },
  ferraria   = { opt('mundo/paredes', 'ferreiro_0', { telhado = { 'mundo/telhados', 'ferreiro_0' } }), opt('tmp/objetos', 'ferraria') },
  casa_azul  = { opt('mundo/paredes', 'casa_bento_0', { telhado = { 'mundo/telhados', 'casa_bento_0' } }), opt('tmp/objetos', 'casa_azul') },
  -- casa do Nilo e oficina da Bia ainda não têm arte própria: usam as casas da Iara e da Lume
  casa_verde = { opt('mundo/paredes', 'casa_iara_0', { telhado = { 'mundo/telhados', 'casa_iara_0' } }), opt('tmp/objetos', 'casa_verde') },
  oficina    = { opt('mundo/paredes', 'casa_lume_0', { telhado = { 'mundo/telhados', 'casa_lume_0' } }), opt('tmp/objetos', 'oficina') },
  farol      = { opt('tmp/objetos', 'farol') },
  galinheiro = { opt('mundo/paredes', 'galinheiro_0', { telhado = { 'mundo/telhados', 'galinheiro_0' } }) },
  -- árvores por estação
  arvore_carvalho = { opt('mundo/arvores', 'carvalho_{estacao}_0'), opt('tmp/objetos', 'arvore_carvalho') },
  arvore_macieira = { opt('mundo/arvores', 'macieira_{estacao}_0'), opt('tmp/objetos', 'arvore_macieira') },
  arvore_pinheiro = { opt('mundo/arvores', 'pinheiro_{estacao}_0'), opt('tmp/objetos', 'arvore_pinheiro') },
  arvore_carvalho_outono = { opt('mundo/arvores', 'carvalho_outono_0'), opt('tmp/objetos', 'arvore_carvalho_outono') },
  -- recursos e coleta
  mato          = { opt('mundo/natureza', 'capim_0'), opt('tmp/objetos', 'mato') },
  galho         = { opt('tmp/objetos', 'galho') },
  toco          = { opt('mundo/natureza', 'toco_0'), opt('tmp/objetos', 'toco') },
  tronco        = { opt('mundo/natureza', 'tronco_0') },
  pedra         = { opt('mundo/natureza', 'pedra_0'), opt('tmp/objetos', 'pedra') },
  pedra_grande  = { opt('mundo/natureza', 'rocha_0'), opt('tmp/objetos', 'pedra_grande') },
  pedra_cobre   = { opt('mundo/natureza', 'cobre_0'), opt('tmp/objetos', 'pedra_cobre') },
  pedra_ferro   = { opt('mundo/natureza', 'ferro_0'), opt('tmp/objetos', 'pedra_ferro') },
  pedra_cristal = { opt('mundo/natureza', 'geodo_0'), opt('tmp/objetos', 'pedra_cristal') },
  arbusto       = { opt('mundo/natureza', 'amora_0'), opt('tmp/objetos', 'arbusto') },
  arbusto_vazio = { opt('mundo/natureza', 'arbusto_0'), opt('tmp/objetos', 'arbusto') },
  flor_silvestre_chao = { opt('mundo/natureza', 'dente_de_leao_0'), opt('tmp/objetos', 'flor_silvestre_chao') },
  concha_chao   = { opt('tmp/objetos', 'concha_chao') },
  -- móveis e objetos
  caixa_envio   = { opt('mundo/objetos', 'caixa_envio_0'), opt('tmp/objetos', 'caixa_envio') },
  cama          = { opt('mundo/objetos', 'cama_0'), opt('tmp/objetos', 'cama') },
  mesa          = { opt('mundo/objetos', 'mesa_0'), opt('tmp/objetos', 'mesa') },
  cadeira       = { opt('mundo/objetos', 'cadeira_norte_0'), opt('tmp/objetos', 'cadeira') },
  fogao         = { opt('mundo/objetos', 'fogao_0'), opt('tmp/objetos', 'fogao') },
  estante       = { opt('mundo/objetos', 'estante_0'), opt('tmp/objetos', 'estante') },
  balcao        = { opt('mundo/objetos', 'balcao_0'), opt('tmp/objetos', 'balcao') },
  bigorna       = { opt('mundo/objetos', 'bigorna_0'), opt('tmp/objetos', 'bigorna') },
  vaso          = { opt('mundo/objetos', 'planta_0'), opt('tmp/objetos', 'vaso') },
  quadro        = { opt('mundo/objetos', 'quadro_dia_0'), opt('tmp/objetos', 'quadro') },
  caixote       = { opt('mundo/objetos', 'caixote_0'), opt('tmp/objetos', 'caixote') },
  lampiao       = { opt('mundo/objetos', 'lampiao_0'), opt('tmp/objetos', 'lampiao') },
  bancada       = { opt('tmp/objetos', 'bancada') },
  barril        = { opt('tmp/objetos', 'barril') },
  placa         = { opt('mundo/objetos', 'caixa_correio_0'), opt('tmp/objetos', 'placa') },
  barco         = { opt('tmp/objetos', 'barco') },
  escada_mina   = { opt('mundo/objetos', 'escada_descer_0'), opt('tmp/objetos', 'escada_mina') },
  poco          = { opt('mundo/vila', 'poco_0'), opt('tmp/objetos', 'poco') },
  fonte         = { opt('mundo/vila', 'fonte_0', { anim = { 'mundo/vila', 'fonte' } }), opt('tmp/objetos', 'fonte') },
  quadro_avisos = { opt('mundo/vila', 'quadro_de_avisos_0'), opt('tmp/objetos', 'quadro_avisos') },
  -- colocáveis da fazenda
  espantalho    = { opt('mundo/objetos', 'espantalho_0'), opt('tmp/objetos', 'espantalho') },
  aspersor      = { opt('mundo/irrigacao', 'aspersor_0', { anim = { 'mundo/irrigacao', 'aspersor' } }), opt('mundo/objetos', 'aspersor_0'), opt('tmp/objetos', 'aspersor') },
  bau           = { opt('mundo/objetos', 'bau_0'), opt('tmp/objetos', 'bau') },
  tocha         = { opt('tmp/objetos', 'tocha') },
  -- mina, pesca e festival
  escada_sobe   = { opt('mundo/objetos', 'escada_subir_0'), opt('tmp/objetos', 'escada_mina') },
  escada_desce  = { opt('mundo/objetos', 'escada_descer_0'), opt('tmp/objetos', 'escada_mina') },
  bau_tesouro   = { opt('mundo/objetos', 'bau_0'), opt('tmp/objetos', 'bau') },
  lanterna      = { opt('mundo/luzes', 'lanterna_0', { anim = { 'mundo/luzes', 'lanterna' } }), opt('tmp/objetos', 'lampiao') },
  barraca       = { opt('mundo/objetos', 'balcao_0'), opt('tmp/objetos', 'balcao') },
}

-- efeitos animados soltos (pesca, clima): clipe de um .anim.json
M.efeitosMundo = {
  flutuador = { 'mundo/clima_pesca', 'flutuador' },
  peixe     = { 'mundo/clima_pesca', 'peixe' },
  anel      = { 'mundo/clima_pesca', 'anel' },
  bolha     = { 'mundo/clima_pesca', 'bolha' },
  respingo  = { 'mundo/clima_pesca', 'respingo' },
  vaga_lume = { 'mundo/clima_pesca', 'vaga_lume' },
}

-- partículas (.particles.json do editor de partículas da IDE); textura "atlas#clipe" usa os quadros do clipe
M.particulas = {
  chuva = 'assets/particulas/chuva.particles.json',
  tempestade = 'assets/particulas/tempestade.particles.json',
  neve = 'assets/particulas/neve.particles.json',
  folhas = 'assets/particulas/folhas.particles.json',
  vaga_lumes = 'assets/particulas/vaga_lumes.particles.json',
  lanternas = 'assets/particulas/lanternas.particles.json',
  poeira = 'assets/particulas/poeira.particles.json',
}

-- inimigos da mina: animação com clipes andar/atacar/morrer_<dir>
M.inimigos = {
  gosma = { anim = 'mundo/inimigos/gosma' },
  morcego = { anim = 'mundo/inimigos/morcego' },
  pedra_viva = { anim = 'mundo/inimigos/pedra_viva', disfarce = 'pedra' },
}

-- ------------------------------------------------------------------ terrenos
-- Terrenos com autotile. "blob": máscara de 8 vizinhos (N=1 L=2 S=4 O=8, NE=16 SE=32 SO=64 NO=128;
-- cantos só contam com os dois lados vizinhos) e frames "mascara_{mascara}_0"; "variantes" = quantos
-- "variante_N_0" de preenchimento existem; "quadros" > 1 = animado (frame "mascara_{mascara}_{q}").
-- Os mapas já são pintados com estes tilesets (assets/tileset.json) no editor de tilemap; o jogo
-- usa esta tabela para saber o terreno lógico (passos, água) e para os terrenos que ele mesmo
-- desenha (solo arado, cerca, caminho colocado). "reserva" = desenho antigo de 16 máscaras.
M.terrenos = {
  ['grama']            = { atlas = 'mundo/terrenos/grama', variantes = 9, chanceVariante = 0.18 },
  ['terra-batida']     = { atlas = 'mundo/terrenos/terra_batida', variantes = 9 },
  ['agua']             = { atlas = 'mundo/terrenos/agua_rasa', quadros = 4, fps = 5, variantes = 9 },
  ['agua-funda']       = { atlas = 'mundo/terrenos/agua_funda', quadros = 4, fps = 4, variantes = 9 },
  ['areia']            = { atlas = 'mundo/terrenos/areia', variantes = 9 },
  ['caminho-de-pedra'] = { atlas = 'mundo/terrenos/caminho_de_pedra', variantes = 9 },
  ['paralelepipedo']   = { atlas = 'mundo/terrenos/paralelepipedo', variantes = 9 },
  ['calcada']          = { atlas = 'mundo/terrenos/calcada', variantes = 9 },
  ['canteiro']         = { atlas = 'mundo/terrenos/canteiro', variantes = 9 },
  ['piso-de-madeira']  = { atlas = 'mundo/terrenos/piso_de_madeira', variantes = 9 },
  ['piso-de-pedra']    = { atlas = 'mundo/terrenos/piso_de_pedra', variantes = 9 },
  ['tapete']           = { atlas = 'mundo/terrenos/tapete' },
  ['chao-de-caverna']  = { atlas = 'mundo/terrenos/chao_de_caverna', variantes = 9 },
  ['trilhos']          = { atlas = 'mundo/terrenos/trilhos' },
  ['ponte']            = { atlas = 'mundo/terrenos/ponte_de_madeira' },
  ['penhasco']         = { atlas = 'mundo/terrenos/penhasco' },
  ['parede-de-mina']   = { atlas = 'mundo/terrenos/parede_de_mina', variantes = 9 },
  -- terrenos desenhados pelo jogo (não vêm do mapa)
  ['terra-arada-seca']    = { atlas = 'mundo/terrenos/arado_seco', reserva = { 'solo', 'arado_seco_{mascara4}' } },
  ['terra-arada-molhada'] = { atlas = 'mundo/terrenos/arado_molhado', reserva = { 'solo', 'arado_molhado_{mascara4}' } },
  ['cerca']               = { atlas = 'mundo/terrenos/cerca', reserva = { 'tmp/objetos', 'cerca_{mascara4}' } },
  ['caminho-colocado']    = { atlas = 'mundo/terrenos/caminho_de_pedra', reserva = { 'tmp/objetos', 'caminho_pedra' } },
}
-- tileset provisório (paredes internas, capacho, decoração) -> nomes dos tiles; sem redesenho
M.nomesDeTiles = { ['assets/tmp/terreno.png'] = 'assets/tmp/terreno.indices.json' }

-- ------------------------------------------------------------------ plantas
-- Estágios lógicos 1..N (o jogo guarda 0..N-1). Cada estágio aponta para um frame.
M.plantas = {
  estagios = { 'semente', 'broto', 'muda', 'flor', 'madura' },
  opcoes = {
    { atlas = 'mundo/cultivos', frame = '{id}_{estagio}_0', murcha = '{id}_murcha_0', morta = '{id}_morta_0' },
    { atlas = 'plantas', frame = '{id}_{n}', murcha = 'murcha', morta = 'morta' }, -- n = 0..4 (arte de 1ª entrega / temporária)
  },
}

-- ------------------------------------------------------------------ moradores (id do elenco.json)
-- clipes do jogo: parada_<dir>, andar_<dir>, falar_<dir>; "clipes" traduz para os nomes do arquivo.
M.moradores = {
  opcoes = {
    { anim = 'mundo/moradores/{id}', clipes = { parada = 'parado', andar = 'andar', falar = 'falar' } },
    { anim = 'npc_{id}' },
    { anim = 'tmp/npc_{id}' },
  },
}
M.protagonista = { anim = 'cartografa' }

-- ------------------------------------------------------------------ itens (ícones 16x16)
-- Ícone padrão "itens:<id>"; ferramentas melhoradas usam o nível.
M.itens = {
  padrao = { 'itens:{id}', 'tmp/itens:{id}' },
  ferramenta = { 'mundo/itens:{id}_{nivel}_0', 'itens:{id}' },
  especiais = {},
}

-- ------------------------------------------------------------------ interface e outros
M.fonte = { imagem = { 'assets/fonte.png', 'assets/tmp/fonte.png' } }
M.retratos = 'retratos' -- frames <id>_<neutro|feliz|triste>
M.efeitos = 'efeitos'
M.icones = 'icones'

return M
