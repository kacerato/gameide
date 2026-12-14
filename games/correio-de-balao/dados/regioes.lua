-- As 4 regiões da campanha: fundo (camadas em assets/fundo/), música, clima e cores do HUD.
return {
	{
		id = "amanhecer", ceuTopo = { 0.49, 0.42, 0.70 }, nuvemBase = { 1.0, 0.94, 0.90 }, nome = "Amanhecer Rosado", musica = "voo",
		astro = "sol", astroX = 0.78, astroY = 70, passaro = "gaivota", chuva = false,
		tinta = { 0.97, 0.66, 0.63 }, -- cor de destaque da região (cartões e mapa)
		vilas = { "Vila Orvalhada", "Morro do Pão" },
	},
	{
		id = "tarde", ceuTopo = { 0.25, 0.53, 0.82 }, nuvemBase = { 0.97, 0.98, 0.99 }, nome = "Tarde Azul", musica = "voo",
		astro = "sol", astroX = 0.25, astroY = 42, passaro = "gaivota", chuva = false,
		tinta = { 0.37, 0.66, 0.88 },
		vilas = { "Praça dos Ventos", "Cais Celeste" },
	},
	{
		id = "crepusculo", ceuTopo = { 0.18, 0.15, 0.34 }, nuvemBase = { 0.97, 0.69, 0.53 }, nome = "Crepúsculo de Mel", musica = "voo",
		astro = "sol_poente", astroX = 0.62, astroY = 150, passaro = "gaivota", chuva = false,
		tinta = { 0.93, 0.48, 0.36 },
		vilas = { "Lanterna Velha", "Telhado Rubro" },
	},
	{
		id = "tempestade", ceuTopo = { 0.05, 0.07, 0.16 }, nuvemBase = { 0.36, 0.39, 0.57 }, nome = "Tempestade Noturna", musica = "tempestade",
		astro = "lua", astroX = 0.82, astroY = 48, passaro = "corvo", chuva = true,
		tinta = { 0.45, 0.5, 0.78 },
		vilas = { "Porto do Trovão", "Última Agência" },
	},
}
