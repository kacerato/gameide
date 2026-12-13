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
display.setStatusBar(display.HiddenStatusBar)
display.setDefault("magTextureFilter", "nearest")
display.setDefault("minTextureFilter", "nearest")
display.setDefault("background", 0.36, 0.61, 0.84)
math.randomseed(os.time())

local composer = require("composer")
composer.recycleOnSceneChange = false

require("lib.opcoes").carregar()
require("lib.dev")
composer.gotoScene("cenas.titulo")
