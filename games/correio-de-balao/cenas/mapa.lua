-- Mapa da campanha: 4 regiões (abas) com 5 rotas cada; estrelas e cadeados.
local composer = require("composer")
local Tela = require("lib.tela")
local Fonte = require("lib.fonte")
local UI = require("lib.ui")
local Som = require("lib.som")
local Perfil = require("lib.perfil")
local Parallax = require("lib.parallax")
local Regioes = require("dados.regioes")
local Cena = require("lib.gameide_scene")

local cena = composer.newScene()
local C = UI.cores
local S

-- nomes das rotas (lidos uma vez das cenas)
local nomes = {}
local function nomeRota(id)
	if nomes[id] then return nomes[id] end
	local ok, sc = pcall(Cena.load, "rotas/" .. id .. ".scene.json")
	local meta = ok and sc:withProp("tipo", "rota")[1]
	nomes[id] = meta and meta.props.nome or id
	return nomes[id]
end

local function liberadaRegiao(r) return r == 1 or Perfil.regiaoConcluida(r - 1) end

local function montar(r)
	if S.conteudo then display.remove(S.conteudo) end
	if S.ceu then display.remove(S.fundo); display.remove(S.frente) end
	if S.menu then S.menu:destruir() end
	local view = cena.view
	S.r = r
	S.fundo, S.frente = display.newGroup(), display.newGroup()
	view:insert(1, S.fundo); view:insert(2, S.frente)
	S.ceu = Parallax.novo(S.fundo, S.frente, Regioes[r].id)
	local g = display.newGroup(); view:insert(g)
	S.conteudo = g
	local L, T, R, B = Tela.area()
	S.menu = UI.menu(function() composer.gotoScene("cenas.titulo", { effect = "fade", time = 250 }) end)
	UI.botao(g, { x = L + 20, y = T + 20, w = 38, h = 38, icone = "voltar", estilo = "creme",
		aoTocar = function() composer.gotoScene("cenas.titulo", { effect = "fade", time = 250 }) end })
	-- abas das regiões
	local rotulos = { "Amanhecer", "Tarde", "Crepúsculo", "Tempestade" }
	local x0, larg = L + 46, (R - L - 46 - 24) / 4
	for i = 1, 4 do
		local livre = liberadaRegiao(i)
		UI.botao(g, { x = x0 + (i - 0.5) * (larg + 8) - 4, y = T + 20, w = larg, h = 38, texto = rotulos[i],
			icone = not livre and "cadeado" or nil, estilo = i == r and "coral" or "papel", desativado = not livre,
			aoTocar = function() if i ~= S.r then montar(i) end end })
	end
	-- título da região
	local Rg = Regioes[r]
	Fonte.texto(g, Rg.nome, 240, T + 58, { alinhar = "centro", ancoraY = 0.5, escala = 2, cor = C.creme })
	local est = 0
	for n = 1, 5 do est = est + (Perfil.dados.estrelas[("r%d-%d"):format(r, n)] or 0) end
	Fonte.texto(g, ("%s  →  %s"):format(Rg.vilas[1], Rg.vilas[2]), 240, T + 78, { alinhar = "centro", ancoraY = 0.5, cor = C.creme })
	-- cartões das rotas
	local w, gap = 84, 8
	local total = 5 * w + 4 * gap
	for n = 1, 5 do
		local id = ("r%d-%d"):format(r, n)
		local x = 240 - total / 2 + (n - 0.5) * w + (n - 1) * gap
		local y = 156
		local livre = liberadaRegiao(r) and Perfil.liberada(r, n)
		local estrelas = Perfil.dados.estrelas[id] or 0
		local b = UI.botao(g, { x = x, y = y, w = w, h = 100, estilo = livre and "papel" or "apagado", desativado = not livre, som = "confirma",
			aoTocar = function() composer.gotoScene("cenas.voo", { effect = "fade", time = 300, params = { modo = "campanha", rota = id } }) end })
		Fonte.texto(b, tostring(n), 0, -36, { alinhar = "centro", ancoraY = 0.5, escala = 2, cor = livre and C.vermelho or C.cinza, contorno = false })
		if livre then
			Fonte.texto(b, nomeRota(id), 0, -6, { alinhar = "centro", ancoraY = 0.5, largura = w - 12, cor = C.tinta, contorno = false })
			for k = 1, 3 do UI.icone(b, k <= estrelas and "estrela" or "estrela_vazia", (k - 2) * 16, 30) end
		else
			UI.icone(b, "cadeado", 0, 4, 2)
		end
	end
	Fonte.texto(g, ("Estrelas da região: %d/15"):format(est), 240, B - 22, { alinhar = "centro", ancoraY = 0.5, cor = C.creme })
	UI.painel(g, R - 44, B - 16, 84, 26, "noite")
	UI.icone(g, "selo", R - 76, B - 16)
	Fonte.texto(g, Fonte.numero(Perfil.dados.selos), R - 8, B - 16, { alinhar = "direita", ancoraY = 0.5, cor = C.creme })
	S.menu:fechar()
end

local function quadro()
	if not S or not S.ceu then return end
	S.t = S.t + 1 / 60
	S.ceu:atualizar(S.t * 14)
end

function cena:create(e)
	S = { t = 0 }
	-- abre na última região liberada (ou na pedida)
	local r = (e.params and e.params.regiao) or 1
	if not (e.params and e.params.regiao) then for i = 1, 4 do if liberadaRegiao(i) then r = i end end end
	montar(r)
end
function cena:show(e)
	if e.phase == "did" then Som.musica("tema"); Runtime:addEventListener("enterFrame", quadro) end
end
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
cena.montar = montar
return cena
