-- Missões: título e descrição por estado (E = módulo Estado)
return {
	{ id = "carta", titulo = "A carta selada", desc = function(E) return "Entregar a carta ao Mestre Origo, na Vila Dobradura." end },
	{ id = "fragmentos", titulo = "Três fragmentos", desc = function(E)
		return "Reunir os fragmentos carmim na trilha e no bosque (" .. math.min(3, E.qtd("fragmento_carmim") + (E.missao("pipa") and 3 or 0)) .. "/3)."
	end },
	{ id = "pipa", titulo = "A Pipa Carmim", desc = function(E) return "Abrir o selo do santuário e enfrentar a guardiã da ilha." end },
	{ id = "sapo", titulo = "O sapo da Yuzu", desc = function(E) return "Achar o sapo de origami na Trilha dos Varais." end },
	{ id = "bambu", titulo = "Rumo ao Bambu", desc = function(E) return "Seu Nori levará você à Ilha do Bambu. (Próxima rodada.)" end },
}
