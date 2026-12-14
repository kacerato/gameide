-- Correio de Balão: 480×270 lógicos em paisagem (definido em retrato, como manda o Solar2D).
-- "letterbox" mantém o palco central; a largura visível cresce de 16:9 até 21:9 e o jogo cobre tudo.
application = {
	content = {
		width = 270,
		height = 480,
		scale = "letterbox",
		fps = 60,
		xAlign = "center",
		yAlign = "center",
	},
}
