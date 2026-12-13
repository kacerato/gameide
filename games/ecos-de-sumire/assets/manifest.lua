-- Manifesto único de assets de Ecos de Sumirê.
-- O código só usa NOMES LÓGICOS (mensageira, moradores, ilha-papel, inimigos por id...).
-- Para trocar a arte, edite apenas este arquivo:
--   atlas.<logico>.fontes  : bases candidatas (sem .atlas.json), a primeira que existir vence
--   atlas.<logico>.clipes  : nome lógico do clipe -> nome do clipe no atlas (só quando diferem)
--   atlas.<logico>.quadros : nome lógico do quadro -> nome do quadro no atlas (só quando diferem)
--   inimigos.<id> / chefes.<id> : atlas lógico + clipes de cada criatura
--   tilesets.<nome>        : imagens colorida e "sem cor" (paleta esquecida) do tileset do mapa
--   sons.pastas            : onde procurar <nome>.ogg|wav
-- A arte temporária fica em assets/tmp/ (gerada por tools/gerar-arte.mjs e tools/gerar-sons.mjs).
local M = {}

M.atlas = {
	-- protagonista. Clipes lógicos: parada_<dir>, andar_, golpe_, esquiva_, dano_, usar_, morte_sul
	mensageira = { fontes = { "assets/sumire", "assets/tmp/sumire" } },
	-- NPCs de mapa. Clipes lógicos: <npc>_<dir> (anciao_sul, lojista_leste...)
	moradores = { fontes = { "assets/npcs", "assets/tmp/npcs" } },
	-- retratos 48×48. Quadros lógicos: <personagem>_<humor> (sumire_neutro, anciao_feliz...)
	retratos = { fontes = { "assets/retratos", "assets/tmp/retratos" } },
	-- HUD 16×16: coracao_cheio/meio/vazio, moeda, fragmento, pausa, seta, balao, exclamacao, cursor...
	ui = { fontes = { "assets/ui", "assets/tmp/ui" } },
	-- botões de toque 48×48: base, pino, golpe, esquiva, item, falar
	controles = { fontes = { "assets/controles", "assets/tmp/controles" } },
	-- efeitos 24×24: corte, impacto, poeira, cor, brilho, gota, aviso, sombra, moeda, coracao, bau, ...
	efeitos = { fontes = { "assets/efeitos", "assets/tmp/efeitos" } },
	-- ícones de itens 16×16, um quadro por id de dados/itens.lua
	itens = { fontes = { "assets/itens", "assets/tmp/itens" } },
	-- inimigos e chefes (a arte temporária usa uma folha só; a final pode ser uma por criatura)
	inimigos = { fontes = { "assets/inimigos", "assets/tmp/inimigos" } },
	chefes = { fontes = { "assets/chefes", "assets/tmp/chefes" } },
}

-- Inimigos por id base de dados/inimigos.lua: atlas lógico + clipe de andar e de ataque.
-- Variações (amassado_grande, grou_bambu...) usam a arte da base.
M.inimigos = {
	amassado = { atlas = "inimigos", andar = "amassado", ataque = "amassado_atk" },
	grou     = { atlas = "inimigos", andar = "grou", ataque = "grou_atk" },
	tinteiro = { atlas = "inimigos", andar = "tinteiro", ataque = "tinteiro_atk" },
	lanceiro = { atlas = "inimigos", andar = "lanceiro", ataque = "lanceiro_atk" },
	tesoura  = { atlas = "inimigos", andar = "tesoura", ataque = "tesoura_atk" },
	lanterna = { atlas = "inimigos", andar = "lanterna", ataque = "lanterna_atk" },
}

M.chefes = {
	pipa = { atlas = "chefes", voo = "pipa_voo", aviso = "pipa_aviso", dano = "pipa_dano", furia = "pipa_furia" },
	guardiao = { atlas = "chefes", andar = "guardiao_andar", aviso = "guardiao_aviso", dano = "guardiao_dano", exposto = "guardiao_exposto", furia = "guardiao_furia" },
}

-- Tilesets: o nome é o "name" do tileset dentro do .tilemap.json.
-- O mapa é desenhado em snapshots a partir destas imagens: trocar aqui já vale no próximo carregamento.
M.tilesets = {
	["ilha-papel"] = {
		cor = { "assets/ilha-papel.png", "assets/tmp/ilha-papel.png" },
		semCor = { "assets/ilha-papel-sem-cor.png", "assets/tmp/ilha-papel-sem-cor.png" },
	},
	["ilha-bambu"] = {
		cor = { "assets/ilha-bambu.png", "assets/tmp/ilha-bambu.png" },
		semCor = { "assets/ilha-bambu-sem-cor.png", "assets/tmp/ilha-bambu-sem-cor.png" },
	},
}

M.arquivos = {
	elenco = { "assets/elenco.json", "assets/tmp/elenco.json" },
	titulo = { "assets/titulo.json" },
}

M.sons = { pastas = { "assets/sons/", "assets/tmp/sons/" } }

return M
