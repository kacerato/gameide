-- Loja: melhorias de atributos e balões. Tudo pago em selos.
local composer = require("composer")
local Tela = require("lib.tela")
local Fonte = require("lib.fonte")
local UI = require("lib.ui")
local Som = require("lib.som")
local Perfil = require("lib.perfil")
local Atlas = require("lib.atlas")
local Parallax = require("lib.parallax")
local Conquistas = require("lib.conquistas")
local Loja = require("dados.loja")

local cena = composer.newScene()
local C = UI.cores
local S

local function voltar() composer.gotoScene("cenas.titulo", { effect = "fade", time = 250 }) end

local montar
local function comprar(preco, efeito)
	local P = Perfil.dados
	if P.selos < preco then Som.tocar("erro"); UI.aviso("Faltam " .. (preco - P.selos) .. " selos", "selo", "erro") return end
	P.selos = P.selos - preco
	efeito(P)
	Perfil.salvar()
	Som.tocar("compra")
	Conquistas.verificar()
	montar(S.aba)
end

local function pips(g, x, y, nivel, max)
	for k = 1, max do
		local r = display.newRect(g, x + (k - 1) * 9, y, 7, 5)
		local c = k <= nivel and C.ouro or UI.hex("cdbfa8")
		r:setFillColor(c[1], c[2], c[3]); r.strokeWidth = 1; r:setStrokeColor(C.tinta[1], C.tinta[2], C.tinta[3])
	end
end

function montar(aba)
	if S.conteudo then display.remove(S.conteudo) end
	if S.menu then S.menu:destruir() end
	S.aba = aba
	local g = display.newGroup(); cena.view:insert(g)
	S.conteudo = g
	local L, T, R, B = Tela.area()
	local P = Perfil.dados
	S.menu = UI.menu(voltar)
	UI.botao(g, { x = L + 20, y = T + 20, w = 38, h = 38, icone = "voltar", estilo = "creme", som = "voltar", aoTocar = voltar })
	UI.botao(g, { x = 186, y = T + 20, w = 120, h = 38, texto = "Melhorias", icone = "engrenagem", estilo = aba == 1 and "coral" or "papel", aoTocar = function() montar(1) end })
	UI.botao(g, { x = 300, y = T + 20, w = 100, h = 38, texto = "Balões", icone = "balao", estilo = aba == 2 and "coral" or "papel", aoTocar = function() montar(2) end })
	UI.painel(g, R - 44, T + 20, 84, 30, "noite")
	UI.icone(g, "selo", R - 76, T + 20)
	Fonte.texto(g, Fonte.numero(P.selos), R - 8, T + 20, { alinhar = "direita", ancoraY = 0.5, cor = C.creme })

	if aba == 1 then
		-- 5 cartões de melhoria em duas colunas
		for i, m in ipairs(Loja.melhorias) do
			local col, lin = (i - 1) % 2, math.floor((i - 1) / 2)
			local x, y = 240 + (col == 0 and -116 or 116), 84 + lin * 64
			if i == 5 then x = 240 end
			UI.painel(g, x, y, 224, 60, "papel")
			UI.icone(g, m.icone, x - 98, y - 19)
			Fonte.texto(g, m.nome, x - 86, y - 19, { ancoraY = 0.5, cor = C.vermelho, contorno = false })
			Fonte.texto(g, m.desc, x - 104, y - 11, { ancoraY = 0, cor = C.tinta, contorno = false, largura = 150 })
			local nivel, max = Perfil.nivel(m.id), #m.precos
			pips(g, x - 104, y + 18, nivel, max)
			if nivel < max then
				local preco = m.precos[nivel + 1]
				UI.botao(g, { x = x + 76, y = y, w = 64, h = 40, texto = tostring(preco), icone = "selo", estilo = P.selos >= preco and "ouro" or "apagado", som = "confirma",
					aoTocar = function() comprar(preco, function(PP) PP.melhorias[m.id] = nivel + 1 end) end })
			else
				Fonte.texto(g, "Máx.", x + 76, y, { alinhar = "centro", ancoraY = 0.5, cor = C.verde, contorno = false })
			end
		end
	else
		-- 7 balões: 4 em cima, 3 embaixo
		for i, b in ipairs(Loja.baloes) do
			local lin = i <= 4 and 0 or 1
			local col = lin == 0 and (i - 1) or (i - 5)
			local n = lin == 0 and 4 or 3
			local x = 240 + (col - (n - 1) / 2) * 112
			local y = 104 + lin * 92
			UI.painel(g, x, y, 106, 86, P.balao == b.id and "ouro" or "papel")
			local spr = Atlas.sprite(g, "balao", b.id)
			spr.x, spr.y = x - 30, y - 2
			Fonte.texto(g, b.nome, x + 16, y - 28, { alinhar = "centro", ancoraY = 0.5, cor = C.tinta, contorno = false, largura = 62 })
			if P.baloes[b.id] then
				if P.balao == b.id then
					Fonte.texto(g, "Em uso", x + 18, y + 20, { alinhar = "centro", ancoraY = 0.5, cor = C.vermelho, contorno = false })
				else
					UI.botao(g, { x = x + 20, y = y + 20, w = 56, h = 38, texto = "Usar", estilo = "ceu", som = "confirma",
						aoTocar = function() P.balao = b.id; Perfil.salvar(); montar(2) end })
				end
			else
				UI.botao(g, { x = x + 20, y = y + 20, w = 56, h = 38, texto = tostring(b.preco), estilo = P.selos >= b.preco and "ouro" or "apagado", som = "confirma",
					aoTocar = function() comprar(b.preco, function(PP) PP.baloes[b.id] = true; PP.balao = b.id end) end })
			end
		end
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
cena.montar = function(a) montar(a) end
return cena
