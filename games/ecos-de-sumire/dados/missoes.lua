-- Missões: título e descrição por estado (E = módulo Estado)
return {
	{ id = "carta", titulo = "A carta selada", desc = function(E) return "Entregar a carta ao Mestre Origo, na Vila Dobradura." end },
	{ id = "fragmentos", titulo = "Três fragmentos", desc = function(E)
		return "Reunir os fragmentos carmim na trilha e no bosque (" .. math.min(3, E.qtd("fragmento_carmim") + (E.missao("pipa") and 3 or 0)) .. "/3)."
	end },
	{ id = "pipa", titulo = "A Pipa Carmim", desc = function(E) return "Abrir o selo do santuário e enfrentar a guardiã da ilha." end },
	{ id = "sapo", titulo = "O sapo da Yuzu", desc = function(E) return "Achar o sapo de origami na Trilha dos Varais." end },
	{ id = "bambu", titulo = "Rumo ao Bambu", desc = function(E) return "Pegar o barco do Seu Nori no cais e falar com o Irmão Bambu no Porto do Bambu." end },
	{ id = "verdes", titulo = "Três fragmentos verdes", desc = function(E)
		return "Fragmentos no bambuzal, na gruta do lago e com o maior papel do lago (" .. math.min(3, E.qtd("fragmento_verde") + (E.missao("guardiao") and 3 or 0)) .. "/3)."
	end },
	{ id = "guardiao", titulo = "O Guardião de Jade", desc = function(E) return "Abrir o selo do Templo do Bambu, ao norte do Lago de Jade." end },
	{ id = "haicai", titulo = "O poema do Haicai", desc = function(E) return "Levar três penas de grou ao poeta Haicai (" .. math.min(3, E.qtd("pena_grou")) .. "/3)." end },
}
