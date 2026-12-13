-- 30 itens da fatia vertical. "icone" = frame no atlas "itens".
-- efeito: cura (meios corações), bomba, hpMax, dano, chave, missao, material
local I = {
	cha_petala      = { nome = "Chá de pétala", desc = "Recupera 1 coração.", preco = 20, usavel = true, efeito = "cura", valor = 2 },
	cha_forte       = { nome = "Chá forte", desc = "Recupera 2 corações.", preco = 45, usavel = true, efeito = "cura", valor = 4 },
	elixir_tinta    = { nome = "Elixir de tinta", desc = "Recupera todos os corações.", preco = 120, usavel = true, efeito = "cura", valor = 99 },
	agua_fonte      = { nome = "Água da fonte", desc = "Recupera meio coração.", preco = 6, usavel = true, efeito = "cura", valor = 1 },
	onigiri         = { nome = "Onigiri", desc = "Bolinho de arroz. Recupera meio coração.", preco = 8, usavel = true, efeito = "cura", valor = 1 },
	dango           = { nome = "Dango", desc = "Três bolinhas doces. Recupera 1 coração.", preco = 18, usavel = true, efeito = "cura", valor = 2 },
	bolinho_lua     = { nome = "Bolinho da lua", desc = "Recupera 1 coração e meio.", preco = 30, usavel = true, efeito = "cura", valor = 3 },
	bomba_tinta     = { nome = "Bomba de tinta", desc = "Arremessada, estoura e mancha tudo em volta.", preco = 15, usavel = true, efeito = "bomba", valor = 3 },
	papel_dourado   = { nome = "Papel dourado", desc = "Folha rara. Vale um bom dinheiro.", preco = 0, venda = 40, efeito = "material" },
	fita_seda       = { nome = "Fita de seda", desc = "Tia Fita adoraria isto.", preco = 0, efeito = "material" },
	tinta_azul      = { nome = "Tinta azul", desc = "Tinta comum, para cartas.", preco = 10, efeito = "material" },
	linha_vermelha  = { nome = "Linha vermelha", desc = "Carretel de linha carmim.", preco = 0, efeito = "material" },
	concha          = { nome = "Concha", desc = "Achada na areia da vila.", preco = 0, efeito = "material" },
	pena_grou       = { nome = "Pena de grou", desc = "Cai dos grous de papel.", preco = 0, efeito = "material" },
	fragmento_carmim = { nome = "Fragmento carmim", desc = "Pedaço da cor esquecida da Ilha do Papel.", preco = 0, efeito = "missao" },
	fragmento_verde = { nome = "Fragmento verde", desc = "Pedaço da cor esquecida da Ilha do Bambu.", preco = 0, efeito = "missao" },
	chave_santuario = { nome = "Chave do santuário", desc = "Abre portas do Santuário do Carmim.", preco = 0, efeito = "chave" },
	chave_bambu     = { nome = "Chave de bambu", desc = "Abre portas do Templo do Bambu.", preco = 0, efeito = "chave" },
	carta_selada    = { nome = "Carta selada", desc = "Para o Mestre Origo, da Vila Dobradura.", preco = 0, efeito = "missao" },
	mapa_ilhas      = { nome = "Mapa das ilhas", desc = "O arquipélago, desenhado à mão.", preco = 0, efeito = "missao" },
	pincel_bambu    = { nome = "Pincel de bambu", desc = "O pincel-espada da mensageira.", preco = 0, efeito = "arma" },
	pincel_ferro    = { nome = "Pincel de ferro", desc = "Golpes causam o dobro de dano.", preco = 150, unico = true, efeito = "dano", valor = 2 },
	amuleto_vento   = { nome = "Amuleto do vento", desc = "A esquiva fica mais longa.", preco = 0, efeito = "amuleto" },
	amuleto_folha   = { nome = "Amuleto da folha", desc = "Inimigos derrubam mais corações.", preco = 60, unico = true, efeito = "amuleto" },
	coracao_papel   = { nome = "Coração de papel", desc = "Aumenta seus corações em 1.", preco = 120, unico = true, efeito = "hpMax" },
	lanterna_bolso  = { nome = "Lanterna de bolso", desc = "Ilumina cavernas (Ilha do Bambu).", preco = 0, efeito = "chave" },
	semente_cor     = { nome = "Semente de cor", desc = "Brota onde a cor voltou.", preco = 0, efeito = "material" },
	sino_vento      = { nome = "Sino do vento", desc = "Toca sozinho perto de passagens secretas.", preco = 0, efeito = "amuleto" },
	pedra_lua       = { nome = "Pedra da lua", desc = "Brilha fraquinho à noite.", preco = 0, venda = 25, efeito = "material" },
	origami_sapo    = { nome = "Sapo de origami", desc = "O sapinho que a Yuzu perdeu.", preco = 0, efeito = "missao" },
	bilhete_barco   = { nome = "Bilhete de barco", desc = "Passagem para a Ilha do Bambu.", preco = 0, efeito = "missao" },
}
I._ordem = {
	"cha_petala", "cha_forte", "elixir_tinta", "agua_fonte", "onigiri", "dango", "bolinho_lua", "bomba_tinta",
	"fragmento_carmim", "fragmento_verde", "carta_selada", "origami_sapo", "bilhete_barco", "mapa_ilhas",
	"chave_santuario", "chave_bambu", "lanterna_bolso", "pincel_bambu", "pincel_ferro", "amuleto_vento", "amuleto_folha",
	"sino_vento", "coracao_papel", "papel_dourado", "fita_seda", "tinta_azul", "linha_vermelha", "concha", "pena_grou",
	"semente_cor", "pedra_lua",
}
for _, id in ipairs(I._ordem) do I[id].id = id; I[id].icone = id end
return I
