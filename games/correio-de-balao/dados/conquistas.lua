-- Conquistas simples. "teste(P)" recebe o perfil inteiro (lib/perfil.lua .dados).
local function regiao(P, r)
	for n = 1, 5 do if (P.estrelas[("r%d-%d"):format(r, n)] or 0) == 0 then return false end end
	return true
end
local function estrelas(P) local n = 0 for _, v in pairs(P.estrelas) do n = n + v end return n end

return {
	{ id = "primeira", nome = "Primeira entrega", desc = "Entregue uma carta numa caixa.", teste = function(P) return P.stats.entregas >= 1 end },
	{ id = "combo", nome = "Pontaria de carteiro", desc = "Faça um combo de 5 entregas.", teste = function(P) return P.stats.combo >= 5 end },
	{ id = "amanhecer", nome = "Bom dia, céu!", desc = "Conclua o Amanhecer Rosado.", teste = function(P) return regiao(P, 1) end },
	{ id = "tarde", nome = "Tarde ventada", desc = "Conclua a Tarde Azul.", teste = function(P) return regiao(P, 2) end },
	{ id = "crepusculo", nome = "Acendedor de lanternas", desc = "Conclua o Crepúsculo de Mel.", teste = function(P) return regiao(P, 3) end },
	{ id = "tempestade", nome = "Carteiro do temporal", desc = "Conclua a Tempestade Noturna.", teste = function(P) return regiao(P, 4) end },
	{ id = "intacto", nome = "Sem um arranhão", desc = "Termine uma rota sem perder remendo.", teste = function(P) return P.stats.intacto == true end },
	{ id = "colecao", nome = "Colecionador", desc = "Junte 500 selos no total.", teste = function(P) return P.stats.selosTotal >= 500 end },
	{ id = "maratona", nome = "Maratona nas nuvens", desc = "Voe 2.000 m no modo infinito.", teste = function(P) return P.recorde >= 2000 end },
	{ id = "estilo", nome = "Estilo de sobra", desc = "Compre um balão novo.", teste = function(P) local n = 0 for _ in pairs(P.baloes) do n = n + 1 end return n >= 2 end },
	{ id = "oficina", nome = "Oficina completa", desc = "Leve uma melhoria ao nível máximo.", teste = function(P) return P.melhorias.queimador >= 3 or P.melhorias.tanque >= 3 or P.melhorias.cesto >= 2 or P.melhorias.bolsa >= 2 or P.melhorias.ima >= 2 end },
	{ id = "estrelado", nome = "Céu estrelado", desc = "Ganhe todas as 60 estrelas.", teste = function(P) return estrelas(P) >= 60 end },
}
