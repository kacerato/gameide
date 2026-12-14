-- Conquistas: 12 metas simples, 6 por página.
local composer = require("composer")
local Tela = require("lib.tela")
local Fonte = require("lib.fonte")
local UI = require("lib.ui")
local Som = require("lib.som")
local Perfil = require("lib.perfil")
local Parallax = require("lib.parallax")
local Conquistas = require("lib.conquistas")

local cena = composer.newScene()
local C = UI.cores
local S
local POR_PAGINA = 6

local function voltar() composer.gotoScene("cenas.titulo", { effect = "fade", time = 250 }) end

local function montar(pagina)
	if S.conteudo then display.remove(S.conteudo) end
	if S.menu then S.menu:destruir() end
	S.pagina = pagina
	local g = display.newGroup(); cena.view:insert(g)
	S.conteudo = g
	local L, T, R, B = Tela.area()
	S.menu = UI.menu(voltar)
	UI.botao(g, { x = L + 20, y = T + 20, w = 38, h = 38, icone = "voltar", estilo = "creme", som = "voltar", aoTocar = voltar })
	local n, total = Conquistas.total()
	Fonte.texto(g, ("Conquistas  %d/%d"):format(n, total), 240, T + 20, { alinhar = "centro", ancoraY = 0.5, escala = 2, cor = C.creme })
	local lista = Conquistas.lista
	local paginas = math.ceil(#lista / POR_PAGINA)
	for i = 1, POR_PAGINA do
		local c = lista[(pagina - 1) * POR_PAGINA + i]
		if c then
			local y = 58 + (i - 1) * 30
			local feita = Perfil.dados.conquistas[c.id]
			UI.painel(g, 240, y, 380, 28, feita and "papel" or "creme")
			UI.icone(g, feita and "trofeu" or "cadeado", 64, y)
			Fonte.texto(g, c.nome, 78, y, { ancoraY = 0.5, cor = feita and C.vermelho or C.cinza, contorno = false })
			Fonte.texto(g, c.desc, 424, y, { alinhar = "direita", ancoraY = 0.5, cor = C.tinta, contorno = false })
		end
	end
	UI.botao(g, { x = 160, y = B - 20, w = 100, h = 36, texto = "Anterior", estilo = pagina > 1 and "papel" or "apagado", desativado = pagina <= 1,
		aoTocar = function() montar(pagina - 1) end })
	Fonte.texto(g, ("%d/%d"):format(pagina, paginas), 240, B - 20, { alinhar = "centro", ancoraY = 0.5, cor = C.creme })
	UI.botao(g, { x = 320, y = B - 20, w = 100, h = 36, texto = "Próxima", estilo = pagina < paginas and "papel" or "apagado", desativado = pagina >= paginas,
		aoTocar = function() montar(pagina + 1) end })
	S.menu:fechar()
end

local function quadro()
	if not S then return end
	S.t = S.t + 1 / 60
	S.ceu:atualizar(S.t * 10)
end

function cena:create()
	S = { t = 0 }
	local fundo, frente = display.newGroup(), display.newGroup()
	self.view:insert(fundo); self.view:insert(frente)
	S.ceu = Parallax.novo(fundo, frente, "crepusculo")
	montar(1)
end
function cena:show(e) if e.phase == "did" then Som.musica("tema"); Runtime:addEventListener("enterFrame", quadro) end end
function cena:hide(e) if e.phase == "will" then Runtime:removeEventListener("enterFrame", quadro) end end
function cena:destroy()
	Runtime:removeEventListener("enterFrame", quadro)
	if S and S.menu then S.menu:destruir() end
	S = nil
end
cena:addEventListener("create", cena)
cena:addEventListener("show", cena)
cena:addEventListener("hide", cena)
cena:addEventListener("destroy", cena)
cena.montar = function(p) montar(p) end
return cena
