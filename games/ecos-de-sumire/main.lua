-----------------------------------------------------------------------------------------
-- Ecos de Sumirê
-- RPG de ação top-down (Solar2D). Uma mensageira atravessa um arquipélago de
-- vilarejos de papel; cada ilha esqueceu uma cor.
--
--   cenas/   título, mundo, pausa (overlay), game over        (Composer)
--   lib/     atlas, mapa, mundo, input, ui, loja, estado (save), som
--   ent/     jogador, inimigo, chefe_pipa, fabrica (NPC, baú, portas...)
--   dados/   itens, inimigos, diálogos, missões, lojas
--   maps/    mapas do editor de tilemap da IDE
--   assets/  arte final (substitui assets/tmp/ pelo mesmo nome de atlas)
-----------------------------------------------------------------------------------------
-- Solar2D real = Lua 5.1: table.unpack não existe lá (o preview é Lua 5.4)
table.unpack = table.unpack or unpack
display.setStatusBar(display.HiddenStatusBar)
-- tela cheia imersiva no Android (esconde a barra de navegação; volta com gesto)
if system.getInfo("platform") == "android" then
	native.setProperty("androidSystemUiVisibility", "immersiveSticky")
end
display.setDefault("magTextureFilter", "nearest")
display.setDefault("minTextureFilter", "nearest")
display.setDefault("background", 0.36, 0.61, 0.84)
math.randomseed(os.time())

local composer = require("composer")
composer.recycleOnSceneChange = false

require("lib.opcoes").carregar()
require("lib.dev")
composer.gotoScene("cenas.titulo")
