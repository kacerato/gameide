-----------------------------------------------------------------------------------------
-- Correio de Balão
-- Arcade de toque (Solar2D). Um carteiro-balonista leva cartas entre vilas nas nuvens:
-- segurar aquece o balão, soltar esfria; ventos empurram, pássaros e raios atrapalham.
--
--   cenas/   título, mapa, voo, pausa, resultado, loja, conquistas, opções   (Composer)
--   lib/     tela, fonte bitmap, ui, som, perfil (save), parallax, atlas, teclado, vibra
--   ent/     balão, objetos do mundo, gerador do modo infinito
--   dados/   regiões, loja, conquistas
--   rotas/   20 rotas feitas no editor de cena da IDE (.scene.json, só dados)
--   fx/      partículas do editor de partículas da IDE (*_emitter.json)
-----------------------------------------------------------------------------------------
-- Solar2D real = Lua 5.1 (o preview da IDE é 5.4): nada de //, goto ou operadores de bits.
table.unpack = table.unpack or unpack
display.setStatusBar(display.HiddenStatusBar)
if system.getInfo("platform") == "android" then
	-- tela cheia imersiva: esconde as barras do sistema; voltam com gesto
	native.setProperty("androidSystemUiVisibility", "immersiveSticky")
end
display.setDefault("magTextureFilter", "nearest")
display.setDefault("minTextureFilter", "nearest")
display.setDefault("background", 0.17, 0.11, 0.2)
system.activate("multitouch")
math.randomseed(os.time())

local composer = require("composer")
composer.recycleOnSceneChange = true

local Perfil = require("lib.perfil")
Perfil.carregar()
require("lib.som").aplicarVolume()
require("lib.conquistas").verificar(true)

-- ao voltar para o app, o Android pode mostrar as barras de novo
Runtime:addEventListener("system", function(e)
	if e.type == "applicationResume" and system.getInfo("platform") == "android" then
		native.setProperty("androidSystemUiVisibility", "immersiveSticky")
	end
end)

composer.gotoScene("cenas.titulo")
