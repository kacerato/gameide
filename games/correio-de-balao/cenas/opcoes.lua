-- Opções: volumes, vibração, mão canhota, apagar progresso e créditos.
local composer = require("composer")
local Tela = require("lib.tela")
local Fonte = require("lib.fonte")
local UI = require("lib.ui")
local Som = require("lib.som")
local Vibra = require("lib.vibra")
local Perfil = require("lib.perfil")
local Parallax = require("lib.parallax")

local cena = composer.newScene()
local C = UI.cores
local S

local function voltar() composer.gotoScene("cenas.titulo", { effect = "fade", time = 250 }) end

local montar
local function linha(g, y, rotulo)
	Fonte.texto(g, rotulo, 70, y, { ancoraY = 0.5, cor = C.tinta, contorno = false })
end

function montar(pagina)
	if S.conteudo then display.remove(S.conteudo) end
	if S.menu then S.menu:destruir() end
	local g = display.newGroup(); cena.view:insert(g)
	S.conteudo = g
	S.pagina = pagina
	local L, T, R, B = Tela.area()
	local O = Perfil.dados.opcoes
	S.menu = UI.menu(pagina == "opcoes" and voltar or function() montar("opcoes") end)
	UI.botao(g, { x = L + 20, y = T + 20, w = 38, h = 38, icone = "voltar", estilo = "creme", som = "voltar",
		aoTocar = pagina == "opcoes" and voltar or function() montar("opcoes") end })
	UI.painel(g, 240, 151, 372, 212, "papel")
	if pagina == "opcoes" then
		Fonte.texto(g, "Opções", 240, T + 20, { alinhar = "centro", ancoraY = 0.5, escala = 2, cor = C.creme })
		local function volume(y, campo, rotulo)
			linha(g, y, rotulo)
			local barra = UI.barra(g, 230, y - 3, 90, 6, C.coral)
			barra:valor(O[campo])
			local function mudar(d)
				O[campo] = math.max(0, math.min(1, math.floor((O[campo] + d) * 10 + 0.5) / 10))
				barra:valor(O[campo])
				Perfil.salvar(); Som.aplicarVolume()
				if campo == "efeitos" then Som.tocar("selo") end
			end
			UI.botao(g, { x = 200, y = y, w = 40, h = 36, texto = "-", estilo = "creme", aoTocar = function() mudar(-0.1) end })
			UI.botao(g, { x = 350, y = y, w = 40, h = 36, texto = "+", estilo = "creme", aoTocar = function() mudar(0.1) end })
		end
		volume(60, "musica", "Música")
		volume(100, "efeitos", "Efeitos")
		local function chave(y, campo, rotulo)
			linha(g, y, rotulo)
			UI.botao(g, { x = 330, y = y, w = 80, h = 36, texto = O[campo] and "Sim" or "Não", estilo = O[campo] and "verde" or "papel",
				aoTocar = function() O[campo] = not O[campo]; Perfil.salvar(); if campo == "vibracao" and O.vibracao then Vibra.curta(true) end; montar("opcoes") end })
		end
		chave(140, "vibracao", "Vibração")
		chave(180, "canhoto", "SOLTAR do lado esquerdo")
		UI.botao(g, { x = 150, y = 228, w = 150, h = 36, texto = "Créditos", icone = "carta", estilo = "papel", aoTocar = function() montar("creditos") end })
		UI.botao(g, { x = 330, y = 228, w = 150, h = 36, texto = "Apagar progresso", estilo = "papel", som = "erro", aoTocar = function() montar("apagar") end })
	elseif pagina == "apagar" then
		Fonte.texto(g, "Apagar progresso?", 240, T + 20, { alinhar = "centro", ancoraY = 0.5, escala = 2, cor = C.creme })
		Fonte.texto(g, "Selos, estrelas, balões, melhorias e conquistas voltam ao começo. Não dá para desfazer.", 240, 110, { alinhar = "centro", ancoraY = 0.5, largura = 300, cor = C.tinta, contorno = false })
		UI.botao(g, { x = 170, y = 190, w = 120, h = 38, texto = "Cancelar", estilo = "papel", som = "voltar", aoTocar = function() montar("opcoes") end })
		UI.botao(g, { x = 310, y = 190, w = 120, h = 38, texto = "Apagar", estilo = "coral", som = "erro", aoTocar = function()
			local opcoes = Perfil.dados.opcoes
			Perfil.apagar()
			Perfil.dados.opcoes = opcoes
			Perfil.salvar()
			UI.aviso("Progresso apagado", "fechar", "voltar")
			montar("opcoes")
		end })
	else
		Fonte.texto(g, "Créditos", 240, T + 20, { alinhar = "centro", ancoraY = 0.5, escala = 2, cor = C.creme })
		local texto = "Correio de Balão foi feito do zero na GameIDE, com Solar2D.\n" ..
			"Arte em pixel, fonte Carimbo 7, música e efeitos: originais, gerados por código e retocados nas ferramentas da IDE (CC0).\n" ..
			"Rotas montadas no editor de cena; partículas no editor de partículas; sons no gerador de efeitos.\n" ..
			"Obrigado por entregar as cartas!"
		Fonte.texto(g, texto, 240, 146, { alinhar = "centro", ancoraY = 0.5, largura = 340, cor = C.tinta, contorno = false })
	end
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
	S.ceu = Parallax.novo(fundo, frente, "tarde")
	montar("opcoes")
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
